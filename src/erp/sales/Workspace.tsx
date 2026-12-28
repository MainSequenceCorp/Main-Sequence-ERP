import {useMemo} from "react";
import {ApplicationPage} from "@dev-mainsequence/command-center-sdk/layout";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {SalesApi} from "./api";
import {Editor} from "./Editor";
export function SalesWorkspace({api,capabilities,path,navigate}:{api:SalesApi;capabilities:string[];path:string;navigate:(path:string)=>void}) {
 const info=useMemo(()=>({key:"orders",label:"Quotations and orders",input_schema:{properties:{}},can_write:capabilities.includes("sales.write"),can_archive:false}),[capabilities]);
 const definition=useMemo(()=>api.definition(info),[api,info]);const uid=path.split("/")[3];
 return <ApplicationPage data-onboarding-anchor="sales-orders" maxWidth="wide">{uid?<Editor key={uid} api={api} uid={uid} canWrite={info.can_write} navigate={navigate}/>:<ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/sales/orders/${intent.uid}`)}} primaryActions={[...(info.can_write?[{id:"create",label:"New quotation",tone:"primary" as const,onSelect:()=>navigate("/sales/orders/new")}]:[]),{id:"help",label:"Help",onSelect:()=>navigate("/docs/sales/orders/")}]}/>}</ApplicationPage>;
}
