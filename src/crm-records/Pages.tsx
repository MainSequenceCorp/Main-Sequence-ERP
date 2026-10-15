import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, Field, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell, ResourceIconLabelCell, ResourceListPage, ResourceStatusCell } from "@dev-mainsequence/command-center-sdk/views";
import type { ResourceApplicationDefinition } from "@dev-mainsequence/command-center-sdk/resource";
import { type CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { createModuleDefinition, recordPath } from "./api";
import { ModuleEditor } from "./Editor";
import { ReferenceField } from "./fields";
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
const short = (value: string) => value.length > 16 ? `${value.slice(0, 8)}…` : value;
type Person = { contact_uid?: string | null; email?: string | null; display_name?: string | null; role?: string };
const people = (item: ModuleRecord): Person[] => Array.isArray(raw(item).participants) ? raw(item).participants as Person[] : [];
const personLabel = (person: Person): string => person.display_name || person.email || (person.contact_uid ? `Contact ${short(person.contact_uid)}` : "Unknown person");

function title(resource: ModuleResource, item: ModuleRecord): string {
  return resource === "interactions" ? field(item, "subject")
    : resource === "leads" ? field(item, "contact_display_name")
      : resource === "assessments" ? `Opportunity · ${short(field(item, "deal_uid"))}`
        : resource === "diagnoses" ? field(item, "business_issue")
          : field(item, "name");
}

function columns(resource: ModuleResource): ResourceApplicationDefinition<ModuleRecord, string>["columns"] {
  const identity = { id: "identity", header: descriptions[resource].singular, importance: "primary" as const, renderCell: (item: ModuleRecord) => <ResourceIconLabelCell label={title(resource, item)} /> };
  const updated = { id: "updated", header: "Updated", importance: "tertiary" as const, renderCell: (item: ModuleRecord) => date(item.updated_at) };
  switch (resource) {
    case "interactions": return [identity, { id: "people", header: "People", importance: "secondary", renderCell: item => people(item).map(personLabel).join(", ") || "—" }, { id: "kind", header: "Kind", importance: "secondary", getValue: item => field(item, "kind") }, { id: "status", header: "Status", importance: "secondary", renderCell: item => <ResourceStatusCell label={field(item, "status")} /> }, { id: "scheduled", header: "Scheduled", importance: "tertiary", renderCell: item => date(raw(item).scheduled_at) }];
    case "leads": return [{ ...identity, header: "Contact" }, { id: "company", header: "Company", importance: "secondary", renderCell: item => field(item, "company_name") === "—" ? "No company" : field(item, "company_name") }, { id: "status", header: "Status", importance: "secondary", renderCell: item => <ResourceStatusCell label={field(item, "status").replaceAll("_", " ")} /> }, { id: "next-task", header: "Next Task", importance: "secondary", renderCell: item => field(item, "next_task_uid") === "—" ? "No next action" : short(field(item, "next_task_uid")) }, updated];
    case "prospecting-profiles": return [identity, { id: "role", header: "Role", importance: "secondary", getValue: item => field(item, "role") }, { id: "market", header: "Market context", importance: "secondary", getValue: item => field(item, "market_context") }, { id: "pain", header: "Potential pain", importance: "tertiary", getValue: item => field(item, "potential_pain") }];
    case "prompters": return [identity, { id: "kind", header: "Kind", importance: "secondary", getValue: item => field(item, "kind") }, updated];
    case "assessments": return [identity, { id: "company", header: "Company", importance: "secondary", renderCell: item => short(field(item, "company_uid")) }, { id: "pain", header: "Pain summary", importance: "secondary", getValue: item => field(item, "pain_summary") }, updated];
    case "diagnoses": return [identity, { id: "contact", header: "Contact", importance: "secondary", renderCell: item => short(field(item, "contact_uid")) }, { id: "interaction", header: "Interaction", importance: "secondary", renderCell: item => short(field(item, "interaction_uid")) }, updated];
  }
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return <div><dt>{label}</dt><dd>{value || "—"}</dd></div>;
}

function RecordLink({ uid, href, label, navigate, displayLabel }: { uid: string | null; href: string; label: string; navigate: Navigate; displayLabel?: string }) {
  if (!uid) return <>—</>;
  return <a href={`${href}/${encodeURIComponent(uid)}`} onClick={event => { if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); navigate(`${href}/${encodeURIComponent(uid)}`); } }}>{displayLabel ?? `${label} ${short(uid)}`}</a>;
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

function Overview({ item, resource, navigate }: { item: ModuleRecord; resource: ModuleResource; navigate: Navigate }) {
  const data = raw(item);
  if (resource === "interactions") return <div className="solution-overview"><dl>
    <Fact label="People" value={people(item).length ? <ul>{people(item).map((person, index) => <li key={index}>{person.contact_uid ? <RecordLink href="/contacts" label={personLabel(person)} navigate={navigate} uid={person.contact_uid} /> : personLabel(person)}{person.role === "organizer" ? " · Organizer" : ""}</li>)}</ul> : "No people recorded"} />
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
    <Fact label="Owner" value={data.owner_uid ? short(String(data.owner_uid)) : "Unassigned"} />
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
  if (resource === "prompters") return <div className="solution-overview"><dl><Fact label="Kind" value={field(item, "kind")} /><Fact label="Description" value={field(item, "description")} /></dl><h2>Template</h2><pre>{field(item, "template")}</pre></div>;
  if (resource === "assessments") {
    const assessment = item as SolutionSelling;
    return <div className="solution-overview"><dl>
      <Fact label="Deal" value={<RecordLink href="/deals" label="Deal" navigate={navigate} uid={assessment.deal_uid} />} />
      <Fact label="Company" value={<RecordLink href="/companies" label="Company" navigate={navigate} uid={assessment.company_uid} />} />
      <Fact label="Pain summary" value={assessment.pain_summary} /><Fact label="Pain Contact" value={<RecordLink href="/contacts" label="Contact" navigate={navigate} uid={assessment.pain_contact_uid} />} />
      <Fact label="Power summary" value={assessment.power_summary} /><Fact label="Power Contact" value={<RecordLink href="/contacts" label="Contact" navigate={navigate} uid={assessment.power_contact_uid} />} />
      <Fact label="Sponsor Contact" value={<RecordLink href="/contacts" label="Contact" navigate={navigate} uid={assessment.sponsor_contact_uid} />} />
      <Fact label="Vision summary" value={assessment.vision_summary} /><Fact label="Value summary" value={assessment.value_summary} /><Fact label="Control summary" value={assessment.control_summary} /><Fact label="Evaluation plan" value={assessment.evaluation_plan} />
    </dl><h2>Key players</h2>{assessment.key_players.length ? <ul>{assessment.key_players.map(player => <li key={player.contact_uid}><RecordLink href="/contacts" label="Contact" navigate={navigate} uid={player.contact_uid} />: {player.pain ?? "Pain not yet known"} ({player.status}){player.reasons.length ? ` · Reasons: ${player.reasons.join("; ")}` : ""}</li>)}</ul> : <p>No key players recorded.</p>}
      <h2>Pain chain</h2>{assessment.pain_chain.length ? <ul>{assessment.pain_chain.map((link, index) => <li key={index}>{short(link.from_contact_uid)} → {short(link.to_contact_uid)}: {link.explanation} ({link.status})</li>)}</ul> : <p>No links recorded.</p>}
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

function PrompterRender({ api, uid }: { api: CrmApi; uid: string }) {
  const [contactUid, setContactUid] = useState<string | null>(null);
  const [companyUid, setCompanyUid] = useState<string | null>(null);
  const [leadUid, setLeadUid] = useState<string | null>(null);
  const [profileUid, setProfileUid] = useState<string | null>(null);
  const [dealUid, setDealUid] = useState<string | null>(null);
  const [assessmentUid, setAssessmentUid] = useState<string | null>(null);
  const [inputsText, setInputsText] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function render(event: FormEvent) {
    event.preventDefault(); setError(null); setDraft(null);
    if (!contactUid || !companyUid) { setError("Select both a Contact and the relevant Company before rendering."); return; }
    const inputs: Record<string, string> = {};
    for (const line of inputsText.split("\n").map(value => value.trim()).filter(Boolean)) {
      const separator = line.indexOf("=");
      if (separator < 1) { setError("Enter each additional input as key=value on its own line."); return; }
      const key = line.slice(0, separator).trim();
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(key) || Object.hasOwn(inputs, key)) { setError("Input names must be unique letters, numbers, or underscores, starting with a letter."); return; }
      inputs[key] = line.slice(separator + 1).trim();
    }
    setPending(true);
    try {
      const result = await api.request<{ text: string }>({ method: "POST", path: `${recordPath("prompters", uid)}render/`, body: { contact_uid: contactUid, company_uid: companyUid, lead_uid: leadUid, profile_uid: profileUid, deal_uid: dealUid, solution_selling_uid: assessmentUid, inputs } });
      setDraft(result.text);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The draft could not be rendered."); }
    finally { setPending(false); }
  }

  return <form className="solution-render" onSubmit={render}>
    <p>Select the exact records to use. A Company is never inferred from the Contact’s affiliations. Rendering does not send anything.</p>
    <ReferenceField api={api} label="Contact" onChange={setContactUid} resource="contacts" value={contactUid} />
    <ReferenceField api={api} label="Company" onChange={setCompanyUid} resource="companies" value={companyUid} />
    <ReferenceField api={api} label="Lead" onChange={setLeadUid} optional resource="leads" value={leadUid} />
    <ReferenceField api={api} label="Prospecting profile" onChange={setProfileUid} optional resource="prospecting-profiles" value={profileUid} />
    <ReferenceField api={api} label="Deal" onChange={setDealUid} optional resource="deals" value={dealUid} />
    <ReferenceField api={api} label="Opportunity assessment" onChange={setAssessmentUid} optional resource="assessments" value={assessmentUid} />
    <Field description="One key=value pair per line, such as topic=deployment delays." label="Additional inputs"><Textarea onChange={event => setInputsText(event.target.value)} rows={4} value={inputsText} /></Field>
    {error ? <p role="alert">{error}</p> : null}
    <Button pending={pending} type="submit" variant="primary">Render draft</Button>
    {draft !== null ? <Field description="Review and edit this text before using it. It has not been sent or saved." label="Draft"><Textarea onChange={event => setDraft(event.target.value)} rows={12} value={draft} /></Field> : null}
  </form>;
}

function CollectionPage({ api, bootstrap, navigate, resource }: PageProps & { resource: ModuleResource }) {
  const info = descriptions[resource];
  const definition = useMemo(() => createModuleDefinition(api, resource, info.plural, info.singular, columns(resource)), [api, resource, info.plural, info.singular]);
  const canCreate = bootstrap.capabilities.includes("crm.create");
  return <ApplicationPage maxWidth="full"><ApplicationPageStack>
    <ResourceListPage definition={definition} emptyContent={`No ${info.plural.toLowerCase()} have been recorded yet.`} navigation={{ open: intent => navigate(`${info.basePath}/${encodeURIComponent(String(intent.uid))}`) }} pageSize={25} primaryActions={canCreate ? [{ id: "create", label: `New ${info.singular.toLowerCase()}`, tone: "primary", onSelect: () => navigate(`${info.basePath}/new`) }] : undefined} refreshable searchable searchPlaceholder={`Search ${info.plural.toLowerCase()}`} tablePresentation="auto" />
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
  const tabs = [{ id: "overview", label: "Overview" }, ...(canEdit ? [{ id: "edit", label: "Edit" }] : []), ...(resource === "prompters" ? [{ id: "render", label: "Render draft" }] : [])];
  return <ApplicationPage maxWidth="wide"><ApplicationPageStack>
    <ResourceDetailShell activeTabId={tab} breadcrumbs={[{ id: resource, label: info.plural, onSelect: () => navigate(info.basePath) }]} error={error} loading={loading} onTabChange={setTab} summary={summary} tabs={tabs}
      headerActions={resource === "prompters" && canEdit && item && !loading && !error && tab !== "edit" ? <Button onClick={() => setTab("edit")} type="button" variant="primary">Edit prompter</Button> : undefined}>
      {item && tab === "overview" ? <Overview item={item} navigate={navigate} resource={resource} /> : null}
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
