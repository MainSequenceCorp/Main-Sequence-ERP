import assert from "node:assert/strict";
import test from "node:test";
import type { CrmApi } from "../../../../src/erp/crm/api";
import type { ResourceBulkActionDefinition } from "@dev-mainsequence/command-center-sdk/resource";
import { withPrompterActions } from "../../../../src/erp/crm/records/prompter-actions.ts";

const base = "/extensions/solution-selling/prompters/";
const action: ResourceBulkActionDefinition = { id: "delete", label: "Delete prompters", endpoint: `${base}bulk-delete/`, method: "POST", selection_modes: ["explicit"], options: [], preflight_endpoint: `${base}bulk-delete/preflight/` };

test("preflight and execution preserve explicit selection and displayed versions across pages", async () => {
  const calls: any[] = [];
  const api = { request: async (request: any) => { calls.push(request); return request.path.endsWith("preflight/") ? { allowed: true, matched_count: 2 } : { deleted_count: 2 }; } } as unknown as CrmApi;
  const adapter = withPrompterActions(api, { list: async request => ({ items: [{ uid: `record-${request.pageIndex}`, version: request.pageIndex + 3, created_at: "", updated_at: "" }], pageInfo: { pageIndex: request.pageIndex, pageSize: 1, totalItems: 2, hasNextPage: request.pageIndex === 0 } }) });
  await adapter.list({ pageIndex: 0, pageSize: 1 });
  await adapter.list({ pageIndex: 1, pageSize: 1 });
  const controller = new AbortController();
  const input = { selection: { mode: "explicit" as const, uids: ["record-0", "record-1"] }, options: {}, signal: controller.signal };
  assert.equal((await adapter.preflightBulkAction!(action, input)).allowed, true);
  assert.deepEqual(await adapter.executeBulkAction!(action, input), { deleted_count: 2 });
  for (const call of calls) {
    assert.equal(call.signal, controller.signal);
    assert.deepEqual(call.body, { selection: input.selection, options: { expected_versions: { "record-0": 3, "record-1": 4 } } });
  }
});

test("missing displayed versions and all-matching selection never send a delete request", async () => {
  let requests = 0;
  const adapter = withPrompterActions({ request: async () => { requests++; } } as unknown as CrmApi, { list: async () => ({ items: [], pageInfo: { pageIndex: 0, pageSize: 25, totalItems: 0, hasNextPage: false } }) });
  await assert.rejects(adapter.executeBulkAction!(action, { selection: { mode: "explicit", uids: ["unseen"] }, options: {} }), /Refresh/);
  await assert.rejects(adapter.executeBulkAction!(action, { selection: { mode: "all_matching", query: { filters: {} } }, options: {} }), /specific prompters/);
  assert.equal(requests, 0);
});

test("blocked preflight and transport failure remain available to the SDK lifecycle", async () => {
  let failing = false;
  const adapter = withPrompterActions({ request: async () => {
    if (failing) throw new Error("Refresh and select again");
    return { allowed: false, matched_count: 0, blockers: ["Record changed"] };
  } } as unknown as CrmApi, { list: async () => ({ items: [{ uid: "record", version: 1, created_at: "", updated_at: "" }], pageInfo: { pageIndex: 0, pageSize: 25, totalItems: 1, hasNextPage: false } }) });
  await adapter.list({ pageIndex: 0, pageSize: 25 });
  const input = { selection: { mode: "explicit" as const, uids: ["record"] }, options: {} };
  assert.equal((await adapter.preflightBulkAction!(action, input)).allowed, false);
  failing = true;
  await assert.rejects(adapter.executeBulkAction!(action, input), /Refresh/);
});
