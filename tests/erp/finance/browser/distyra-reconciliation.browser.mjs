import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome",
});
const origin = process.env.ERP_BANKING_BROWSER_ORIGIN;
const fixture = process.env.BANKING_PROVIDER_DISTYRA_FIXTURE_ORIGIN;
assert.ok(origin && fixture, "Run against the private protocol-fixture stack");

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(45_000);
  async function action(name, endpoint, status) {
    const [response] = await Promise.all([
      page.waitForResponse(result => new URL(result.url()).pathname.endsWith(endpoint) && result.status() === status),
      page.getByRole("button", { name, exact: true }).click(),
    ]);
    return response.json();
  }
  async function pick(label, option) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await page.getByRole("option", { name: option, exact: false }).click();
  }
  await page.goto(origin + "/finance/bank-reconciliation");
  await page.getByRole("heading", { name: "Distyra Connect sandbox", exact: true }).waitFor();
  await action("Find business banks", "/banks/", 200);
  const attempt = await action("Connect bank account", "/authorizations/", 201);
  await page.reload();
  const resumed = await action("Resume bank authorization", "/authorizations/", 200);
  assert.equal(resumed.attempt.uid, attempt.uid);
  const pending = await page.request.get(fixture + "/fixture/last");
  const { id } = await pending.json();
  const approved = await page.request.post(fixture + "/fixture/" + id + "/approve");
  assert.ok(approved.ok());
  await action("Check connection", "/authorizations/" + attempt.uid + "/", 200);
  await pick("Approved provider account", "3201 · EUR");
  await pick("Map to Finance bank account", "Pilot operating account");
  const grant = await action("Approve mapping and open connection", "/grant/", 200);
  assert.equal(grant.state, "active");
  await page.getByLabel("Bookings from").fill("2024-02-01");
  await page.getByLabel("Bookings through").fill("2024-02-07");
  await action("Sync and preview", "/preview/", 200);
  const result = await action("Review booking 1", "/intake/resolve/", 200);
  assert.equal(result.items[0].outcome, "already_recorded");
  await page.getByText("This source booking is already recorded.", { exact: true }).waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => {
    const section = document.querySelector(".finance-bank-reconciliation");
    return section && section.getBoundingClientRect().right <= innerWidth + 1 && section.scrollWidth <= section.clientWidth + 1;
  });
  const closed = await action("Disconnect bank account Distyra Connect •••• 3201", "/disconnect/", 200);
  assert.equal(closed.state, "closed");
  console.log("Distyra browser flow opened consent, mapped an account, de-duplicated a pull after reconnect, and disconnected.");
} finally {
  await browser.close();
}
