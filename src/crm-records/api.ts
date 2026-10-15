import { defineResourceApplication, type ResourceAdapter, type ResourceApplicationDefinition, type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { API_ROOT, EXTENSIONS_API_ROOT, type CrmApi } from "../api";
import type { ModuleRecord, ModuleResource, ResourceRecordMap } from "./types";
import { withPrompterActions } from "./prompter-actions";

export function modulePath(resource: ModuleResource): string {
  return resource === "interactions"
    ? `${API_ROOT}/interactions/`
    : `${EXTENSIONS_API_ROOT}/solution-selling/${resource}/`;
}

export function recordPath(resource: ModuleResource, uid: string): string {
  return `${modulePath(resource)}${encodeURIComponent(uid)}/`;
}

export async function listModuleRecords<K extends ModuleResource>(
  api: CrmApi,
  resource: K,
  input: { pageIndex: number; pageSize: number; search?: string; signal?: AbortSignal },
): Promise<ResourceListResult<ResourceRecordMap[K]>> {
  const result = await api.request<ResourceListResult<ResourceRecordMap[K]>>({
    path: modulePath(resource),
    query: { page_index: input.pageIndex, page_size: input.pageSize, search: input.search?.trim() },
    signal: input.signal,
  });
  if (!result || !Array.isArray(result.items) || !result.pageInfo || !Number.isInteger(result.pageInfo.totalItems)) {
    throw new Error("The CRM returned an invalid collection response.");
  }
  return result;
}

export function createModuleDefinition<T extends ModuleRecord>(
  api: CrmApi,
  resource: ModuleResource,
  label: string,
  itemLabel: string,
  columns: ResourceApplicationDefinition<T, string>["columns"],
): ResourceApplicationDefinition<T, string> {
  const adapter: ResourceAdapter<T, string> = {
    list: request => listModuleRecords(api, resource, request) as unknown as Promise<ResourceListResult<T>>,
    get: (uid, options) => api.request<T>({ path: recordPath(resource, uid), signal: options?.signal }),
  };
  return defineResourceApplication<T, string>({
    id: resource,
    label,
    itemLabel,
    getId: item => item.uid,
    adapter: resource === "prompters" ? withPrompterActions(api, adapter) : adapter,
    activation: { resolve: item => ({ resource, uid: item.uid }) },
    columns,
  });
}

export async function createModuleRecord<T>(api: CrmApi, resource: ModuleResource, fields: Record<string, unknown>): Promise<T> {
  return api.request<T>({ method: "POST", path: modulePath(resource), body: fields });
}

export async function updateModuleRecord<T>(api: CrmApi, resource: ModuleResource, uid: string, version: number, changes: Record<string, unknown>): Promise<T> {
  return api.request<T>({ method: "PATCH", path: recordPath(resource, uid), body: { expected_version: version, changes } });
}
