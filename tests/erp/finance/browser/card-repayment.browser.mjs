import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const entry = "tests/erp/finance/browser/card-repayment.fixture.tsx";
const server = await createServer({ configFile: false, envDir: false, cacheDir: "node_modules/.vite-repayment",
  server: { host: "127.0.0.1", port: 0, watch: null, hmr: false }, optimizeDeps: { entries: [entry] } });
await server.listen();
const contract = "finance.card-repayment@v1";
const uid = n => "10000000-0000-4000-8000-00000000000" + n;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
  for (const mobile of [false, true]) for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: mobile ? 375 : 1280, height: 812 },
      hasTouch: mobile, isMobile: mobile, colorScheme });
    page.setDefaultTimeout(7500);
    const debit = { movement_uid: uid(1), version: 3, bank_account_uid: uid(2), display_name: "Operating •1234",
      account_kind: "bank", entry_kind: "debit", booking_date: "2026-12-01",
      signed_amount: "-50.00", currency_code: "EUR", state: "needs_review", source_label: "CSV record 2" };
    const credit = { ...debit, movement_uid: uid(3), version: 1, bank_account_uid: uid(4), display_name: "Card •4321",
      booking_date: "2026-12-04", signed_amount: "50", entry_kind: "repayment", account_kind: "credit_card",
      state: "unmatched", source_label: "JSON entry 5" };
    const other = { ...debit, source_label: "CSV record 3", movement_uid: uid(8) };
    const writes = [], checks = [], errors = [], reloads = [];
    let linked = null, receipt, stale = false, deny = false, none = false;
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/transfer-test*", route => route.fulfill({ contentType: "text/html",
      body: '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script type="module" src="/' + entry + '"></script>' }));
    await page.route("**/api/**", route => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      const reply = json => route.fulfill({ json });
      if (request.method() === "POST") {
        const body = request.postDataJSON();
        writes.push({ path, body });
        if (stale) return route.fulfill({ status: 409, json: { detail: "stale" } });
        const undo = path.endsWith("/undo/");
        for (const row of [debit, credit]) {
          row.version++;
          row.state = undo ? (row === debit ? "needs_review" : "unmatched") : "internal_transfer";
        }
        receipt = { contract, version: undo ? 2 : 1, status: undo ? "undone" : "confirmed",
          transfer_uid: uid(6), debit: { ...debit }, repayment: { ...credit }, reason: body.reason };
        linked = undo ? null : receipt;
        return undo ? reply(receipt) : route.abort();
      }
      if (path.endsWith("/bank-accounts/")) return reply({ items: [credit, debit].map(row => ({
        uid: row.bank_account_uid, masked_label: row.display_name,
      })) });
      if (path.endsWith("/bank-movements/")) {
        const row = url.searchParams.get("bank_account_uid") === debit.bank_account_uid ? debit : credit;
        return reply({ items: [{ ...row, uid: row.movement_uid, payment_uid: null,
          evidence: { booking_status: "booked", entry_kind: row.entry_kind, counterparty_name: "Transfer example" } }] });
      }
      if (path.includes("/card-repayments/operations/")) {
        checks.push(path);
        if (checks.length === 1) return route.fulfill({ status: 404, json: { detail: "no decision yet" } });
        return reply(receipt);
      }
      if (path.endsWith("/card-repayment/")) {
        const movement = path.includes(debit.movement_uid) ? debit : credit;
        if (receipt) reloads.push(movement.movement_uid);
        return reply({ contract, movement, candidates: linked || none ? [] : movement === debit ? [credit] : [other, debit],
          page_index: 0, has_next: false, actions: deny || none ? [] : [linked ? "undo" : "confirm"],
          reason: none ? "no_candidates" : null, transfer: linked });
      }
      if (path.endsWith("/settlement-decision/")) return route.fulfill({ status: 404, json: {} });
      errors.push(path);
      return route.abort();
    });
    const button = name => page.getByRole("button", { name, exact: true });
    const go = async query => {
      await page.goto(server.resolvedUrls.local[0] + "transfer-test?" + query);
      await page.getByText(/Transfer example/).first().waitFor();
      const rows = page.locator("[data-cc-data-table-row]");
      if (await rows.count()) await rows.first().click();
    };
    const select = async () => {
      await button("Bank debit").click();
      await page.getByRole("option").filter({ hasText: "CSV record 2" }).click();
    };
    await go("legacy");
    assert.equal(await button("Confirm transfer").count(), 0);
    await go("reader");
    await select();
    assert.equal(await button("Confirm transfer").count(), 0);
    assert.equal(await button("Review saved movement").count(), 0);
    none = true;
    await go("empty");
    await page.getByText(/No matching bank debit found/).waitFor();
    none = false;
    deny = true;
    await go("denied");
    await select();
    assert.equal(await button("Confirm transfer").count(), 0);
    deny = false;
    stale = true;
    await go("stale");
    await select();
    const reason = page.getByRole("textbox", { name: /Reason for match/ });
    await reason.fill("Compare sources");
    await button("Confirm transfer").click();
    await page.getByText(/Could not verify this pair/).waitFor();
    assert.equal(writes.length, 1);
    assert.equal(checks.length, 0);
    stale = false;
    await go("match");
    await button("Bank debit").waitFor();
    assert.equal(await button("Confirm transfer").count(), 0);
    await select();
    await page.getByText("From bank account", { exact: true }).first().waitFor();
    const help = button("Help for Reason for match");
    if (mobile) await help.tap(); else await help.hover();
    await page.getByRole("tooltip").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("tooltip").waitFor({ state: "hidden" });
    assert.ok(await button("Confirm transfer").isDisabled());
    await reason.fill("Checked both statements");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await button("Confirm transfer").click();
    await button("Retry same request").waitFor();
    await button("Check transfer result").click();
    await button("Undo match").waitFor();
    assert.equal(writes.length, 2);
    const { request_uid, ...command } = writes[1].body;
    assert.equal(writes[1].path, "/api/finance/v1/card-repayments/");
    assert.deepEqual(command, { debit_uid: uid(1), repayment_uid: uid(3), expected_debit_version: 3,
      expected_repayment_version: 1, reason: "Checked both statements" });
    assert.deepEqual(checks, Array(2).fill("/api/finance/v1/card-repayments/operations/" + request_uid + "/"));
    assert.deepEqual(new Set(reloads), new Set([uid(1), uid(3)]));
    assert.equal(await button("Review saved movement").count(), 0);
    assert.equal(await button("Reconcile vendor payment").count(), 0);
    assert.ok(!(await page.locator("body").innerText()).includes("10000000-"));
    for (const row of [debit, credit]) {
      await page.goto(server.resolvedUrls.local[0] + "transfer-test?movement_uid=" + row.movement_uid);
      await button("Undo match").waitFor();
      assert.equal(await button("Review saved movement").count(), 0);
      assert.equal(await button("Reconcile vendor payment").count(), 0);
      await page.getByText("Checked both statements", { exact: true }).waitFor();
    }
    await button("Undo match").click();
    await page.getByRole("textbox", { name: /Reason for undo/ }).fill("Wrong card");
    await button("Confirm undo").click();
    await button("Bank debit").waitFor();
    assert.equal(writes.length, 3);
    assert.equal(writes[2].path, "/api/finance/v1/card-repayments/" + uid(6) + "/undo/");
    assert.notEqual(writes[2].body.request_uid, request_uid);
    assert.deepEqual(writes[2].body, { request_uid: writes[2].body.request_uid, expected_version: 1,
      expected_debit_version: 4, expected_repayment_version: 2, reason: "Wrong card" });
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Repayment review passed", mobile ? "phone" : "desktop", colorScheme);
  }
} finally {
  await browser?.close();
  await server.close();
}
