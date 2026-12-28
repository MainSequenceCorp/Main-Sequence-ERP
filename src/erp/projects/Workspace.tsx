import {useMemo} from "react";
import {ApplicationPage} from "@dev-mainsequence/command-center-sdk/layout";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {ProjectsApi} from "./api";
import {Editor} from "./Editor";
export function ProjectsWorkspace({api,capabilities,salesEnabled,financeEnabled,path,navigate}:{api:ProjectsApi;capabilities:string[];salesEnabled:boolean;financeEnabled:boolean;path:string;navigate:(path:string)=>void}) {
 const resource=path.split("/")[2]==="tasks"?"tasks":"projects",uid=path.split("/")[3];
 const canWrite=capabilities.includes("projects.write"),canManage=capabilities.includes("projects.manage");
 const definition=useMemo(()=>api.definition({key:resource,label:resource==="projects"?"Projects":"Delivery tasks"}),[api,resource]);
 return <ApplicationPage data-onboarding-anchor="project-records" maxWidth="wide">{uid?<Editor key={`${resource}:${uid}`} api={api} resource={resource} uid={uid} canWrite={canWrite} canManage={canManage} financeEnabled={financeEnabled} navigate={navigate}/>:<ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/projects/${resource}/${intent.uid}`)}} primaryActions={[...(canWrite?[{id:"create",label:resource==="projects"?"New project":"New delivery task",tone:"primary" as const,onSelect:()=>navigate(`/projects/${resource}/new`)}]:[]),...(canManage&&salesEnabled&&resource==="projects"?[{id:"from-sales",label:"Create from service order",onSelect:()=>navigate("/projects/projects/from-sales")}]:[]),{id:"help",label:"Help",onSelect:()=>navigate(`/docs/projects/${resource}/`)}]}/>}</ApplicationPage>;
}
