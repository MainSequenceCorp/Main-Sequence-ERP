import {useMemo} from "react";
import {ApplicationCard,ApplicationPage,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {Button} from "@dev-mainsequence/command-center-sdk/controls";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {FormField} from "../FormField";
import {CollaborationApi} from "./api";
import {Reference} from "./Reference";
import {Editor} from "./Editor";
export function CollaborationWorkspace({api,capabilities,projectsEnabled,path,navigate}:{api:CollaborationApi;capabilities:string[];projectsEnabled:boolean;path:string;navigate:(path:string)=>void}) {
 const scope=path.split('/')[2]==='projects'?'projects':'shared',uid=path.split('/')[3];
 const projectUid=new URLSearchParams(window.location.search).get('project')??'';
 const query=scope==='projects'&&projectUid?`?project=${encodeURIComponent(projectUid)}`:'';
 const label=scope==='shared'?'Shared discussions':'Project discussions';
 const definition=useMemo(()=>api.definition({key:'discussions',label},scope==='projects'?projectUid:undefined),[api,scope,projectUid,label]);
 return <ApplicationPage data-onboarding-anchor="discussion-records" maxWidth="wide">{uid?<Editor key={`${scope}:${uid}`} api={api} uid={uid} scope={scope} projectUid={projectUid} canWrite={capabilities.includes('collaboration.write')} navigate={navigate}/>:<ApplicationPageStack>
 {scope==='projects'&&<ApplicationCard header={<h1>Project discussions</h1>}><ApplicationPageStack>
  {projectsEnabled?<FormField label="Project" help="Choose the project whose discussions you want to browse or add to.">
   <Reference api={api} resource="projects" label="Project" value={projectUid} onChange={value=>navigate(`/collaboration/projects?project=${encodeURIComponent(value)}`)}/>
  </FormField>:<p>Project discussions are unavailable. Shared discussions remain available.</p>}
  <Button onClick={()=>navigate('/docs/collaboration/projects/')}>Help</Button>
 </ApplicationPageStack></ApplicationCard>}
 {(scope==='shared'||projectsEnabled&&projectUid)&&<ResourceListPage key={`${scope}:${projectUid}`} definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/collaboration/${scope}/${intent.uid}${query}`)}} primaryActions={[...(capabilities.includes('collaboration.write')?[{id:'create',label:'New discussion',tone:'primary' as const,onSelect:()=>navigate(`/collaboration/${scope}/new${query}`)}]:[]),...(scope==='shared'?[{id:'help',label:'Help',onSelect:()=>navigate('/docs/collaboration/shared/')}]:[])]}/>}
 </ApplicationPageStack>}</ApplicationPage>;
}
