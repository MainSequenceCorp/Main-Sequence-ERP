import {useMemo} from "react";
import {ApplicationPage} from "@dev-mainsequence/command-center-sdk/layout";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {PeopleApi} from "./api";
import {Editor} from "./Editor";
export const labels={employees:"Employees",departments:"Departments",absences:"Absence requests"};
export function PeopleWorkspace({api,capabilities,projectsEnabled,actorUid,path,navigate}:{api:PeopleApi;capabilities:string[];projectsEnabled:boolean;actorUid:string;path:string;navigate:(path:string)=>void}) {
 const segment=path.split("/")[2],resource=segment==='departments'||segment==='absences'?segment:'employees',uid=path.split("/")[3];
 const canWrite=capabilities.includes('people.write'),canManage=capabilities.includes('people.manage');
 const definition=useMemo(()=>api.definition({key:resource,label:labels[resource]}),[api,resource]);
 return <ApplicationPage data-onboarding-anchor="people-records" maxWidth="wide">{uid?<Editor key={`${resource}:${uid}`} api={api} resource={resource} uid={uid} canWrite={canWrite} canManage={canManage} projectsEnabled={projectsEnabled} actorUid={actorUid} navigate={navigate}/>:<ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/people/${resource}/${intent.uid}`)}} primaryActions={[...(canWrite?[{id:"create",label:resource==='employees'?'New employee':resource==='departments'?'New department':'New absence request',tone:'primary' as const,onSelect:()=>navigate(`/people/${resource}/new`)}]:[]),{id:'help',label:'Help',onSelect:()=>navigate(`/docs/people/${resource}/`)}]}/>}</ApplicationPage>;
}
