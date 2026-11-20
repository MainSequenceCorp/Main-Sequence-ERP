import { createHttpResourceAdapter,defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { createStaticCollectionAdapter } from "../collections";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
export const ROOT="/api/reporting/v1";
export interface ReportingRecord {uid:string;name:string;state:string;version:number;kind:string;search:string;definition_uid:string;definition_name:string;interval_minutes:number;next_run_at:string|null;last_run_uid:string|null;last_error:string;progress:number;step_count:number;error:string;lease_until:string|null;recoverable:boolean;created_at:string;finished_at:string|null;config:{kind:string;search:string;version:number};steps:{uid:string;position:number;source:string;state:string;attempts:number;captured_at:string|null;error:string}[];[key:string]:unknown;}
export interface SourceRow {uid:string;source:string;source_uid:string;name:string;state:string;version:number;net_total:string;currency_code:string;}
export const sourcePaths:Record<string,string>={sales:'/sales/orders',finance:'/finance/invoices',projects:'/projects/projects',inventory:'/inventory/movements',purchasing:'/purchasing/orders',manufacturing:'/manufacturing/orders'};
export const sourceLabels:Record<string,string>={sales:'Sales',finance:'Finance',projects:'Projects and services',inventory:'Inventory',purchasing:'Purchasing',manufacturing:'Manufacturing'};
export interface FieldSchema { title?: string; type?: string; format?: string; enum?: string[]; default?: unknown; anyOf?: FieldSchema[]; minLength?: number; maxLength?: number; minimum?: number; maximum?: number; }
export interface ResourceInfo { key: string; label: string; input_schema: { properties: Record<string,FieldSchema>; required?: string[]; }; can_write: boolean; can_archive: boolean;  }
export class ApiError extends Error { constructor(message: string,public status: number) { super(message); } }
export class ReportingApi {
  constructor(private transport: (path: string,init: RequestInit) => Promise<Response>) { }
  async request<T>({ path,query,body,method="GET",signal }: Omit<ResourceHttpRequest,"method">&{ method?: ResourceHttpRequest["method"]; }): Promise<T> {
    const parameters=new URLSearchParams();
    for(const [key,value] of Object.entries(query??{})) if(value!==undefined&&value!==null&&value!=="") parameters.set(key,String(value));
    const url=parameters.size? `${path}?${parameters}`:path;
    const response=await this.transport(url,{ method,signal: AbortSignal.any([...(signal? [signal]:[]),AbortSignal.timeout(30000)]),headers: body===undefined? undefined:{ "Content-Type": "application/json" },body: body===undefined? undefined:JSON.stringify(body) });
    const payload=await response.json();
    if(!response.ok) {
      const validation=Array.isArray(payload.detail)? payload.detail.map((item: { loc?: string[]; msg?: string ;}) => `${item.loc?.slice(1).join(".")}: ${item.msg}`).join("; "):undefined;
      throw new ApiError(payload.error?.message??validation??(typeof payload.detail==="string"? payload.detail:"Request failed"),response.status);
    }
    return payload as T;
  }
  definition(info: ResourceInfo) {
    const path=`${ROOT}/${info.key}/`;
    const adapter=createStaticCollectionAdapter<ReportingRecord,string,ResourceListResult<ReportingRecord>>({ client: this,endpoints: { list: path,discovery: `${path}discovery/`,detail: uid => `${path}${uid}/` },normalizeList: response => response,serializeListQuery: request => ({ page_index: request.pageIndex,page_size: request.pageSize,search: request.search,...request.filters }) });
    return defineResourceApplication({ id: info.key,label: info.label,itemLabel: "record",getId: (item: ReportingRecord) => item.uid,adapter,columns: [{ id: "name",header: "Name",importance: "primary",getValue: (item: ReportingRecord) => item.name }],activation: { resolve: (item: ReportingRecord) => ({ resource: info.key,uid: item.uid }) } });
  }
}
