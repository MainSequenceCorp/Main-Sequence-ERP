import { createHttpResourceAdapter,defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { createStaticCollectionAdapter } from "../collections";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
export const ROOT="/api/projects/v1";
export interface DeliveryRecord {uid:string;name:string;description:string;state:string;version:number;customer_uid:string;customer_name:string;operating_company_uid:string;company_name:string;start_date:string|null;due_date:string|null;project_uid:string;project_name:string;project_version:number;project_state:string;assignee_party_uid:string|null;assignee_name:string;estimate_minutes:number;recorded_minutes:number;task_counts:Record<string,number>;source_order_uid:string|null;source_order_name:string|null;invoice_uid:string|null;invoice_name:string|null;[key:string]:unknown;}
export interface TimeEntry {uid:string;work_date:string;minutes:number;description:string;state:string;version:number;created_by_uid:string;void_reason:string;}
export interface Page<T> {items:T[];pageInfo:{pageIndex:number;pageSize:number;totalItems:number;hasNextPage:boolean;hasPreviousPage:boolean};}
export interface ResourceInfo {key:string;label:string;}
export interface SourceOrder {uid:string;name:string;version:number;customer_name:string;net_total:string;currency_code:string;}
export class ApiError extends Error { constructor(message: string,public status: number) { super(message); } }
export class ProjectsApi {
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
    const adapter=createStaticCollectionAdapter<DeliveryRecord,string,ResourceListResult<DeliveryRecord>>({ client: this,endpoints: { list: path,discovery: `${path}discovery/`,detail: uid => `${path}${uid}/` },normalizeList: response => response,serializeListQuery: request => ({ page_index: request.pageIndex,page_size: request.pageSize,search: request.search,...request.filters }) });
    return defineResourceApplication({ id: info.key,label: info.label,itemLabel: "record",getId: (item: DeliveryRecord) => item.uid,adapter,columns: [{ id: "name",header: "Name",importance: "primary",getValue: (item: DeliveryRecord) => item.name }],activation: { resolve: (item: DeliveryRecord) => ({ resource: info.key,uid: item.uid }) } });
  }
}
