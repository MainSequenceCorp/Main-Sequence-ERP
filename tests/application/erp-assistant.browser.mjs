import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.ERP_ASSISTANT_TEST_ORIGIN ?? "http://127.0.0.1:5176";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.BASE_TEST_CHROME ?? "/opt/google/chrome/chrome",
});

try {
  for (const viewport of [{ width: 1500, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({
      viewport,
      isMobile: viewport.width < 500,
      hasTouch: viewport.width < 500,
    });
    const page = await context.newPage();
    const crmRequests = [];
    const errors = [];
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/crm/") || path.startsWith("/extensions/")) crmRequests.push(path);
    });
    page.on("pageerror", error => errors.push(error.message));

    for (const route of ["/directory/parties", "/catalog/items"]) {
      const bootstrap = page.waitForResponse(
        response => new URL(response.url()).pathname === "/api/erp/v1/bootstrap/",
        { timeout: 45000 },
      );
      await page.goto(origin + route);
      const response = await bootstrap;
      assert.ok(response.ok());
      const data = await response.json();
      assert.equal(data.modules.find(module => module.key === "crm").active, false);
      assert.equal(data.assistant.enabled, true);
      await page.getByRole("button", { name: "Assistant", exact: true }).click({ timeout: 30000 });
      const rail = page.getByRole("region", { name: "ERP assistant" });
      await rail.waitFor();
      const bounds = await rail.boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= viewport.width + 1);
      await rail.getByRole("button", { name: "Expand", exact: true }).click();
      await page.waitForURL("**/assistant");
      await page.getByRole("textbox").first().waitFor({ timeout: 30000 });
    }

    await page.goto(origin + "/assistant");
    await page.getByRole("textbox").first().waitFor({ timeout: 30000 });
    assert.deepEqual(crmRequests, []);
    assert.deepEqual(errors, []);

    await page.route("**/api/erp/v1/bootstrap/", async route => {
      const response = await route.fetch();
      const data = await response.json();
      data.assistant = {
        enabled: false, runtime: null, agent_uid: null, environment_uid: null,
        display_name: "ERP assistant",
      };
      await route.fulfill({ response, json: data });
    });
    await page.reload();
    await page.getByText("ERP assistant unavailable", { exact: true }).waitFor();
    await context.close();
  }
  console.log("PASS: real local ERP assistant in Directory and Catalog with CRM disabled, on desktop and mobile.");
} finally {
  await browser.close();
}
