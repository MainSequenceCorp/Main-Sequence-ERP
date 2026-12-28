// Read-only check after a real roster sync, with a People writer and an
// employee whose start date has not yet been verified on the first list page.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.ERP_TEST_ORIGIN || "http://127.0.0.1:38644";
const browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });

try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: mobile ? { width: 375, height: 812 } : { width: 1280, height: 800 },
      isMobile: mobile, hasTouch: mobile, colorScheme: mobile ? "dark" : "light",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/api/people/**", route => {
      if (route.request().method() === "GET") return route.continue();
      errors.push("Unexpected People write");
      return route.abort();
    });
    const button = name => page.getByRole("button", { name, exact: true });
    const listing = page.waitForResponse(response => new URL(response.url()).pathname === "/api/people/v1/employees/" && response.ok());
    await page.goto(origin + "/people/employees");
    const { items } = await (await listing).json();
    const employee = items.find(row => row.state === "active" && row.start_date === null);
    assert.ok(employee, "Expected an active employee with an unknown start date");
    await page.getByText("Unknown", { exact: true }).first().waitFor();
    await page.getByText(employee.company_name, { exact: true }).first().waitFor();

    await page.goto(origin + "/people/employees/" + employee.uid);
    await page.getByText(/^Start date unknown\./).waitFor();
    const start = page.locator('input[type="date"]').first();
    assert.equal(await start.inputValue(), "");
    assert.equal(await start.evaluate(input => input.validity.valueMissing), true);
    assert.ok(await button("Save record").isDisabled());
    assert.ok(await button("New absence request").isDisabled());
    if (await button("Delivery task").count()) {
      assert.ok(await button("Delivery task").isDisabled());
      assert.ok(await button("Assign delivery task").isDisabled());
    }
    const help = button("Help for Start date");
    if (mobile) await help.tap();
    else await help.hover();
    await page.getByRole("tooltip").filter({ hasText: "Choose the first day of employment with this company." }).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("tooltip").waitFor({ state: "hidden" });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

    await page.goto(origin + "/people/absences/new?employee=" + employee.uid);
    await page.getByText(/^This employee’s start date is unknown\./).waitFor();
    assert.ok(await button("Save record").isDisabled());
    await button("Open employee " + employee.name).click();
    await page.waitForURL(origin + "/people/employees/" + employee.uid);
    await page.getByText(/^Start date unknown\./).waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log("Verified employee company, unknown start date and workforce action guards on desktop and mobile.");
} finally {
  await browser.close();
}
