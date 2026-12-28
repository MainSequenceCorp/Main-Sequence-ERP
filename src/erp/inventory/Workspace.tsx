import {useMemo} from "react";
import {ApplicationPage} from "@dev-mainsequence/command-center-sdk/layout";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {InventoryApi} from "./api";
import {Editor} from "./Editor";
import {resources} from "./navigation";
export function InventoryWorkspace({api,capabilities,salesEnabled,financeEnabled,accountingEnabled,path,navigate}:{api:InventoryApi;capabilities:string[];salesEnabled:boolean;financeEnabled:boolean;accountingEnabled?:boolean;path:string;navigate:(path:string)=>void}) {
 const resource=resources.find(item=>item.key===path.split('/')[2])??resources[0],uid=path.split('/')[3];
 const definition=useMemo(()=>api.definition(resource),[api,resource]);
 const canCreate=resource.key==='movements'?capabilities.includes('inventory.write'):resource.key!=='balances'&&capabilities.includes('inventory.configure');
 return <ApplicationPage data-onboarding-anchor="inventory-records" maxWidth="wide">{uid?<Editor key={`${resource.key}:${uid}`} api={api} resource={resource.key} label={resource.label} uid={uid} capabilities={capabilities} salesEnabled={salesEnabled} financeEnabled={financeEnabled} accountingEnabled={accountingEnabled} navigate={navigate}/>:<ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/inventory/${resource.key}/${intent.uid}`)}} primaryActions={[...(canCreate?[{id:'create',label:resource.key==='movements'?'New movement':resource.key==='stock-items'?'New stock item':'New location',tone:'primary' as const,onSelect:()=>navigate(`/inventory/${resource.key}/new`)}]:[]),{id:'help',label:'Help',onSelect:()=>navigate(`/docs/inventory/${resource.key}/`)}]}/>}</ApplicationPage>;
}
