import {useMemo} from "react";
import {ApplicationPage} from "@dev-mainsequence/command-center-sdk/layout";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {FinanceApi} from "./api";
import {Editor} from "./Editor";
export function FinanceWorkspace({api,capabilities,salesEnabled,path,navigate}:{api:FinanceApi;capabilities:string[];salesEnabled:boolean;path:string;navigate:(path:string)=>void}) {
 const resource=path.split("/")[2]==="payments"?"payments":"invoices",uid=path.split("/")[3];
 const canWrite=capabilities.includes("finance.write"),canPost=capabilities.includes("finance.post");
 const definition=useMemo(()=>api.definition({key:resource,label:resource==="invoices"?"Invoices and bills":"Payments"}),[api,resource]);
 return <ApplicationPage maxWidth="wide">{uid?<Editor key={`${resource}:${uid}`} api={api} resource={resource} uid={uid} canWrite={canWrite} canPost={canPost} navigate={navigate}/>:<ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/finance/${resource}/${intent.uid}`)}} primaryActions={[...(canWrite?[{id:"create",label:resource==="invoices"?"New invoice or bill":"Record payment",tone:"primary" as const,onSelect:()=>navigate(`/finance/${resource}/new`)}]:[]),...(canWrite&&salesEnabled&&resource==="invoices"?[{id:"from-sales",label:"Invoice Sales order",onSelect:()=>navigate("/finance/invoices/from-sales")}]:[]),{id:"help",label:"Help",onSelect:()=>navigate(`/docs/finance/${resource}/`)}]}/>}</ApplicationPage>;
}
