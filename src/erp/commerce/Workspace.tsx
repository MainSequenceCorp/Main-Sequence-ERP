import './commerce.css';
import {useMemo} from 'react';
import {ApplicationPage} from '@dev-mainsequence/command-center-sdk/layout';
import {ResourceListPage} from '@dev-mainsequence/command-center-sdk/views';
import {CommerceApi} from './api';
import {resources} from './navigation';
import {Editor} from './Editor';
export function CommerceWorkspace({api,capabilities,financeEnabled,path,navigate}:{api:CommerceApi;capabilities:string[];financeEnabled:boolean;path:string;navigate:(path:string)=>void}){
 const resource=resources.find(r=>r.key===path.split('/')[2])??resources[0],uid=path.split('/')[3];
 const info=useMemo(()=>({...resource,input_schema:{properties:{}},can_write:resource.key!=='checkouts'&&capabilities.includes(resource.key==='grants'?'commerce.manage':'commerce.configure'),can_archive:false}),[resource,capabilities]);
 const definition=useMemo(()=>api.definition(info),[api,info]);
 return <ApplicationPage data-onboarding-anchor="commerce-records" className="commerce-page" maxWidth="wide">{uid?<Editor key={`${resource.key}:${uid}`} api={api} resource={resource.key} label={resource.label} uid={uid} capabilities={capabilities} financeEnabled={financeEnabled} navigate={navigate}/>:<ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/commerce/${resource.key}/${intent.uid}`)}} primaryActions={[...(info.can_write?[{id:'create',label:resource.create,tone:'primary' as const,onSelect:()=>navigate(`/commerce/${resource.key}/new`)}]:[]),{id:'help',label:'Help',onSelect:()=>navigate(`/docs/commerce/${resource.key}/`)}]}/>}</ApplicationPage>;
}
