// Local only. Collection checks block all writes. Posting checks permit only a versioned preview.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { assertCommandCenterPageLayout } from "@dev-mainsequence/command-center-sdk/layout/testing";
import { checkAction } from "../../../application/form-appearance.mjs";
import { invoiceFacts } from "../../../../src/erp/finance/invoice-status.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = new URL(process.env.FINANCE_BROWSER_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
const uid = process.env.FINANCE_INVOICE_UID;
assert.match(uid, /^[a-f0-9-]{36}$/);
const base = "/api/finance/v1/";
const listPath = base + "invoices/";
const detailPath = listPath + uid + "/";
const rulePath = base + "import-posting-policy/";
const expectedMethod = process.env.FINANCE_EXPECT_COLLECTION_METHOD;
const labels = new Map([
  ["unknown", "Not recorded"], ["automatic_charge", "Automatic charge"],
  ["direct_debit", "Direct debit"], ["bank_transfer", "Bank transfer"], ["card", "Card"], ["cash", "Cash"],
]);
if (expectedMethod !== undefined) assert.ok(labels.has(expectedMethod), "Use a known collection method or unknown");
let baseline;

// Keep only a digest in the test report for comparison before and after an authorized replay.
function financialDigest(bill, documents) {
  const { uid, operating_company_uid, party_uid, kind, state, document_date, due_date, currency_code,
    total, allocated, remaining, payment_status, postings, allocations, lines, invoice_file } = bill;
  const savedFiles = documents.items.map(file => [file.uid, file.sha256]).sort();
  return createHash("sha256").update(JSON.stringify({ uid, operating_company_uid, party_uid, kind, state,
    document_date, due_date, currency_code, total, allocated, remaining, payment_status,
    postings, allocations, lines, invoice_file, savedFiles })).digest("hex");
}
const browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
try {
  for (const width of [375, 1430]) {
    const mobile = width === 375;
    const viewport = { width, height: 900, pointer: mobile ? "coarse" : "fine" };
    const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile, colorScheme: mobile ? "dark" : "light" });
    page.setDefaultTimeout(20000);
    const previews = new Set();
    const blocked = [];
    let draft, policy;
    await page.route("**/api/**", route => {
      const request = route.request();
      if (["GET", "OPTIONS", "HEAD"].includes(request.method())) return route.continue();
      const url = new URL(request.url());
      if (expectedMethod === undefined && draft && policy?.enabled === false && url.origin === origin.origin && request.method() === "POST" &&
          url.pathname === detailPath + "posting-recheck/" && !url.search) {
        const body = request.postDataJSON();
        if (body.execute === false && body.expected_version === draft.version &&
            body.expected_policy_version === policy.version && body.request_uid && !previews.has(body.request_uid)) {
          previews.add(body.request_uid);
          return route.continue();
        }
      }
      blocked.push(request.method());
      return route.abort();
    });
    const read = path => page.waitForResponse(r => new URL(r.url()).pathname === path && r.ok()).then(r => r.json());
    const button = name => page.getByRole("button", { name, exact: true });
    const activate = async el => mobile ? el.tap() : el.press("Enter");
    const listed = read(listPath);
    await page.goto(origin.origin + "/finance/invoices");
    const rows = (await listed).items;
    const cells = page.locator(".finance-status-cell");
    await cells.first().waitFor();
    assert.equal(await cells.count(), rows.length);
    for (const [i, row] of rows.entries()) {
      assert.deepEqual(await cells.nth(i).locator("dd").allTextContents(), invoiceFacts(row).map(f => f.value));
      assert.doesNotMatch(await cells.nth(i).innerText(), /unpaid/i);
    }
    await assertCommandCenterPageLayout(page, { viewports: [viewport] });
    const index = rows.findIndex(b => b.uid === uid);
    assert.ok(index >= 0);
    const invoice = read(detailPath);
    if (expectedMethod !== undefined) {
      const documents = read(detailPath + "documents/");
      await cells.nth(index).click();
      const [detail, files] = await Promise.all([invoice, documents]);
      assert.equal(detail.uid, uid);
      assert.equal(files.invoice_version, detail.version);
      assert.ok(detail.invoice_file?.sha256 && files.items.some(f => f.sha256 === detail.invoice_file.sha256));
      for (const record of [rows[index], detail]) {
        assert.equal(record.collection_method ?? null, expectedMethod === "unknown" ? null : expectedMethod);
      }
      const facts = invoiceFacts(detail);
      assert.deepEqual(facts, invoiceFacts(rows[index]));
      assert.equal(facts.find(f => f.label === "Collection method").value, labels.get(expectedMethod));
      const summary = page.getByRole("region", { name: "Record summary" });
      for (const { label, value } of facts) {
        assert.equal(await summary.getByLabel(label, { exact: true }).innerText(), value);
      }
      if (detail.collection_method_version !== 0 || detail.collection_method !== null) {
        assert.equal(await button("Check collection method").count(), 0);
      }
      const digest = financialDigest(detail, files);
      baseline ??= process.env.FINANCE_EXPECT_DIGEST || digest;
      assert.equal(digest, baseline, "The bill, its financial records or supporting documents changed");
      const refreshed = read(detailPath);
      const refreshedFiles = read(detailPath + "documents/");
      await page.reload();
      const saved = await refreshed;
      assert.equal(saved.collection_method, detail.collection_method);
      assert.equal(financialDigest(saved, await refreshedFiles), baseline);
      assert.equal(await summary.getByLabel("Collection method", { exact: true }).innerText(), labels.get(expectedMethod));
      assert.equal(blocked.length, 0);
      console.log(width, "read-only list, detail and reload", facts.map(f => f.value).join(", "), "digest", digest);
      await page.close();
      continue;
    }
    const currentRule = read(rulePath);
    const decision = read(detailPath + "posting-decision/");
    await cells.nth(index).click();
    [draft, policy] = await Promise.all([invoice, currentRule]);
    const initialCheck = await decision;
    assert.equal(draft.uid, uid);
    assert.equal(draft.state, "draft");
    assert.equal(policy.enabled, false);
    assert.equal(policy.operating_company_uid, draft.operating_company_uid);
    assert.equal(initialCheck.can_recheck, true);
    const summary = page.getByRole("region", { name: "Record summary" });
    const recheck = button("Recheck posting"), manual = button("Post bill manually");
    await recheck.waitFor();
    await checkAction(recheck);
    for (const field of [...invoiceFacts(rows[index]), { label: "Automatic posting", value: "Off" }]) {
      assert.equal(await summary.getByLabel(field.label, { exact: true }).innerText(), field.value);
      assert.equal(await button("Help for " + field.label).count(), 1);
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const preview = read(detailPath + "posting-recheck/");
      await activate(recheck);
      const result = await preview;
      assert.equal(result.eligible, false);
      assert.equal(result.state, "draft");
      assert.ok(["manual", "disabled"].includes(result.reason));
      await summary.getByText("Automatic posting is off. You can post this bill manually.", { exact: true }).waitFor();
      assert.equal(await page.getByRole("dialog").count(), 0);
      assert.ok(await manual.isEnabled());
    }
    await activate(manual);
    const confirm = page.getByRole("dialog", { name: "Post bill manually" });
    await confirm.waitFor();
    assert.ok(await confirm.getByRole("button", { name: "Post bill", exact: true }).isEnabled());
    const content = await confirm.innerText();
    for (const value of [draft.total, draft.currency_code, draft.company_name, "does not record a payment"]) assert.ok(content.includes(value));
    await activate(confirm.getByRole("button", { name: "Cancel", exact: true }));
    await confirm.waitFor({ state: "hidden" });
    const after = read(detailPath);
    const current = read(rulePath);
    const checked = read(detailPath + "posting-decision/");
    await page.reload();
    assert.deepEqual(await after, draft, "The bill must remain unchanged");
    const rule = await current;
    assert.equal(rule.version, policy.version);
    assert.equal(rule.enabled, false);
    assert.deepEqual((await checked).history, initialCheck.history);
    assert.equal(previews.size, 2);
    assert.equal(blocked.length, 0);
    console.log(width, "list and detail agree, two preview-only rechecks, manual post cancelled, unchanged bill and policy");
    await page.close();
  }
} finally {
  await browser.close();
}
