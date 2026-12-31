import { useEffect, useRef, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationPage, ApplicationPageHeader } from "@dev-mainsequence/command-center-sdk/layout";
import { ReadOnlyField } from "../../FormField";
import { Chart, Settings } from "./Chart";
import { Decisions } from "./Decisions";
import { Journals } from "./Journals";
import { Reports } from "./Reports";
import { SourceReview } from "./Review";
import { checkScope, destinations, link, sourcePaths, type Accounting, type Command, type Company,
  type Destination, type SourceKind } from "./model";
import { Pick, problem, Read, type Scope } from "./shared";
import "../document.css";
import "./accounting.css";

type Props = {
  api: Accounting; capabilities: string[]; path: string; navigate: (path: string) => void;
};
const postPrefix = "post:";
function segment(value?: string) {
  try {return decodeURIComponent(value || "");} catch {return "invalid";}
}
export function AccountingWorkspace({api, capabilities, navigate, path}: Omit<Props, "api"> & {api?: Accounting}) {
  const [, , , area = "accounts", company, ...details] = path.split("/");
  const review = area === "review";
  const valid = review ? details.length === 2 && Object.hasOwn(sourcePaths, details[0]) && details[1]
    : Object.hasOwn(destinations, area) && (area === "journals" ? details.length <= 1 : !details.length);
  const title = review ? "Document accounting" : destinations[area as Destination];
  const access = capabilities.includes("finance.read");
  return <ApplicationPage maxWidth="wide" className="erp-control-surface">
    <ApplicationPageHeader title={valid ? title : "Accounting"} actions={
      <Button onClick={() => navigate("/finance/invoices")}>Back to Finance</Button>
    } />
    <div className="finance-document books-stack">
      {!access ? <p role="alert">You don’t have access to accounting.</p>
        : !valid || !api ? <p role="status">Accounting is unavailable on this connection.</p>
        : <Read identity={api.sessionKey} load={signal => api.companies(signal)}>{companies => {
          const selected = company ? companies.find(row => row.uid === segment(company))
            : companies.length === 1 ? companies[0] : undefined;
          if (!companies.length) return <p role="status">No operating companies are available.</p>;
          return <>
            <div className="books-grid">
              {selected && (companies.length === 1 || review)
                ? <ReadOnlyField label="Operating company" value={selected.display_name} help="This company's records are shown below." />
                : <Pick label="Operating company" help="Changing companies clears the current selection and draft."
                    value={selected?.uid ?? null} choices={companies} onChange={id => navigate(link(review ? "accounts" : area as Destination, id))} />}
              {selected && <ReadOnlyField label="Book currency" value={selected.currency} help="The currency used for this company’s journal." />}
            </div>
            {selected ? <CompanyView key={JSON.stringify([path, capabilities])} api={api} company={selected} capabilities={capabilities}
              area={area as Destination | "review"} details={details.map(segment)} navigate={navigate} />
              : <p role="status">{company ? "This operating company is unavailable." : "Choose an operating company to continue."}</p>}
          </>;
        }}</Read>}
    </div>
  </ApplicationPage>;
}

function CompanyView(props: Omit<Scope, "submit"> & {area: Destination | "review"; details: string[]}) {
  const {company, api, navigate, area, details} = props;
  // Tag posts so a receipt without its journal cannot resolve them after reload.
  // Existing untagged references and non-posting saves still use the bare UUID.
  const key = "finance.operation." + JSON.stringify([api.sessionKey, company.uid]);
  const [unresolved, hold] = useState(() => {
    try {return sessionStorage.getItem(key);} catch {return null;}
  });
  const [posted, showEntry] = useState("");
  const [pending, busy] = useState(false);
  const [notice, notify] = useState("");
  const [error, fail] = useState("");
  const [revision, refresh] = useState(0);
  const active = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {mounted.current = true; return () => {mounted.current = false;};}, []);
  useEffect(() => {
    if (posted) navigate(link("journals", company.uid, posted));
  }, [posted, company.uid, navigate]);
  useEffect(() => {
    const guard = (event: Event) => {if (active.current) event.preventDefault();};
    window.addEventListener("crm:before-navigate", guard);
    return () => window.removeEventListener("crm:before-navigate", guard);
  }, []);
  async function send(command?: Command) {
    if (active.current || error) return;
    const reference = command ? (command.kind === "post" ? postPrefix : "") + crypto.randomUUID() : unresolved;
    try {
      const existing = sessionStorage.getItem(key);
      if (command && existing) {hold(existing); return;}
      if (!reference || (!command && reference !== existing)) {
        hold(null);
        fail("The receipt has changed. Reload the current records.");
        return;
      }
      if (command) sessionStorage.setItem(key, reference);
    } catch {
      fail("Could not access receipt storage. Allow session storage and reload before continuing.");
      return;
    }
    const posting = reference.startsWith(postPrefix);
    const operation = posting ? reference.slice(postPrefix.length) : reference;
    active.current = true;
    busy(true);
    notify("");
    try {
      const result = command ? await api.submit(company.uid, command, operation) : await api.receipt(company.uid, operation);
      if (result.company !== company.uid || result.operation !== operation || result.state === "pending" ||
          (posting && result.state === "committed" && !result.entry)) {
        hold(reference);
        return;
      }
      if (!mounted.current) return;
      sessionStorage.removeItem(key);
      hold(null);
      if (result.state === "rejected") {fail("The operation was rejected. Reload before continuing."); return;}
      if (result.entry) showEntry(result.entry.uid);
      else {
        notify("Saved.");
        refresh(n => n + 1);
      }
    } catch (reason) {
      // Only a definitive rejection can release the operation. Failed receipt
      // reads, timeouts and disconnects must never trigger another submission.
      if (command && problem(reason) && mounted.current) {
        sessionStorage.removeItem(key);
        fail(problem(reason));
      } else hold(reference);
    } finally {active.current = false; busy(false);}
  }
  const scope: Scope = {...props, submit: command => void send(command)};
  if (posted) return <p role="status">Opening the posted entry…</p>;
  if (error) return <div className="books-actions"><p role="alert">{error}</p>
    <Button onClick={() => {fail(""); refresh(n => n + 1);}}>Reload records</Button></div>;
  if (unresolved) return <div className="books-actions">
    <p role="alert">An earlier operation is unconfirmed. Check its receipt before continuing.</p>
    <Button pending={pending} onClick={() => void send()}>Check receipt</Button>
  </div>;
  return <>
    {notice && <p role="status">{notice}</p>}
    {pending && <p role="status">Waiting for Finance…</p>}
    <div inert={pending} aria-busy={pending} key={revision}>
      {area === "journals" ? <div className="books-stack">{!details.length && <Decisions scope={scope} />}<Journals {...scope} uid={details[0]} /></div>
        : <Read identity={company.uid} load={async signal => checkScope(company, await api.configuration(company.uid, signal))}>
          {config => {
            const configured = {...scope, config};
            if (area === "accounts") return <Chart {...configured} />;
            if (area === "settings") return <Settings {...configured} />;
            if (area === "review") return <SourceReview {...configured} source={{kind: details[0] as SourceKind, uid: details[1]}} />;
            return <Reports scope={configured} kind={area} />;
          }}
        </Read>}
    </div>
  </>;
}
