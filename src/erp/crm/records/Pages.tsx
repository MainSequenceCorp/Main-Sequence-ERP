import { EmailCollection } from "../emails/EmailCollection";
import { normalizeDisplayName } from "../../reference-display";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell, ResourceIconLabelCell, ResourceListPage, ResourceStatusCell } from "@dev-mainsequence/command-center-sdk/views";
import type { ResourceApplicationDefinition } from "@dev-mainsequence/command-center-sdk/resource";
import { type CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { createModuleDefinition, recordPath } from "./api";
import { ModuleEditor } from "./Editor";
import { PrompterRender } from "./PrompterRender";
import type { DiagnosisMatrix, SolutionSelling } from "../solution-selling/types";
import type { ModuleRecord, ModuleResource } from "./types";

type Navigate = (href: string) => void;
type PageProps = { api: CrmApi; bootstrap: Bootstrap; navigate: Navigate };

const descriptions: Record<ModuleResource, { plural: string; singular: string; description: string; basePath: string }> = {
  interactions: { plural: "Interactions", singular: "Interaction", description: "Plan and record calls, meetings, workshops, and email exchanges across CRM.", basePath: "/interactions" },
  leads: { plural: "Leads", singular: "Lead", description: "Selected Contacts to pursue, their progress, and their next action.", basePath: "/solution-selling/leads" },
  "prospecting-profiles": { plural: "Prospecting profiles", singular: "Prospecting profile", description: "Reusable business role and potential-pain guidance to test with buyers.", basePath: "/solution-selling/prospecting-profiles" },
  prompters: { plural: "Prompters", singular: "Prompter", description: "Reusable templates that produce reviewable drafts, never automatic messages.", basePath: "/solution-selling/prompters" },
  assessments: { plural: "Opportunities", singular: "Opportunity assessment", description: "Maintain the Solution Selling understanding of an existing Deal.", basePath: "/solution-selling/opportunities" },
  diagnoses: { plural: "Diagnoses", singular: "Diagnosis", description: "Record conversation-specific reasons, impact, and capability questions.", basePath: "/solution-selling/diagnoses" },
};

const raw = (item: ModuleRecord) => item as unknown as Record<string, unknown>;
const field = (item: ModuleRecord, key: string): string => {
  const value = raw(item)[key];
  return typeof value === "string" && value.trim() ? value : "—";
};
const date = (value: unknown): string => typeof value === "string" && value ? new Date(value).toLocaleString() : "—";
type Person = { contact_uid?: string | null; email?: string | null; display_name?: string | null; role?: string };
const people = (item: ModuleRecord): Person[] => Array.isArray(raw(item).participants) ? raw(item).participants as Person[] : [];
const personLabel = (person: Person): string => normalizeDisplayName(person.display_name, person.contact_uid ?? undefined)
  ?? normalizeDisplayName(person.email, person.contact_uid ?? undefined) ?? (person.contact_uid ? "Contact name unavailable" : "Unknown person");

function relatedName(item: ModuleRecord, nameKey: string, uidKey: string, unavailable: string): string {
  const data = raw(item);
  const uid = typeof data[uidKey] === "string" ? data[uidKey] : undefined;
  return normalizeDisplayName(data[nameKey], uid) ?? (uid ? unavailable : "—");
}

function title(resource: ModuleResource, item: ModuleRecord): string {
  return resource === "interactions" ? field(item, "subject")
    : resource === "leads" ? field(item, "contact_display_name")
      : resource === "assessments" ? normalizeDisplayName(raw(item).display_name) ?? "Opportunity assessment"
        : resource === "diagnoses" ? field(item, "business_issue")
          : field(item, "name");
}

function columns(resource: ModuleResource): ResourceApplicationDefinition<ModuleRecord, string>["columns"] {
  const identity = { id: "identity", header: descriptions[resource].singular, importance: "primary" as const, renderCell: (item: ModuleRecord) => <ResourceIconLabelCell label={title(resource, item)} /> };
  const updated = { id: "updated", header: "Updated", importance: "tertiary" as const, renderCell: (item: ModuleRecord) => date(item.updated_at) };
  switch (resource) {
    case "interactions": return [identity, { id: "people", header: "People", importance: "secondary", renderCell: item => people(item).map(personLabel).join(", ") || "—" }, { id: "kind", header: "Kind", importance: "secondary", getValue: item => field(item, "kind") }, { id: "status", header: "Status", importance: "secondary", renderCell: item => <ResourceStatusCell label={field(item, "status")} /> }, { id: "scheduled", header: "Scheduled", importance: "tertiary", renderCell: item => date(raw(item).scheduled_at) }];
    case "leads": return [{ ...identity, header: "Contact" }, { id: "company", header: "Company", importance: "secondary", renderCell: item => field(item, "company_name") === "—" ? "No company" : field(item, "company_name") }, { id: "status", header: "Status", importance: "secondary", renderCell: item => <ResourceStatusCell label={field(item, "status").replaceAll("_", " ")} /> }, { id: "next-task", header: "Next Task", importance: "secondary", renderCell: item => field(item, "next_task_uid") === "—" ? "No next action" : (field(item, "next_task_text") === "—" ? "Open next Task" : field(item, "next_task_text")) }, updated];
    case "prospecting-profiles": return [identity, { id: "role", header: "Role", importance: "secondary", getValue: item => field(item, "role") }, { id: "market", header: "Market context", importance: "secondary", getValue: item => field(item, "market_context") }, { id: "pain", header: "Potential pain", importance: "tertiary", getValue: item => field(item, "potential_pain") }];
    case "prompters": return [identity, { id: "kind", header: "Kind", importance: "secondary", getValue: item => field(item, "kind") }, updated];
    case "assessments": return [identity, { id: "company", header: "Company", importance: "secondary", renderCell: item => relatedName(item, "company_name", "company_uid", "Company name unavailable") }, { id: "pain", header: "Pain summary", importance: "secondary", getValue: item => field(item, "pain_summary") }, updated];
    case "diagnoses": return [identity, { id: "contact", header: "Contact", importance: "secondary", renderCell: item => relatedName(item, "contact_display_name", "contact_uid", "Contact name unavailable") }, { id: "interaction", header: "Interaction", importance: "secondary", renderCell: item => relatedName(item, "interaction_subject", "interaction_uid", "Interaction subject unavailable") }, updated];
  }
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return <div><dt>{label}</dt><dd>{value || "—"}</dd></div>;
}

function RecordLink({ uid, href, label, navigate, displayLabel }: { uid: string | null; href: string; label: string; navigate: Navigate; displayLabel?: string }) {
  if (!uid) return <>—</>;
  return <a href={`${href}/${encodeURIComponent(uid)}`} onClick={event => { if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); navigate(`${href}/${encodeURIComponent(uid)}`); } }}>{normalizeDisplayName(displayLabel, uid) ?? `Open ${label.toLowerCase()}`}</a>;
}

function MatrixSummary({ matrix }: { matrix: DiagnosisMatrix }) {
  return <div className="solution-matrix-summary">
    {(["open", "control", "confirming"] as const).map(approach => <section key={approach}><h3>{approach === "control" ? "Control / focused" : approach[0].toUpperCase() + approach.slice(1)}</h3>
      {(["reasons", "impact", "capabilities"] as const).map(subject => <div key={subject}><h4>{subject[0].toUpperCase() + subject.slice(1)}</h4>
        {matrix[approach][subject].length ? <ol>{matrix[approach][subject].map((entry, index) => <li key={index}><strong>{entry.question}</strong><p>{entry.answer ?? "Not answered yet"}</p></li>)}</ol> : <p>No questions yet.</p>}
      </div>)}
    </section>)}
  </div>;
}

function Overview({ item, resource, navigate, bootstrap }: { item: ModuleRecord; resource: ModuleResource; navigate: Navigate; bootstrap: Bootstrap }) {
  const data = raw(item);
  if (resource === "interactions") return <div className="solution-overview"><dl>
    <Fact label="People" value={people(item).length ? <ul>{people(item).map((person, index) => <li key={index}>{person.contact_uid ? <RecordLink href="/contacts" label="Contact" displayLabel={personLabel(person)} navigate={navigate} uid={person.contact_uid} /> : personLabel(person)}{person.role === "organizer" ? " · Organizer" : ""}</li>)}</ul> : "No people recorded"} />
    <Fact label="Company" value={<RecordLink href="/companies" label="Company" navigate={navigate} uid={data.company_uid as string | null} />} />
    <Fact label="Deal" value={<RecordLink href="/deals" label="Deal" navigate={navigate} uid={data.deal_uid as string | null} />} />
    <Fact label="Kind" value={field(item, "kind")} /><Fact label="Status" value={field(item, "status")} />
    <Fact label="Scheduled" value={date(data.scheduled_at)} /><Fact label="Occurred" value={date(data.occurred_at)} />
    <Fact label="Objective" value={field(item, "objective")} /><Fact label="Research notes" value={field(item, "research_notes")} />
    <Fact label="Discussion plan" value={field(item, "discussion_plan")} /><Fact label="Outcome notes" value={field(item, "outcome_notes")} /><Fact label="Next steps" value={field(item, "next_steps")} />
  </dl></div>;
  if (resource === "leads") return <div className="solution-overview"><dl>
    <Fact label="Contact" value={<RecordLink displayLabel={title(resource, item)} href="/contacts" label="Contact" navigate={navigate} uid={data.contact_uid as string} />} />
    <Fact label="Company" value={data.company_uid ? <RecordLink displayLabel={field(item, "company_name")} href="/companies" label="Company" navigate={navigate} uid={data.company_uid as string} /> : "No company"} />
    <Fact label="Prospecting profile" value={<RecordLink href="/solution-selling/prospecting-profiles" label="Profile" navigate={navigate} uid={data.profile_uid as string | null} />} />
    <Fact label="Owner" value={data.owner_uid ? (
      data.owner_uid === bootstrap.current_user.uid
        ? normalizeDisplayName(bootstrap.current_user.display_name, bootstrap.current_user.uid) ?? "Current user"
        : relatedName(item, "owner_display_name", "owner_uid", "Owner name unavailable")
    ) : "Unassigned"} />
    <Fact label="Status" value={field(item, "status").replaceAll("_", " ")} />
    <Fact label="Next Task" value={<RecordLink href="/tasks" label="Task" navigate={navigate} uid={data.next_task_uid as string | null} />} />
    <Fact label="Notes" value={field(item, "notes")} />
  </dl></div>;
  if (resource === "prospecting-profiles") return <div className="solution-overview"><dl>
    <Fact label="Market context" value={field(item, "market_context")} /><Fact label="Business role" value={field(item, "role")} />
    <Fact label="Potential pain" value={field(item, "potential_pain")} />
    <Fact label="Likely reasons" value={(data.likely_reasons as string[]).join(" · ")} /><Fact label="Likely impacts" value={(data.likely_impacts as string[]).join(" · ")} />
    <Fact label="Research guidance" value={field(item, "research_guidance")} /><Fact label="Opening message" value={field(item, "opening_message")} /><Fact label="Suggested next commitment" value={field(item, "suggested_next_commitment")} />
  </dl>{data.diagnosis_template ? <><h2>Prepared questions</h2><MatrixSummary matrix={data.diagnosis_template as DiagnosisMatrix} /></> : null}</div>;
  if (resource === "prompters") {
    const constraints = (data.constraints ?? {}) as { max_characters?: number | null; max_subject_characters?: number | null };
    return <div className="solution-overview"><dl><Fact label="Kind" value={field(item, "kind")} /><Fact label="Description" value={field(item, "description")} /><Fact label="Body character limit" value={constraints.max_characters ?? "No business limit"} /><Fact label="Subject character limit" value={constraints.max_subject_characters ?? "No business limit"} /></dl>{data.subject_template != null ? <><h2>Subject template</h2><pre>{String(data.subject_template)}</pre></> : null}<h2>Body template</h2><pre>{field(item, "template")}</pre></div>;
  }
  if (resource === "assessments") {
    const assessment = item as SolutionSelling;
    const playerLabels = new Map(assessment.key_players.map((player, index) => [player.contact_uid, `Key player ${index + 1}`]));
    return <div className="solution-overview"><dl>
      <Fact label="Deal" value={<RecordLink href="/deals" label="Deal" navigate={navigate} uid={assessment.deal_uid} />} />
      <Fact label="Company" value={<RecordLink href="/companies" label="Company" navigate={navigate} uid={assessment.company_uid} />} />
      <Fact label="Pain summary" value={assessment.pain_summary} /><Fact label="Pain Contact" value={<RecordLink href="/contacts" label="Contact" navigate={navigate} uid={assessment.pain_contact_uid} />} />
      <Fact label="Power summary" value={assessment.power_summary} /><Fact label="Power Contact" value={<RecordLink href="/contacts" label="Contact" navigate={navigate} uid={assessment.power_contact_uid} />} />
      <Fact label="Sponsor Contact" value={<RecordLink href="/contacts" label="Contact" navigate={navigate} uid={assessment.sponsor_contact_uid} />} />
      <Fact label="Vision summary" value={assessment.vision_summary} /><Fact label="Value summary" value={assessment.value_summary} /><Fact label="Control summary" value={assessment.control_summary} /><Fact label="Evaluation plan" value={assessment.evaluation_plan} />
    </dl><h2>Key players</h2>{assessment.key_players.length ? <ul>{assessment.key_players.map(player => <li key={player.contact_uid}><RecordLink href="/contacts" label="Contact" displayLabel={playerLabels.get(player.contact_uid)} navigate={navigate} uid={player.contact_uid} /> · {player.pain ?? "Pain not yet known"} ({player.status}){player.reasons.length ? ` · Reasons: ${player.reasons.join("; ")}` : ""}</li>)}</ul> : <p>No key players recorded.</p>}
      <h2>Pain chain</h2>{assessment.pain_chain.length ? <ul>{assessment.pain_chain.map((link, index) => <li key={index}>{playerLabels.get(link.from_contact_uid) ?? "Key player unavailable"} → {playerLabels.get(link.to_contact_uid) ?? "Key player unavailable"} · {link.explanation} ({link.status})</li>)}</ul> : <p>No links recorded.</p>}
    </div>;
  }
  const matrix = data.matrix as DiagnosisMatrix;
  return <div className="solution-overview"><dl>
    <Fact label="Interaction" value={<RecordLink href="/interactions" label="Interaction" navigate={navigate} uid={data.interaction_uid as string} />} />
    <Fact label="Contact" value={<RecordLink href="/contacts" label="Contact" navigate={navigate} uid={data.contact_uid as string} />} />
    <Fact label="Opportunity assessment" value={<RecordLink href="/solution-selling/opportunities" label="Opportunity" navigate={navigate} uid={data.solution_selling_uid as string | null} />} />
    <Fact label="Business issue" value={field(item, "business_issue")} /><Fact label="Conclusion" value={field(item, "conclusion")} />
  </dl><h2>Questions and answers</h2><MatrixSummary matrix={matrix} /></div>;
}


function CollectionPage({ api, bootstrap, navigate, resource }: PageProps & { resource: ModuleResource }) {
  const info = descriptions[resource];
  const definition = useMemo(() => createModuleDefinition(api, resource, info.plural, info.singular, columns(resource)), [api, resource, info.plural, info.singular]);
  const canCreate = bootstrap.capabilities.includes("crm.create");
  return <ApplicationPage maxWidth="full"><ApplicationPageStack>
    <ResourceListPage definition={definition} emptyContent={`No ${info.plural.toLowerCase()} have been recorded yet.`} navigation={{ open: intent => navigate(`${info.basePath}/${encodeURIComponent(String(intent.uid))}`) }} pageSize={25} primaryActions={canCreate ? [{ id: "create", label: `New ${info.singular.toLowerCase()}`, tone: "primary", onSelect: () => navigate(`${info.basePath}/new`) }] : undefined} refreshable searchable searchPlaceholder={resource === "leads" ? "Search contact name, email or company" : `Search ${info.plural.toLowerCase()}`} tablePresentation="auto" />
  </ApplicationPageStack></ApplicationPage>;
}

function DetailPage({ api, bootstrap, navigate, resource, uid, initialRecord }: PageProps & { resource: ModuleResource; uid: string; initialRecord?: ModuleRecord }) {
  const info = descriptions[resource];
  const [item, setItem] = useState<ModuleRecord | null>(initialRecord ?? null);
  const [loading, setLoading] = useState(!initialRecord);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");
  useEffect(() => {
    if (initialRecord) return;
    const controller = new AbortController(); setLoading(true); setError(null);
    void api.request<ModuleRecord>({ path: recordPath(resource, uid), signal: controller.signal })
      .then(setItem).catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "The record could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, resource, uid, initialRecord]);
  const summary = item ? <EntitySummary summary={{ entity: { id: item.uid, type: resource, title: title(resource, item) }, badges: [], inline_fields: [{ key: "updated", label: "Updated", value: date(item.updated_at) }], highlight_fields: [], stats: [] }} /> : null;
  const canEdit = bootstrap.capabilities.includes("crm.edit");
  const tabs = [{ id: "overview", label: "Overview" }, ...(["interactions", "leads"].includes(resource) ? [{ id: "emails", label: "Email conversations" }] : []), ...(canEdit ? [{ id: "edit", label: "Edit" }] : []), ...(resource === "prompters" ? [{ id: "render", label: "Render draft" }] : [])];
  return <ApplicationPage maxWidth="wide"><ApplicationPageStack>
    <ResourceDetailShell activeTabId={tab} breadcrumbs={[{ id: resource, label: info.plural, onSelect: () => navigate(info.basePath) }]} error={error} loading={loading} onTabChange={setTab} summary={summary} tabs={tabs}
      headerActions={resource === "prompters" && canEdit && item && !loading && !error && tab !== "edit" ? <Button onClick={() => setTab("edit")} type="button" variant="primary">Edit prompter</Button> : undefined}>
      {item && tab === "emails" && resource === "interactions" ? <EmailCollection api={api} navigate={navigate} embedded filters={{ interaction_uid: item.uid }} /> : null}
      {item && tab === "emails" && resource === "leads" ? <EmailCollection api={api} navigate={navigate} embedded filters={{ lead_uid: item.uid }} /> : null}
      {item && tab === "overview" ? <Overview item={item} navigate={navigate} resource={resource} bootstrap={bootstrap} /> : null}
      {item && tab === "edit" ? <ModuleEditor api={api} bootstrap={bootstrap} key={`${item.uid}:${item.version}`} onCancel={() => setTab("overview")} onSaved={saved => { setItem(saved); setTab("overview"); }} record={item} resource={resource} /> : null}
      {item && tab === "render" && resource === "prompters" ? <PrompterRender api={api} uid={item.uid} /> : null}
    </ResourceDetailShell>
  </ApplicationPageStack></ApplicationPage>;
}

function NewPage({ api, bootstrap, navigate, resource, onCreated }: PageProps & { resource: ModuleResource; onCreated: (record: ModuleRecord) => void }) {
  const info = descriptions[resource];
  return <ApplicationPage maxWidth="wide"><ApplicationPageHeader eyebrow={resource === "interactions" ? "CRM" : "Solution Selling"} title={`New ${info.singular.toLowerCase()}`} description={info.description} /><ApplicationPageStack>
    <ModuleEditor api={api} bootstrap={bootstrap} onCancel={() => navigate(info.basePath)} onSaved={saved => { onCreated(saved); navigate(`${info.basePath}/${encodeURIComponent(saved.uid)}`); }} record={null} resource={resource} />
  </ApplicationPageStack></ApplicationPage>;
}

function ModuleRoute({ api, bootstrap, navigate, resource, uid }: PageProps & { resource: ModuleResource; uid?: string }) {
  const created = useRef<{ resource: ModuleResource; record: ModuleRecord } | null>(null);
  useEffect(() => {
    if (created.current?.resource !== resource || created.current?.record.uid !== uid) created.current = null;
  }, [resource, uid]);
  const initialRecord = created.current?.resource === resource && created.current.record.uid === uid ? created.current.record : undefined;
  return uid === "new" ? <NewPage api={api} bootstrap={bootstrap} navigate={navigate} onCreated={record => { created.current = { resource, record }; }} resource={resource} />
    : uid ? <DetailPage api={api} bootstrap={bootstrap} initialRecord={initialRecord} key={`${resource}:${uid}`} navigate={navigate} resource={resource} uid={uid} />
      : <CollectionPage api={api} bootstrap={bootstrap} navigate={navigate} resource={resource} />;
}

export function InteractionRoute(props: PageProps & { parts: string[] }) {
  return <ModuleRoute {...props} resource="interactions" uid={props.parts[1]} />;
}

export function SolutionSellingRoute(props: PageProps & { parts: string[] }) {
  const requested = props.parts[1];
  const resource: ModuleResource = requested === "opportunities" ? "assessments"
    : requested === "leads" || requested === "prospecting-profiles" || requested === "prompters" || requested === "diagnoses" ? requested
      : "leads";
  return <ModuleRoute {...props} resource={resource} uid={props.parts[2]} />;
}
