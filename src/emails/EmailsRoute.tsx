import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell, ResourceTransferList } from "@dev-mainsequence/command-center-sdk/views";
import { API_ROOT, EXTENSIONS_API_ROOT, CrmApiError, type CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { ChoiceField, ReferenceField } from "../crm-records/fields";
import { QuickAddModal } from "../crm-records/QuickAddModal";
import { addressLabel, safeEmailUrl, type EmailMessage } from "./types";
import { EmailCollection } from "./EmailCollection";
import "./emails.css";

interface Props { api: CrmApi; bootstrap: Bootstrap; parts: string[]; navigate: (href: string) => void }
const base = `${API_ROOT}/email-messages/`;
const google = `${EXTENSIONS_API_ROOT}/google/`;
const mustReadBeforeRetry = (cause: unknown) => !(cause instanceof CrmApiError) || ![400, 422].includes(cause.status);
const errorText = (cause: unknown) => cause instanceof Error ? cause.message : "Email request failed.";
const stamp = (value: string | null) => value ? new Date(value).toLocaleString() : "Not recorded";

function EmailBody({ message }: { message: Pick<EmailMessage, "sender" | "to" | "cc" | "subject" | "sent_at" | "body_state" | "body_text" | "original_url"> }) {
  const link = safeEmailUrl(message.original_url);
  return <div className="crm-email-content">
    <dl><dt>From</dt><dd>{addressLabel(message.sender)}</dd><dt>To</dt><dd>{message.to.map(addressLabel).join(", ") || "Not recorded"}</dd>
      {message.cc.length > 0 && <><dt>Cc</dt><dd>{message.cc.map(addressLabel).join(", ")}</dd></>}
      <dt>Sent</dt><dd>{stamp(message.sent_at)}</dd></dl>
    {link && <p><a href={link} target="_blank" rel="noopener noreferrer">Open original email</a> (requires source access)</p>}
    {message.body_state === "unavailable" ? <p role="status">The message has no supported text body. Check the original email.</p> : <pre className="crm-email-body">{message.body_text || "(Empty body)"}</pre>}
  </div>;
}

export default function EmailsRoute(props: Props) {
  const { api, bootstrap, parts, navigate } = props;
  const canCreate = bootstrap.capabilities.includes("crm.create");
  const canImport = canCreate && bootstrap.modules?.google_workspace && bootstrap.capabilities.includes("crm.transfer.import");
  if (parts[1] === "import") return canImport ? <GmailImportPage {...props} /> : <ApplicationPage><p role="alert">Gmail import is unavailable. Check Google Workspace access.</p></ApplicationPage>;
  if (parts[1] === "new") return canCreate ? <ManualEmailPage {...props} /> : <ApplicationPage><p role="alert">You do not have permission to record emails.</p></ApplicationPage>;
  if (parts[1]) return <EmailDetail {...props} uid={parts[1]} />;
  return <ApplicationPage maxWidth="full"><ApplicationPageStack><EmailCollection api={api} navigate={navigate} actions={[
    ...(canImport ? [{ id: "import", label: "Import from Gmail", tone: "primary" as const, onSelect: () => navigate("/emails/import") }] : []),
    ...(canCreate ? [{ id: "manual", label: "Record email", onSelect: () => navigate("/emails/new") }] : []),
  ]} /></ApplicationPageStack></ApplicationPage>;
}

function ContextFields({ api, contact, setContact, company, setCompany, deal, setDeal, interaction, setInteraction }: {
  api: CrmApi; contact: string | null; setContact: (v: string | null) => void; company: string | null; setCompany: (v: string | null) => void;
  deal: string | null; setDeal: (v: string | null) => void; interaction: string | null; setInteraction: (v: string | null) => void;
}) {
  return <>
    <ReferenceField api={api} resource="contacts" label="CRM Contact" value={contact} onChange={setContact} />
    <ReferenceField api={api} resource="companies" label="Company" optional value={company} onChange={v => { setCompany(v); setDeal(null); }} />
    <ReferenceField api={api} resource="deals" label="Deal" optional value={deal} onChange={setDeal} description="If selected, choose its Company as well." />
    <ReferenceField api={api} resource="interactions" label="Existing email Interaction" optional value={interaction} onChange={setInteraction} description="Optional: attach to a manually logged email conversation with this Contact and the same Company/Deal context." />
  </>;
}
function useEmailContext() {
  const [contact, setContact] = useState<string | null>(null), [company, setCompany] = useState<string | null>(null), [deal, setDeal] = useState<string | null>(null), [interaction, setInteraction] = useState<string | null>(null);
  return { contact, setContact, company, setCompany, deal, setDeal, interaction, setInteraction };
}
function contextPayload(state: ReturnType<typeof useEmailContext>) {
  return { contact_uid: state.contact, company_uid: state.company, deal_uid: state.deal, interaction_uid: state.interaction };
}

function ManualEmailPage({ api, navigate }: Props) {
  const context = useEmailContext();
  const [sender, setSender] = useState(""), [to, setTo] = useState(""), [subject, setSubject] = useState(""), [body, setBody] = useState(""), [sent, setSent] = useState(""), [url, setUrl] = useState("");
  const [pending, setPending] = useState(false), [blocked, setBlocked] = useState(false), [error, setError] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (!context.contact || blocked || pending) return;
    setPending(true); setError(null);
    try {
      const saved = await api.request<EmailMessage>({ method: "POST", path: base, body: { ...contextPayload(context), sender: { email: sender.trim() },
        to: to.split(",").map(value => value.trim()).filter(Boolean).map(email => ({ email })), subject, body_text: body, sent_at: sent ? new Date(sent).toISOString() : null, original_url: url || null } });
      navigate(`/emails/${saved.uid}`);
    } catch (cause) { const blocked = mustReadBeforeRetry(cause); setBlocked(blocked); setError(`${errorText(cause)} Your draft is retained. ${blocked ? "Check saved Emails before creating another record." : "Correct the fields and save again."}`); }
    finally { setPending(false); }
  };
  return <ApplicationPage maxWidth="wide"><ApplicationPageHeader title="Record email" description="Store a manually recorded email in CRM. Source details are entered by you." /><ApplicationPageStack>
    <ApplicationCard><form className="crm-email-form" onSubmit={event => void submit(event)}>
      <ContextFields api={api} {...context} />
      <Field label="Sender email" required><Input type="email" required value={sender} onChange={event => setSender(event.target.value)} /></Field>
      <Field label="To" description="Separate email addresses with commas."><Input value={to} onChange={event => setTo(event.target.value)} /></Field>
      <Field label="Subject"><Input maxLength={2000} value={subject} onChange={event => setSubject(event.target.value)} /></Field>
      <Field label="Sent at"><Input type="datetime-local" value={sent} onChange={event => setSent(event.target.value)} /></Field>
      <Field label="Email body"><Textarea rows={12} maxLength={100000} value={body} onChange={event => setBody(event.target.value)} /></Field>
      <Field label="Original email link" description="Optional HTTPS link. It remains dependent on source access."><Input type="url" value={url} onChange={event => setUrl(event.target.value)} /></Field>
      <p>This email will become visible under CRM access rules. Recording it does not send anything or enable sync.</p>
      {error && <p role="alert">{error}</p>}
      <div className="crm-email-actions"><Button type="submit" variant="primary" pending={pending} disabled={blocked || !context.contact}>Save email</Button><Button disabled={pending} onClick={() => navigate("/emails")}>Back to Emails</Button></div>
    </form></ApplicationCard>
  </ApplicationPageStack></ApplicationPage>;
}

function GmailImportPage({ api, navigate, parts }: Props) {
  const context = useEmailContext();
  const leadUid = parts[2];
  const [lead, setLead] = useState<{ uid: string; version: number; contact_uid: string; contact_display_name?: string } | null>(null);
  const [query, setQuery] = useState(""), [from, setFrom] = useState(() => new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)), [until, setUntil] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<{ message_id: string; subject: string; from: string; date: string }[]>([]), [nextPage, setNextPage] = useState<string | null>(null), [selected, setSelected] = useState("");
  type Review = { review_token: string; items: EmailMessage[]; total_messages: number; next_offset: number | null };
  const [preview, setPreview] = useState<Review | null>(null), [messageIds, setMessageIds] = useState<readonly string[]>([]), [audience, setAudience] = useState("");
  const [pending, setPending] = useState(false), [blocked, setBlocked] = useState(false), [error, setError] = useState<string | null>(null);
  const reads = useRef<AbortController | null>(null);
  const payload = { ...contextPayload(context), ...(lead ? { lead_uid: lead.uid, expected_lead_version: lead.version } : {}) };
  const contextKey = JSON.stringify(payload);
  const selectedDates = preview?.items.filter(item => messageIds.includes(item.provider_message_id!)).map(item => item.sent_at).filter((value): value is string => !!value).sort() ?? [];
  useEffect(() => { setPreview(null); setMessageIds([]); setAudience(""); reads.current?.abort(); setPending(false); }, [contextKey]);
  useEffect(() => {
    if (!leadUid) return;
    const controller = new AbortController();
    api.request<{ uid: string; version: number; contact_uid: string; contact_display_name?: string; company_uid?: string }>({ path: `${EXTENSIONS_API_ROOT}/solution-selling/leads/${encodeURIComponent(leadUid)}/`, signal: controller.signal })
      .then(saved => { if (!controller.signal.aborted) { setLead(saved); context.setContact(saved.contact_uid); context.setCompany(saved.company_uid ?? null); } })
      .catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)); });
    return () => controller.abort();
  }, [api, leadUid]);
  useEffect(() => () => reads.current?.abort(), []);
  const search = async (pageToken?: string) => {
    reads.current?.abort(); const controller = new AbortController(); reads.current = controller;
    setPending(true); setSearched(true); setError(null); setPreview(null); setSelected(""); setBlocked(false); setResults([]);
    try {
      const result = await api.request<{ items: typeof results; next_page_token: string | null }>({ method: "POST", path: `${google}email-search/`, signal: controller.signal,
        body: { query, time_min: new Date(from).toISOString(), time_max: new Date(until).toISOString(), page_token: pageToken ?? null } });
      if (!controller.signal.aborted) { setResults(result.items); setNextPage(result.next_page_token); }
    } catch (cause) { if (!controller.signal.aborted) setError(errorText(cause)); }
    finally { if (!controller.signal.aborted) setPending(false); }
  };
  const choose = async (id: string, offset = 0) => {
    if (!context.contact || (leadUid && !lead)) return;
    reads.current?.abort(); const controller = new AbortController(); reads.current = controller;
    setSelected(id); setPreview(null); setMessageIds([]); setAudience(""); setPending(true); setError(null); setBlocked(false);
    try { const result = await api.request<Review>({ method: "POST", path: `${google}email-conversation-previews/`, body: { ...payload, message_id: id, offset }, signal: controller.signal }); if (!controller.signal.aborted) setPreview(result); }
    catch (cause) { if (!controller.signal.aborted) setError(errorText(cause)); }
    finally { if (!controller.signal.aborted) setPending(false); }
  };
  const save = async () => {
    if (!preview || !context.contact || !messageIds.length || audience !== "shared_crm_readers" || pending || blocked) return;
    setPending(true); setError(null);
    try { const saved = await api.request<{ items: { uid: string }[] }>({ method: "POST", path: `${google}email-conversation-imports/`, body: { ...payload, review_token: preview.review_token, message_ids: messageIds, audience } }); navigate(`/emails/${saved.items[0].uid}`); }
    catch (cause) { setBlocked(true); setError(`${errorText(cause)} Check saved history and review the conversation again before retrying.`); }
    finally { setPending(false); }
  };
  return <ApplicationPage maxWidth="wide"><ApplicationPageHeader title="Add email conversation" description="Review historical messages from your Gmail account and choose exactly which ones to share in CRM." /><ApplicationPageStack>
    <ApplicationCard><div className="crm-email-form">
      {leadUid && <p>Lead: {lead?.contact_display_name || leadUid}. The saved conversation will be explicitly linked to this Lead.</p>}
      <ContextFields api={api} {...context} />
      <p>Changing CRM context clears the review. Connect your account under <a href="/google-workspace/gmail">Google Workspace</a> first.</p>
    </div></ApplicationCard>
    <ApplicationCard><form className="crm-email-form" onSubmit={event => { event.preventDefault(); void search(); }}>
      <Field label="Gmail query" description="For example from:person@example.com or subject:proposal." required><Input required maxLength={200} value={query} onChange={event => { setQuery(event.target.value); setNextPage(null); }} /></Field>
      <Field label="From date" required><Input required type="date" value={from} onChange={event => { setFrom(event.target.value); setNextPage(null); }} /></Field>
      <Field label="Until date" description="Exclusive; at most 90 days. Conversation review may include messages outside these search dates." required><Input required type="date" value={until} onChange={event => { setUntil(event.target.value); setNextPage(null); }} /></Field>
      <Button type="submit" variant="primary" pending={pending}>Search Gmail</Button>
    </form></ApplicationCard>
    {error && <p role="alert">{error}</p>}
    {searched && !pending && results.length === 0 && !error && <p role="status">No Gmail messages match this query and date range.</p>}
    {results.length > 0 && <ApplicationCard><div className="crm-email-form">
      <ChoiceField label="Conversation to review" disabled={pending || !context.contact || (!!leadUid && !lead)} value={selected} options={[{ value: "", label: "Choose a conversation" }, ...results.map(item => ({ value: item.message_id, label: `${item.subject || "(No subject)"} — ${item.from} — ${item.date}` }))]} onChange={id => { if (id) void choose(id); }} />
      {nextPage && <Button disabled={pending} onClick={() => void search(nextPage)}>Next Gmail results</Button>}
    </div></ApplicationCard>}
    {preview && <ApplicationCard header={<h2>Review conversation history</h2>}><div className="crm-email-form">
      <p>This page contains {preview.items.length} of {preview.total_messages} messages. Import only the selected messages below. No messages are selected by default.</p>
      <ResourceTransferList itemLabel="messages" options={preview.items.map(item => ({ value: item.provider_message_id!, label: item.subject || "(No subject)", subtitle: `${addressLabel(item.sender)} — ${stamp(item.sent_at)}`, meta: item.provider_message_id! }))} value={messageIds} onValueChange={setMessageIds} disabled={pending || blocked} />
      {preview.items.map(item => <details key={item.provider_message_id}><summary>{item.subject || "(No subject)"} — {stamp(item.sent_at)} — {item.provider_message_id}</summary><EmailBody message={item} /></details>)}
      <p>{messageIds.length} messages selected. Sent date range: {selectedDates.length ? `${stamp(selectedDates[0])} – ${stamp(selectedDates[selectedDates.length - 1])}` : "No recorded dates"}. Audience: users who have CRM read access can read the saved copies without access to your Gmail. Copies from another mailbox remain separate and show source attribution.</p>
      <ChoiceField label="Publish audience" value={audience} onChange={setAudience} options={[{ value: "", label: "Choose to confirm sharing" }, { value: "shared_crm_readers", label: "Share selected messages with CRM readers" }]} disabled={pending} />
      <p>Future reply sync remains unchanged. A new conversation starts with sync off. Enable it separately after import if wanted.</p>
      <div className="crm-email-actions"><Button variant="primary" pending={pending} disabled={blocked || !messageIds.length || audience !== "shared_crm_readers"} onClick={() => void save()}>Import {messageIds.length} selected messages</Button>
        <Button disabled={pending} onClick={() => void choose(selected)}>Review again</Button>
        {preview.next_offset !== null && <Button disabled={pending} onClick={() => void choose(selected, preview.next_offset!)}>Next review page (clears selection)</Button>}</div>
    </div></ApplicationCard>}
    <Button disabled={pending} onClick={() => navigate(leadUid ? `/solution-selling/leads/${leadUid}` : "/emails")}>Back to {leadUid ? "Lead" : "Emails"}</Button>
  </ApplicationPageStack></ApplicationPage>;
}

function EmailDetail({ api, bootstrap, uid, navigate }: Props & { uid: string }) {
  const [item, setItem] = useState<EmailMessage | null>(null), [error, setError] = useState<string | null>(null), [loading, setLoading] = useState(true), [pending, setPending] = useState(false), [blocked, setBlocked] = useState(false), [refresh, setRefresh] = useState(0), [tab, setTab] = useState("message");
  const [confirmSync, setConfirmSync] = useState(false), [followUp, setFollowUp] = useState(false);
  const path = `${base}${encodeURIComponent(uid)}/`;
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(null);
    api.request<EmailMessage>({ path, signal: controller.signal }).then(saved => { if (!controller.signal.aborted) { setItem(saved); setBlocked(false); } })
      .catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, path, refresh]);
  const canSync = !!item?.thread.can_manage_sync && bootstrap.modules?.google_workspace && ["crm.edit", "crm.create", "crm.transfer.import"].every(cap => bootstrap.capabilities.includes(cap as Bootstrap["capabilities"][number]));
  const syncNow = async () => {
    if (!item || pending || blocked) return;
    setPending(true); setError(null);
    try { await api.request({ method: "POST", path: `${google}email-threads/${item.thread_uid}/sync/`, body: {} }); setRefresh(value => value + 1); }
    catch (cause) { setBlocked(true); setError(`${errorText(cause)} Automatic checks are paused. Read the saved version before trying again.`); }
    finally { setPending(false); }
  };
  // Poll only this saved, owner-enrolled thread while its reader is visible.
  // Navigation, permission loss and errors stop the loop. There is no mailbox scan.
  useEffect(() => {
    if (!canSync || !item?.thread.sync_enabled || blocked || pending || loading) return;
    const timeout = window.setTimeout(() => { if (document.visibilityState === "visible") void syncNow(); else setRefresh(value => value + 1); }, 60000);
    return () => window.clearTimeout(timeout);
  }, [canSync, item, blocked, pending, loading]);
  const selectSync = async (enabled: boolean) => {
    if (!item || pending || blocked) return;
    setConfirmSync(false); setPending(true); setError(null);
    try { await api.request({ method: "POST", path: `${google}email-threads/${item.thread_uid}/selection/`, body: { expected_version: item.thread.version, enabled } }); setRefresh(value => value + 1); }
    catch (cause) { setBlocked(true); setError(`${errorText(cause)} Read the saved version before changing sync again.`); }
    finally { setPending(false); }
  };
  const summary = item ? <EntitySummary summary={{ entity: { id: item.uid, type: "email", title: item.subject || "(No subject)" }, badges: [{ key: "source", label: item.source === "gmail" ? "Retrieved from Gmail" : "Manually recorded" }], inline_fields: [{ key: "from", label: "From", value: addressLabel(item.sender) }, { key: "sent", label: "Sent", value: stamp(item.sent_at) }], highlight_fields: [], stats: [] }} /> : null;
  return <ApplicationPage maxWidth="wide"><ApplicationPageStack><ResourceDetailShell loading={loading} error={error} summary={summary}
    breadcrumbs={[{ id: "emails", label: "Emails", onSelect: () => navigate("/emails") }]} activeTabId={tab} onTabChange={setTab} tabs={[{ id: "message", label: "Email" }, { id: "conversation", label: "Conversation" }]}
    headerActions={<div className="crm-email-actions">
      {item && bootstrap.capabilities.includes("crm.edit") && <Button disabled={pending || blocked || loading} onClick={() => setFollowUp(true)}>{item.follow_up ? "Review follow-up" : "Create follow-up"}</Button>}
      {canSync && item && <><Button disabled={pending || blocked || loading} onClick={() => item.thread.sync_enabled ? void selectSync(false) : setConfirmSync(true)}>{item.thread.sync_enabled ? "Stop thread sync" : "Enable thread sync"}</Button>
        {item.thread.sync_enabled && <Button pending={pending} disabled={blocked || loading} onClick={() => void syncNow()}>Sync this thread now</Button>}</>}
      <Button disabled={pending} onClick={() => setRefresh(value => value + 1)}>Read saved version</Button>
    </div>}>
    {item && <><p><a href={`/contacts/${item.contact_uid}`}>Open Contact</a> · <a href={`/interactions/${item.interaction_uid}`}>Open Interaction</a></p>
      {(item.lead_uids ?? []).map(leadUid => <p key={leadUid}><a href={`/solution-selling/leads/${leadUid}`}>Open linked Lead</a></p>)}
      <p>Shared with users who have CRM read access. Published by {String(item.created_by_uid ?? "Unknown")}. Source mailbox owner: {item.thread.actor_uid ?? "Unknown"}.</p>
      {item.possible_duplicate && <p role="status">A copy with the same Message-ID exists from another source. Both copies retain their own attribution; they have not been merged.</p>}
      {item.follow_up && <p><a href={`/tasks/${item.follow_up.uid}`}>Open follow-up Task</a></p>}
      <p role="status">{item.thread.sync_enabled ? `${canSync ? "This thread is selected. Checks run every minute while your reader is open." : "The mailbox owner selected future reply sync. Only that owner can refresh its source."} Last checked: ${stamp(item.thread.last_synced_at)}.` : "Thread sync is off. This email was saved by explicit selection."}</p>
      {tab === "message" ? <EmailBody message={item} /> : <EmailCollection api={api} navigate={navigate} embedded filters={{ interaction_uid: item.interaction_uid }} />}
    </>}
  </ResourceDetailShell>
    {confirmSync && <QuickAddModal onClose={() => setConfirmSync(false)}><h2 id="crm-quick-add-heading">Sync new replies in this thread?</h2><p>Only replies arriving in this selected conversation after you enable sync will be saved under CRM access rules. Existing unselected history and other conversations remain excluded. Checks run while this reader is open.</p><div className="crm-email-actions"><Button onClick={() => setConfirmSync(false)}>Cancel</Button><Button variant="primary" onClick={() => void selectSync(true)}>Enable for this thread only</Button></div></QuickAddModal>}
    {followUp && item && <FollowUpForm api={api} bootstrap={bootstrap} email={item} onClose={() => setFollowUp(false)} onSaved={taskUid => navigate(`/tasks/${taskUid}`)} />}
  </ApplicationPageStack></ApplicationPage>;
}

function FollowUpForm({ api, bootstrap, email, onClose, onSaved }: { api: CrmApi; bootstrap: Bootstrap; email: EmailMessage; onClose: () => void; onSaved: (uid: string) => void }) {
  const [text, setText] = useState("Follow up on email"), [due, setDue] = useState(""), [task, setTask] = useState<string | null>(email.follow_up?.uid ?? null), [taskVersion, setTaskVersion] = useState<number | null>(email.follow_up?.version ?? null), [lead, setLead] = useState<string | null>(null), [leadVersion, setLeadVersion] = useState<number | null>(null);
  const [pending, setPending] = useState(false), [blocked, setBlocked] = useState(false), [error, setError] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (pending || blocked) return; setPending(true); setError(null);
    try { const saved = await api.request<{ uid: string }>({ method: "POST", path: `${base}${email.uid}/follow-up/`, body: {
      text, owner_uid: bootstrap.current_user.uid, due_at: due ? new Date(due).toISOString() : null,
      existing_task_uid: task, expected_task_version: taskVersion, lead_uid: lead, expected_lead_version: leadVersion } }); onSaved(saved.uid); }
    catch (cause) { setBlocked(true); setError(`${errorText(cause)} Your input is retained. Close this dialog and read the saved email and Task before retrying.`); }
    finally { setPending(false); }
  };
  return <QuickAddModal onClose={() => { if (!pending) onClose(); }}><form className="crm-email-form" onSubmit={event => void submit(event)}>
    <h2 id="crm-quick-add-heading">Email follow-up</h2>
    <ReferenceField api={api} resource="tasks" label="Reuse existing Task" optional value={task} onChange={(value, record) => { setTask(value); setTaskVersion(record?.version ? Number(record.version) : null); }} description="Must be open and belong to this Contact. Its wording, owner and due date are preserved." />
    {!task && <><Field label="Task" required><Input required maxLength={100000} value={text} onChange={event => setText(event.target.value)} /></Field>
      <Field label="Due"><Input type="datetime-local" value={due} onChange={event => setDue(event.target.value)} /></Field><p>Assigned to you. You can change ownership in CRM later.</p></>}
    {bootstrap.modules?.solution_selling && <ReferenceField api={api} resource="leads" label="Lead next action" optional value={lead} onChange={(value, record) => { setLead(value); setLeadVersion(record?.version ? Number(record.version) : null); }} description="Optional. Must concern the same Contact; the Lead status stays unchanged." />}
    {error && <p role="alert">{error}</p>}
    <div className="crm-email-actions"><Button type="submit" variant="primary" pending={pending} disabled={blocked || (!!task && !taskVersion) || (!!lead && !leadVersion)}>Save follow-up</Button><Button disabled={pending} onClick={onClose}>Cancel</Button></div>
  </form></QuickAddModal>;
}
