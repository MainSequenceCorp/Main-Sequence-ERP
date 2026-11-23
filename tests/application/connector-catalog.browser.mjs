import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { assertCommandCenterPageLayout } from "@dev-mainsequence/command-center-sdk/layout/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.ERP_SETTINGS_TEST_ORIGIN ?? "http://127.0.0.1:5176";
const siteOrigin = "http://127.0.0.1:41008";
const siteUid = "00000000-0000-4000-8000-000000000101";
const environmentUid = "00000000-0000-4000-8000-000000000104";
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome" });

try {
  for (const viewport of [
    { width: 1280, height: 800, pointer: "fine" },
    { width: 375, height: 812, pointer: "coarse" },
  ]) {
    const context = await browser.newContext({ viewport, hasTouch: viewport.pointer === "coarse", isMobile: viewport.pointer === "coarse" });
    const page = await context.newPage();
    const connectorKey = "fixture-connector";
    const installationUid = "00000000-0000-4000-8000-000000000106";
    const site = { release_uid: siteUid, revision_uid: "00000000-0000-4000-8000-000000000107", origin: siteOrigin };
    let canManage = true;
    let enabled = false;
    let version = 1;
    const activationWrites = [];
    let policyWrites = 0;
    await page.route("**/api/erp/v1/bootstrap/", route => route.fulfill({ json: {
      modules: [{ key: "base", title: "Business Directory", provisioned: true, active: true, can_access: true, prerequisites: [] }],
      preferences: { hidden_module_keys: [], version: 1 },
      policy_version: 1, can_manage: canManage,
      organization_environment_uid: environmentUid,
      current_user: { uid: "00000000-0000-4000-8000-000000000105" },
    } }));
    await page.route("**/api/erp/v1/connector-catalog/", route => route.fulfill({ json: {
      can_manage: canManage, connectors: [{
        key: connectorKey, version, installation_uid: installationUid,
        enabled, site, mcp: null, agent: null,
      }],
    } }));
    await page.route(`**/api/erp/v1/connector-catalog/${connectorKey}/activation/`, route => {
      assert.equal(canManage, true);
      const request = route.request();
      assert.equal(request.method(), "PUT");
      const activation = request.postDataJSON();
      assert.deepEqual(Object.keys(activation).sort(), ["enabled", "expected_version", "request_uid"]);
      assert.equal(activation.enabled, !enabled);
      assert.equal(activation.expected_version, version);
      assert.match(activation.request_uid, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
      activationWrites.push(activation);
      enabled = activation.enabled;
      version++;
      return route.fulfill({ json: { installation_uid: installationUid, enabled, version } });
    });
    await page.route("**/api/erp/v1/connector-catalog/*/approval/", route => {
      policyWrites++;
      return route.abort();
    });
    await page.route("**/api/erp/v1/integrations/**", route => {
      if (route.request().method() !== "GET") policyWrites++;
      return route.fulfill({ json: { policy_version: 1, can_manage: canManage, integrations: [] } });
    });
    await page.route(siteOrigin + "/", route => route.fulfill({ contentType: "text/html", body: "<h1>Connector configuration fixture</h1>" }));

    await page.goto(origin + "/connectors");
    const toggle = page.getByRole("switch", { name: "Fixture Connector", exact: true });
    const configure = page.getByRole("button", { name: "Configure Fixture Connector", exact: true });
    const embedded = page.locator('iframe[title="Fixture Connector configuration"]');
    const dialog = page.getByRole("dialog", {name: "Fixture Connector configuration"});
    await page.getByRole("switch", { name: "Fixture Connector", checked: false }).waitFor();
    assert.equal(await toggle.count(), 1);
    assert.equal(await configure.count(), 0);
    assert.equal(await embedded.count(), 0);
    assert.equal(await page.getByRole("button", { name: /^(Review|Approve|Revoke|Enable Bank reconciliation)/ }).count(), 0);
    await toggle.press("Space");
    await page.getByRole("switch", { name: "Fixture Connector", checked: true }).waitFor();
    assert.equal(await embedded.count(), 0);
    await configure.click();
    await dialog.waitFor();
    await embedded.waitFor();
    assert.equal(new URL(await embedded.getAttribute("src"), origin).origin, siteOrigin);
    await dialog.getByRole("button", {name: "Close"}).click();
    await dialog.waitFor({state: "detached"});
    await assertCommandCenterPageLayout(page, { viewports: [viewport] });

    await configure.click();
    await embedded.waitFor();
    enabled = false;
    version++;
    await page.evaluate(() => dispatchEvent(new Event("focus")));
    await embedded.waitFor({ state: "detached" });
    await page.getByRole("switch", { name: "Fixture Connector", checked: false }).waitFor();
    assert.equal(await configure.count(), 0);
    await toggle.click();
    await configure.waitFor();
    await page.locator('[role="switch"][aria-label="Fixture Connector"]:not([aria-busy="true"])').waitFor();
    await toggle.click();
    await configure.waitFor({ state: "detached" });
    assert.deepEqual(activationWrites.map(change => [change.enabled, change.expected_version]), [[true, 1], [true, 3], [false, 4]]);
    assert.equal(new Set(activationWrites.map(change => change.request_uid)).size, 3);
    assert.equal(policyWrites, 0);

    canManage = false;
    enabled = true;
    await page.goto(origin + "/connectors");
    await configure.waitFor();
    assert.equal(await toggle.count(), 0);
    await context.close();
  }
  console.log("Connector catalog passed single-switch activation, OFF frame cleanup, operator access, and desktop and phone layout.");
} finally {
  await browser.close();
}
