import { createHttpResourceAdapter,defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { createStaticCollectionAdapter } from "../collections";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
export const ROOT="/api/marketing/v1";
export interface MarketingRecord {uid:string;name:string;version:number;state:string;party_uid:string;email:string;evidence:string;subject:string;body:string;sender_email:string;source_label:string;mode:string;results:Record<string,number>;simulated_engagement:Record<string,number>;recipient_count:number;mailing_uid:string;mailing_name:string;mailing_version:number;mailing_state:string;reason:string;payload:Record<string,string>;captured_at:string|null;crm_task_uid:string|null;events:DeliveryEvent[];}
export interface DeliveryEvent {uid:string;kind:string;evidence:string;mode:string;occurred_at:string;}
export interface Page<T> {items:T[];pageInfo:{pageIndex:number;pageSize:number;totalItems:number;hasNextPage:boolean;hasPreviousPage:boolean};}
export interface ResourceInfo {key:string;label:string;}
export class ApiError extends Error { constructor(message: string,public status: number) { super(message); } }
export class MarketingApi {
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
    const adapter=createStaticCollectionAdapter<MarketingRecord,string,ResourceListResult<MarketingRecord>>({ client: this,endpoints: { list: path,discovery: `${path}discovery/`,detail: uid => `${path}${uid}/` },normalizeList: response => response,serializeListQuery: request => ({ page_index: request.pageIndex,page_size: request.pageSize,search: request.search,...request.filters }) });
    return defineResourceApplication({ id: info.key,label: info.label,itemLabel: "record",getId: (item: MarketingRecord) => item.uid,adapter,columns: [{ id: "name",header: "Name",importance: "primary",getValue: (item: MarketingRecord) => item.name }],activation: { resolve: (item: MarketingRecord) => ({ resource: info.key,uid: item.uid }) } });
  }
  recipients(uid:string) {
    const adapter=createHttpResourceAdapter<MarketingRecord,string,ResourceListResult<MarketingRecord>>({client:this,endpoints:{list:`${ROOT}/mailings/${uid}/recipients/`,detail:id=>`${ROOT}/recipients/${id}/`},normalizeList:response=>response,serializeListQuery:request=>({page_index:request.pageIndex,page_size:request.pageSize,search:request.search})});
    return defineResourceApplication({id:'recipients',label:'Audience and results',itemLabel:'recipient',getId:(item:MarketingRecord)=>item.uid,adapter,columns:[{id:'name',header:'Subscriber',importance:'primary',getValue:(item:MarketingRecord)=>item.name},{id:'email',header:'Email',getValue:(item:MarketingRecord)=>item.email},{id:'state',header:'Local result',getValue:(item:MarketingRecord)=>item.state}],activation:{resolve:(item:MarketingRecord)=>({resource:'recipients',uid:item.uid})}});
  }

}
