import {lazy, Suspense, useMemo} from "react";
import {ApplicationPage, ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {DirectDocuments} from "../base/DirectDocuments";
import {intakeContract} from "../base/documents";
import {ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {FinanceApi} from "./api";
import {Editor} from "./Editor";
import {EmployeeExpenses} from "./EmployeeExpenses";
import {AutomaticPostingSettings} from "./AutomaticPostingSettings";
import {automaticPostingPath} from "./navigation";
import {IntakeReviews} from "./IntakeReviews";
import {selectDocumentContract, reviewPath} from "./intake";
import {Button} from "@dev-mainsequence/command-center-sdk/controls";
const AccountingWorkspace = lazy(() => import("./accounting/AccountingWorkspace")
  .then(module => ({default: module.AccountingWorkspace})));
export function FinanceWorkspace({api,capabilities,salesEnabled,path,navigate}:{api:FinanceApi;capabilities:string[];salesEnabled:boolean;path:string;navigate:(path:string)=>void}) {
 const [, , section, expenseUid] = path.split("/");
 if(section==="accounting") return <Suspense fallback={<p role="status">Opening accounting…</p>}>
   <AccountingWorkspace api={api.accounting} capabilities={capabilities} navigate={navigate} path={path} />
 </Suspense>;
 if(api.accounting && !capabilities.includes("finance.read")) return <ApplicationPage><p role="alert">You don’t have access to Finance.</p></ApplicationPage>;
 if (path === reviewPath) return <ApplicationPage className="erp-control-surface" maxWidth="content">
   <ApplicationPageStack>
     <div><Button onClick={() => navigate("/finance/invoices")}>Back to invoices and bills</Button></div>
     {api.contracts.includes(intakeContract) && <DirectDocuments api={api} alongsideReviews={!!selectDocumentContract(api.contracts)} />}
     {selectDocumentContract(api.contracts)
       ? <IntakeReviews api={api} scope={{review:true}} canWrite={capabilities.includes("finance.write")} />
       : !api.contracts.includes(intakeContract) && <p role="status">Invoice import review is unavailable.</p>}
   </ApplicationPageStack>
 </ApplicationPage>;
 if(path===automaticPostingPath) return <AutomaticPostingSettings api={api} canPost={capabilities.includes("finance.post")}/>;
 if(section==="employee-expenses") return <EmployeeExpenses api={api} uid={expenseUid} canWrite={capabilities.includes("finance.write")} navigate={navigate}/>;
 return <FinanceDocuments api={api} capabilities={capabilities} salesEnabled={salesEnabled} path={path} navigate={navigate}/>;
}
function FinanceDocuments({api,capabilities,salesEnabled,path,navigate}:{api:FinanceApi;capabilities:string[];salesEnabled:boolean;path:string;navigate:(path:string)=>void}) {
 const resource=path.split("/")[2]==="payments"?"payments":"invoices",uid=path.split("/")[3];
 const canWrite=capabilities.includes("finance.write"),canPost=capabilities.includes("finance.post");
 const definition=useMemo(()=>api.definition({key:resource,label:resource==="invoices"?"Invoices and bills":"Payments"}),[api,resource]);
 const invoices = resource === "invoices";
 return <ApplicationPage data-onboarding-anchor="finance-records" maxWidth="wide" className={!uid && invoices ? "finance-invoice-list erp-control-surface" : undefined}>
   {uid
     ? <Editor key={resource + ":" + uid} api={api} resource={resource} uid={uid} canWrite={canWrite} canPost={canPost} navigate={navigate} />
     : <ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25}
         navigation={{open: intent => navigate("/finance/" + resource + "/" + intent.uid)}}
         primaryActions={[
           ...(canWrite ? [{id:"create", label: invoices ? "New invoice or bill" : "Record payment", tone:"primary" as const,
             onSelect: () => navigate("/finance/" + resource + "/new")}] : []),
           ...(invoices && (selectDocumentContract(api.contracts) || api.contracts.includes(intakeContract))
             ? [{id:"review-imports", label:"Review imports", onSelect: () => navigate(reviewPath)}] : []),
           ...(canWrite && salesEnabled && invoices
             ? [{id:"from-sales", label:"Invoice Sales order", onSelect: () => navigate("/finance/invoices/from-sales")}] : []),
           {id:"help", label:"Help", onSelect: () => navigate("/docs/finance/" + resource + "/")},
         ]} />}
 </ApplicationPage>;
}
