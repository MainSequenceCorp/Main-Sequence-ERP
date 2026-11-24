import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { ApplicationCard, ApplicationCardGrid } from "@dev-mainsequence/command-center-sdk/layout";
import type { CrmApi } from "../api";
import { ChoiceField, ReferenceField } from "../records/fields";
import type { AssessmentStatus, DiagnosisMatrix, KeyPlayerPain, PainChainLink } from "./types";

const approaches = ["open", "control", "confirming"] as const;
const subjects = ["reasons", "impact", "capabilities"] as const;
const statuses: { value: AssessmentStatus; label: string }[] = [
  { value: "hypothesis", label: "Hypothesis" },
  { value: "reported", label: "Reported" },
  { value: "confirmed", label: "Confirmed" },
];

export function MatrixEditor({ matrix, onChange, preparedOnly = false }: {
  matrix: DiagnosisMatrix;
  onChange: (value: DiagnosisMatrix) => void;
  preparedOnly?: boolean;
}) {
  function update(approach: typeof approaches[number], subject: typeof subjects[number], index: number, key: "question" | "answer", value: string) {
    const entries = [...matrix[approach][subject]];
    entries[index] = { ...entries[index], [key]: value || (key === "answer" ? null : "") };
    onChange({ ...matrix, [approach]: { ...matrix[approach], [subject]: entries } });
  }
  function remove(approach: typeof approaches[number], subject: typeof subjects[number], index: number) {
    onChange({ ...matrix, [approach]: { ...matrix[approach], [subject]: matrix[approach][subject].filter((_, itemIndex) => itemIndex !== index) } });
  }
  function add(approach: typeof approaches[number], subject: typeof subjects[number]) {
    onChange({ ...matrix, [approach]: { ...matrix[approach], [subject]: [...matrix[approach][subject], { question: "", answer: null }] } });
  }
  return <div className="solution-matrix" aria-label="Diagnosis matrix">
    {approaches.map(approach => <section key={approach}>
      <h3>{approach === "control" ? "Control / focused" : approach[0].toUpperCase() + approach.slice(1)} questions</h3>
      <ApplicationCardGrid minimumCardWidth="16rem">
        {subjects.map(subject => <ApplicationCard header={<h4>{subject[0].toUpperCase() + subject.slice(1)}</h4>} key={subject}>
          {matrix[approach][subject].map((entry, index) => <div className="solution-matrix__entry" key={`${approach}-${subject}-${index}`}>
            <FormField help="Write a question that helps you learn about this part of the problem." label={`Question ${index + 1}`} required><Input placeholder="What slows down your team’s work today?" onChange={event => update(approach, subject, index, "question", event.target.value)} required value={entry.question} /></FormField>
            {!preparedOnly ? <FormField help="Record the person’s answer and distinguish what they reported from what you inferred." label={`Answer ${index + 1}`}><Textarea placeholder="Alex said the warehouse updates stock counts every Friday." onChange={event => update(approach, subject, index, "answer", event.target.value)} rows={2} value={entry.answer ?? ""} /></FormField> : null}
            <Button onClick={() => remove(approach, subject, index)} type="button" variant="ghost">Remove question</Button>
          </div>)}
          <Button onClick={() => add(approach, subject)} type="button" variant="secondary">Add question</Button>
        </ApplicationCard>)}
      </ApplicationCardGrid>
    </section>)}
  </div>;
}

export function KeyPlayersEditor({ api, players, onChange }: {
  api: CrmApi;
  players: KeyPlayerPain[];
  onChange: (value: KeyPlayerPain[]) => void;
}) {
  function update(index: number, changes: Partial<KeyPlayerPain>) {
    onChange(players.map((player, itemIndex) => itemIndex === index ? { ...player, ...changes } : player));
  }
  return <div className="solution-structured-list">
    {players.map((player, index) => <ApplicationCard header={<h3>Key player {index + 1}</h3>} key={index}>
      <ReferenceField api={api} help="Choose the CRM Contact who experiences or can influence this problem." label="Contact" onChange={value => update(index, { contact_uid: value ?? "" })} resource="contacts" value={player.contact_uid || null} />
      <FormField help="Describe the problem this person experiences in their work." label="Primary pain"><Textarea placeholder="Missing stock counts delay customer orders." onChange={event => update(index, { pain: event.target.value || null })} rows={3} value={player.pain ?? ""} /></FormField>
      <FormField help="List possible causes of this person’s problem, one per line." description="One possible reason per line." label="Reasons"><Textarea placeholder="Stock counts are updated manually" onChange={event => update(index, { reasons: event.target.value.split("\n").map(line => line.trim()).filter(Boolean) })} rows={3} value={player.reasons.join("\n")} /></FormField>
      <ChoiceField help="Distinguish a hypothesis from a reported or confirmed problem." label="Assessment status" onChange={value => update(index, { status: value })} options={statuses} value={player.status} />
      <Button onClick={() => onChange(players.filter((_, itemIndex) => itemIndex !== index))} type="button" variant="ghost">Remove key player</Button>
    </ApplicationCard>)}
    <Button onClick={() => onChange([...players, { contact_uid: "", pain: null, reasons: [], status: "hypothesis" }])} type="button" variant="secondary">Add key player</Button>
  </div>;
}

export function PainChainEditor({ links, players, onChange }: {
  links: PainChainLink[];
  players: KeyPlayerPain[];
  onChange: (value: PainChainLink[]) => void;
}) {
  const options = players.map((player, index) => ({ value: player.contact_uid, pain: player.pain, label: `Key player ${index + 1} · ${player.pain ?? "Pain not yet known"}` })).filter(player => player.value && player.pain);
  function update(index: number, changes: Partial<PainChainLink>) {
    onChange(links.map((link, itemIndex) => itemIndex === index ? { ...link, ...changes } : link));
  }
  return <div className="solution-structured-list">
    {links.map((link, index) => <ApplicationCard header={<h3>Pain link {index + 1}</h3>} key={index}>
      <ChoiceField help="Choose the person whose problem causes or contributes to the other problem." label="From key player" onChange={value => update(index, { from_contact_uid: value })} options={options} value={link.from_contact_uid} />
      <ChoiceField help="Choose the person affected by the first key player’s problem." label="To key player" onChange={value => update(index, { to_contact_uid: value })} options={options} value={link.to_contact_uid} />
      <FormField help="Explain the direction of the link and how the first problem contributes to the second." label="How one pain contributes to the other" required><Textarea placeholder="Late stock counts delay purchasing and leave orders unfilled." onChange={event => update(index, { explanation: event.target.value })} required rows={3} value={link.explanation} /></FormField>
      <ChoiceField help="Record whether the connection is a hypothesis, reported, or confirmed." label="Link status" onChange={value => update(index, { status: value })} options={statuses} value={link.status} />
      <Button onClick={() => onChange(links.filter((_, itemIndex) => itemIndex !== index))} type="button" variant="ghost">Remove link</Button>
    </ApplicationCard>)}
    <Button disabled={options.length < 2} onClick={() => onChange([...links, { from_contact_uid: options[0]?.value ?? "", to_contact_uid: options[1]?.value ?? "", explanation: "", status: "hypothesis" }])} type="button" variant="secondary">Add pain link</Button>
  </div>;
}
