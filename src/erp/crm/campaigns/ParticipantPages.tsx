import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { normalizeDisplayName } from "../../reference-display";
import { ApplicationCard, ApplicationPage, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell, ResourceIconLabelCell, ResourceListPage, ResourceStatusCell } from "@dev-mainsequence/command-center-sdk/views";
import { CrmApiError, type CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { ReferenceField, SelectControl } from "../records/fields";
import { campaignApi, campaignDefinition, formatDate, humanize, pagePath } from "./api";
import type { Briefing, Campaign, Evidence, Participant, ProgressRecord, ValueField, ValueType } from "./types";

type Navigate = (href: string) => void;
interface Props { api: CrmApi; bootstrap: Bootstrap; navigate: Navigate }

const stateTone = (state: string): "success" | "warning" | "danger" | "neutral" => state === "completed" ? "success" : state === "blocked" ? "danger" : state === "cancelled" ? "neutral" : "warning";

const resultFormat: Record<ValueType, { help: string; example: string }> = {
  string: { help: "Enter the result as plain text.", example: "The Contact asked for a product demo." },
  boolean: { help: "Enter true for yes or false for no.", example: "true" },
  number: { help: "Enter a number without units or grouping separators.", example: "25" },
  datetime: { help: "Include the date, time, and timezone in ISO 8601 format.", example: "2026-09-15T10:00:00Z" },
  object: { help: "Enter named values as a JSON object.", example: '{"reply": "interested"}' },
  array: { help: "Enter the items as a JSON list.", example: '["demo", "pricing"]' },
};

function resultHelp(field: ValueField): string {
  return [field.description, resultFormat[field.type].help].filter(Boolean).join(" ");
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return <div><dt>{label}</dt><dd>{value || "—"}</dd></div>;
}

function Link({ href, label, navigate }: { href: string; label: string; navigate: Navigate }) {
  return <a href={href} onClick={event => { if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); navigate(href); } }}>{label}</a>;
}

export function EnrollForm({ api, campaign, onEnrolled }: { api: CrmApi; campaign: Campaign; onEnrolled: (participant: Participant) => void }) {
  const [contactUid, setContactUid] = useState<string | null>(null);
  const [context, setContext] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (!contactUid) { setError("Select the Contact to enroll."); return; }
    let parsed: Record<string, unknown> = {};
    if (context.trim()) { try { parsed = JSON.parse(context); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(); } catch { setError("Participant context must be a JSON object, for example {\"note\": \"VIP\"}."); return; } }
    setPending(true); setError(null);
    try { onEnrolled(await campaignApi.enroll(api, { campaign_uid: campaign.uid, contact_uid: contactUid, context: parsed })); setContactUid(null); setContext(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The Contact could not be enrolled."); }
    finally { setPending(false); }
  }
  return <form className="campaign-form" onSubmit={submit}>
    <ReferenceField api={api} description="One enrollment per Contact and outreach sequence. Enrolling schedules the entry step; it creates no task and sends nothing." disabled={pending} label="Contact" onChange={setContactUid} resource="contacts" value={contactUid} />
    <FormField help="Add facts about this participant that step prompts can use." description="Optional JSON object of participant-specific values available to prompts as participant.context.<key>." disabled={pending} label="Participant context"><Textarea placeholder={"{\"region\": \"Europe\", \"preferred_channel\": \"email\"}"} onChange={event => setContext(event.target.value)} rows={2} value={context} /></FormField>
    {error ? <p className="campaign-alert" role="alert">{error}</p> : null}
    <div className="campaign-form__actions"><Button disabled={pending} pending={pending} type="submit" variant="primary">Enroll contact</Button></div>
  </form>;
}

export function ParticipantList({ api, campaign, navigate, refreshKey }: { api: CrmApi; campaign: Campaign; navigate: Navigate; refreshKey: unknown }) {
  const steps = useMemo(() => new Map(campaign.steps.map(step => [step.uid, step.title])), [campaign]);
  const definition = useMemo(() => campaignDefinition<Participant>(api, "participants", "Participants", "Participant", [
    { id: "contact", header: "Contact", importance: "primary", renderCell: item => <ResourceIconLabelCell label={item.contact_display_name} /> },
    { id: "status", header: "Status", importance: "secondary", renderCell: item => <ResourceStatusCell label={humanize(item.status)} tone={item.status === "active" ? "success" : item.status === "withdrawn" ? "danger" : "neutral"} /> },
    { id: "current", header: "Current step", importance: "secondary", renderCell: item => item.next_step_uid ? normalizeDisplayName(steps.get(item.next_step_uid), item.next_step_uid) ?? "Step name unavailable" : item.status === "completed" ? "Finished" : "—" },
    { id: "attention", header: "Needs attention", importance: "secondary", renderCell: item => { const blocked = item.progress.filter(record => record.state === "blocked"); return blocked.length ? <ResourceStatusCell label={blocked.map(record => humanize(record.blocked_reason ?? "blocked")).join(", ")} tone="danger" /> : "—"; } },
    { id: "updated", header: "Updated", importance: "tertiary", renderCell: item => formatDate(item.updated_at) },
  ]), [api, steps]);
  const [attention, setAttention] = useState("all");
  return <ResourceListPage definition={definition} embedded emptyContent="No participants enrolled yet." filterDefinitions={[{ id: "attention", label: "Show", value: attention, options: [{ value: "all", label: "All participants" }, { value: "attention", label: "Needs attention" }], onChange: setAttention }]} filters={{ campaign_uid: campaign.uid, ...(attention === "attention" ? { attention: true } : {}) }} navigation={{ open: intent => navigate(`${pagePath.participants}/${encodeURIComponent(String(intent.uid))}`) }} pageSize={25} refreshKey={refreshKey} refreshable searchable searchPlaceholder="Search participants by name" tablePresentation="auto" />;
}

function EvidenceFields({ items, onChange, disabled, required }: { items: Evidence[]; onChange: (items: Evidence[]) => void; disabled?: boolean; required?: boolean }) {
  return <div className="campaign-stack">
    {items.map((item, index) => <div className="campaign-row" key={index}>
      <FormField help="Record a specific observation or what someone reported, including the source when you know it." disabled={disabled} label={`Evidence ${index + 1}`} required={required && index === 0}><Input onChange={event => onChange(items.map((entry, at) => at === index ? { ...entry, summary: event.target.value } : entry))} placeholder="The Contact replied that the April rollout is approved." value={item.summary} /></FormField>
      <Button disabled={disabled || (required && items.length === 1)} onClick={() => onChange(items.filter((_, at) => at !== index))} type="button" variant="ghost">Remove</Button>
    </div>)}
    <div><Button disabled={disabled || items.length >= 50} onClick={() => onChange([...items, { summary: "" }])} type="button" variant="secondary">Add evidence</Button></div>
  </div>;
}

function parseResult(fields: ValueField[], raw: Record<string, string>): { result: Record<string, unknown>; issue: string | null } {
  const result: Record<string, unknown> = {};
  for (const field of fields) {
    const text = raw[field.key] ?? "";
    if (!text.trim()) { if (field.required) return { result, issue: `Result field "${field.key}" is required.` }; continue; }
    try {
      if (field.type === "string" || field.type === "datetime") result[field.key] = text;
      else if (field.type === "boolean") { if (!["true", "false"].includes(text.trim())) throw new Error(); result[field.key] = text.trim() === "true"; }
      else if (field.type === "number") { const value = Number(text); if (!Number.isFinite(value)) throw new Error(); result[field.key] = value; }
      else { const value = JSON.parse(text); if (field.type === "array" ? !Array.isArray(value) : (!value || typeof value !== "object" || Array.isArray(value))) throw new Error(); result[field.key] = value; }
    } catch { return { result, issue: `Result field "${field.key}" must be a ${field.type}.` }; }
  }
  return { result, issue: null };
}

function TaskWorkbench({ api, bootstrap, participant, campaign, record, onChanged, navigate }: { api: CrmApi; bootstrap: Bootstrap; participant: Participant; campaign: Campaign; record: ProgressRecord; onChanged: (participant: Participant, notice?: string) => void; navigate: Navigate }) {
  const canEdit = bootstrap.capabilities.includes("crm.edit");
  const canArchive = bootstrap.capabilities.includes("crm.archive");
  const [briefing, setBriefing] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<"complete" | "wait" | "block" | "report" | "reconcile" | null>(null);
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState("");
  const [raw, setRaw] = useState<Record<string, string>>({});
  const [evidence, setEvidence] = useState<Evidence[]>([{ summary: "" }]);
  const [wakeAt, setWakeAt] = useState("");
  const [reason, setReason] = useState("");
  const [reconcile, setReconcile] = useState<"resume" | "reopen" | "cancel">("reopen");
  const [reroute, setReroute] = useState<string>("finish");
  const step = campaign.steps.find(item => item.uid === record.step_uid);
  const open = ["open", "waiting", "blocked"].includes(record.state);
  const unvisited = campaign.steps.filter(item => !item.archived_at && !participant.progress.some(entry => entry.step_uid === item.uid));

  async function prepare() {
    setLoading(true); setError(null);
    try { setBriefing(await campaignApi.prepare(api, participant.uid, record.step_uid)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The briefing could not be prepared."); }
    finally { setLoading(false); }
  }

  async function run(work: () => Promise<Participant | { participant: Participant; accepted?: boolean; reason?: string }>, success: string) {
    if (pending) return;
    setPending(true); setError(null);
    try {
      const outcome = await work();
      const participantNext = "participant" in outcome ? outcome.participant : outcome;
      const accepted = "accepted" in outcome ? outcome.accepted : true;
      onChanged(participantNext, accepted === false ? `The briefing was stale: the facts were saved and the task is blocked (${"reason" in outcome ? outcome.reason : "stale"}). Prepare again and reconcile.` : success);
      setAction(null); setBriefing(null);
    } catch (cause) {
      setError(cause instanceof CrmApiError && cause.status === 409 ? `${cause.message} Read the saved participant before trying again.` : cause instanceof Error ? cause.message : "The command failed. Read the saved participant before retrying.");
    } finally { setPending(false); }
  }

  const base = { participant_uid: participant.uid, step_uid: record.step_uid, expected_version: participant.version };
  const cleanEvidence = evidence.filter(item => item.summary.trim());

  return <ApplicationCard header={<h3>{normalizeDisplayName(step?.title, record.step_uid) ?? "Step name unavailable"} <ResourceStatusCell label={humanize(record.state)} tone={stateTone(record.state)} /></h3>}>
    <div className="campaign-overview"><dl>
      <Fact label="CRM Task" value={<Link href={`/tasks/${encodeURIComponent(record.task_uid)}`} label="Open task" navigate={navigate} />} />
      <Fact label="Assigned variant" value={`${record.prompt_assignment.variant_key} · prompt v${record.prompt_assignment.assigned_prompt_version}${record.prompt_assignment.comparison ? ` · comparison ${record.prompt_assignment.comparison.key}` : ""}${record.prompt_assignment.comparison_changed ? " · changed exposure" : ""}`} />
      {record.outcome_key ? <Fact label="Outcome" value={record.outcome_key} /> : null}
      {record.blocked_reason ? <Fact label="Blocked" value={humanize(record.blocked_reason)} /> : null}
      {record.wake_at ? <Fact label="Wake at" value={formatDate(record.wake_at)} /> : null}
      {Object.keys(record.result).length ? <Fact label="Result" value={<pre className="campaign-markdown">{JSON.stringify(record.result, null, 2)}</pre>} /> : null}
      {record.evidence.length ? <Fact label="Evidence" value={<ul>{record.evidence.map((item, index) => <li key={index}>{item.summary}</li>)}</ul>} /> : null}
      {record.completed_at ? <Fact label="Completed" value={formatDate(record.completed_at)} /> : null}
    </dl></div>
    {open ? <div className="campaign-actions">
      <Button disabled={loading} onClick={() => void prepare()} pending={loading} type="button" variant="secondary">{briefing ? "Refresh briefing" : "Prepare briefing"}</Button>
      {canEdit ? <>
        <Button disabled={pending || !briefing} onClick={() => setAction("complete")} type="button" variant="primary">Submit outcome</Button>
        <Button disabled={pending} onClick={() => setAction("wait")} type="button">Wait</Button>
        <Button disabled={pending} onClick={() => setAction("block")} type="button">Block</Button>
        <Button disabled={pending} onClick={() => setAction("report")} type="button">Report facts</Button>
        {record.state === "blocked" ? <Button disabled={pending} onClick={() => setAction("reconcile")} type="button">Reconcile</Button> : null}
      </> : null}
    </div> : record.state === "completed" && canEdit ? <div className="campaign-actions"><Button disabled={pending} onClick={() => setAction("reconcile")} type="button">Reconcile</Button></div> : null}
    {error ? <p className="campaign-alert" role="alert">{error}</p> : null}
    {briefing ? <div className="campaign-briefing">
      <h3>Briefing{briefing.ready ? "" : " (not ready)"}{briefing.changed_exposure ? " · definition changed since assignment" : ""}</h3>
      {briefing.diagnostics.length ? <ul className="campaign-diagnostics">{briefing.diagnostics.map((item, index) => <li key={index}><strong>{item.code}</strong>: {item.message}</li>)}</ul> : null}
      <div className="campaign-overview"><dl>
        <Fact label="Objective" value={briefing.campaign.objective} />
        <Fact label="Task" value={briefing.step.task_text} />
        <Fact label="Completion criteria" value={briefing.step.completion_criteria} />
        <Fact label="Allowed outcomes" value={briefing.step.outcomes.map(item => `${item.label} (${item.key})`).join(", ")} />
        <Fact label="Next steps" value={briefing.transitions.map(item => `${item.outcome_key} → ${item.to_step_uid ? normalizeDisplayName(campaign.steps.find(s => s.uid === item.to_step_uid)?.title, item.to_step_uid) ?? "Step name unavailable" : "Finish"}${item.delay_seconds ? ` after ${Math.round(item.delay_seconds / 3600)}h` : ""}`).join("\n")} />
        <Fact label="Inputs" value={Object.keys(briefing.inputs).length ? <pre className="campaign-markdown">{JSON.stringify(briefing.inputs, null, 2)}</pre> : "None"} />
        <Fact label="Contact" value={String(briefing.contact.display_name ?? participant.contact_display_name)} />
      </dl></div>
      {briefing.prompt ? <><h3>Prompt: {briefing.prompt.name} (v{briefing.prompt.version})</h3><pre className="campaign-markdown">{briefing.prompt.content_markdown}</pre></> : null}
    </div> : null}
    {action === "complete" && briefing?.prepared_with ? <form className="campaign-form" onSubmit={event => { event.preventDefault(); const parsed = parseResult(briefing.prompt?.result_fields ?? [], raw); if (!outcome) { setError("Choose the outcome."); return; } if (parsed.issue) { setError(parsed.issue); return; } if (!cleanEvidence.length) { setError("Record at least one evidence item."); return; } void run(() => campaignApi.complete(api, { ...base, task_expected_version: briefing.task.version, outcome_key: outcome, result: parsed.result, evidence: cleanEvidence, prepared_with: briefing.prepared_with! }), "Outcome accepted and the participant routed."); }}>
      <h3>Submit outcome</h3>
      <FormField help="Choose the observed outcome that determines where this participant goes next." label="Outcome" required><SelectControl aria-label="Outcome" className="campaign-select" onChange={event => setOutcome(event.target.value)} value={outcome}><option value="">Choose…</option>{briefing.step.outcomes.map(item => <option key={item.key} value={item.key}>{item.label} ({item.key})</option>)}</SelectControl></FormField>
      {(briefing.prompt?.result_fields ?? []).map(field => <FormField help={resultHelp(field)} key={field.key} label={field.key} required={field.required}>{field.type === "object" || field.type === "array" ? <Textarea placeholder={resultFormat[field.type].example} onChange={event => setRaw({ ...raw, [field.key]: event.target.value })} rows={3} value={raw[field.key] ?? ""} /> : <Input placeholder={resultFormat[field.type].example} onChange={event => setRaw({ ...raw, [field.key]: event.target.value })} value={raw[field.key] ?? ""} />}</FormField>)}
      <EvidenceFields items={evidence} onChange={setEvidence} required />
      <div className="campaign-form__actions"><Button onClick={() => setAction(null)} type="button">Cancel</Button><Button pending={pending} type="submit" variant="primary">Complete step</Button></div>
    </form> : null}
    {action === "wait" ? <form className="campaign-form" onSubmit={event => { event.preventDefault(); if (!wakeAt) { setError("Choose when to reconsider the task."); return; } void run(() => campaignApi.wait(api, { ...base, wake_at: new Date(wakeAt).toISOString(), evidence: cleanEvidence }), "Wait recorded."); }}>
      <h3>Wait</h3><FormField help="Set the date and time to review this still-open task again." description="The task stays open; the wake time never infers an outcome." label="Reconsider at" required><Input onChange={event => setWakeAt(event.target.value)} type="datetime-local" value={wakeAt} /></FormField>
      <EvidenceFields items={evidence} onChange={setEvidence} />
      <div className="campaign-form__actions"><Button onClick={() => setAction(null)} type="button">Cancel</Button><Button pending={pending} type="submit" variant="primary">Record wait</Button></div>
    </form> : null}
    {action === "block" ? <form className="campaign-form" onSubmit={event => { event.preventDefault(); if (!reason.trim()) { setError("Describe what blocks the task."); return; } void run(() => campaignApi.block(api, { ...base, blocked_reason: reason.trim(), evidence: cleanEvidence }), "Block recorded."); }}>
      <h3>Block</h3><FormField help="Describe what stops work and what would let it resume." label="Blocked reason" required><Input placeholder="Waiting for the Contact to confirm a meeting time" maxLength={500} onChange={event => setReason(event.target.value)} value={reason} /></FormField>
      <EvidenceFields items={evidence} onChange={setEvidence} />
      <div className="campaign-form__actions"><Button onClick={() => setAction(null)} type="button">Cancel</Button><Button pending={pending} type="submit" variant="primary">Record block</Button></div>
    </form> : null}
    {action === "report" ? <form className="campaign-form" onSubmit={event => { event.preventDefault(); if (!cleanEvidence.length) { setError("Record at least one evidence item."); return; } const parsed = parseResult((briefing?.prompt?.result_fields ?? []).map(field => ({ ...field, required: false })), raw); if (parsed.issue) { setError(parsed.issue); return; } void run(() => campaignApi.report(api, { ...base, evidence: cleanEvidence, result: Object.keys(parsed.result).length ? parsed.result : null }), "Facts recorded."); }}>
      <h3>Report facts</h3><p className="campaign-muted">Record what actually happened without completing or routing. Partial result fields are merged into the stored result.</p>
      {(briefing?.prompt?.result_fields ?? []).map(field => <FormField help={resultHelp(field)} key={field.key} label={field.key}><Input placeholder={resultFormat[field.type].example} onChange={event => setRaw({ ...raw, [field.key]: event.target.value })} value={raw[field.key] ?? ""} /></FormField>)}
      <EvidenceFields items={evidence} onChange={setEvidence} required />
      <div className="campaign-form__actions"><Button onClick={() => setAction(null)} type="button">Cancel</Button><Button pending={pending} type="submit" variant="primary">Record facts</Button></div>
    </form> : null}
    {action === "reconcile" ? <form className="campaign-form" onSubmit={event => { event.preventDefault(); void run(() => campaignApi.reconcile(api, { ...base, action: reconcile, ...(reconcile === "cancel" ? (reroute === "finish" ? { finish: true } : { next_step_uid: reroute }) : {}) }), "Reconciled."); }}>
      <h3>Reconcile</h3>
      <FormField help="Choose how to resolve the task after the sequence changed." label="Action" required><SelectControl aria-label="Action" className="campaign-select" onChange={event => setReconcile(event.target.value as typeof reconcile)} value={reconcile}>
        <option value="reopen">Reopen: refresh the briefing and continue</option>
        {record.state === "blocked" && record.outcome_key ? <option value="resume">Resume: accept the stored result against the current graph</option> : null}
        {canArchive ? <option value="cancel">Cancel: archive the task and reroute or finish</option> : null}
      </SelectControl></FormField>
      {reconcile === "cancel" ? <FormField help="Choose what happens to the participant once this task is cancelled." label="Then" required><SelectControl aria-label="Then" className="campaign-select" onChange={event => setReroute(event.target.value)} value={reroute}><option value="finish">Finish the participant</option>{unvisited.map(item => <option key={item.uid} value={item.uid}>Continue at {item.title}</option>)}</SelectControl></FormField> : null}
      <div className="campaign-form__actions"><Button onClick={() => setAction(null)} type="button">Cancel</Button><Button pending={pending} type="submit" variant="primary">Apply</Button></div>
    </form> : null}
  </ApplicationCard>;
}

export function ParticipantDetail({ api, bootstrap, navigate, uid }: Props & { uid: string }) {
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [pending, setPending] = useState(false);
  const [reroute, setReroute] = useState("");
  const canEdit = bootstrap.capabilities.includes("crm.edit");
  const canCreate = bootstrap.capabilities.includes("crm.create");
  const canArchive = bootstrap.capabilities.includes("crm.archive");
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(null);
    campaignApi.participant(api, uid, controller.signal).then(async next => { const owner = await campaignApi.get(api, next.campaign_uid, controller.signal); if (!controller.signal.aborted) { setParticipant(next); setCampaign(owner); } })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load the participant."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, uid, refresh]);
  const changed = (next: Participant, message?: string) => { setParticipant(next); setNotice(message ?? null); setError(null); };
  async function command(work: () => Promise<Participant | { participant: Participant; created?: boolean }>, success: string) {
    if (pending) return;
    setPending(true); setError(null);
    try { const result = await work(); changed("participant" in result ? result.participant : result, "created" in result && result.created === false ? "The task already existed; nothing new was created." : success); }
    catch (cause) { setError(cause instanceof Error ? `${cause.message} Read the saved participant before trying again.` : "The command failed."); }
    finally { setPending(false); }
  }
  const stepTitle = (stepUid: string | null) => stepUid ? normalizeDisplayName(campaign?.steps.find(step => step.uid === stepUid)?.title, stepUid) ?? "Step name unavailable" : "—";
  const current = participant?.next_step_uid ? participant.progress.find(record => record.step_uid === participant.next_step_uid) : undefined;
  const dueNow = !!participant && participant.status === "active" && !!participant.next_step_uid && !current;
  const unvisited = campaign?.steps.filter(step => !step.archived_at && !participant?.progress.some(record => record.step_uid === step.uid)) ?? [];
  const summary = participant ? <EntitySummary summary={{ entity: { id: participant.uid, type: "outreach-sequence-participant", title: participant.contact_display_name }, badges: [{ key: "status", label: humanize(participant.status), tone: participant.status === "active" ? "success" : participant.status === "withdrawn" ? "danger" : "neutral" }], inline_fields: [{ key: "campaign", label: "Outreach sequence", value: campaign?.name ?? "—" }, { key: "next", label: "Current step", value: participant.next_step_uid ? stepTitle(participant.next_step_uid) : participant.status === "completed" ? "Finished" : "—" }, { key: "eligible", label: "Eligible", value: formatDate(participant.eligible_at) }, { key: "version", label: "Version", value: participant.version }], highlight_fields: [], stats: [{ key: "tasks", label: "Tasks", display: String(participant.progress.length), value: participant.progress.length }, { key: "blocked", label: "Blocked", display: String(participant.progress.filter(record => record.state === "blocked").length), value: participant.progress.filter(record => record.state === "blocked").length }] }} /> : null;
  return <ApplicationPage maxWidth="wide"><ApplicationPageStack><ResourceDetailShell activeTabId="progress" breadcrumbs={[{ id: "outreach-sequences", label: "Outreach Sequences", onSelect: () => navigate(pagePath.sequences) }, ...(campaign ? [{ id: campaign.uid, label: campaign.name, onSelect: () => navigate(`${pagePath.sequences}/${campaign.uid}`) }] : []), ...(participant ? [{ id: uid, label: participant.contact_display_name }] : [])]} error={error} loading={loading} onTabChange={() => undefined} summary={summary} tabs={[{ id: "progress", label: "Progress" }]}
    headerActions={<div className="campaign-actions"><Button disabled={pending} onClick={() => setRefresh(value => value + 1)}>Read saved version</Button>{participant ? <Link href={`/contacts/${encodeURIComponent(participant.contact_uid)}`} label="Open contact" navigate={navigate} /> : null}</div>}>
    {participant && campaign ? <div className="campaign-stack">
      {notice ? <p className="campaign-notice" role="status">{notice}</p> : null}
      <ApplicationCard header={<h3>Next action</h3>}>
        <p className="campaign-muted">{participant.status !== "active" ? `This participant is ${humanize(participant.status)}.` : dueNow ? `The next task (${stepTitle(participant.next_step_uid)}) can be created${participant.eligible_at && new Date(participant.eligible_at) > new Date() ? ` from ${formatDate(participant.eligible_at)}` : " now"}.` : current ? `Working on ${stepTitle(participant.next_step_uid)} (${humanize(current.state)}).` : "Nothing is scheduled."}</p>
        <div className="campaign-actions">
          {dueNow && canCreate && canEdit ? <Button disabled={pending} onClick={() => void command(() => campaignApi.advance(api, participant.uid, participant.version), "Task created with its prompt assignment.")} pending={pending} type="button" variant="primary">Create next task</Button> : null}
          {canEdit && participant.status === "active" ? <Button disabled={pending} onClick={() => void command(() => campaignApi.patchParticipant(api, participant.uid, participant.version, { status: "paused" }), "Participant paused.")} type="button">Pause</Button> : null}
          {canEdit && participant.status === "paused" ? <Button disabled={pending} onClick={() => void command(() => campaignApi.patchParticipant(api, participant.uid, participant.version, { status: "active" }), "Participant resumed.")} type="button">Resume</Button> : null}
          {canEdit && canArchive && ["active", "paused"].includes(participant.status) ? <Button disabled={pending} onClick={() => { if (window.confirm("Withdraw this participant? Open sequence tasks are archived.")) void command(() => campaignApi.patchParticipant(api, participant.uid, participant.version, { status: "withdrawn" }), "Participant withdrawn."); }} type="button" variant="danger">Withdraw</Button> : null}
        </div>
        {canEdit && ["active", "paused"].includes(participant.status) && unvisited.length ? <div className="campaign-inline">
          <FormField help="Choose the next unused active step for this participant." description="Explicit reroute after a live edit; only steps without an instance can be chosen." label="Reroute to step"><SelectControl aria-label="Reroute to step" className="campaign-select" onChange={event => setReroute(event.target.value)} value={reroute}><option value="">Choose…</option>{unvisited.map(step => <option key={step.uid} value={step.uid}>{step.title}</option>)}</SelectControl></FormField>
          <Button disabled={pending || !reroute} onClick={() => void command(() => campaignApi.patchParticipant(api, participant.uid, participant.version, { next_step_uid: reroute }), "Participant rerouted.")} type="button">Reroute</Button>
        </div> : null}
      </ApplicationCard>
      {participant.progress.length ? [...participant.progress].reverse().map(record => <TaskWorkbench api={api} bootstrap={bootstrap} campaign={campaign} key={`${record.step_uid}:${participant.version}`} navigate={navigate} onChanged={changed} participant={participant} record={record} />) : <ApplicationCard header={<h3>Tasks</h3>}><p className="campaign-muted">No task has been created for this participant yet.</p></ApplicationCard>}
    </div> : null}
  </ResourceDetailShell></ApplicationPageStack></ApplicationPage>;
}
