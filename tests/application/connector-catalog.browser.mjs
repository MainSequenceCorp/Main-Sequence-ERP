import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { assertCommandCenterPageLayout } from "@dev-mainsequence/command-center-sdk/layout/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.ERP_SETTINGS_TEST_ORIGIN ?? "http://127.0.0.1:5176";
const siteOrigin = "http://127.0.0.1:41008";
const siteUid = "00000000-0000-4000-8000-000000000101";
const mcpUid = "00000000-0000-4000-8000-000000000102";
const agentUid = "00000000-0000-4000-8000-000000000103";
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
    const approved = { site_release_uid: null, mcp_resource_release_uid: null, agent_uid: null };
    const pending = { site_release_uid: siteUid, mcp_resource_release_uid: mcpUid, agent_uid: agentUid };
    const fields = { site: "site_release_uid", mcp: "mcp_resource_release_uid", agent: "agent_uid" };
    let canManage = true;
    let version = 1;
    let agentAllowed = true;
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
        key: connectorKey, version, installation_uid: "00000000-0000-4000-8000-000000000106",
        site: approved.site_release_uid ? { release_uid: siteUid, revision_uid: "00000000-0000-4000-8000-000000000107", origin: siteOrigin } : null,
        mcp: approved.mcp_resource_release_uid ? { resource_release_uid: mcpUid } : null,
        agent: approved.agent_uid ? { uid: agentUid } : null,
        pending: canManage ? pending : null, approved: canManage ? approved : null,
      }],
    } }));
    await page.route(`**/__mainsequence__/api/v1/resource-releases/${mcpUid}/`, route => route.fulfill({ json: {
      uid: mcpUid, mcp_connection: { transport: "streamable-http", url: "https://example.invalid/current-mcp", organization_environment_uid: environmentUid },
    } }));
    await page.route(`**/__mainsequence__/api/v1/agents/${agentUid}/`, route => route.fulfill({
      status: agentAllowed ? 200 : 403,
      json: agentAllowed ? { uid: agentUid, organization_environment_uid: environmentUid } : { detail: "Agent access revoked" },
    }));
    await page.route("**/api/erp/v1/connector-catalog/*/approval/", route => {
      assert.equal(canManage, true);
      const request = route.request();
      assert.equal(request.method(), "PUT");
      const approval = request.postDataJSON();
      const column = fields[approval.surface];
      assert.ok(column);
      assert.equal(approval.resource_uid, approval.resource_uid ? pending[column] : null);
      assert.equal(approval.expected_version, version);
      approved[column] = approval.resource_uid;
      version++;
      return route.fulfill({ json: { installation_uid: "00000000-0000-4000-8000-000000000106", version } });
    });
    await page.route("**/api/erp/v1/integrations/**", route => {
      if (route.request().method() !== "GET") policyWrites++;
      return route.fulfill({ json: { policy_version: 1, can_manage: canManage, integrations: [] } });
    });
    await page.route(siteOrigin + "/", route => route.fulfill({ contentType: "text/html", body: "<h1>Connector configuration fixture</h1>" }));

    await page.goto(origin + "/connectors");
    await page.getByRole("button", { name: "Review Fixture Connector", exact: true }).click();
    const embedded = page.locator('iframe[title="Fixture Connector configuration"]');
    await page.getByRole("heading", { name: "Fixture Connector", exact: true }).waitFor();
    assert.equal(await embedded.count(), 0);
    await page.getByRole("button", { name: "Approve MCP server", exact: true }).click();
    await page.getByRole("button", { name: "Copy MCP endpoint", exact: true }).waitFor();
    await page.getByText("https://example.invalid/current-mcp", { exact: true }).waitFor();
    assert.equal(await embedded.count(), 0);
    await page.getByRole("button", { name: "Approve agent", exact: true }).click();
    await page.getByRole("button", { name: "Open agent", exact: true }).waitFor();
    await page.getByRole("button", { name: "Approve configuration site", exact: true }).click();
    assert.equal(await embedded.count(), 0);
    await page.getByRole("button", { name: "Configure Fixture Connector" }).click();
    const dialog = page.getByRole("dialog", {name: "Fixture Connector configuration"});
    await dialog.waitFor();
    await embedded.waitFor();
    assert.equal(new URL(await embedded.getAttribute("src"), origin).origin, siteOrigin);
    await dialog.getByRole("button", {name: "Close"}).click();
    await dialog.waitFor({state: "detached"});
    await assertCommandCenterPageLayout(page, { viewports: [viewport] });
    await page.getByRole("button", { name: "Revoke configuration site", exact: true }).click();
    await embedded.waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Copy MCP endpoint", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Open agent", exact: true }).count(), 1);
    assert.equal(policyWrites, 0);

    canManage = false;
    agentAllowed = false;
    await page.goto(origin + `/connectors/${connectorKey}/agent`);
    await page.getByText("The agent is unavailable for your current access.", { exact: true }).waitFor();
    await context.close();
  }
  console.log("Connector catalog fixture passed pending review, independent approvals, revoke, scoped Agent access, and desktop and phone layout.");
} finally {
  await browser.close();
}
