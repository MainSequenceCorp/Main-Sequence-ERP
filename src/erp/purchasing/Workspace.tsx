import {useMemo} from "react";
import {ApplicationPage} from "@dev-mainsequence/command-center-sdk/layout";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {PurchasingApi} from "./api";
import {Editor} from "./Editor";
export function PurchasingWorkspace({api,capabilities,inventoryEnabled,financeEnabled,path,navigate}:{api:PurchasingApi;capabilities:string[];inventoryEnabled:boolean;financeEnabled:boolean;path:string;navigate:(path:string)=>void}) {
 const info=useMemo(()=>({key:"orders",label:"Purchase orders",input_schema:{properties:{}},can_write:capabilities.includes("purchasing.write"),can_archive:false}),[capabilities]);
 const definition=useMemo(()=>api.definition(info),[api,info]);const uid=path.split("/")[3];
 return <ApplicationPage data-onboarding-anchor="purchase-orders" maxWidth="wide">{uid?<Editor key={uid} api={api} uid={uid} canWrite={info.can_write} capabilities={capabilities} inventoryEnabled={inventoryEnabled} financeEnabled={financeEnabled} navigate={navigate}/>:<ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/purchasing/orders/${intent.uid}`)}} primaryActions={[...(info.can_write?[{id:"create",label:"New purchase order",tone:"primary" as const,onSelect:()=>navigate("/purchasing/orders/new")}]:[]),{id:"help",label:"Help",onSelect:()=>navigate("/docs/purchasing/orders/")}]}/>}</ApplicationPage>;
}
