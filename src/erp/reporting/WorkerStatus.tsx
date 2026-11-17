import {useEffect,useState} from 'react';
import {ApplicationCard,ApplicationPageStack} from '@dev-mainsequence/command-center-sdk/layout';
import {ReportingApi,ROOT} from './api';
export function WorkerStatus({api}:{api:ReportingApi}){
 const [status,setStatus]=useState<{supported:boolean;available:boolean;last_tick_at:string|null}|null>(null),[error,setError]=useState('');
 useEffect(()=>{const controller=new AbortController();const check=()=>void api.request<{supported:boolean;available:boolean;last_tick_at:string|null}>({path:ROOT+'/worker/status/',signal:controller.signal}).then(value=>{if(!controller.signal.aborted){setStatus(value);setError('');}}).catch(cause=>{if(!controller.signal.aborted)setError(cause.message);});check();const timer=setInterval(check,5000);return()=>{controller.abort();clearInterval(timer);};},[api]);
 return <ApplicationCard header={<h2>Automatic refresh</h2>}><ApplicationPageStack>{error?<p role="alert">Worker status unavailable: {error}</p>:!status?<p role="status">Checking refresh worker…</p>:<><p role="status">{status.available?'Local refresh worker is running.':status.supported?'Local refresh worker is not currently available. Scheduled reports will wait until it is running.':'Automatic refresh has not been connected to this deployment.'}</p>{status.last_tick_at&&<p>Last check: {new Date(status.last_tick_at).toLocaleString()}</p>}<p>Schedules refresh your private reports. A failed run needs review and an explicit retry; pausing a schedule stops future runs.</p></>}</ApplicationPageStack></ApplicationCard>;
}
