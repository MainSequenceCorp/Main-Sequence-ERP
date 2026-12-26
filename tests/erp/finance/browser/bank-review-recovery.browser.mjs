import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const entry = "tests/erp/finance/browser/bank-review-recovery.fixture.tsx";
const server = await createServer({ configFile: false, envDir: false, cacheDir: "node_modules/.vite-bank-review",
  server: { host: "127.0.0.1", port: 0, watch: null, hmr: false },
  optimizeDeps: { entries: [entry] } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
  for (const mobile of [false, true]) for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: mobile ? 375 : 1280, height: 812 },
      hasTouch: mobile, isMobile: mobile, colorScheme });
    page.setDefaultTimeout(7500);
    page.on("pageerror", e => console.error(e.message));
    const binding = "banking.finance.bank-reconciliation";
    const submissions = ["a", "b"].map(reference => ({ binding, reference, kind: "resolve",
      commit_reference: "commit-" + reference, evidence: { transaction: {
        booking_date: "2026-12-01", signed_amount: "-30.00", currency_code: "EUR", booking_status: "booked",
      } } }));
    const writes = [], checks = [], reviews = [], unexpected = [];
    let confirmed = false;
    await page.route("**/bank-test", route => route.fulfill({ contentType: "text/html",
      body: '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script type="module" src="/' + entry + '"></script>' }));
    await page.route("**/api/**", route => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      const reply = json => route.fulfill({ json });
      if (request.method() === "GET") {
        if (path.endsWith("/intake/finance/")) return reply({ items: confirmed ? submissions.slice(1) : submissions });
        if (path.endsWith("/bank-accounts/")) return reply({ items: [
          { uid: "card", masked_label: "Test card" }, { uid: "main", masked_label: "Current account" },
        ] });
        if (path.endsWith("/bank-movements/")) {
          const account = url.searchParams.get("bank_account_uid");
          const start = Number(url.searchParams.get("page_index")) * 25;
          const total = account === "card" ? 26 : 25;
          return reply({ items: Array.from({ length: Math.min(25, total - start) }, (_, index) => ({
            uid: account + (start + index), bank_account_uid: account, version: 1, state: "unmatched",
            booking_date: "2026-12-01", signed_amount: "-30.00", currency_code: "EUR", payment_uid: null,
            evidence: { booking_status: "booked", counterparty_name: "Example Bikes " + (start + index + 1),
              remittance_text: "Long transaction reference ".repeat(9) },
          })) });
        }
        if (path.endsWith("/references/parties/"))
          return reply({ items: [], pageInfo: { hasNextPage: false } });
        if (path.includes("/intake/operations/")) {
          checks.push(url);
          if (checks.length === 1) return route.fulfill({ status: 503, json: { detail: "Offline" } });
          confirmed = checks.length === 3;
          return reply({ movement_uid: confirmed ? "first" : "wrong", outcome: "linked_duplicate",
            payment_uid: null, unallocated_amount: null });
        }
      }
      if (request.method() === "POST" && path.endsWith("/intake/resolve/")) {
        const [ref] = request.postDataJSON().claim_tokens;
        reviews.push(ref);
        return reply({ items: [{ review_uid: ref, mapping_version: 1, outcome: "duplicate_candidate",
          candidate_movements: [{ uid: "first", booking_date: "2026-12-01", signed_amount: "-30.00",
            currency_code: "EUR", evidence: { counterparty_name: "Example Bikes" } }],
          candidate_payments: [], candidate_invoices: [] }] });
      }
      if (request.method() === "POST" && path.endsWith("/intake/commit/")) {
        writes.push(request.postDataJSON());
        return route.abort();
      }
      unexpected.push(path);
      return route.abort();
    });
    const button = name => page.getByRole("button", { name, exact: true });
    const rows = page.getByRole("region", { name: "Transactions to review" }).locator("[data-cc-data-table-row]");
    const link = button("Link duplicate movement");
    const close = button("Close review");
    await page.goto(server.resolvedUrls.local[0] + "bank-test");
    const saved = page.getByRole("region", { name: "Saved movements" });
    const movements = saved.locator("[data-cc-data-table-row]");
    await movements.nth(24).waitFor();
    assert.equal(await movements.count(), 25);
    assert.equal(await movements.getByRole("button").count(), 0);
    assert.equal(await saved.locator("[data-cc-data-table]").getAttribute("data-cc-presentation"),
      mobile ? "stacked" : "table");
    assert.ok(await saved.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
    await saved.getByRole("button", { name: "Next", exact: true }).click();
    await saved.getByText("Example Bikes 26", { exact: true }).waitFor();
    assert.equal(await movements.count(), 1);
    await movements.first().press("Enter");
    await button("Why unmatched?").waitFor();
    await button("Reconcile vendor payment").waitFor();
    await button("← Back to saved movements").click();
    await movements.first().and(page.locator(":focus")).waitFor();
    await button("Finance bank account").click();
    await page.getByRole("option", { name: "Current account" }).click();
    await movements.nth(24).waitFor();
    assert.equal(await saved.getByRole("button", { name: "Next", exact: true }).count(), 0);
    await rows.first().click();
    await link.waitFor();
    assert.ok(await link.isDisabled());
    await page.getByLabel("Possible duplicate", { exact: true }).first().click();
    await page.getByText("Example Bikes", { exact: true }).last().click();
    await link.click();
    await button("Check result").waitFor();
    assert.equal(await link.count(), 0);
    await close.click();
    await rows.nth(1).click();
    await link.waitFor();
    assert.ok(await button("Save evidence for review").isDisabled());
    await page.getByPlaceholder("e.g. Separate charges on two receipts").fill("Separate receipt");
    assert.ok(await button("Save evidence for review").isEnabled());
    await close.click();
    await rows.first().click();
    await button("Check result").click();
    await page.getByText("Finance has not confirmed the selected movement.").waitFor();
    assert.equal(await link.count(), 0);
    await button("Check result").click();
    await page.getByRole("heading", { name: "Reconciliation saved" }).waitFor();
    await rows.nth(1).waitFor({ state: "detached" });
    assert.equal(await rows.count(), 1);
    assert.deepEqual(reviews, ["a", "b"]);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].target_movement_uid, "first");
    assert.equal(writes[0].action, "link_duplicate");
    assert.equal(checks.length, 3);
    for (const url of checks) {
      assert.equal(url.pathname, "/api/finance/v1/intake/operations/" + writes[0].request_uid + "/");
      assert.equal(url.searchParams.get("binding"), binding);
    }
    assert.deepEqual(unexpected, []);
    console.log("Review recovery passed", mobile ? "phone" : "desktop", colorScheme);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
