// Local ERP catalog with both connectors enabled. Exercise only host controls.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { checkAction, checkField } from "./form-appearance.mjs";
import { assertCommandCenterPageLayout } from "@dev-mainsequence/command-center-sdk/layout/testing";
import { assertConnectorLayout } from "@dev-mainsequence/erp-connector-base/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = new URL(process.env.ERP_SETTINGS_TEST_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome" });

// Exercise the catalog without a running API or provider sites.
async function fixture(page) {
  const uid = n => "00000000-0000-4000-8000-00000000010" + n;
  const site = "http://127.0.0.1:41008";
  await page.route(site + "/", route => route.fulfill({ contentType: "text/html", body: "<p>Settings</p>" }));
  await page.route("**/api/erp/v1/bootstrap/", route => route.fulfill({ json: {
    modules: [], preferences: { hidden_module_keys: [], version: 1 }, policy_version: 1,
    can_manage: true, organization_environment_uid: uid(1), current_user: { uid: uid(2) },
  } }));
  await page.route("**/api/erp/v1/connector-catalog/", route => route.fulfill({ json: {
    can_manage: true, connectors: ["google-workspace", "banking"].map((key, index) => ({
      key, installation_uid: uid(3 + index), version: 1, enabled: true,
      site: { origin: site, release_uid: uid(5 + index), revision_uid: uid(7 + index) },
    })),
  } }));
}

try {
  for (const width of [320, 375, 768, 1280]) {
    const mobile = width <= 768;
    const viewport = { width, height: 820, pointer: mobile ? "coarse" : "fine" };
    const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
    if (process.argv.includes("--fixture")) await fixture(page);
    let writes = 0;
    await page.route("**/api/**", route => {
      if (["GET", "HEAD", "OPTIONS"].includes(route.request().method())) return route.fallback();
      writes++;
      return route.abort();
    });
    await page.goto(origin.origin + "/connectors");
    const search = page.getByPlaceholder("Search connectors");
    const google = page.getByRole("button", { name: "Configure Google Workspace" });
    const banking = page.getByRole("button", { name: "Configure Banking" });
    await google.waitFor();
    await banking.waitFor();
    for (const mode of ["light", "dark"]) {
      await page.evaluate(async theme => {
        const { applyBaseTestTheme } = await import("/tests/erp/base/support/theme.ts");
        applyBaseTestTheme(theme);
      }, mode);
      await assertCommandCenterPageLayout(page, { viewports: [viewport] });
      await search.fill("Google");
      await banking.waitFor({ state: "hidden" });
      await google.waitFor();
      await search.clear();
      await banking.waitFor();
      await search.blur();
      await checkField(search);
      await assertConnectorLayout(search);
      await assertConnectorLayout(page.locator(".erp-connector-list"), { minimumWidth: 250 });
      if (mobile) assert.ok(await search.evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16));
      for (const [action, name] of [[google, "Google Workspace"], [banking, "Banking"]]) {
        assert.ok(await action.evaluate(el => {
          const button = el.getBoundingClientRect();
          const list = el.closest(".erp-connector-list").getBoundingClientRect();
          return button.left >= list.left && button.right <= list.right;
        }), name + " action must fit inside the list without horizontal scrolling");
        const toggle = page.getByRole("switch", { name, exact: true });
        const group = page.locator(".erp-connector-controls").filter({ has: toggle });
        const help = group.getByRole("button", { name: "Help for Access in ERP" });
        if (mobile) await help.tap();
        else await help.hover();
        await group.getByRole("tooltip").waitFor();
        await page.keyboard.press("Escape");
        await group.getByRole("tooltip").waitFor({ state: "hidden" });
        assert.equal(await toggle.getAttribute("aria-checked"), "true");
        assert.equal(await toggle.evaluate(el => getComputedStyle(el.labels[0]).fontWeight), "700");
        await checkAction(toggle);
        await checkAction(action);
      }
      console.log(width, mode, "catalog layout, search and action visibility passed");
    }
    if (!mobile) {
      for (const action of [google, banking]) {
        await action.click();
        const dialog = page.getByRole("dialog");
        await dialog.locator("iframe").waitFor();
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
        assert.ok(await action.evaluate(element => document.activeElement === element));
      }
    }
    assert.equal(writes, 0);
    await page.close();
  }
} finally {
  await browser.close();
}
