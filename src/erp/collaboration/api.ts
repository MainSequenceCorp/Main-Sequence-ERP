import { createHttpResourceAdapter,defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { createStaticCollectionAdapter } from "../collections";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
export const ROOT="/api/collaboration/v1";
export interface Discussion {uid:string;name:string;description:string;scope:'shared'|'project';project_uid:string|null;project_name:string;state:'open'|'closed'|'archived';version:number;message_count:number;can_post:boolean;can_edit:boolean;can_manage:boolean;}
export interface Message {uid:string;discussion_uid:string;author_name:string;body:string;state:string;version:number;sequence:number;created_at:string;updated_at:string;can_edit:boolean;can_retract:boolean;can_history:boolean;retraction_reason:string;}
export interface Revision {uid:string;version:number;body:string;state:string;reason:string;actor_name:string;occurred_at:string;}
export interface Page<T> {items:T[];pageInfo:{pageIndex:number;pageSize:number;totalItems:number;hasNextPage:boolean;hasPreviousPage:boolean};}
export interface ResourceInfo {key:string;label:string;}
export class ApiError extends Error { constructor(message: string,public status: number) { super(message); } }
export class CollaborationApi {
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
  definition(info: ResourceInfo,projectUid?:string) {
    const path=`${ROOT}/${info.key}/`;
    const adapter=createStaticCollectionAdapter<Discussion,string,ResourceListResult<Discussion>>({ client: this,endpoints: { list: path,discovery: `${path}discovery/`,detail: uid => `${path}${uid}/` },normalizeList: response => response,serializeListQuery: request => ({ page_index: request.pageIndex,page_size: request.pageSize,search: request.search,...request.filters,project_uid:projectUid }) });
    return defineResourceApplication({ id: info.key,label: info.label,itemLabel: "record",getId: (item: Discussion) => item.uid,adapter,columns: [{ id: "name",header: "Name",importance: "primary",getValue: (item: Discussion) => item.name }],activation: { resolve: (item: Discussion) => ({ resource: info.key,uid: item.uid }) } });
  }
}
