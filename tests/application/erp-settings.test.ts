import assert from "node:assert/strict";
import test from "node:test";
import { ErpSettingsApi, ErpSettingsError, isOptionalModule, moduleAccess, routeModule, visibleModule, type ErpBootstrap } from "../../src/app/erp-settings-api.ts";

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
  for (const path of ["/directory/parties", "/directory/settings", "/user-preferences", "/module-settings", "/docs/settings/modules/"]) assert.equal(routeModule(path), null);
});

test("legacy CRM entry points remain owned by CRM and other module prefixes resolve", () => {
  for (const path of ["/", "/contacts/uid", "/companies", "/deals", "/settings", "/notes/uid", "/solution-selling/leads", "/campaigns", "/google-workspace/contacts", "/data-transfer", "/emails", "/prompts"]) assert.equal(routeModule(path), "crm");
  for (const path of ["/assistant", "/assistant/providers"]) assert.equal(routeModule(path), null);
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
