import { useEffect, useState } from "react";
import { Button, Field, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { API_ROOT, type CrmApi } from "../api";
import type { ErpSettingsApi } from "../../../app/erp-settings-api";
import { ContactCreateForm, type ContactFields } from "./ContactCreateForm";
import { ReferenceField } from "../records/fields";

interface Candidate { subject?: string; scheduled_at?: string; first_name?: string; last_name?: string; email?: string; emails?: string[]; phones?: string[] }
interface Submission { reference: string; commit_reference: string; binding: string; evidence: {
  record_type?: string; subject?: string; sent_at?: string; external_id?: string; candidate?: Candidate } }
interface Resolution { existing_target_uid?: string; existing_target_version?: number; matched_contacts?: { uid: string; version: number; display_name: string }[] }

function Review({ api, item, canCreate }: { api: CrmApi; item: Submission; canCreate: boolean }) {
  const [busy, setBusy] = useState(false), [status, setStatus] = useState(""), [failure, setFailure] = useState("");
  const [result, setResult] = useState<Resolution>();
  const [contact, setContact] = useState<string | null>(null);
  const candidate = item.evidence.candidate;
  const email = item.evidence.record_type === "email";
  const event = !!candidate?.scheduled_at;
  const title = candidate?.subject || item.evidence.subject || [candidate?.first_name, candidate?.last_name].filter(Boolean).join(" ") || candidate?.email || item.evidence.external_id || "Submitted record";
  const root = API_ROOT + (event ? "/intake/calendar/" : "/intake/");
  const [subject, setSubject] = useState(title);
  async function run(task: () => Promise<void>) {
    setBusy(true); setFailure("");
    try { await task(); return true; }
    catch (cause) { setFailure(cause instanceof Error ? cause.message : "Review unavailable."); return false; }
    finally { setBusy(false); }
  }
  async function commit(body: object) {
    const saved = await api.request<{ status: string; target_uid?: string }>({ method: "POST", path: root + "commit/",
      body: { binding: item.binding, claim_token: item.commit_reference, ...body } });
    setResult(undefined); setStatus(saved.status);
  }
  return <ApplicationCard header={<h2>{title}</h2>}>
    <ApplicationPageStack>
      {failure && <p role="alert">{failure}</p>}{status && <p role="status">{status}</p>}
      {email ? <>
        <ReferenceField api={api} label="Contact" resource="contacts" value={contact} onChange={setContact} />
        <Button disabled={busy || !canCreate || !contact} onClick={() => void run(async () => {
          await api.request({ method: "POST", path: API_ROOT + "/email-messages/intake/imports/",
            body: { contact_uid: contact, binding: item.binding, reference: item.commit_reference, audience: "shared_crm_readers" } });
          setStatus("Email recorded in shared CRM history.");
        })}>Save email to shared history</Button>
      </> : <>
        <Button disabled={busy} onClick={() => void run(async () => {
          const data = await api.request<{ items: Resolution[] }>({ method: "POST", path: root + "resolve/",
            body: { binding: item.binding, claim_tokens: [item.reference] } });
          setResult(data.items[0]); setStatus(data.items[0]?.existing_target_uid ? "Already recorded." : "");
        })}>Review {event ? "interaction" : "contact"}</Button>
        {result && !result.existing_target_uid && <>
          {result.matched_contacts?.map(match => <Button key={match.uid} disabled={busy}
            onClick={() => void run(() => commit({ action: "link", target_uid: match.uid, expected_version: match.version }))}>
            Link to {match.display_name}</Button>)}
          {canCreate && (event ? <>
            <Field label="Meeting subject"><Input value={subject} onChange={e => setSubject(e.target.value)} /></Field>
            <ReferenceField api={api} label="Participant" resource="contacts" optional value={contact} onChange={setContact} />
            <Button disabled={busy || !subject.trim()} onClick={() => void run(() => commit({ action: "create", subject,
              participants: contact ? [{ contact_uid: contact, role: "attendee" }] : [] }))}>Create interaction</Button>
          </> : <ContactCreateForm candidate={candidate} busy={busy} error={failure || null}
            description="Review these fields before creating the contact." onCancel={() => setResult(undefined)}
            onSave={(values: ContactFields) => run(() => commit({ action: "create", values }))} />)}
        </>}
      </>}
    </ApplicationPageStack>
  </ApplicationCard>;
}

export function SubmittedRecords({ api, settings, canCreate }: { api: CrmApi; settings: ErpSettingsApi; canCreate: boolean }) {
  const [rows, setRows] = useState<Submission[]>([]), [error, setError] = useState(""), [revision, reload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    settings.request<{ items: Submission[] }>("/api/erp/v1/intake/crm/", "GET", undefined, controller.signal)
      .then(({ items }) => { if (!controller.signal.aborted) { setRows(items); setError(""); } })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [settings, revision]);
  return <ApplicationPage maxWidth="content"><ApplicationPageHeader title="Submitted records" actions={<Button onClick={() => reload(n => n + 1)}>Refresh</Button>} />
    <ApplicationPageStack>{error && <p role="alert">{error}</p>}{!error && !rows.length && <p>No current submissions.</p>}
      {rows.map(row => <Review key={row.reference} api={api} item={row} canCreate={canCreate} />)}
    </ApplicationPageStack></ApplicationPage>;
}
