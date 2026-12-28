import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { tours, translate } from "../../src/app/tutorials/catalog.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.ERP_TEST_APP_ORIGIN || "http://127.0.0.1:5175";
assert.equal(new URL(origin).hostname, "127.0.0.1");
const browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });

try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({ viewport: { width: mobile ? 375 : 1366, height: mobile ? 812 : 900 },
      isMobile: mobile, hasTouch: mobile });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin || url.pathname.startsWith("/__mainsequence__/")) return route.abort();
      if (!["GET", "HEAD"].includes(request.method())) {
        errors.push(request.method() + " " + url.pathname);
        return route.abort();
      }
      return route.continue();
    });
    await page.goto(origin + "/user-preferences");
    await page.getByRole("heading", { name: "User Preferences" }).waitFor();
    if (mobile) await page.getByRole("button", { name: /open.*navigation/i }).click();
    await page.getByRole("link", { name: "Tutorials", exact: true }).click();
    const card = key => page.locator(`[data-tour="${key}"]`);
    const panel = page.locator("[data-onboarding-note]");
    await card("settings").waitFor();
    assert.equal(await page.locator("[data-tour]").count(), tours.length, "Use a local user with all modules visible");
    if (mobile) await page.evaluate(async () => {
      const { applyBaseTestTheme } = await import("/tests/erp/base/support/theme.ts");
      applyBaseTestTheme("dark");
    });
    for (const tour of tours) {
      if (tour.key === "banking") {
        await page.getByRole("link", { name: "Jump to connectors" }).click();
        await page.locator("#connector-tutorials").waitFor();
        assert.ok(await page.locator("#connector-tutorials").evaluate(node =>
          node.getBoundingClientRect().top >= 0 && node.getBoundingClientRect().bottom <= innerHeight));
      }
      const root = card(tour.key);
      const elements = tour.steps[0].path.elements;
      const start = root.getByRole("button", { name: /^Start / });
      await start.waitFor();
      assert.equal(await root.getByRole("link").getAttribute("href"), tour.guide);
      await start.click();
      for (const [index, item] of elements.entries()) {
        await page.waitForURL(origin + item.route);
        await page.locator(`[data-onboarding-note="${item.anchors[0]}"]`).waitFor();
        assert.equal(await panel.locator("[data-onboarding-instruction]").innerText(), translate(item.noteKey));
        assert.equal(await panel.locator("[aria-current=step]").getAttribute("data-onboarding-guide-step"), "current");
        const bounds = await panel.boundingBox();
        assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 &&
          bounds.x + bounds.width <= page.viewportSize().width + 1 &&
          bounds.y + bounds.height <= page.viewportSize().height + 1, tour.key + " " + index);
        if (tour.key === "banking" && index === 1) {
          assert.equal(await page.locator("iframe").count(), 0);
          assert.match(await panel.innerText(), /Banking/);
        }
        if (tour.key === "google_workspace" && index === 1) assert.match(await panel.innerText(), /Google Workspace/);
        await panel.locator("[data-onboarding-next]").click();
      }
      await page.getByRole("button", { name: "All tutorials" }).click();
      await card("settings").waitFor();
      console.log("PASS", mobile ? "phone" : "desktop", tour.key);
    }

    // A user returning to a particular screen can skip the lead-in, including a module change.
    for (const tour of tours) {
      const last = tour.steps[0].path.elements.at(-1);
      await card(tour.key).getByRole("button", { name: /steps/ }).click();
      await card(tour.key).locator("[data-onboarding-guide-step]").last().click();
      await page.waitForURL(origin + last.route);
      await page.locator(`[data-onboarding-note="${last.anchors[0]}"]`).waitFor();
      assert.equal(await panel.locator("[data-onboarding-instruction]").innerText(), translate(last.noteKey));
      await panel.locator("[data-onboarding-next]").click();
      await page.getByRole("button", { name: "All tutorials" }).click();
    }

    await card("settings").getByRole("button", { name: /steps/ }).click();
    await card("settings").locator("[data-onboarding-guide-step]").nth(1).click();
    await page.locator('[data-onboarding-note="menu-preferences"]').waitFor();
    await page.getByRole("heading", { name: "User Preferences" }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.locator('[data-onboarding-note="menu-preferences"]').waitFor();
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached" });

    // A reduced menu and an absent connector must not offer an inaccessible follow-on route.
    await page.route("**/api/erp/v1/bootstrap/", async route => {
      const response = await route.fetch();
      const json = await response.json();
      json.preferences.hidden_module_keys = ["finance", "crm"];
      await route.fulfill({ response, json });
    });
    await page.route("**/api/erp/v1/connector-catalog/", route => route.fulfill({ json: { can_manage: false, connectors: [] } }));
    await page.goto(origin + "/tutorials");
    await card("banking").waitFor();
    assert.equal(await card("finance").count(), 0);
    assert.equal(await card("crm").count(), 0);
    await card("banking").getByRole("button", { name: /^Start / }).click();
    await page.locator('[data-onboarding-note="connector-catalog"]').waitFor();
    await panel.locator("[data-onboarding-next]").click();
    await page.locator('[data-onboarding-note-kind="fallback"]').waitFor();
    assert.match(await panel.innerText(), /administrator/);
    await panel.locator("[data-onboarding-next]").click();
    await page.getByText(/Tour complete/).waitFor();
    assert.equal(new URL(page.url()).pathname, "/connectors");
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally { await browser.close(); }
