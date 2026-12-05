import { defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { createStaticCollectionAdapter } from "../collections";
import { recordDisplayName } from "../reference-display";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
import type { PartyDirectory } from "./directory-routes";
export const ROOT="/api/base/v1";
// The API and database use "organization" for the Business entity kind.
export const BUSINESS_ENTITY_KIND = "organization";
export interface BaseRecord { uid: string; name: string; display_name?: string; version: number; archived_at: string|null; alternate_names?: string[];[key: string]: unknown; }
export interface FieldSchema { title?: string; type?: string; format?: string; enum?: string[]; default?: unknown; anyOf?: FieldSchema[]; minLength?: number; maxLength?: number; minimum?: number; maximum?: number; }
export interface ResourceInfo { key: string; label: string; input_schema: { properties: Record<string,FieldSchema>; required?: string[]; }; can_write: boolean; can_archive: boolean; can_allocate: boolean; can_merge?: boolean; }
export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}
export class BaseApi {
  constructor(private transport: (path: string,init: RequestInit) => Promise<Response>) { }
  async request<T>({ path,query,body,method="GET",signal }: Omit<ResourceHttpRequest,"method">&{ method?: ResourceHttpRequest["method"]; }): Promise<T> {
    const parameters=new URLSearchParams();
    for(const [key,value] of Object.entries(query??{})) if(value!==undefined&&value!==null&&value!=="") parameters.set(key,String(value));
    const url=parameters.size? `${path}?${parameters}`:path;
    const response=await this.transport(url,{ method,signal: AbortSignal.any([...(signal? [signal]:[]),AbortSignal.timeout(30000)]),headers: body===undefined? undefined:{ "Content-Type": "application/json" },body: body===undefined? undefined:JSON.stringify(body) });
    const payload=await response.json();
    if(!response.ok) {
      const validation=Array.isArray(payload.detail)? payload.detail.map((item: { loc?: string[]; msg?: string ;}) => `${item.loc?.slice(1).join(".")}: ${item.msg}`).join("; "):undefined;
      throw new ApiError(
        payload.error?.message??validation??(typeof payload.detail==="string"? payload.detail:"Request failed"),
        response.status,
        payload.error?.code,
      );
    }
    return payload as T;
  }
  definition(info: ResourceInfo, directory?: PartyDirectory) {
    const path = `${ROOT}/${info.key}/`;
    const adapter = createStaticCollectionAdapter<BaseRecord, string, ResourceListResult<BaseRecord>>({
      client: this,
      endpoints: { list: path, discovery: `${path}discovery/`, detail: uid => `${path}${uid}/` },
      normalizeList: response => response,
      serializeListQuery: request => ({
        page_index: request.pageIndex, page_size: request.pageSize, search: request.search,
        ...request.filters, ...(directory && { kind: directory.kind }),
      }),
    });
    const label = directory?.label ?? info.label;
    const itemLabel = directory?.itemLabel ?? "record";
    const discover = adapter.discover;
    return defineResourceApplication({
      id: directory?.key ?? info.key,
      label,
      itemLabel,
      getId: (item: BaseRecord) => item.uid,
      adapter: directory && discover ? {
        ...adapter,
        async discover(...args: Parameters<typeof discover>) {
          const result = await discover(...args);
          const { list } = result;
          const search = list.controls.search;
          return {
            ...result,
            resource: { ...result.resource, label, item_label: itemLabel },
            list: search && directory.kind === "person" ? {
              ...list,
              controls: { ...list.controls, search: { ...search, placeholder: "Search by name or full email" } },
            } : list,
          };
        },
      } : adapter,
      columns: [{ id: "name", header: "Name", importance: "primary", getValue: item => recordDisplayName(item) ?? "Unnamed record" }],
      activation: { resolve: item => ({ resource: info.key, uid: item.uid }) },
    });
  }
}
