import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { normalizeDisplayName } from "../../reference-display";
import type { CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { ReferenceField, SelectControl } from "../records/fields";
import type { GraphStep, Outcome, PromptComparison, PromptVariant } from "./types";

const BINDING_SUGGESTIONS = ["campaign.name", "campaign.objective", "campaign.context.offer", "contact.first_name", "contact.last_name", "contact.display_name", "contact.title", "contact.company_name", "contact.emails", "participant.context.note"];

export function StepEditor({ api, bootstrap, step, steps, onChange, onRetire, isNew, disabled }: {
  api: CrmApi;
  bootstrap: Bootstrap;
  step: GraphStep;
  steps: GraphStep[];
  onChange: (step: GraphStep) => void;
  onRetire: () => void;
  isNew: boolean;
  disabled?: boolean;
}) {
  const set = <K extends keyof GraphStep>(key: K, value: GraphStep[K]) => onChange({ ...step, [key]: value });
  const setOutcome = (index: number, change: Partial<Outcome>) => set("outcomes", step.outcomes.map((outcome, at) => at === index ? { ...outcome, ...change } : outcome));
  const setVariant = (index: number, change: Partial<PromptVariant>) => set("prompt_variants", step.prompt_variants.map((variant, at) => at === index ? { ...variant, ...change } : variant));
  const comparison = step.prompt_comparison;
  const setComparison = (change: Partial<PromptComparison>) => set("prompt_comparison", { ...(comparison ?? { key: "", control_variant_key: step.prompt_variants[0]?.key ?? "A", metric_step_uid: step.uid, success_outcome_keys: [], observation_window_seconds: 7 * 86400 }), ...change });
  const metricStep = steps.find(item => item.uid === comparison?.metric_step_uid && !item.archived);
  const bindings = Object.entries(step.input_bindings);
  const setBindings = (entries: [string, string][]) => set("input_bindings", Object.fromEntries(entries));
  const addVariant = () => {
    const key = step.prompt_variants.length === 0 ? "A" : "B";
    const variants = [...step.prompt_variants, { key, label: key === "A" ? "Variant A" : "Variant B", prompt_uid: "", allocation_percent: step.prompt_variants.length === 0 ? 100 : 50 }];
    if (variants.length === 2) variants[0] = { ...variants[0], allocation_percent: 50 };
    onChange({ ...step, prompt_variants: variants, prompt_comparison: variants.length === 2 ? (comparison ?? { key: "", control_variant_key: variants[0].key, metric_step_uid: step.uid, success_outcome_keys: [], observation_window_seconds: 7 * 86400 }) : null });
  };
  const removeVariant = (index: number) => {
    const variants = step.prompt_variants.filter((_, at) => at !== index);
    if (variants.length === 1) variants[0] = { ...variants[0], allocation_percent: 100 };
    onChange({ ...step, prompt_variants: variants, prompt_comparison: variants.length === 2 ? comparison : null });
  };

  return <div className="campaign-step-editor">
    <FormField help="Give this step a short, recognizable task name." disabled={disabled} label="Title" required><Input placeholder="Qualify the initial reply" onChange={event => set("title", event.target.value)} required value={step.title} /></FormField>
    <FormField help="Write the instructions that will appear in the CRM task." description="Markdown. Combined with the title into the CRM Task's text when the task is created." disabled={disabled} label="Task text" required><Textarea placeholder="Read the reply and summarize the customer’s main question." onChange={event => set("task_text", event.target.value)} rows={5} value={step.task_text} /></FormField>
    <FormField help="Describe the evidence that shows this step is complete. Include any deadline that applies to a waiting task." disabled={disabled} label="Completion criteria" required><Textarea placeholder="Record the reply and identify whether the Contact wants a call." onChange={event => set("completion_criteria", event.target.value)} rows={3} value={step.completion_criteria} /></FormField>
    <div className="campaign-inline">
      <FormField help="Choose who performs this task and records the outcome." disabled={disabled} label="Completed by"><SelectControl aria-label="Completed by" className="campaign-select" disabled={disabled} onChange={event => set("completion_mode", event.target.value as GraphStep["completion_mode"])} value={step.completion_mode}><option value="human">A person</option><option value="agent">The assistant</option></SelectControl></FormField>
      <FormField help="Choose the CRM task category used for this step." disabled={disabled} label="Task type"><SelectControl aria-label="Task type" className="campaign-select" disabled={disabled} onChange={event => set("task_type_key", event.target.value || null)} value={step.task_type_key ?? ""}><option value="">Default (follow-up)</option>{bootstrap.settings.task_types.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</SelectControl></FormField>
      <FormField help="Set how long after task creation the task becomes due." description="Leave blank for no due date." disabled={disabled} label="Due after (hours)"><Input placeholder="48" min={0} onChange={event => set("due_after_seconds", event.target.value === "" ? null : Math.max(0, Math.round(Number(event.target.value) * 3600)))} step={1} type="number" value={step.due_after_seconds == null ? "" : Math.round(step.due_after_seconds / 3600)} /></FormField>
      <FormField help="Choose the assignee, or use the sequence’s owner for this step." disabled={disabled} label="Task owner"><SelectControl aria-label="Task owner" className="campaign-select" disabled={disabled} onChange={event => set("owner_uid", event.target.value || null)} value={step.owner_uid ?? ""}><option value="">Sequence owner</option><option value={bootstrap.current_user.uid}>{normalizeDisplayName(bootstrap.current_user.display_name, bootstrap.current_user.uid) ?? "Assign to me"}</option>{step.owner_uid && step.owner_uid !== bootstrap.current_user.uid ? <option value={step.owner_uid}>Current owner</option> : null}</SelectControl></FormField>
    </div>

    <h3>Outcomes</h3>
    <p className="campaign-muted">Each outcome is a stable key the task ends with. Connect every outcome to a next step or to Finish.</p>
    {step.outcomes.map((outcome, index) => <div className="campaign-row" key={index}>
      <div className="campaign-inline">
        <FormField help="Use a short, stable key to connect this outcome to the next step." disabled={disabled} label={`Outcome ${index + 1} key`} required><Input placeholder="interested" onChange={event => setOutcome(index, { key: event.target.value })} value={outcome.key} /></FormField>
        <FormField help="Give people a clear name for this outcome when completing a task." disabled={disabled} label={`Outcome ${index + 1} label`} required><Input placeholder="Interested in a call" onChange={event => setOutcome(index, { label: event.target.value })} value={outcome.label} /></FormField>
        <FormField help="Explain what someone should observe before selecting the outcome." disabled={disabled} label={`Outcome ${index + 1} description`}><Input placeholder="The Contact agreed to a discovery call." onChange={event => setOutcome(index, { description: event.target.value || null })} value={outcome.description ?? ""} /></FormField>
      </div>
      <Button disabled={disabled || step.outcomes.length === 1} onClick={() => set("outcomes", step.outcomes.filter((_, at) => at !== index))} type="button" variant="ghost">Remove</Button>
    </div>)}
    <div><Button disabled={disabled || step.outcomes.length >= 20} onClick={() => set("outcomes", [...step.outcomes, { key: "", label: "", description: null }])} type="button" variant="secondary">Add outcome</Button></div>

    <h3>Prompt</h3>
    <p className="campaign-muted">One step prompt, or two A/B variants with weights summing to 100. Each participant is assigned one variant when the task is created and keeps it.</p>
    {step.prompt_variants.map((variant, index) => <div className="campaign-row" key={index}>
      <div className="campaign-inline">
        <FormField help="Use a stable key to track this version of the prompt." disabled={disabled} label={`Variant ${index + 1} key`} required><Input placeholder="A" onChange={event => setVariant(index, { key: event.target.value })} value={variant.key} /></FormField>
        <FormField help="Name this version so people can tell the variants apart." disabled={disabled} label={`Variant ${index + 1} label`} required><Input placeholder="Short introduction" onChange={event => setVariant(index, { label: event.target.value })} value={variant.label} /></FormField>
        <ReferenceField api={api} disabled={disabled} help="Choose the saved step prompt that this variant will use." label={`Variant ${index + 1} step prompt`} onChange={value => setVariant(index, { prompt_uid: value ?? "" })} resource="outreach-sequence-prompts" value={variant.prompt_uid || null} />
        <FormField disabled={disabled || step.prompt_variants.length === 1} help="Set the percentage of participants assigned to this variant. Two variants must add up to 100%." label={`Variant ${index + 1} allocation %`}><Input placeholder="50" max={100} min={1} onChange={event => setVariant(index, { allocation_percent: Number(event.target.value) })} type="number" value={variant.allocation_percent} /></FormField>
      </div>
      <Button disabled={disabled} onClick={() => removeVariant(index)} type="button" variant="ghost">Remove</Button>
    </div>)}
    {step.prompt_variants.length < 2 ? <div><Button disabled={disabled} onClick={addVariant} type="button" variant="secondary">{step.prompt_variants.length ? "Add A/B variant" : "Choose a step prompt"}</Button></div> : null}

    {step.prompt_variants.length === 2 ? <>
      <h3>A/B comparison</h3>
      <p className="campaign-muted">Measured at the metric step: a participant succeeds when that step completes with a success outcome within the observation window after assignment.</p>
      <div className="campaign-inline">
        <FormField help="Use a consistent identifier for variants measured under the same comparison." description="Change the key when the comparison changes materially; observations are never pooled across keys." disabled={disabled} label="Comparison key" required><Input placeholder="first-contact-v2" onChange={event => setComparison({ key: event.target.value })} value={comparison?.key ?? ""} /></FormField>
        <FormField help="Choose the baseline prompt variant used in the comparison." disabled={disabled} label="Control variant"><SelectControl aria-label="Control variant" className="campaign-select" disabled={disabled} onChange={event => setComparison({ control_variant_key: event.target.value })} value={comparison?.control_variant_key ?? ""}>{step.prompt_variants.map(variant => <option key={variant.key} value={variant.key}>{variant.key}</option>)}</SelectControl></FormField>
        <FormField help="Choose the step whose outcomes measure this comparison’s success." disabled={disabled} label="Metric step"><SelectControl aria-label="Metric step" className="campaign-select" disabled={disabled} onChange={event => setComparison({ metric_step_uid: event.target.value, success_outcome_keys: [] })} value={comparison?.metric_step_uid ?? step.uid}>{steps.filter(item => !item.archived).map(item => <option key={item.uid} value={item.uid}>{item.title || "Untitled step"}</option>)}</SelectControl></FormField>
        <FormField help="Set how many days after each assignment count toward the success measure." disabled={disabled} label="Observation window (days)"><Input placeholder="7" min={1} onChange={event => setComparison({ observation_window_seconds: Math.max(1, Math.round(Number(event.target.value) * 86400)) })} type="number" value={Math.max(1, Math.round((comparison?.observation_window_seconds ?? 7 * 86400) / 86400))} /></FormField>
      </div>
      <FormField help="Select the outcomes that count as success at the metric step." disabled={disabled} label="Success outcomes">
        <div className="campaign-actions" role="group" aria-label="Success outcomes">
          {(metricStep ?? step).outcomes.filter(outcome => outcome.key).map(outcome => <label className="campaign-check" key={outcome.key}><input checked={comparison?.success_outcome_keys.includes(outcome.key) ?? false} disabled={disabled} onChange={event => setComparison({ success_outcome_keys: event.target.checked ? [...(comparison?.success_outcome_keys ?? []), outcome.key] : (comparison?.success_outcome_keys ?? []).filter(key => key !== outcome.key) })} type="checkbox" /> {outcome.label || outcome.key}</label>)}
        </div>
      </FormField>
    </> : null}

    <h3>Input bindings</h3>
    <p className="campaign-muted">Map the prompt's declared inputs to documented data paths: <code>campaign.context.&lt;key&gt;</code>, <code>contact.&lt;field&gt;</code>, <code>participant.context.&lt;key&gt;</code> or <code>previous.&lt;step uid&gt;.result.&lt;field&gt;</code>. Nothing is executed.</p>
    <datalist id="campaign-binding-paths">{BINDING_SUGGESTIONS.map(path => <option key={path} value={path} />)}{steps.filter(item => item.uid !== step.uid && !item.archived).map(item => <option key={item.uid} value={`previous.${item.uid}.result.`}>{`previous result of ${item.title || "step"}`}</option>)}</datalist>
    {bindings.map(([key, path], index) => <div className="campaign-row" key={index}>
      <div className="campaign-inline">
        <FormField help="Use the input key declared on the selected step prompt." disabled={disabled} label={`Binding ${index + 1} input`}><Input placeholder="first_name" onChange={event => setBindings(bindings.map((entry, at) => at === index ? [event.target.value, entry[1]] : entry))} value={key} /></FormField>
        <FormField help="Enter the documented data path that supplies this prompt input." disabled={disabled} label={`Binding ${index + 1} path`}><Input placeholder="contact.first_name" list="campaign-binding-paths" onChange={event => setBindings(bindings.map((entry, at) => at === index ? [entry[0], event.target.value] : entry))} value={path} /></FormField>
      </div>
      <Button disabled={disabled} onClick={() => setBindings(bindings.filter((_, at) => at !== index))} type="button" variant="ghost">Remove</Button>
    </div>)}
    <div><Button disabled={disabled || bindings.length >= 30} onClick={() => setBindings([...bindings, ["", ""]])} type="button" variant="secondary">Add binding</Button></div>

    <div className="campaign-form__actions">
      <Button disabled={disabled} onClick={onRetire} type="button" variant="danger">{isNew ? "Remove step" : "Retire step"}</Button>
    </div>
  </div>;
}
