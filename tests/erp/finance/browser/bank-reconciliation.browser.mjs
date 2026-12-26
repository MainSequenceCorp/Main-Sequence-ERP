import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome",
});
const origin = process.env.ERP_BANKING_BROWSER_ORIGIN;
const identifier = "AT481234500000000001";

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(45_000);
  const response = (path, status) => page.waitForResponse(result =>
    new URL(result.url()).pathname.endsWith(path) && result.request().method() === "POST" && result.status() === status);
  async function clickAndWait(label, path, status) {
    const [result] = await Promise.all([
      response(path, status),
      page.getByRole("button", { name: label, exact: true }).click(),
    ]);
    return result.json();
  }

  await page.goto(origin + "/finance/bank-reconciliation");
  await page.getByRole("heading", { name: "Bank reconciliation", exact: true }).waitFor();
  await page.getByText("Add a file source", { exact: true }).click();
  await page.getByLabel("Source account name").fill("Browser fixture account");
  await page.getByLabel("Bank account identifier").fill(identifier);
  await clickAndWait("Add source account", "/banking/source-accounts/", 201);
  await clickAndWait("Approve account mapping", "/bank-accounts/source-mappings/", 201);
  const grant = await clickAndWait("Open file connection", "/api/connector/v1/connections/", 200);
  assert.equal(grant.state, "active");
  await page.getByLabel("Statement file").setInputFiles({
    name: "browser-fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({
      accountIban: identifier,
      transactions: [{
        bookingDate: "2024-02-06", amount: "7.00", currency: "EUR",
        creditorReference: "PILOT-B", counterpartyName: "Pilot customer fixture",
        counterpartyIban: "AT481234500000000002",
      }],
    })),
  });
  await clickAndWait("Upload and preview", "/sources/banking.transactions/preview/", 200);
  await clickAndWait("Review booking 1", "/intake/resolve/", 200);
  await page.getByLabel(/PILOT-B · outstanding/).fill("7");
  const recorded = await clickAndWait("Record and allocate receipt", "/intake/commit/", 200);
  assert.equal(recorded.outcome, "reconciled");
  assert.equal(Number(recorded.unallocated_amount), 0);
  await page.getByRole("link", { name: "Open recorded payment" }).waitFor();

  await page.getByRole("region", { name: "Saved movements" }).locator("[data-cc-data-table-row]").filter({ hasText: "7.00 EUR" }).click();
  await clickAndWait("Review saved movement", "/reconciliation/reviews/", 200);
  await clickAndWait("Save counterparty mapping", "/counterparty-alias/", 200);
  await page.getByText("Counterparty mapping saved.", { exact: true }).waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => {
    const workspace = document.querySelector(".finance-bank-reconciliation");
    if (!workspace) return false;
    const box = workspace.getBoundingClientRect();
    return box.left >= 0 && box.right <= innerWidth + 1 && workspace.scrollWidth <= workspace.clientWidth + 1;
  }, null, { timeout: 5_000 }).catch(async error => {
    const details = await page.evaluate(() => Array.from(document.querySelectorAll(".finance-bank-reconciliation, .finance-bank-reconciliation *"))
      .map(element => ({ tag: element.tagName, className: String(element.className),
        right: element.getBoundingClientRect().right, client: element.clientWidth, scroll: element.scrollWidth }))
      .filter(element => element.right > innerWidth + 1 || element.scroll > element.client + 1).slice(0, 18));
    throw new Error(JSON.stringify(details), { cause: error });
  });
  const closed = await clickAndWait("Disconnect file account Browser fixture account •••• 0001", "/disconnect/", 200);
  assert.equal(closed.state, "closed");
  console.log("Banking browser pilot posted, allocated and disconnected.");
} finally {
  await browser.close();
}
