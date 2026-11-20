import { createHttpResourceAdapter,defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { createStaticCollectionAdapter } from "../collections";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
export const ROOT="/api/purchasing/v1";
export interface PurchasingRecord { uid: string; name: string; version: number; state: string; bill_uid:string|null; receipts:Receipt[]; operating_company_uid:string; supplier_name: string; company_name: string; currency_code: string; net_total: string; lines: PurchasingLine[]; [key: string]: unknown; }
export interface PurchasingLine { item_uid: string; description: string; quantity: string; unit_price: string; discount: string; uid?: string; net_total?: string; snapshot?: {item_name: string; unit_name: string; kind:string;stock_quantity:string;stock_unit_name:string}; }
export interface FieldSchema { title?: string; type?: string; format?: string; enum?: string[]; default?: unknown; anyOf?: FieldSchema[]; minLength?: number; maxLength?: number; minimum?: number; maximum?: number; }
export interface ResourceInfo { key: string; label: string; input_schema: { properties: Record<string,FieldSchema>; required?: string[]; }; can_write: boolean; can_archive: boolean;  }
export class ApiError extends Error { constructor(message: string,public status: number) { super(message); } }
export class PurchasingApi {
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
    const adapter=createStaticCollectionAdapter<PurchasingRecord,string,ResourceListResult<PurchasingRecord>>({ client: this,endpoints: { list: path,discovery: `${path}discovery/`,detail: uid => `${path}${uid}/` },normalizeList: response => response,serializeListQuery: request => ({ page_index: request.pageIndex,page_size: request.pageSize,search: request.search,...request.filters }) });
    return defineResourceApplication({ id: info.key,label: info.label,itemLabel: "record",getId: (item: PurchasingRecord) => item.uid,adapter,columns: [{ id: "name",header: "Name",importance: "primary",getValue: (item: PurchasingRecord) => item.name }],activation: { resolve: (item: PurchasingRecord) => ({ resource: info.key,uid: item.uid }) } });
  }
}

export interface Receipt {uid:string;line_uid:string;kind:string;state:string;movement_uid:string|null;reason:string;}
export interface FulfillmentState {all_received:boolean;items:{line_uid:string;received:boolean;state:string;receipt:Receipt|null}[];}
