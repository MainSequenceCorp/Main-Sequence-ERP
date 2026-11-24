import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { normalizeDisplayName } from "../../reference-display";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell, ResourceIconLabelCell, ResourceListPage, ResourceStatusCell } from "@dev-mainsequence/command-center-sdk/views";
import { CrmApiError, type CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { campaignApi, campaignDefinition, formatDate, humanize, pagePath } from "./api";
import { GraphDesigner } from "./GraphDesigner";
import { EnrollForm, ParticipantDetail, ParticipantList } from "./ParticipantPages";
import { StepPromptsRoute } from "./StepPromptPages";
import type { Campaign, CampaignSummary } from "./types";
import "./campaigns.css";

type Navigate = (href: string) => void;
interface Props { api: CrmApi; bootstrap: Bootstrap; parts: string[]; navigate: Navigate }

function OutreachSequencesHelp() {
  return <Button onClick={() => window.open(pagePath.help, "_blank", "noopener,noreferrer")}>Outreach Sequences help</Button>;
}

function CampaignForm({ api, bootstrap, record, onSaved, onCancel }: { api: CrmApi; bootstrap: Bootstrap; record: Campaign | null; onSaved: (item: Campaign) => void; onCancel: () => void }) {
  const userName = normalizeDisplayName(bootstrap.current_user.display_name, bootstrap.current_user.uid);
  const [name, setName] = useState(record?.name ?? "");
  const [objective, setObjective] = useState(record?.objective ?? "");
  const [context, setContext] = useState(record ? JSON.stringify(record.context, null, 2) : "{\n  \"offer\": \"\"\n}");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || conflict) return;
    let parsed: Record<string, unknown>;
    try { parsed = context.trim() ? JSON.parse(context) : {}; if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(); } catch { setError("Context must be a JSON object of the facts the outreach sequence shares, such as the offer terms."); return; }
    if (!name.trim()) { setError("Provide an outreach sequence name."); return; }
    if (!objective.trim()) { setError("Write the objective in Markdown."); return; }
    setPending(true); setError(null);
    try {
      if (record) {
        const changes: Record<string, unknown> = {};
        if (name.trim() !== record.name) changes.name = name.trim();
        if (objective !== record.objective) changes.objective = objective;
        if (JSON.stringify(parsed) !== JSON.stringify(record.context)) changes.context = parsed;
        if (!Object.keys(changes).length) { setError("Nothing changed."); return; }
        onSaved(await campaignApi.patch(api, record.uid, record.version, changes));
      } else onSaved(await campaignApi.create(api, { name: name.trim(), objective, owner_uid: bootstrap.current_user.uid, context: parsed }));
    } catch (cause) {
      if (cause instanceof CrmApiError && cause.status === 409) { setConflict(true); setError("The outreach sequence changed since you loaded it. Read the saved version; your edits are kept here."); }
      else setError(cause instanceof Error ? cause.message : "The outreach sequence could not be saved.");
    } finally { setPending(false); }
  }
  return <form className="campaign-form" onSubmit={submit}>
    <ApplicationCard header={<h2>{record ? "Edit outreach sequence" : "New outreach sequence"}</h2>}>
      <FormField help="Use a name that identifies the audience or purpose of this outreach sequence." disabled={pending} label="Name" required><Input placeholder="Retail onboarding outreach" onChange={event => setName(event.target.value)} required value={name} /></FormField>
      <FormField help="Describe what the sequence should achieve and how you will recognize success." description="Markdown: the intended business outcome and success criteria." disabled={pending} label="Objective" required><Textarea placeholder="Schedule discovery calls with five new retailers." onChange={event => setObjective(event.target.value)} required rows={5} value={objective} /></FormField>
      <FormField help="Enter facts that apply to every participant and can be reused in step prompts." description="JSON object of user-supplied facts (audience, offer terms, language, channel). Prompts read it as campaign.context.<key>." disabled={pending} label="Shared context"><Textarea placeholder={"{\"audience\": \"Independent retailers\", \"language\": \"English\"}"} onChange={event => setContext(event.target.value)} rows={6} value={context} /></FormField>
      {!record ? <p className="campaign-muted">{userName ? `You (${userName})` : "You"} become the owner and default task owner. Outreach sequences start as drafts.</p> : null}
    </ApplicationCard>
    {error ? <p className="campaign-alert" role="alert">{error}</p> : null}
    <div className="campaign-form__actions"><Button disabled={pending} onClick={onCancel} type="button">Cancel</Button><Button disabled={pending || conflict} pending={pending} type="submit" variant="primary">{record ? "Save changes" : "Create outreach sequence"}</Button></div>
  </form>;
}

function ComparisonsPanel({ campaign }: { campaign: Campaign }) {
  const title = (uid: string | null) => uid
    ? normalizeDisplayName(campaign.steps.find(step => step.uid === uid)?.title, uid) ?? "Step name unavailable"
    : "—";
  if (!campaign.comparisons.length) return <p className="campaign-muted">No A/B assignments yet. Comparisons appear once a step with two variants has created tasks.</p>;
  return <div className="campaign-stack">{campaign.comparisons.map(report => <ApplicationCard header={<h3>{title(report.step_uid)} · {report.comparison_key}{report.current ? "" : " (earlier comparison)"}</h3>} key={`${report.step_uid}:${report.comparison_key}`}>
    <p className="campaign-muted">Metric: {title(report.metric_step_uid)} reaching {report.success_outcome_keys.join(", ") || "—"} within {report.observation_window_seconds ? `${Math.round(report.observation_window_seconds / 86400)} days` : "—"} of assignment. Control: {report.control_variant_key ?? "—"}. Counts are descriptive; no winner is declared.</p>
    <div className="campaign-table-wrap"><table className="campaign-table"><thead><tr><th>Variant</th><th>Assigned</th><th>Completed</th><th>Cancelled</th><th>Matured</th><th>Successes</th><th>Success rate</th><th>Changed exposure</th></tr></thead><tbody>
      {report.variants.map(variant => <tr key={variant.variant_key}><td>{variant.variant_key}</td><td>{variant.assigned}</td><td>{variant.completed}</td><td>{variant.cancelled}</td><td>{variant.matured}</td><td>{variant.successes}</td><td>{variant.success_rate === null ? "— (no matured assignments)" : `${Math.round(variant.success_rate * 100)}% of ${variant.matured}`}</td><td>{variant.changed_exposures}</td></tr>)}
    </tbody></table></div>
  </ApplicationCard>)}</div>;
}

function CampaignDetail({ api, bootstrap, navigate, uid, initialTab }: Omit<Props, "parts"> & { uid: string; initialTab?: string }) {
  const [item, setItem] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState(initialTab ?? "designer");
  const [refresh, setRefresh] = useState(0);
  const [pending, setPending] = useState(false);
  const canEdit = bootstrap.capabilities.includes("crm.edit");
  const canCreate = bootstrap.capabilities.includes("crm.create");
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(null);
    campaignApi.get(api, uid, controller.signal).then(next => { if (!controller.signal.aborted) setItem(next); })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load the outreach sequence."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, uid, refresh]);
  async function lifecycle(status: string) {
    if (!item || pending) return;
    setPending(true); setError(null); setNotice(null);
    try { setItem(await campaignApi.patch(api, item.uid, item.version, { status })); setNotice(`Outreach sequence is now ${status}.`); }
    catch (cause) { setError(cause instanceof Error ? `${cause.message} Read the saved version before trying again.` : "The status change failed."); }
    finally { setPending(false); }
  }
  async function archive() {
    if (!item || pending) return;
    if (!window.confirm(item.archived_at ? "Restore this outreach sequence?" : "Archive this outreach sequence? Participants keep their data; no task is created while archived.")) return;
    setPending(true); setError(null);
    try { setItem(await campaignApi.archive(api, item.uid, item.version, !item.archived_at)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The archive change failed."); }
    finally { setPending(false); }
  }
  const counts = item ? Object.entries(item.participant_counts).map(([status, count]) => `${count} ${humanize(status)}`).join(" · ") || "No participants" : "";
  const summary = item ? <EntitySummary summary={{ entity: { id: item.uid, type: "outreach-sequence", title: item.name }, badges: [{ key: "status", label: humanize(item.status), tone: item.status === "active" ? "success" : item.status === "paused" ? "warning" : "neutral" }, ...(item.archived_at ? [{ key: "archived", label: "Archived", tone: "warning" as const }] : []), ...(item.validation.runnable ? [] : [{ key: "graph", label: `${item.validation.diagnostics.length} graph issue(s)`, tone: "warning" as const }])], inline_fields: [{ key: "participants", label: "Participants", value: counts }, { key: "steps", label: "Steps", value: item.steps.filter(step => !step.archived_at).length }, { key: "version", label: "Version", value: item.version }, { key: "updated", label: "Updated", value: formatDate(item.updated_at) }], highlight_fields: [], stats: [] }} /> : null;
  const transitions: Record<string, string[]> = { draft: ["active"], active: ["paused", "completed"], paused: ["active", "completed"], completed: [] };
  return <ApplicationPage maxWidth="full"><ApplicationPageStack><ResourceDetailShell activeTabId={tab} breadcrumbs={[{ id: "outreach-sequences", label: "Outreach Sequences", onSelect: () => navigate(pagePath.sequences) }, ...(item ? [{ id: uid, label: item.name }] : [])]} error={error} loading={loading} onTabChange={setTab} summary={summary}
    tabs={[{ id: "designer", label: "Designer" }, { id: "participants", label: "Participants" }, { id: "comparisons", label: "A/B results" }, { id: "settings", label: "Settings" }]}
    headerActions={<div className="campaign-actions"><OutreachSequencesHelp />
      {item && canEdit && !item.archived_at ? transitions[item.status].map(status => <Button disabled={pending} key={status} onClick={() => void lifecycle(status)} type="button" variant={status === "active" ? "primary" : "secondary"}>{status === "active" ? (item.status === "draft" ? "Activate" : "Resume") : status === "paused" ? "Pause" : "Mark completed"}</Button>) : null}
      {item && bootstrap.capabilities.includes("crm.archive") ? <Button disabled={pending} onClick={() => void archive()} type="button">{item.archived_at ? "Restore" : "Archive"}</Button> : null}
      <Button disabled={pending} onClick={() => setRefresh(value => value + 1)} type="button">Read saved version</Button></div>}>
    {item ? <div className="campaign-stack">
      {notice ? <p className="campaign-notice" role="status">{notice}</p> : null}
      {tab === "designer" ? <>
        {!item.validation.runnable ? <ApplicationCard header={<h3>Graph status</h3>}><ul className="campaign-diagnostics">{item.validation.diagnostics.map((diagnostic, index) => <li key={index}><strong>{diagnostic.code}</strong>: {diagnostic.message}{diagnostic.step_uid ? ` (${normalizeDisplayName(item.steps.find(step => step.uid === diagnostic.step_uid)?.title, diagnostic.step_uid) ?? "Step name unavailable"})` : ""}</li>)}</ul></ApplicationCard> : null}
        <GraphDesigner api={api} bootstrap={bootstrap} campaign={item} onReload={() => setRefresh(value => value + 1)} onSaved={saved => { setItem(saved); setNotice("Graph saved."); }} />
      </> : null}
      {tab === "participants" ? <>
        {canCreate && !item.archived_at && item.status !== "completed" ? <ApplicationCard header={<h3>Enroll a contact</h3>}><EnrollForm api={api} campaign={item} onEnrolled={participant => { setNotice(`${participant.contact_display_name} enrolled.`); setRefresh(value => value + 1); }} /></ApplicationCard> : null}
        <ParticipantList api={api} campaign={item} navigate={navigate} refreshKey={refresh} />
      </> : null}
      {tab === "comparisons" ? <ComparisonsPanel campaign={item} /> : null}
      {tab === "settings" ? <>
        <div className="campaign-overview"><dl><div><dt>Owner</dt><dd>{item.owner_uid === bootstrap.current_user.uid ? normalizeDisplayName(bootstrap.current_user.display_name, item.owner_uid) ?? "Current user" : "Owner name unavailable"}</dd></div><div><dt>Objective</dt><dd>{item.objective}</dd></div><div><dt>Shared context</dt><dd><pre className="campaign-markdown">{JSON.stringify(item.context, null, 2)}</pre></dd></div></dl></div>
        {canEdit && !item.archived_at ? <CampaignForm api={api} bootstrap={bootstrap} key={item.version} onCancel={() => setTab("designer")} onSaved={saved => { setItem(saved); setNotice("Outreach sequence saved."); }} record={item} /> : null}
      </> : null}
    </div> : null}
  </ResourceDetailShell></ApplicationPageStack></ApplicationPage>;
}

export default function OutreachSequencesRoute({ api, bootstrap, parts, navigate }: Props) {
  const canCreate = bootstrap.capabilities.includes("crm.create");
  const [status, setStatus] = useState("all");
  const definition = useMemo(() => campaignDefinition<CampaignSummary>(api, "sequences", "Outreach Sequences", "Outreach sequence", [
    { id: "name", header: "Outreach sequence", importance: "primary", renderCell: item => <ResourceIconLabelCell label={item.name} /> },
    { id: "status", header: "Status", importance: "secondary", renderCell: item => <ResourceStatusCell label={humanize(item.status)} tone={item.status === "active" ? "success" : item.status === "paused" ? "warning" : "neutral"} /> },
    { id: "participants", header: "Participants", importance: "secondary", renderCell: item => Object.values(item.participant_counts).reduce((sum, count) => sum + count, 0) },
    { id: "updated", header: "Updated", importance: "tertiary", renderCell: item => formatDate(item.updated_at) },
  ]), [api]);
  if (parts[1] === "prompts") return <StepPromptsRoute api={api} bootstrap={bootstrap} navigate={navigate} parts={parts} />;
  if (parts[1] === "participants" && parts[2]) return <ParticipantDetail api={api} bootstrap={bootstrap} navigate={navigate} uid={parts[2]} />;
  if (parts[1] === "new") return <ApplicationPage maxWidth="wide"><ApplicationPageHeader actions={<OutreachSequencesHelp />} description="A live graph of prompted task definitions that each enrolled Contact follows by outcome." eyebrow="Outreach Sequences" title="New outreach sequence" /><ApplicationPageStack>
    {canCreate ? <CampaignForm api={api} bootstrap={bootstrap} onCancel={() => navigate(pagePath.sequences)} onSaved={item => navigate(`${pagePath.sequences}/${item.uid}`)} record={null} /> : <p role="alert">You do not have permission to create outreach sequences.</p>}
  </ApplicationPageStack></ApplicationPage>;
  if (parts[1]) return <CampaignDetail api={api} bootstrap={bootstrap} initialTab={parts[2]} navigate={navigate} uid={parts[1]} />;
  return <ApplicationPage maxWidth="full"><ApplicationPageStack><ResourceListPage definition={definition} emptyContent="No outreach sequences yet. Create one to design its task graph." filterDefinitions={[{ id: "status", label: "Status", value: status, options: [{ value: "all", label: "All active" }, { value: "draft", label: "Draft" }, { value: "active", label: "Running" }, { value: "paused", label: "Paused" }, { value: "completed", label: "Completed" }], onChange: setStatus }]} filters={status === "all" ? {} : { status }} headerAccessory={<OutreachSequencesHelp />} navigation={{ open: intent => navigate(`${pagePath.sequences}/${encodeURIComponent(String(intent.uid))}`) }} pageSize={25} primaryActions={canCreate ? [{ id: "create", label: "New outreach sequence", tone: "primary", onSelect: () => navigate(`${pagePath.sequences}/new`) }] : []} refreshable searchable searchPlaceholder="Search outreach sequences" tablePresentation="auto" /></ApplicationPageStack></ApplicationPage>;
}
