import { defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { createStaticCollectionAdapter } from "../collections";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
export const ROOT="/api/people/v1";
export interface WorkforceRecord {uid:string;name:string;description:string;state:string;version:number;person_uid:string;operating_company_uid:string;company_name:string;department_uid:string|null;department_name:string;job_title:string;start_date:string|null;end_date:string|null;employee_uid:string;employee_name:string;employee_version:number;employee_state:string;calendar_days:number;created_by_uid:string;decision_at:string|null;decision_note:string;cancellation_reason:string;active_members:number;[key:string]:unknown;}
export interface DeliveryTask {uid:string;name:string;version:number;project_version:number;project_name:string;assignee_name:string;}
export interface Page<T> {items:T[];pageInfo:{pageIndex:number;pageSize:number;totalItems:number;hasNextPage:boolean;hasPreviousPage:boolean};}
export interface ResourceInfo {key:string;label:string;}
export class ApiError extends Error { constructor(message: string,public status: number) { super(message); } }
export class PeopleApi {
  contracts: string[] = [];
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
    const adapter=createStaticCollectionAdapter<WorkforceRecord,string,ResourceListResult<WorkforceRecord>>({ client: this,endpoints: { list: path,discovery: `${path}discovery/`,detail: uid => `${path}${uid}/` },normalizeList: response => response,serializeListQuery: request => ({ page_index: request.pageIndex,page_size: request.pageSize,search: request.search,...request.filters }) });
    return defineResourceApplication({
      id: info.key, label: info.label, itemLabel: "record", getId: (item: WorkforceRecord) => item.uid, adapter,
      columns: [
        { id: "name", header: "Name", importance: "primary", getValue: item => item.name },
        { id: "start-date", header: "Start date", getValue: item => item.start_date ?? "Unknown" },
      ],
      activation: { resolve: (item: WorkforceRecord) => ({ resource: info.key, uid: item.uid }) },
    });
  }
}
