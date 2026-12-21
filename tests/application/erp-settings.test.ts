import assert from "node:assert/strict";
import test from "node:test";
import { ErpSettingsApi, ErpSettingsError, isOptionalModule, moduleAccess, routeModule, visibleModule, type ErpBootstrap } from "../../src/app/erp-settings-api.ts";
import { authorizedConnectorCatalog } from "../../src/app/connector-embed.ts";
import { registerLocalConnectors } from "../../scripts/erp/crm/local-connectors.mjs";

function bootstrap(): ErpBootstrap {
  return { organization_environment_uid: "environment-a", can_manage: false, policy_version: 7, preferences: { version: 2, hidden_module_keys: ["reporting"] }, modules: [
    { key: "crm", title: "CRM", provisioned: true, active: false, can_access: true, prerequisites: ["base"] },
    { key: "catalog", title: "Catalog", provisioned: true, active: true, can_access: false, prerequisites: [] },
    { key: "finance", title: "Finance", provisioned: false, active: true, can_access: true, prerequisites: ["base"] },
    { key: "reporting", title: "Reporting", provisioned: true, active: true, can_access: true, prerequisites: [] },
  ] };
}

test("personal hiding changes the menu without revoking direct access", () => {
  assert.equal(moduleAccess(bootstrap(), "reporting"), "allowed");
  assert.equal(visibleModule(bootstrap(), "reporting"), false);
  const visible = bootstrap(); visible.preferences.hidden_module_keys = [];
  assert.equal(visibleModule(visible, "reporting"), true);
});

test("activation, provisioning and user permission each gate optional modules", () => {
  assert.equal(moduleAccess(null, "crm"), "loading");
  assert.equal(moduleAccess(bootstrap(), "crm"), "disabled");
  assert.equal(moduleAccess(bootstrap(), "catalog"), "denied");
  assert.equal(moduleAccess(bootstrap(), "finance"), "unprovisioned");
  assert.equal(moduleAccess(bootstrap(), "unknown"), "unprovisioned");
  for (const key of ["crm", "catalog", "finance"]) assert.equal(visibleModule(bootstrap(), key), false);
});

test("Directory and Settings cannot be selected as optional modules", () => {
  for (const key of ["base", "directory", "administration", "settings", "user_preferences"]) assert.equal(isOptionalModule(key), false);
  for (const path of ["/directory/parties", "/directory/settings", "/user-preferences", "/module-settings", "/connectors", "/assistant", "/assistant/providers", "/docs/settings/modules/"]) assert.equal(routeModule(path), null);
});

test("legacy CRM entry points remain owned by CRM and other module prefixes resolve", () => {
  for (const path of ["/", "/contacts/uid", "/companies", "/deals", "/settings", "/notes/uid", "/solution-selling/leads", "/outreach-sequences", "/google-workspace/contacts", "/data-transfer", "/emails", "/prompts"]) assert.equal(routeModule(path), "crm");
  for (const key of ["catalog", "sales", "finance", "projects", "people", "collaboration", "marketing", "inventory", "purchasing", "manufacturing", "commerce", "reporting"]) assert.equal(routeModule(`/${key}/records/uid`), key);
});

test("personal and administrator saves use separate versioned contracts", async () => {
  const calls: {path: string; init: RequestInit}[] = [];
  const api = new ErpSettingsApi(async (path, init) => { calls.push({ path, init }); return Response.json({ hidden_module_keys: [], version: 3 }); });
  await api.preferences(["reporting"], 2);
  await api.preflight(["catalog"], 7);
  await api.saveModules(["catalog"], 7, "request-uid");
  assert.deepEqual(calls.map(({path, init}) => ({path, method: init.method, body: JSON.parse(String(init.body))})), [
    {path: "/api/erp/v1/user-preferences/", method: "PUT", body: {hidden_module_keys: ["reporting"], expected_version: 2}},
    {path: "/api/erp/v1/modules/preflight/", method: "POST", body: {active_module_keys: ["catalog"], expected_version: 7}},
    {path: "/api/erp/v1/modules/", method: "PUT", body: {active_module_keys: ["catalog"], expected_version: 7, request_uid: "request-uid"}},
  ]);
  assert.ok(calls.every(call => call.init.signal instanceof AbortSignal));
});

test("settings conflicts preserve server error codes and never retry a mutation", async () => {
  let requests = 0;
  const api = new ErpSettingsApi(async () => { requests++; return Response.json({error: {code: "version_conflict", message: "Settings changed; refresh and review"}}, {status: 409}); });
  await assert.rejects(api.preferences([], 2), (error: unknown) => error instanceof ErpSettingsError && error.status === 409 && error.code === "version_conflict");
  assert.equal(requests, 1);
  await assert.rejects(api.request("/api/crm/v1/contacts/"), /outside/);
  assert.equal(requests, 1);
});

test("legacy workflow settings retain the shared policy version contract", async () => {
  const calls: {path: string; init: RequestInit}[] = [];
  const api = new ErpSettingsApi(async (path, init) => {
    calls.push({ path, init });
    return Response.json({ integrations: [], policy_version: 8, can_manage: true });
  });
  await api.integrations();
  await api.saveIntegration("crm.google-contacts", true, 8, "change-request");
  assert.deepEqual(calls.map(({ path, init }) => [path, init.method, init.body ? JSON.parse(String(init.body)) : null]), [
    ["/api/erp/v1/integrations/", "GET", null],
    ["/api/erp/v1/integrations/crm.google-contacts/", "PUT", { active: true, expected_version: 8, request_uid: "change-request" }],
  ]);
});

test("the connector switch uses a versioned and idempotent installation activation request", async () => {
  const calls: {path: string; init: RequestInit}[] = [];
  const api = new ErpSettingsApi(async (path, init) => {
    calls.push({ path, init });
    return Response.json({ can_manage: true, connectors: [] });
  });
  await api.connectors();
  await api.setConnectorEnabled("google-workspace", true, 3, "enable-request");
  await api.setConnectorEnabled("google-workspace", false, 4, "disable-request");
  assert.deepEqual(calls.map(({ path, init }) => [path, init.method, init.body ? JSON.parse(String(init.body)) : null]), [
    ["/api/erp/v1/connector-catalog/", "GET", null],
    ["/api/erp/v1/connector-catalog/google-workspace/activation/", "PUT", { enabled: true, expected_version: 3, request_uid: "enable-request" }],
    ["/api/erp/v1/connector-catalog/google-workspace/activation/", "PUT", { enabled: false, expected_version: 4, request_uid: "disable-request" }],
  ]);
});

test("connector discovery filters platform access for enabled surfaces", async () => {
  const site = "00000000-0000-4000-8000-000000000001";
  const mcp = "00000000-0000-4000-8000-000000000002";
  const agent = "00000000-0000-4000-8000-000000000003";
  const revision = "00000000-0000-4000-8000-000000000005";
  const entry = {
    key: "fixture", installation_uid: "installation", version: 1, enabled: true,
    site: { release_uid: site, revision_uid: revision, origin: "https://fixture.example" },
    mcp: { resource_release_uid: mcp },
    agent: { uid: agent },
    pending: null, approved: null,
  };
  const responses = new Map<string, unknown>([
    [`/api/v1/resource-releases/${mcp}/`, { uid: mcp, mcp_connection: { url: "https://tools.example/mcp", transport: "streamable-http" } }],
    [`/api/v1/agents/${agent}/`, { uid: agent, organization_environment_uid: "another-environment" }],
  ]);
  const read = async (path: string) => responses.has(path) ? Response.json(responses.get(path)) : new Response(null, { status: 403 });
  const settings = { can_manage: false, connectors: [entry] };
  assert.deepEqual((await authorizedConnectorCatalog(settings, read, "erp-environment", false)).connectors, [
    { ...entry, agent: null, mcp: { resource_release_uid: mcp, url: "https://tools.example/mcp" } },
  ]);
  const revoked = { ...settings, connectors: [{ ...entry, site: null }] };
  const toolsOnly = await authorizedConnectorCatalog(revoked, read, "erp-environment", false);
  assert.equal(toolsOnly.connectors[0].site, null);
  assert.equal(toolsOnly.connectors[0].mcp?.url, "https://tools.example/mcp");
  responses.delete(`/api/v1/resource-releases/${mcp}/`);
  assert.deepEqual((await authorizedConnectorCatalog(revoked, read, "erp-environment", false)).connectors, []);
});

test("the catalog distinguishes missing configuration from a connector without a site", async () => {
  const uid = "00000000-0000-4000-8000-000000000001";
  const site = { release_uid: uid, revision_uid: "00000000-0000-4000-8000-000000000002", origin: "https://fixture.example" };
  const metadata = { site_release_uid: uid, mcp_resource_release_uid: null, agent_uid: null };
  const entry = { installation_uid: "installation", version: 1, enabled: true, site: null,
    approved: null, pending: null, mcp: null, agent: null };
  const connectors = [
    { ...entry, key: "invalid", site: { ...site, origin: "https://fixture.example/untrusted" } },
    { ...entry, key: "missing", approved: metadata },
    { ...entry, key: "pending", pending: metadata },
    { ...entry, key: "headless" },
    { ...entry, key: "available", site, pending: metadata },
  ];
  const visible = async (can_manage: boolean) => (await authorizedConnectorCatalog(
    { can_manage, connectors }, async () => assert.fail("Unexpected platform read"), "environment", false,
  )).connectors;
  assert.deepEqual((await visible(true)).map(item => [item.key, item.site, item.configurationUnavailable]), [
    ["invalid", null, true], ["missing", null, true], ["pending", null, true],
    ["headless", null, undefined], ["available", site, undefined],
  ]);
  assert.deepEqual(await visible(false), [connectors[4]]);
});

test("an OFF connector retains its manager's switch state without exposing surfaces", async () => {
  const entry = {
    key: "fixture", installation_uid: "installation", version: 1, enabled: false,
    site: { release_uid: "00000000-0000-4000-8000-000000000001", revision_uid: "00000000-0000-4000-8000-000000000002", origin: "https://fixture.example" },
    mcp: { resource_release_uid: "00000000-0000-4000-8000-000000000003" },
    agent: { uid: "00000000-0000-4000-8000-000000000004" },
    pending: null, approved: null,
  };
  let reads = 0;
  const read = async () => { reads++; return new Response(null, { status: 403 }); };
  const settings = { can_manage: true, connectors: [entry] };
  assert.deepEqual((await authorizedConnectorCatalog(settings, read, "erp-environment", false)).connectors, [
    { ...entry, site: null, mcp: null, agent: null },
  ]);
  assert.equal(reads, 0);
});

test("local launcher registers Banking without using the legacy connector registry", async context => {
  const fixtures = ["existing", "banking"].map(key => ({
    key, label: key, registerApi: key === "banking",
    release: `${key}-api`, site: `${key}-site`, siteRevisionUid: `${key}-revision`, workflows: [],
    requiredModuleKeys: key === "banking" ? ["finance"] : [],
  }));
  const writes: {path: string; body: unknown}[] = [];
  context.mock.method(console, "log", () => {});
  context.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const path = new URL(input).pathname.replace("/api/erp/v1/", "");
    if (init.method === "PUT") {
      writes.push({ path, body: JSON.parse(String(init.body)) });
      return Response.json({});
    }
    if (path === "connector-catalog/") return Response.json({ connectors: [
      { key: "existing", version: 2, site: null, pending: { site_release_uid: "existing-site" }, approved: null },
    ] });
    throw new Error(`Unexpected fixture request ${path}`);
  });

  await registerLocalConnectors("http://127.0.0.1:38641", fixtures);
  assert.deepEqual(writes.map(item => item.path), [
    "connector-catalog/existing/deployment/",
    "connector-catalog/banking/deployment/",
  ]);
  assert.deepEqual(writes[0].body, { site_release_uid: "existing-site", site_revision_uid: "existing-revision", required_module_keys: [] });
  assert.deepEqual(writes[1].body, { site_release_uid: "banking-site", site_revision_uid: "banking-revision", required_module_keys: ["finance"], api_release_uid: "banking-api" });
});

test("catalog checks have a longer deadline and retain caller cancellation", async (t) => {
  const timeout = t.mock.method(AbortSignal, "timeout");
  const controller = new AbortController();
  let signal: AbortSignal | null | undefined;
  const api = new ErpSettingsApi(async (_path, init) => {
    signal = init.signal;
    return Response.json({});
  });

  await api.getPreferences();
  await api.modules();
  await api.preflight(["crm"], 1);
  await api.saveModules(["crm"], 1, "request-uid");
  await api.bootstrap(controller.signal);
  controller.abort();

  assert.deepEqual(timeout.mock.calls.map(call => call.arguments[0]), [30_000, 120_000, 120_000, 120_000, 120_000]);
  assert.equal(signal?.aborted, true);
});

test("connector catalog approvals address one resource without changing workflow policy", async () => {
  const calls: {path: string; init: RequestInit}[] = [];
  const api = new ErpSettingsApi(async (path, init) => {
    calls.push({ path, init });
    return Response.json({ can_manage: true, connectors: [] });
  });
  await api.connectors();
  await api.saveConnectorApproval("google-workspace", "agent", "agent-uid", 3);
  await api.saveConnectorApproval("google-workspace", "mcp", null, 4);
  assert.deepEqual(calls.map(({ path, init }) => [path, init.method, init.body ? JSON.parse(String(init.body)) : null]), [
    ["/api/erp/v1/connector-catalog/", "GET", null],
    ["/api/erp/v1/connector-catalog/google-workspace/approval/", "PUT", { surface: "agent", resource_uid: "agent-uid", expected_version: 3 }],
    ["/api/erp/v1/connector-catalog/google-workspace/approval/", "PUT", { surface: "mcp", resource_uid: null, expected_version: 4 }],
  ]);
});
