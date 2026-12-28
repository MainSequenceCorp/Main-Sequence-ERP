// Real local negative case. Select an unpaid Inbox draft under manual posting and a
// booked debit of the same value with a provisional merchant and no reference.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = new URL(process.env.FINANCE_BROWSER_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
const uid = process.env.FINANCE_DRAFT_UID;
const date = process.env.FINANCE_DEBIT_DATE;
assert.match(uid, /^[a-f0-9-]{36}$/);
assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
const invoice = "/finance/invoices/" + uid;
const browser = await chromium.launch({ executablePath: "/opt/google/chrome/chrome" });

try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1400, height: 950 },
      hasTouch: mobile, isMobile: mobile, colorScheme: mobile ? "dark" : "light",
    });
    const button = name => page.getByRole("button", { name, exact: true });
    let writes = 0;
    await page.route(/\/api\/(base|finance)\//, route => {
      if (["GET", "OPTIONS", "HEAD"].includes(route.request().method())) return route.continue();
      writes++;
      return route.abort();
    });
    const check = async () => {
      assert.equal(writes, 0);
      assert.equal(await page.getByRole("alert").count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2));
    };

    const billRead = page.waitForResponse(response =>
      new URL(response.url()).pathname === "/api/finance/v1/invoices/" + uid + "/" && response.ok());
    await page.goto(origin.origin + invoice);
    const bill = await (await billRead).json();
    assert.equal(bill.state, "draft");
    assert.equal(bill.payment_status, "unpaid");
    await page.getByText("Import information", { exact: true }).waitFor();
    assert.equal(await page.getByLabel("Accounting status", { exact: true }).textContent(), "Draft");
    const supplier = page.getByRole("region", { name: "Record summary" }).getByRole("link", { name: bill.party_name, exact: true });
    assert.equal(await supplier.getAttribute("href"), "/directory/parties/" + bill.party_uid);
    assert.equal(await page.getByLabel("Supplier verification", { exact: true }).count(), 0);
    await button("Recheck posting").waitFor();
    assert.equal(await button("Set up rule").count(), 0);
    await check();

    await page.goto(origin.origin + "/finance/bank-reconciliation");
    const row = page.getByRole("region", { name: "Saved movements" }).locator("[data-cc-data-table-row]")
      .filter({ hasText: date }).filter({ hasText: "-" + bill.total + " " + bill.currency_code });
    await row.click();
    await button("Why unmatched?").click();
    const decision = page.locator(".finance-bank-reconciliation__decision");
    await decision.getByText(/provisional identity/).waitFor();
    const explanation = await decision.innerText();
    assert.ok(explanation.includes("The bank details don’t say which invoice was paid"));
    assert.ok(explanation.includes("No payment linked · 0 allocations"));
    assert.ok(explanation.includes("Draft, posting required"));
    assert.ok(explanation.includes("record it in the company’s accounts before matching the payment"));
    assert.ok(explanation.includes("Outstanding " + bill.total + " " + bill.currency_code));
    assert.ok(explanation.includes("different suppliers"));
    assert.equal(await decision.locator('a[href="' + invoice + '"]').count(), 1);
    const rule = decision.getByRole("region", { name: "Recurring matching" });
    await rule.getByText("Recurring matching · Off", { exact: true }).waitFor();
    const scope = await rule.innerText();
    assert.ok(scope.includes("Bank · Missing"));
    assert.ok(scope.includes("Invoice · No matching posted bill"));
    assert.ok(scope.includes(bill.company_name));
    assert.ok(/[•⋯*…]/.test(scope));
    assert.ok(!/[a-f0-9]{8}-[a-f0-9]{4}-/i.test(scope));
    assert.ok(await rule.getByRole("button", { name: "Set up recurring matching" }).isDisabled());
    await rule.getByRole("button", { name: "Exclude this debit" }).press("Enter");
    const reference = rule.locator("input");
    assert.equal(await reference.inputValue(), "");
    assert.ok(await reference.getAttribute("placeholder"));
    assert.ok(await rule.getByRole("button", { name: "Review change" }).isDisabled());
    const evidenceHelp = rule.getByRole("button", { name: "Help for Evidence reference" });
    if (mobile) await evidenceHelp.tap();
    else await evidenceHelp.focus();
    await rule.getByText(/Cite the reason/).waitFor();
    await page.keyboard.press("Escape");
    await rule.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(await reference.count(), 0);
    await check();

    await decision.getByRole("link", { name: "Check supplier assignment" }).click();
    const assignment = page.locator('section[aria-label="Supplier assignment"]')
      .filter({ hasText: "Provisional identity" }).filter({ hasText: bill.party_name });
    await assignment.getByRole("button", { name: "Correct assignment" }).click();
    assert.ok(await assignment.getByRole("button", { name: "Review assignment" }).isDisabled());
    await assignment.getByRole("button", { name: "Cancel", exact: true }).click();
    await check();
    await page.close();
  }
  console.log("Verified manual draft, payment evidence and supplier correction on desktop and phone. No writes.");
} finally {
  await browser.close();
}
