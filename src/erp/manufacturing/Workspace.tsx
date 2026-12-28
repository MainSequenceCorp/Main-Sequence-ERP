import {useMemo} from "react";
import {ApplicationPage} from "@dev-mainsequence/command-center-sdk/layout";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {ManufacturingApi} from "./api";
import {Editor} from "./Editor";
import {resources} from "./navigation";
export function ManufacturingWorkspace({api,capabilities,financeEnabled,path,navigate}:{api:ManufacturingApi;capabilities:string[];financeEnabled:boolean;path:string;navigate:(path:string)=>void}) {
 const resource=resources.find(r=>r.key===path.split('/')[2])??resources[0],uid=path.split('/')[3];
 const info=useMemo(()=>({...resource,input_schema:{properties:{}},can_write:capabilities.includes(resource.key==='boms'?'manufacturing.configure':'manufacturing.write'),can_archive:false}),[resource,capabilities]);
 const definition=useMemo(()=>api.definition(info),[api,info]);
 return <ApplicationPage data-onboarding-anchor="manufacturing-records" maxWidth="wide">{uid?<Editor key={`${resource.key}:${uid}`} api={api} resource={resource.key} label={resource.label} uid={uid} capabilities={capabilities} financeEnabled={financeEnabled} navigate={navigate}/>:<ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/manufacturing/${resource.key}/${intent.uid}`)}} primaryActions={[...(info.can_write?[{id:'create',label:resource.key==='boms'?'New bill of materials':'New production order',tone:'primary' as const,onSelect:()=>navigate(`/manufacturing/${resource.key}/new`)}]:[]),{id:'help',label:'Help',onSelect:()=>navigate(`/docs/manufacturing/${resource.key}/`)}]}/>}</ApplicationPage>;
}
