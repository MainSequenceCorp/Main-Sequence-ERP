import { parseBulkActionPreflight, parseResourceDiscovery, type ResourceAdapter, type ResourceBulkActionExecutionInput } from "@dev-mainsequence/command-center-sdk/resource";
import type { CrmApi } from "../api";
import type { ModuleRecord } from "./types";

const base = "/extensions/solution-selling/prompters/";

/** SDK-owned selection/confirmation, with the versions the user actually saw. */
export function withPrompterActions<T extends ModuleRecord>(api: CrmApi, adapter: ResourceAdapter<T, string>): ResourceAdapter<T, string> {
  const versions = new Map<string, number>();
  function payload(input: ResourceBulkActionExecutionInput<string>) {
    if (input.selection.mode !== "explicit") throw new Error("Select specific prompters to delete.");
    const expected_versions = Object.fromEntries(input.selection.uids.map(uid => {
      const version = versions.get(uid);
      if (!Number.isInteger(version) || version! < 1) throw new Error("Refresh the list and select the prompters again.");
      return [uid, version];
    }));
    return { selection: input.selection, options: { ...input.options, expected_versions } };
  }
  return {
    ...adapter,
    list: async input => {
      const result = await adapter.list(input);
      for (const item of result.items) versions.set(item.uid, item.version);
      return result;
    },
    discover: async (query, options) => parseResourceDiscovery(await api.request({
      path: `${base}discovery/`, query: { search: query.search }, signal: options?.signal,
    })),
    preflightBulkAction: async (action, input) => {
      if (action.id !== "delete" || action.preflight_endpoint !== `${base}bulk-delete/preflight/`) throw new Error("Unsupported prompter action.");
      return parseBulkActionPreflight(await api.request({ method: "POST", path: action.preflight_endpoint, body: payload(input), signal: input.signal }));
    },
    executeBulkAction: async (action, input) => {
      if (action.id !== "delete" || action.endpoint !== `${base}bulk-delete/`) throw new Error("Unsupported prompter action.");
      return api.request({ method: "POST", path: action.endpoint, body: payload(input), signal: input.signal });
    },
  };
}
