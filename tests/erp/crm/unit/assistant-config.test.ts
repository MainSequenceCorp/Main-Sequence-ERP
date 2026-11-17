import assert from "node:assert/strict";
import test from "node:test";
import { assistantConfiguration } from "../../../../src/erp/crm/assistant/assistant-config.ts";
import type { Bootstrap } from "../../../../src/erp/crm/models.ts";

const agent_uid = "11111111-1111-4111-8111-111111111111";
const environment_uid = "22222222-2222-4222-8222-222222222222";

function bootstrap(assistant?: Bootstrap["assistant"]): Bootstrap {
  return { assistant } as Bootstrap;
}

test("assistant remains hidden until bootstrap explicitly enables it with valid identifiers", () => {
  assert.equal(assistantConfiguration(bootstrap()), null);
  assert.equal(assistantConfiguration(bootstrap({ enabled: false, runtime: null, agent_uid: null, environment_uid: null, display_name: null })), null);
  assert.equal(assistantConfiguration(bootstrap({ enabled: true, runtime: { mode: "platform" }, agent_uid: null, environment_uid, display_name: "CRM assistant" } as unknown as Bootstrap["assistant"])), null);
  assert.equal(assistantConfiguration(bootstrap({ enabled: true, runtime: { mode: "platform" }, agent_uid: "invalid", environment_uid, display_name: "CRM assistant" })), null);
});

test("assistant identifiers and display name come only from bootstrap", () => {
  assert.deepEqual(assistantConfiguration(bootstrap({ enabled: true, runtime: { mode: "platform" }, agent_uid, environment_uid, display_name: "Sales assistant" })), {
    mode: "platform",
    agentUid: agent_uid,
    environmentUid: environment_uid,
    displayName: "Sales assistant",
  });
});

test("local Tau needs the exact local transport and no platform identifiers", () => {
  assert.deepEqual(assistantConfiguration(bootstrap({ enabled: true, runtime: { mode: "local", base_path: "/tau" }, agent_uid: null, environment_uid: null, display_name: "CRM assistant" })), {
    mode: "local", basePath: "/tau", displayName: "CRM assistant",
  });
  assert.equal(assistantConfiguration(bootstrap({ enabled: true, runtime: { mode: "local", base_path: "/tau" }, agent_uid, environment_uid: null, display_name: "CRM assistant" } as unknown as Bootstrap["assistant"])), null);
});
