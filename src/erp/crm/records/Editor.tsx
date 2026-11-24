import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { normalizeDisplayName } from "../../reference-display";
import { ActivityIndicator } from "@dev-mainsequence/command-center-sdk/feedback";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import type { CrmApi } from "../api";
import type { Bootstrap, Deal } from "../models";
import { createModuleRecord, updateModuleRecord } from "./api";
import { ChoiceField, ReferenceField } from "./fields";
import { QuickDealForm } from "./QuickDealForm";
import { QuickAddModal } from "./QuickAddModal";
import { KeyPlayersEditor, MatrixEditor, PainChainEditor } from "../solution-selling/StructuredEditors";
import { emptyMatrix, type DiagnosisMatrix, type KeyPlayerPain, type PainChainLink } from "../solution-selling/types";
import type { ModuleRecord, ModuleResource } from "./types";

type Values = Record<string, unknown>;
type InteractionPerson = { contact_uid: string | null; email: string | null; display_name: string | null; role: "organizer" | "attendee" };

const prompterTemplateExample = `Hi {{ contact.first_name }},

I'd like to learn how your team at {{ company.name }} approaches {{ inputs.topic }}.
{% if profile %}
One possible issue to explore is {{ profile.potential_pain }}.
{% endif %}

Would you be open to a short discovery call?

Best,
{{ sender.display_name }}`;

const editorCopy = {
  subject: ["Give the interaction a subject you will recognize in the timeline.", "Inventory system discovery call"],
  objective: ["Describe what you want to learn or accomplish in the interaction.", "Understand why shipment estimates are unreliable."],
  research_notes: ["Record what you found before the conversation and where it came from.", "Their annual report mentions two new distribution centers."],
  discussion_plan: ["List the topics or questions you want to cover.", "Ask how the warehouse shares stock availability with sales."],
  outcome_notes: ["Summarize what the participants said, decided, or agreed to.", "The team confirmed that stock counts are updated every Friday."],
  next_steps: ["Record the agreed follow-up and who will take it.", "Alex will share an anonymized stock report next Tuesday."],
  notes: ["Keep outreach history and context that will help the next person follow up.", "Prefers a short introductory email before scheduling a call."],
  name: ["Use a name you will recognize when picking this reusable record.", "Retail operations discovery"],
  market_context: ["Describe the market or business situation this prospecting profile covers.", "Independent retailers adding online fulfilment"],
  role: ["Describe the role that would experience this problem or own the decision.", "Head of Retail Operations"],
  kind: ["Use a short purpose label to distinguish this template from others.", "discovery-email"],
  description: ["Explain when the template is useful and what context it expects.", "First outreach to an operations manager after account research."],
  subject_template: ["Write a plain subject or use the same template variables as the body. Leave this blank for a draft without a subject.", "A question for {{ company.name }}"],
  pain_summary: ["Summarize the business problem and the evidence you have for it.", "Manual stock counts cause delays when stores request transfers."],
  power_summary: ["Record who can approve funding and how the decision is made.", "The operations director owns the budget. Finance signs off."],
  vision_summary: ["Describe how the customer wants to work after solving the problem.", "Store teams see available stock before requesting a transfer."],
  value_summary: ["Describe the measurable value the customer expects.", "Cut transfer delays from three days to one."],
  control_summary: ["Record who owns the next decision and what each side has committed to.", "Operations will review the pilot plan before the budget meeting."],
  evaluation_plan: ["Write the steps and criteria the customer will use to evaluate the solution.", "Pilot in two stores and compare order processing time after a month."],
  business_issue: ["State the main business problem this diagnosis explores.", "Stock visibility delays store replenishment"],
  conclusion: ["Summarize what the conversation established and what still needs confirmation.", "The reporting delay is confirmed. Its impact on lost sales needs more evidence."],
  research_guidance: ["Describe what to check before using this profile in outreach.", "Look for recent store openings and changes to delivery promises."],
  opening_message: ["Draft an opening that connects the person’s role to a possible problem.", "How does your team keep online stock counts current across stores?"],
  suggested_next_commitment: ["Describe a small commitment you could ask for next.", "Agree to a 20-minute discovery call with the warehouse lead."],
  likely_reasons: ["List possible causes to explore with the prospect.", "Inventory is updated in batches\nStores use separate systems"],
  likely_impacts: ["List business outcomes that might be affected.", "Delayed replenishment\nMore cancelled orders"],
} as const;

const defaults: Record<ModuleResource, Values> = {
  interactions: { company_uid: null, participants: [{ contact_uid: null, email: null, display_name: "", role: "attendee" }], deal_uid: null, subject: "", kind: "call", status: "planned", scheduled_at: null, occurred_at: null, objective: null, research_notes: null, discussion_plan: null, outcome_notes: null, next_steps: null },
  leads: { contact_uid: "", profile_uid: null, owner_uid: null, status: "to_contact", next_task_uid: null, notes: null },
  "prospecting-profiles": { name: "", market_context: "", role: "", potential_pain: "", likely_reasons: [], likely_impacts: [], research_guidance: null, opening_message: null, suggested_next_commitment: null, diagnosis_template: null },
  prompters: { name: "", kind: "", description: null, template: "", subject_template: null, constraints: {} },
  assessments: { deal_uid: "", company_uid: "", pain_summary: null, pain_contact_uid: null, power_summary: null, power_contact_uid: null, sponsor_contact_uid: null, vision_summary: null, value_summary: null, control_summary: null, key_players: [], pain_chain: [], evaluation_plan: null },
  diagnoses: { interaction_uid: "", contact_uid: "", solution_selling_uid: null, business_issue: "", matrix: emptyMatrix(), conclusion: null },
};

function initialValues(resource: ModuleResource, record: ModuleRecord | null): Values {
  const source = record as unknown as Values | null;
  return Object.fromEntries(Object.entries(defaults[resource]).map(([key, value]) => [key, source && key in source ? source[key] : value]));
}

function asString(value: unknown): string { return typeof value === "string" ? value : ""; }
function asOptional(value: unknown): string | null { return typeof value === "string" && value ? value : null; }
function asLines(value: unknown): string[] { return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []; }
function asMatrix(value: unknown): DiagnosisMatrix { return value && typeof value === "object" ? value as DiagnosisMatrix : emptyMatrix(); }
function toLocalInput(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function validate(resource: ModuleResource, values: Values): string | null {
  const required: Record<ModuleResource, string[]> = {
    interactions: ["subject"], leads: ["contact_uid"],
    "prospecting-profiles": ["name", "market_context", "role", "potential_pain"],
    prompters: ["name", "kind", "template"], assessments: ["deal_uid", "company_uid"],
    diagnoses: ["interaction_uid", "contact_uid", "business_issue"],
  };
  const missing = required[resource].find(key => !asString(values[key]).trim());
  if (missing) return `Complete ${missing.replaceAll("_", " ")} before saving.`;
  if (resource === "prompters") {
    const limits = values.constraints as Record<string, number | null>;
    if (Object.values(limits).some(value => value != null && (!Number.isInteger(value) || value < 1 || value > 32768))) return "Character limits must be whole numbers from 1 to 32768, or left blank.";
  }
  if (resource === "interactions") {
    const people = values.participants as InteractionPerson[];
    if (!people.length || people.some(person => !person.contact_uid && !person.email?.trim() && !person.display_name?.trim())) return "Add at least one person and identify each by Contact, email, or name.";
    if (values.deal_uid && !values.company_uid) return "Choose the Deal's Company.";
  }
  if (resource === "assessments") {
    const players = values.key_players as KeyPlayerPain[];
    const links = values.pain_chain as PainChainLink[];
    if (players.some(player => !player.contact_uid)) return "Select a Contact for each key player.";
    if (new Set(players.map(player => player.contact_uid)).size !== players.length) return "Each key player must be a different Contact.";
    if (links.some(link => !link.from_contact_uid || !link.to_contact_uid || link.from_contact_uid === link.to_contact_uid || !link.explanation.trim())) return "Every pain link needs two different key players and an explanation.";
    const playersWithPain = new Set(players.filter(player => player.pain?.trim()).map(player => player.contact_uid));
    if (links.some(link => !playersWithPain.has(link.from_contact_uid) || !playersWithPain.has(link.to_contact_uid))) return "Pain links must connect key players with recorded pains.";
    if (new Set(links.map(link => `${link.from_contact_uid}:${link.to_contact_uid}`)).size !== links.length) return "Each directed pain link can be recorded only once.";
  }
  if (resource === "diagnoses" || resource === "prospecting-profiles") {
    const matrix = values[resource === "diagnoses" ? "matrix" : "diagnosis_template"];
    if (matrix) for (const approach of ["open", "control", "confirming"] as const) for (const subject of ["reasons", "impact", "capabilities"] as const) {
      if (asMatrix(matrix)[approach][subject].some(entry => !entry.question.trim())) return "Every diagnosis question needs text.";
    }
  }
  return null;
}

export function ModuleEditor({ api, bootstrap, resource, record, onSaved, onCancel }: {
  api: CrmApi;
  bootstrap: Bootstrap;
  resource: ModuleResource;
  record: ModuleRecord | null;
  onSaved: (record: ModuleRecord) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<Values>(() => initialValues(resource, record));
  const [pending, setPending] = useState(false);
  const [longWait, setLongWait] = useState(false);
  const submissionInFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [addingDeal, setAddingDeal] = useState(false);
  const [createdDeal, setCreatedDeal] = useState<Deal | null>(null);
  const set = (key: string, value: unknown) => setValues(current => ({ ...current, [key]: value }));
  const get = (key: string) => asString(values[key]);
  const optional = (key: string) => asOptional(values[key]);
  const ownerUid = optional("owner_uid");
  const userName = normalizeDisplayName(bootstrap.current_user.display_name, bootstrap.current_user.uid);
  const text = (key: keyof typeof editorCopy, label: string, required = false) => <FormField help={editorCopy[key][0]} disabled={pending} label={label} required={required}><Input placeholder={editorCopy[key][1]} onChange={event => set(key, event.target.value)} required={required} value={get(key)} /></FormField>;
  const long = (key: keyof typeof editorCopy, label: string) => <FormField help={editorCopy[key][0]} disabled={pending} label={label}><Textarea placeholder={editorCopy[key][1]} onChange={event => set(key, event.target.value || null)} rows={4} value={optional(key) ?? ""} /></FormField>;
  const lines = (key: "likely_reasons" | "likely_impacts", label: string) => <FormField description="Enter one item per line." help={editorCopy[key][0]} label={label}><Textarea placeholder={editorCopy[key][1]} onChange={event => set(key, event.target.value.split("\n").map(line => line.trim()).filter(Boolean))} rows={4} value={asLines(values[key]).join("\n")} /></FormField>;
  const ref = (key: string, label: string, target: "contacts" | "companies" | "deals" | "tasks" | "interactions" | "prospecting-profiles" | "assessments", optionalField: boolean, help: string, disabled = false) => <ReferenceField api={api} help={help} disabled={disabled} label={label} onChange={value => set(key, value ?? (optionalField ? null : ""))} optional={optionalField} resource={target} value={optional(key)} />;
  const timestamp = (key: string, label: string, help: string) => <FormField help={help} label={label}><Input onChange={event => set(key, event.target.value ? new Date(event.target.value).toISOString() : null)} type="datetime-local" value={toLocalInput(values[key])} /></FormField>;
  const people = Array.isArray(values.participants) ? values.participants as InteractionPerson[] : [];
  const setPerson = (index: number, change: Partial<InteractionPerson>) => set("participants", people.map((person, at) => at === index ? { ...person, ...change } : person));
  const prompterLimits = (values.constraints ?? {}) as Record<string, number | null>;
  const characterLimit = (key: string, label: string, example: string) => <FormField help="Set a maximum for the rendered text, or leave this blank for no business limit." disabled={pending} label={label}><Input placeholder={example} max={32768} min={1} onChange={event => set("constraints", { ...prompterLimits, [key]: event.target.value === "" ? null : Number(event.target.value) })} step={1} type="number" value={prompterLimits[key] ?? ""} /></FormField>;
  const savingLabel = record ? "Saving changes" : resource === "prompters" ? "Creating prompter" : resource === "assessments" ? "Creating opportunity" : "Creating record";

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setLongWait(true), 10_000);
    return () => window.clearTimeout(timer);
  }, [pending]);

  function selectDeal(uid: string | null, selected?: Record<string, unknown>) {
    setCreatedDeal(null);
    setValues(current => ({ ...current, deal_uid: uid ?? "", company_uid: typeof selected?.company_uid === "string" ? selected.company_uid : "" }));
    if (uid && !selected) {
      void api.request<Deal>({ path: `/api/crm/v1/deals/${encodeURIComponent(uid)}/` })
        .then(deal => setValues(current => current.deal_uid === uid ? { ...current, company_uid: deal.company_uid ?? "" } : current))
        .catch(cause => setError(cause instanceof Error ? cause.message : "The Deal's Company could not be loaded."));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submissionInFlight.current) return;
    const issue = validate(resource, values);
    if (issue) { setError(issue); return; }
    const original = initialValues(resource, record);
    const changes = Object.fromEntries(Object.entries(values).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(original[key])));
    if (record && !Object.keys(changes).length) { setError("Nothing changed. Update a field before saving."); return; }
    submissionInFlight.current = true;
    setLongWait(false); setPending(true); setError(null);
    try {
      const saved = record
        ? await updateModuleRecord<ModuleRecord>(api, resource, record.uid, record.version, changes)
        : await createModuleRecord<ModuleRecord>(api, resource, resource === "assessments"
          ? { deal_uid: values.deal_uid, company_uid: values.company_uid }
          : values);
      onSaved(saved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The record could not be saved.");
    } finally { submissionInFlight.current = false; setPending(false); }
  }

  return <>
  <form className="solution-editor" onSubmit={submit}>
    <ApplicationCard header={<h2>{resource === "assessments" ? (record ? "Edit opportunity assessment" : "Create opportunity assessment") : (record ? "Edit record" : "New record")}</h2>}>
      {resource === "interactions" ? <>
        <p>Record the people involved. A Company is optional context.</p>
        {people.map((person, index) => <div className="interaction-person" key={index}>
          <h3>Person {index + 1}</h3>
          <ReferenceField api={api} help="Link this person to an existing CRM Contact to show the interaction on their timeline." label="CRM Contact" optional onChange={value => setPerson(index, { contact_uid: value })} resource="contacts" value={person.contact_uid} />
          <FormField help="Enter an email address if the person is not linked to a CRM Contact." label="Email"><Input placeholder="alex@example.com" onChange={event => setPerson(index, { email: event.target.value || null })} type="email" value={person.email ?? ""} /></FormField>
          <FormField help="Use the name shown in this interaction if the person is not linked to a CRM Contact." label="Name"><Input placeholder="Alex Rivera" onChange={event => setPerson(index, { display_name: event.target.value || null })} value={person.display_name ?? ""} /></FormField>
          <ChoiceField help="Choose whether this person organized or attended the interaction." label="Role" onChange={value => setPerson(index, { role: value as InteractionPerson["role"] })} options={[{ value: "organizer", label: "Organizer" }, { value: "attendee", label: "Attendee" }]} value={person.role} />
          <Button disabled={people.length === 1} onClick={() => set("participants", people.filter((_, at) => at !== index))} type="button" variant="secondary">Remove person</Button>
        </div>)}
        <Button disabled={people.length >= 100} onClick={() => set("participants", [...people, { contact_uid: null, email: null, display_name: "", role: "attendee" }])} type="button" variant="secondary">Add person</Button>
        {ref("company_uid", "Company", "companies", true, "Link the company this conversation concerned.")}
        <ReferenceField api={api} description="Choose its Company as well if you add a Deal." help="Link the sales opportunity this interaction relates to." label="Deal" onChange={value => set("deal_uid", value)} optional resource="deals" value={optional("deal_uid")} />
        {text("subject", "Subject", true)}
        <ChoiceField help="Choose the format of the conversation for CRM reporting." label="Kind" onChange={value => set("kind", value)} options={[{ value: "call", label: "Call" }, { value: "meeting", label: "Meeting" }, { value: "workshop", label: "Workshop" }, { value: "email", label: "Email" }]} value={get("kind")} />
        <ChoiceField help="Record whether the interaction is planned, completed, or cancelled." label="Status" onChange={value => set("status", value)} options={[{ value: "planned", label: "Planned" }, { value: "completed", label: "Completed" }, { value: "cancelled", label: "Cancelled" }]} value={get("status")} />
        {timestamp("scheduled_at", "Scheduled at", "Choose when the interaction is planned to take place.")}{timestamp("occurred_at", "Occurred at", "Record when the interaction actually took place.")}
        {long("objective", "Objective")}{long("research_notes", "Research notes")}{long("discussion_plan", "Discussion plan")}{long("outcome_notes", "Outcome notes")}{long("next_steps", "Next steps")}
      </> : null}
      {resource === "leads" ? <>
        {ref("contact_uid", "Contact", "contacts", false, record ? "A lead stays linked to its original Contact." : "Choose the person you plan to contact.", !!record)}
        {ref("profile_uid", "Prospecting profile", "prospecting-profiles", true, "Choose a profile with a business role and potential problem to explore in outreach.")}
        <ChoiceField help="Assign responsibility for following up on this lead, or leave it unassigned." label="Owner" onChange={value => set("owner_uid", value === "__none__" ? null : value)} options={[{ value: "__none__", label: "Unassigned" }, { value: bootstrap.current_user.uid, label: userName ? `Assign to me (${userName})` : "Assign to me" }, ...(ownerUid && ownerUid !== bootstrap.current_user.uid ? [{ value: ownerUid, label: normalizeDisplayName(record && "owner_display_name" in record ? record.owner_display_name : undefined, ownerUid) ?? "Current owner" }] : [])]} value={ownerUid ?? "__none__"} />
        <ChoiceField help="Choose the current outreach or qualification stage for this lead." label="Status" onChange={value => set("status", value)} options={[{ value: "to_contact", label: "To contact" }, { value: "contacted", label: "Contacted" }, { value: "qualified", label: "Qualified" }, { value: "nurture", label: "Nurture" }, { value: "disqualified", label: "Disqualified" }]} value={get("status")} />
        {ref("next_task_uid", "Next Task", "tasks", true, "The Task must be open and belong to this Contact.")}
        {long("notes", "Prospecting notes")}
      </> : null}
      {resource === "prospecting-profiles" ? <>
        {text("name", "Profile name", true)}{text("market_context", "Market context", true)}{text("role", "Business role", true)}
        <FormField help="Describe a problem to investigate in discovery." label="Potential pain" required><Textarea placeholder="Manual inventory updates delay order fulfilment." onChange={event => set("potential_pain", event.target.value)} required rows={3} value={get("potential_pain")} /></FormField>
        {lines("likely_reasons", "Likely reasons")}{lines("likely_impacts", "Likely impacts")}
        {long("research_guidance", "Research guidance")}{long("opening_message", "Opening message")}{long("suggested_next_commitment", "Suggested next commitment")}
      </> : null}
      {resource === "prompters" ? <>
        {text("name", "Prompter name", true)}{text("kind", "Kind", true)}
        {long("description", "Description")}
        {long("subject_template", "Subject template")}
        <FormField help="Write the draft body here. Template expressions insert values from the records selected during rendering." description="Use {{ ... }} for values and {% if ... %} for optional context. When rendering this example, select a Contact and Company and add topic=your discussion topic under Additional inputs. Rendering creates a draft for review." disabled={pending} label="Body template" required><Textarea onChange={event => set("template", event.target.value)} placeholder={prompterTemplateExample} required rows={12} value={get("template")} /></FormField>
        {!get("template") ? <Button onClick={() => set("template", prompterTemplateExample)} type="button" variant="secondary">Use example template</Button> : null}
        {characterLimit("max_characters", "Body character limit", "500")}
        {characterLimit("max_subject_characters", "Subject character limit", "70")}
      </> : null}
      {resource === "assessments" ? <>
        <ReferenceField api={api} createAction={!record && bootstrap.capabilities.includes("crm.create") ? { label: "New Deal", onSelect: () => setAddingDeal(true) } : undefined} description={record ? "An assessment stays linked to its original Deal." : "Search for an existing Deal or add a new one. Its Company is filled in automatically."} disabled={!!record} label="Deal" onChange={selectDeal} resource="deals" searchOnly={!record} selectedOption={createdDeal ? { value: createdDeal.uid, label: createdDeal.name } : undefined} value={optional("deal_uid")} />
        {ref("company_uid", "Company", "companies", false, "Choose the Company linked to this Deal.", !!record)}
        {record ? <>
          {long("pain_summary", "Pain summary")}{ref("pain_contact_uid", "Pain Contact", "contacts", true, "Choose the person who experiences or reported the business problem.")}
          {long("power_summary", "Power summary")}{ref("power_contact_uid", "Power Contact", "contacts", true, "Choose the person who can approve the purchase.")}{ref("sponsor_contact_uid", "Sponsor Contact", "contacts", true, "Choose the person helping the project move forward within the customer’s business.")}
          {long("vision_summary", "Vision summary")}{long("value_summary", "Value summary")}{long("control_summary", "Control summary")}{long("evaluation_plan", "Evaluation plan")}
        </> : <p>Add key players, assessment statuses, and discovery details after creating the opportunity.</p>}
      </> : null}
      {resource === "diagnoses" ? <>
        {ref("interaction_uid", "Interaction", "interactions", false, record ? "A diagnosis stays with its original Interaction." : "Choose the conversation where you explored the business issue.", !!record)}{ref("contact_uid", "Contact", "contacts", false, record ? "A diagnosis stays with its original Contact." : "Choose the person who discussed the issue with you.", !!record)}{ref("solution_selling_uid", "Opportunity assessment", "assessments", true, "Link what you learned to an opportunity assessment.")}
        {text("business_issue", "Business issue", true)}{long("conclusion", "Conclusion")}
      </> : null}
    </ApplicationCard>
    {resource === "prospecting-profiles" ? <ApplicationCard header={<h2>Prepared diagnosis questions</h2>}>
      <p>Optional questions for the nine approach × subject cells. Answers belong to an actual diagnosis, not this reusable profile.</p>
      {values.diagnosis_template ? <><MatrixEditor matrix={asMatrix(values.diagnosis_template)} onChange={value => set("diagnosis_template", value)} preparedOnly /><Button onClick={() => set("diagnosis_template", null)} type="button" variant="ghost">Remove question template</Button></> : <Button onClick={() => set("diagnosis_template", emptyMatrix())} type="button" variant="secondary">Add question template</Button>}
    </ApplicationCard> : null}
    {resource === "assessments" && record ? <>
      <ApplicationCard header={<h2>Key players</h2>}><p>One primary pain per existing Contact. A hypothesis is not a buyer-confirmed fact.</p><KeyPlayersEditor api={api} onChange={value => set("key_players", value)} players={values.key_players as KeyPlayerPain[]} /></ApplicationCard>
      <ApplicationCard header={<h2>Pain chain</h2>}><p>Directed links between recorded key-player pains, not reporting lines.</p><PainChainEditor links={values.pain_chain as PainChainLink[]} onChange={value => set("pain_chain", value)} players={values.key_players as KeyPlayerPain[]} /></ApplicationCard>
    </> : null}
    {resource === "diagnoses" ? <ApplicationCard header={<h2>Diagnosis matrix</h2>}><p>Each cell can contain several questions, and cells may remain empty.</p><MatrixEditor matrix={asMatrix(values.matrix)} onChange={value => set("matrix", value)} /></ApplicationCard> : null}
    {error ? <p role="alert">{error}</p> : null}
    <div className="solution-editor__actions">
      {pending ? <div aria-atomic="true" aria-live="polite" className="solution-editor__status" role="status">
        <ActivityIndicator aria-hidden="true" size="small" />
        <div><strong>{savingLabel}…</strong><p>{longWait ? "Still waiting for the server to confirm the save. Keep this page open; your request has already been submitted." : "Please keep this page open while we wait for confirmation."}</p></div>
      </div> : null}
      <Button disabled={pending} onClick={onCancel} type="button">Cancel</Button>
      <Button disabled={pending} pending={pending} type="submit" variant="primary">{pending ? `${savingLabel}…` : resource === "assessments" && !record ? "Create opportunity" : record ? "Save changes" : resource === "prompters" ? "Create prompter" : "Create record"}</Button>
    </div>
  </form>
  {addingDeal ? <QuickAddModal onClose={() => setAddingDeal(false)}>
    <QuickDealForm api={api} bootstrap={bootstrap} initialCompanyUid={optional("company_uid")} onCancel={() => setAddingDeal(false)} onCreated={deal => {
      setCreatedDeal(deal);
      setValues(current => ({ ...current, deal_uid: deal.uid, company_uid: deal.company_uid ?? "" }));
      setAddingDeal(false);
      setError(null);
    }} />
  </QuickAddModal> : null}
  </>;
}
