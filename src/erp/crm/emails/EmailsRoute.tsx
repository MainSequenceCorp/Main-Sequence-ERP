import { useEffect, useState, type FormEvent } from "react";
import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell } from "@dev-mainsequence/command-center-sdk/views";
import { API_ROOT, CrmApiError, type CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { ReferenceField } from "../records/fields";
import { QuickAddModal } from "../records/QuickAddModal";
import { addressLabel, safeEmailUrl, type EmailMessage } from "./types";
import { EmailCollection } from "./EmailCollection";
import "./emails.css";

interface Props { api: CrmApi; bootstrap: Bootstrap; parts: string[]; navigate: (href: string) => void }
const base = `${API_ROOT}/email-messages/`;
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
  if (parts[1] === "new") return canCreate ? <ManualEmailPage {...props} /> : <ApplicationPage><p role="alert">You do not have permission to record emails.</p></ApplicationPage>;
  if (parts[1]) return <EmailDetail {...props} uid={parts[1]} />;
  return <ApplicationPage data-onboarding-anchor="crm-emails" maxWidth="full"><ApplicationPageStack><EmailCollection api={api} navigate={navigate} actions={[
    ...(canCreate ? [{ id: "manual", label: "Record email", onSelect: () => navigate("/emails/new") }] : []),
  ]} /></ApplicationPageStack></ApplicationPage>;
}

function ContextFields({ api, contact, setContact, company, setCompany, deal, setDeal, interaction, setInteraction }: {
  api: CrmApi; contact: string | null; setContact: (v: string | null) => void; company: string | null; setCompany: (v: string | null) => void;
  deal: string | null; setDeal: (v: string | null) => void; interaction: string | null; setInteraction: (v: string | null) => void;
}) {
  return <>
    <ReferenceField api={api} resource="contacts" help="Choose the contact whose timeline should show this email." label="CRM Contact" value={contact} onChange={setContact} />
    <ReferenceField api={api} resource="companies" help="Choose the company this message concerns, especially when linking it to a deal." label="Company" optional value={company} onChange={v => { setCompany(v); setDeal(null); }} />
    <ReferenceField api={api} resource="deals" help="Link the message to the relevant opportunity to show it in the Deal’s history." label="Deal" optional value={deal} onChange={setDeal} description="If selected, choose its Company as well." />
    <ReferenceField api={api} resource="interactions" help="Attach to a manually logged email conversation with this Contact and the same Company and Deal." label="Existing email Interaction" optional value={interaction} onChange={setInteraction} />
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
      <FormField help="Enter the address that appears in the original message’s From line." label="Sender email" required><Input placeholder="alex@example.com" type="email" required value={sender} onChange={event => setSender(event.target.value)} /></FormField>
      <FormField help="Enter the recipients shown in the original message." label="To" description="Separate email addresses with commas."><Input placeholder="sam@example.com, lee@example.com" value={to} onChange={event => setTo(event.target.value)} /></FormField>
      <FormField help="Use the original subject so the email is easy to find in CRM." label="Subject"><Input placeholder="Follow-up on the rollout plan" maxLength={2000} value={subject} onChange={event => setSubject(event.target.value)} /></FormField>
      <FormField help="Use the date and time the original message was sent." label="Sent at"><Input type="datetime-local" value={sent} onChange={event => setSent(event.target.value)} /></FormField>
      <FormField help="Paste the message text you want to keep with this CRM record." label="Email body"><Textarea placeholder="Hi Sam, here is the rollout plan we discussed." rows={12} maxLength={100000} value={body} onChange={event => setBody(event.target.value)} /></FormField>
      <FormField help="Paste a link to open the original message in your email provider." label="Original email link" description="Optional HTTPS link. It remains dependent on source access."><Input placeholder="https://mail.example.com/message/123" type="url" value={url} onChange={event => setUrl(event.target.value)} /></FormField>
      <p>This email will become visible under CRM access rules. Recording it does not send anything or enable sync.</p>
      {error && <p role="alert">{error}</p>}
      <div className="crm-email-actions"><Button type="submit" variant="primary" pending={pending} disabled={blocked || !context.contact}>Save email</Button><Button disabled={pending} onClick={() => navigate("/emails")}>Back to Emails</Button></div>
    </form></ApplicationCard>
  </ApplicationPageStack></ApplicationPage>;
}

function EmailDetail({ api, bootstrap, uid, navigate }: Props & { uid: string }) {
  const [item, setItem] = useState<EmailMessage | null>(null), [error, setError] = useState<string | null>(null), [loading, setLoading] = useState(true), [refresh, setRefresh] = useState(0), [tab, setTab] = useState("message");
  const [followUp, setFollowUp] = useState(false);
  const path = `${base}${encodeURIComponent(uid)}/`;
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(null);
    api.request<EmailMessage>({ path, signal: controller.signal }).then(saved => { if (!controller.signal.aborted) { setItem(saved); } })
      .catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, path, refresh]);
  const summary = item ? <EntitySummary summary={{ entity: { id: item.uid, type: "email", title: item.subject || "(No subject)" }, badges: [{ key: "source", label: item.source }], inline_fields: [{ key: "from", label: "From", value: addressLabel(item.sender) }, { key: "sent", label: "Sent", value: stamp(item.sent_at) }], highlight_fields: [], stats: [] }} /> : null;
  return <ApplicationPage maxWidth="wide"><ApplicationPageStack><ResourceDetailShell loading={loading} error={error} summary={summary}
    breadcrumbs={[{ id: "emails", label: "Emails", onSelect: () => navigate("/emails") }]} activeTabId={tab} onTabChange={setTab} tabs={[{ id: "message", label: "Email" }, { id: "conversation", label: "Conversation" }]}
    headerActions={<div className="crm-email-actions">
      {item && bootstrap.capabilities.includes("crm.edit") && <Button disabled={loading} onClick={() => setFollowUp(true)}>{item.follow_up ? "Review follow-up" : "Create follow-up"}</Button>}
      <Button onClick={() => setRefresh(value => value + 1)}>Read saved version</Button>
    </div>}>
    {item && <><p><a href={`/contacts/${item.contact_uid}`}>Open Contact</a> · <a href={`/interactions/${item.interaction_uid}`}>Open Interaction</a></p>
      {(item.lead_uids ?? []).map(leadUid => <p key={leadUid}><a href={`/solution-selling/leads/${leadUid}`}>Open linked Lead</a></p>)}
      <p>Shared with users who have CRM read access. Published by {String(item.created_by_uid ?? "Unknown")}. Source mailbox owner: {item.thread.actor_uid ?? "Unknown"}.</p>
      {item.possible_duplicate && <p role="status">A copy with the same Message-ID exists from another source. Both copies retain their own attribution; they have not been merged.</p>}
      {item.follow_up && <p><a href={`/tasks/${item.follow_up.uid}`}>Open follow-up Task</a></p>}
      {tab === "message" ? <EmailBody message={item} /> : <EmailCollection api={api} navigate={navigate} embedded filters={{ interaction_uid: item.interaction_uid }} />}
    </>}
  </ResourceDetailShell>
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
    {!task && <><FormField help="Describe the next action to take after reading this email." label="Task" required><Input placeholder="Send the revised proposal to Sam" required maxLength={100000} value={text} onChange={event => setText(event.target.value)} /></FormField>
      <FormField help="Set the date and time for completing the follow-up." label="Due"><Input type="datetime-local" value={due} onChange={event => setDue(event.target.value)} /></FormField><p>Assigned to you. You can change ownership in CRM later.</p></>}
    {bootstrap.modules?.solution_selling && <ReferenceField api={api} resource="leads" label="Lead next action" optional value={lead} onChange={(value, record) => { setLead(value); setLeadVersion(record?.version ? Number(record.version) : null); }} description="Optional. Must concern the same Contact; the Lead status stays unchanged." />}
    {error && <p role="alert">{error}</p>}
    <div className="crm-email-actions"><Button type="submit" variant="primary" pending={pending} disabled={blocked || (!!task && !taskVersion) || (!!lead && !leadVersion)}>Save follow-up</Button><Button disabled={pending} onClick={onClose}>Cancel</Button></div>
  </form></QuickAddModal>;
}
