import './marketing.css';
import {useMemo} from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPage,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {MarketingApi} from "./api";
import {Editor} from "./Editor";
import {RecipientEditor} from "./RecipientEditor";
import { ExperimentsPage } from "./experiments/ExperimentsPage";
import type { Experiments } from "./experiments/model";

type Props = {
  api: MarketingApi;
  capabilities: string[];
  crmEnabled: boolean;
  captureAvailable: boolean;
  path: string;
  navigate: (path: string) => void;
  experiments?: Experiments;
};

export function MarketingWorkspace(props: Props) {
  const { experiments, capabilities, navigate, path } = props;
  const [, , section, uid] = path.split("/");
  if (section !== "experiments") return <MailingWorkspace {...props} />;
  if (!experiments || !capabilities.includes("marketing.read")) {
    return <ApplicationPage maxWidth="content"><ApplicationCard>
      <h1>Experiments unavailable</h1>
      <p>Experiment reports are unavailable for this connection or account.</p>
      <Button onClick={() => navigate("/marketing/mailings")}>Back to Marketing</Button>
    </ApplicationCard></ApplicationPage>;
  }
  return <ExperimentsPage key={path} api={experiments} navigate={navigate} uid={uid}
    canWrite={capabilities.includes("marketing.write")} canManage={capabilities.includes("marketing.manage")} />;
}

function MailingWorkspace({api,capabilities,crmEnabled,captureAvailable,path,navigate}: Props) {
 const segment=path.split('/')[2],resource=segment==='subscribers'?'subscribers':'mailings',uid=path.split('/')[3];
 const definition=useMemo(()=>api.definition({key:resource,label:resource==='mailings'?'Mailings':'Subscribers'}),[api,resource]);
 const canWrite=capabilities.includes('marketing.write'),canManage=capabilities.includes('marketing.manage');
 return <ApplicationPage data-onboarding-anchor="marketing-records" maxWidth="wide"><ApplicationPageStack><ApplicationCard data-onboarding-anchor="mailing-preview"><p>Local capture mode: messages stay here. No email is sent. Engagement outcomes are simulations.</p></ApplicationCard>{segment==='recipients'&&uid?<RecipientEditor key={uid} api={api} uid={uid} canWrite={canWrite} canManage={canManage} crmEnabled={crmEnabled} captureAvailable={captureAvailable} navigate={navigate}/>:uid?<Editor key={`${resource}:${uid}`} api={api} resource={resource} uid={uid} canWrite={canWrite} canManage={canManage} captureAvailable={captureAvailable} navigate={navigate}/>:<ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/marketing/${resource}/${intent.uid}`)}} primaryActions={[...(canWrite?[{id:'create',label:resource==='mailings'?'New mailing':'New subscriber',tone:'primary' as const,onSelect:()=>navigate(`/marketing/${resource}/new`)}]:[]),{id:'help',label:'Help',onSelect:()=>navigate(`/docs/marketing/${resource}/`)}]}/>}</ApplicationPageStack></ApplicationPage>;
}
