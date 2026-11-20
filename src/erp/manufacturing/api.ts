import { createHttpResourceAdapter,defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { createStaticCollectionAdapter } from "../collections";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
export const ROOT="/api/manufacturing/v1";
export interface ProductSnapshot {item_uid:string;item_name:string;unit_name:string;quantity?:string;stock_item_uid?:string;}
export interface Component {item_uid:string;quantity:string;snapshot?:ProductSnapshot;}
export interface WorkStep {uid:string;version:number;name:string;state:string;minutes:number;evidence:string;}
export interface ManufacturingRecord {uid:string;name:string;version:number;state:string;item_uid:string;quantity:string;operations:string[];components:Component[];steps:WorkStep[];movement_uids:string[];finance_posted:boolean;snapshot:ProductSnapshot & {output:ProductSnapshot;components:ProductSnapshot[];bom_name:string;company_name:string;source_name:string;destination_name:string;production_location_name:string;};[key:string]:unknown;}
export interface FieldSchema { title?: string; type?: string; format?: string; enum?: string[]; default?: unknown; anyOf?: FieldSchema[]; minLength?: number; maxLength?: number; minimum?: number; maximum?: number; }
export interface ResourceInfo { key: string; label: string; input_schema: { properties: Record<string,FieldSchema>; required?: string[]; }; can_write: boolean; can_archive: boolean;  }
export class ApiError extends Error { constructor(message: string,public status: number) { super(message); } }
export class ManufacturingApi {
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
    const adapter=createStaticCollectionAdapter<ManufacturingRecord,string,ResourceListResult<ManufacturingRecord>>({ client: this,endpoints: { list: path,discovery: `${path}discovery/`,detail: uid => `${path}${uid}/` },normalizeList: response => response,serializeListQuery: request => ({ page_index: request.pageIndex,page_size: request.pageSize,search: request.search,...request.filters }) });
    return defineResourceApplication({ id: info.key,label: info.label,itemLabel: "record",getId: (item: ManufacturingRecord) => item.uid,adapter,columns: [{ id: "name",header: "Name",importance: "primary",getValue: (item: ManufacturingRecord) => item.name }],activation: { resolve: (item: ManufacturingRecord) => ({ resource: info.key,uid: item.uid }) } });
  }
}

