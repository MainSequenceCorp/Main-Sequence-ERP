// Opt-in local integration. Use only a disposable Banking preview service with
// authorized inputs. The host catalog is synthetic. Banking serves its own UI
// and API. Forbid all writes except one consented preview per selected file.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const host = "http://127.0.0.1:39751";
const site = new URL(process.env.BANKING_PREVIEW_ORIGIN);
assert.equal(site.protocol, "http:");
assert.equal(site.hostname, "127.0.0.1");
assert.notEqual(site.origin, host);
assert.equal(process.env.BANKING_PREVIEW_ORIGIN, site.origin);
const preview = "/api/connector/v1/banking/statement-reviews/";
const consent = process.env.BANKING_PREVIEW_CONSENT === "yes";
const files = ["csv", "json"].map(format => ({ format, path: process.env["ERP_TEST_" + format.toUpperCase()] }));
assert.ok(files.every(f => f.path?.toLowerCase().endsWith("." + f.format)), "Select one CSV and one JSON export");
const server = await createServer({ configFile: false, envDir: false,
  optimizeDeps: { include: ["react", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime"] },
  cacheDir: "node_modules/.vite-erp-export",
  server: { host: "127.0.0.1", port: Number(new URL(host).port), strictPort: true, watch: null, hmr: false } });
await server.listen();
let browser;
const uid = n => "00000000-0000-4000-8000-00000000010" + n;

async function openBanking(page, writes) {
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (![site.origin, host].includes(url.origin)) return route.abort();
    if (request.method() !== "GET") {
      if (!consent || writes.length || request.method() !== "POST" || url.origin !== site.origin ||
          url.pathname !== preview || url.search) return route.abort();
      writes.push("preview");
    }
    if (url.origin === site.origin) return route.continue();
    if (url.pathname === "/api/erp/v1/bootstrap/") return route.fulfill({ json: {
      modules: [], preferences: { hidden_module_keys: [], version: 1 }, policy_version: 1,
      can_manage: true, organization_environment_uid: uid(1), current_user: { uid: uid(2) },
    } });
    if (url.pathname === "/api/erp/v1/connector-catalog/") return route.fulfill({ json: {
      can_manage: true, connectors: [{ key: "banking", installation_uid: uid(3), version: 1, enabled: true,
        site: { origin: site.origin, release_uid: uid(4), revision_uid: uid(5) } }],
    } });
    return url.pathname.startsWith("/api/") ? route.abort() : route.continue();
  });
  await page.goto(host + "/connectors");
  await page.getByRole("button", { name: "Configure Banking", exact: true }).click();
  const frame = page.frameLocator("iframe");
  await frame.getByRole("tab", { name: "Upload statement" }).click();
  return frame;
}

async function choose(frame, label, name) {
  await frame.getByRole("button", { name: label, exact: true }).click();
  await frame.getByRole("option", { name, exact: true }).click();
}

// Preserve the sign and every significant digit across decimal scales.
function bookingKey(row) {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(row.signed_amount);
  assert.ok(match && row.booking_date && row.currency_code);
  const [, sign, units, fraction = ""] = match;
  return JSON.stringify([row.booking_date, sign === "-", units.replace(/^0+(?=\d)/, ""),
    fraction.replace(/0+$/, ""), row.currency_code]);
}

async function verifyFields(scope, row) {
  const expected = {
    "Booking date": row.booking_date, Merchant: row.merchant ?? "", Reference: row.reference ?? "",
    "Signed amount": row.signed_amount, Currency: row.currency_code,
  };
  for (const [label, value] of Object.entries(expected)) {
    assert.equal(await scope.getByLabel(label, { exact: true }).inputValue(), value);
  }
}

async function verifyTransactions(frame, rows, format) {
  const transactions = frame.getByRole("region", { name: "Statement transactions" });
  const visible = transactions.locator("[data-cc-data-table-row]");
  await visible.first().waitFor();
  for (let offset = 0; offset < rows.length;) {
    assert.equal(await transactions.locator("fieldset, details").count(), 0);
    const count = await visible.count();
    assert.ok(count && count <= rows.length - offset);
    for (let index = 0; index < count; index++) {
      const row = rows[offset + index];
      const entry = visible.nth(index);
      assert.ok((await entry.innerText()).replace(/\s+/g, " ").includes(row.signed_amount + " " + row.currency_code));
      await entry.press("Enter");
      await transactions.getByRole("heading", { name: "Source values for row " + (offset + index + 1), exact: true }).waitFor();
      const source = format === "csv" ? "CSV record " + row.source.csv_record : "JSON " + row.source.json_pointer;
      await transactions.getByText(source, { exact: true }).waitFor();
      await verifyFields(transactions, row);
      await transactions.getByRole("button", { name: "Back to transactions" }).click();
      await entry.waitFor();
      assert.ok(await entry.evaluate(element => element === document.activeElement));
    }
    offset += count;
    if (offset < rows.length) await transactions.getByRole("button", { name: "Next", exact: true }).click();
  }
}

async function check({ format, path }) {
  const writes = [];
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, serviceWorkers: "block" });
  page.setDefaultTimeout(15000);
  let step = "opening Banking";
  try {
    const frame = await openBanking(page, writes);
    step = "selecting the preview account";
    await choose(frame, "Statement company", "Preview company");
    await choose(frame, "Finance account", "Preview card");
    await choose(frame, "Statement type", "Credit card");
    await frame.getByLabel("Last four digits").fill("1234");
    step = "selecting export";
    await frame.locator("input[type=file]").setInputFiles(path);
    await frame.getByText(/Send field names and masked value examples/).waitFor();
    assert.equal(await frame.getByLabel("Period start").count(), 0);
    const action = frame.getByRole("button", { name: "Extract and preview" });
    assert.ok(await action.isDisabled());
    assert.equal(writes.length, 0);
    if (!consent) {
      console.log(format, "file selected, consent gate active, no upload");
      return;
    }
    step = "requesting preview";
    await frame.getByRole("checkbox").check();
    const [reply] = await Promise.all([
      page.waitForResponse(r => r.url() === site.origin + preview &&
        r.request().method() === "POST", { timeout: 180000 }),
      action.click(),
    ]);
    step = "checking preview HTTP " + reply.status();
    const result = await reply.json();
    if (!reply.ok()) {
      const code = result?.error?.code;
      if (typeof code === "string" && /^(export|statement|model|invalid)_[a-z_]{1,40}$/.test(code)) {
        step += " (" + code + ")";
      }
      if (code === "export_schema") {
        const roles = String(result.error.message).match(/\b(booking_date|amount|credit|direction|precision|currency|merchant|reference|status)\b/g);
        if (roles) step += " " + [...new Set(roles)].join(", ");
      }
      throw new Error();
    }
    assert.equal(result.contract, "banking.export-review@v1");
    assert.equal(result.state, "draft");
    assert.equal(result.can_submit, false);
    assert.equal(result.facts.coverage, "partial");
    assert.equal(result.facts.source_format, format);
    const rows = result.facts.rows;
    assert.ok(rows.length && rows.length === result.included + result.excluded);
    assert.equal(new Set(rows.map(r => r.source.row_locator)).size, rows.length);
    assert.ok(rows.every(r => format === "csv" ? r.source.csv_record > 0 : r.source.json_pointer?.startsWith("/")));
    assert.equal(new Set(rows.map(row => row.source.csv_record ?? row.source.json_pointer)).size, rows.length);
    step = "checking the rendered rows";
    await frame.getByRole("heading", { name: "Review exported activity" }).waitFor();
    await frame.getByText(/Opening and closing balances are unknown/).waitFor();
    await frame.getByText("Review field mapping and signs", { exact: true }).waitFor();
    const needsDirection = result.export.plan.sign === "uncertain";
    if (needsDirection) {
      await frame.getByText("Choose the direction of credits and debits in the field mapping.").waitFor();
      await frame.getByRole("button", { name: "Amount direction", exact: true }).waitFor();
    }
    assert.equal(result.requires_review, true);
    assert.equal(await frame.getByText(/Check whether this credit was a refund/).count(),
      Number(rows.some(row => Number(row.signed_amount) > 0)));
    assert.deepEqual(writes, ["preview"]);
    console.log(format, { rows: rows.length, included: result.included, excluded: result.excluded,
      issues: result.issues.length, needsDirection, uncertainMapping: result.export.plan.uncertain,
      missingDates: rows.filter(r => !r.booking_date).length, missingAmounts: rows.filter(r => !r.signed_amount).length,
      creditsToReview: rows.filter(r => r.kind === "credit").length,
      requiresReview: result.requires_review, submit: result.can_submit });
    step = "comparing the rendered bookings with the review";
    assert.equal(result.excluded, 0);
    await verifyTransactions(frame, rows, format);
    assert.deepEqual(writes, ["preview"]);
    step = "checking required booking fields";
    return rows.map(bookingKey).sort();
  } catch {
    // Playwright failures can include file names, form content and provider responses.
    throw new Error(format + " failed while " + step);
  } finally {
    await page.close();
  }
}

try {
  browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
  const results = [];
  const failures = [];
  for (const file of files) {
    try { results.push(await check(file)); }
    catch (error) { failures.push(error.message); }
  }
  if (failures.length) throw new Error(failures.join("\n"));
  if (consent) {
    const [csv, json] = results;
    assert.ok(JSON.stringify(csv) === JSON.stringify(json), "Booking dates, signed amounts or currencies differ");
    console.log("Matching occurrences verified. Neither preview was confirmed or submitted.");
  }
} finally {
  await browser?.close();
  await server.close();
}
