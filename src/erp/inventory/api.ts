import { createHttpResourceAdapter,defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { createStaticCollectionAdapter } from "../collections";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
export const ROOT="/api/inventory/v1";
export interface InventoryRecord {uid:string;name:string;version:number;state:string;code:string;usage:string;operating_company_uid:string;item_uid:string;stock_item_uid:string;source_uid:string;destination_uid:string;quantity:string;reason:string;unit_cost:string;increment:string;archived_at:string|null;net_value:string;reversal_uid:string|null;reverses_uid:string|null;finance_posted:boolean;sales_order_uid:string|null;manufacturing_order_uid:string|null;snapshot:Record<string,string|number>;entries:StockEntry[];on_hand:string;reserved:string;available:string;location_name:string;unit_name:string;standard_cost_estimate:string;}
export interface StockEntry {uid:string;location_uid:string;quantity_ticks:number;quantity:string;value:string;occurred_at:string;}
export interface Order {uid:string;name:string;version:number;state:string;operating_company_uid:string;lines:{uid:string;item_uid:string;description:string;quantity:string;snapshot:{item_name:string;kind:string}}[];}
export interface Page<T> {items:T[];pageInfo:{pageIndex:number;pageSize:number;totalItems:number;hasNextPage:boolean;hasPreviousPage:boolean};}
export interface ResourceInfo {key:string;label:string;}
export class ApiError extends Error { constructor(message: string,public status: number) { super(message); } }
export class InventoryApi {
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
    const adapter=createStaticCollectionAdapter<InventoryRecord,string,ResourceListResult<InventoryRecord>>({ client: this,endpoints: { list: path,discovery: `${path}discovery/`,detail: uid => `${path}${uid}/` },normalizeList: response => response,serializeListQuery: request => ({ page_index: request.pageIndex,page_size: request.pageSize,search: request.search,...request.filters }) });
    return defineResourceApplication({ id: info.key,label: info.label,itemLabel: "record",getId: (item: InventoryRecord) => item.uid,adapter,columns: [{ id: "name",header: "Name",importance: "primary",getValue: (item: InventoryRecord) => item.name }],activation: { resolve: (item: InventoryRecord) => ({ resource: info.key,uid: item.uid }) } });
  }
}
