import { Button, Field, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import type { CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { ReferenceField } from "../records/fields";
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
    <Field disabled={disabled} label="Title" required><Input onChange={event => set("title", event.target.value)} required value={step.title} /></Field>
    <Field description="Markdown. Combined with the title into the CRM Task's text when the task is created." disabled={disabled} label="Task text" required><Textarea onChange={event => set("task_text", event.target.value)} rows={5} value={step.task_text} /></Field>
    <Field description="What evidence finishes this task, including any explicit deadline rule for a waiting task." disabled={disabled} label="Completion criteria" required><Textarea onChange={event => set("completion_criteria", event.target.value)} rows={3} value={step.completion_criteria} /></Field>
    <div className="campaign-inline">
      <Field disabled={disabled} label="Completed by"><select aria-label="Completed by" className="cc-control cc-input campaign-select" disabled={disabled} onChange={event => set("completion_mode", event.target.value as GraphStep["completion_mode"])} value={step.completion_mode}><option value="human">A person</option><option value="agent">The assistant</option></select></Field>
      <Field disabled={disabled} label="Task type"><select aria-label="Task type" className="cc-control cc-input campaign-select" disabled={disabled} onChange={event => set("task_type_key", event.target.value || null)} value={step.task_type_key ?? ""}><option value="">Default (follow-up)</option>{bootstrap.settings.task_types.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></Field>
      <Field description="Hours after task creation; blank for no due date." disabled={disabled} label="Due after (hours)"><Input min={0} onChange={event => set("due_after_seconds", event.target.value === "" ? null : Math.max(0, Math.round(Number(event.target.value) * 3600)))} step={1} type="number" value={step.due_after_seconds == null ? "" : Math.round(step.due_after_seconds / 3600)} /></Field>
      <Field disabled={disabled} label="Task owner"><select aria-label="Task owner" className="cc-control cc-input campaign-select" disabled={disabled} onChange={event => set("owner_uid", event.target.value || null)} value={step.owner_uid ?? ""}><option value="">Sequence owner</option><option value={bootstrap.current_user.uid}>{bootstrap.current_user.display_name}</option>{step.owner_uid && step.owner_uid !== bootstrap.current_user.uid ? <option value={step.owner_uid}>Current owner ({step.owner_uid.slice(0, 8)}…)</option> : null}</select></Field>
    </div>

    <h3>Outcomes</h3>
    <p className="campaign-muted">Each outcome is a stable key the task ends with. Connect every outcome to a next step or to Finish.</p>
    {step.outcomes.map((outcome, index) => <div className="campaign-row" key={index}>
      <div className="campaign-inline">
        <Field disabled={disabled} label={`Outcome ${index + 1} key`} required><Input onChange={event => setOutcome(index, { key: event.target.value })} value={outcome.key} /></Field>
        <Field disabled={disabled} label={`Outcome ${index + 1} label`} required><Input onChange={event => setOutcome(index, { label: event.target.value })} value={outcome.label} /></Field>
        <Field disabled={disabled} label={`Outcome ${index + 1} description`}><Input onChange={event => setOutcome(index, { description: event.target.value || null })} value={outcome.description ?? ""} /></Field>
      </div>
      <Button disabled={disabled || step.outcomes.length === 1} onClick={() => set("outcomes", step.outcomes.filter((_, at) => at !== index))} type="button" variant="ghost">Remove</Button>
    </div>)}
    <div><Button disabled={disabled || step.outcomes.length >= 20} onClick={() => set("outcomes", [...step.outcomes, { key: "", label: "", description: null }])} type="button" variant="secondary">Add outcome</Button></div>

    <h3>Prompt</h3>
    <p className="campaign-muted">One step prompt, or two A/B variants with weights summing to 100. Each participant is assigned one variant when the task is created and keeps it.</p>
    {step.prompt_variants.map((variant, index) => <div className="campaign-row" key={index}>
      <div className="campaign-inline">
        <Field disabled={disabled} label={`Variant ${index + 1} key`} required><Input onChange={event => setVariant(index, { key: event.target.value })} value={variant.key} /></Field>
        <Field disabled={disabled} label={`Variant ${index + 1} label`} required><Input onChange={event => setVariant(index, { label: event.target.value })} value={variant.label} /></Field>
        <ReferenceField api={api} disabled={disabled} label={`Variant ${index + 1} step prompt`} onChange={value => setVariant(index, { prompt_uid: value ?? "" })} resource="outreach-sequence-prompts" value={variant.prompt_uid || null} />
        <Field disabled={disabled || step.prompt_variants.length === 1} label={`Variant ${index + 1} allocation %`}><Input max={100} min={1} onChange={event => setVariant(index, { allocation_percent: Number(event.target.value) })} type="number" value={variant.allocation_percent} /></Field>
      </div>
      <Button disabled={disabled} onClick={() => removeVariant(index)} type="button" variant="ghost">Remove</Button>
    </div>)}
    {step.prompt_variants.length < 2 ? <div><Button disabled={disabled} onClick={addVariant} type="button" variant="secondary">{step.prompt_variants.length ? "Add A/B variant" : "Choose a step prompt"}</Button></div> : null}

    {step.prompt_variants.length === 2 ? <>
      <h3>A/B comparison</h3>
      <p className="campaign-muted">Measured at the metric step: a participant succeeds when that step completes with a success outcome within the observation window after assignment.</p>
      <div className="campaign-inline">
        <Field description="Change the key when the comparison changes materially; observations are never pooled across keys." disabled={disabled} label="Comparison key" required><Input onChange={event => setComparison({ key: event.target.value })} value={comparison?.key ?? ""} /></Field>
        <Field disabled={disabled} label="Control variant"><select aria-label="Control variant" className="cc-control cc-input campaign-select" disabled={disabled} onChange={event => setComparison({ control_variant_key: event.target.value })} value={comparison?.control_variant_key ?? ""}>{step.prompt_variants.map(variant => <option key={variant.key} value={variant.key}>{variant.key}</option>)}</select></Field>
        <Field disabled={disabled} label="Metric step"><select aria-label="Metric step" className="cc-control cc-input campaign-select" disabled={disabled} onChange={event => setComparison({ metric_step_uid: event.target.value, success_outcome_keys: [] })} value={comparison?.metric_step_uid ?? step.uid}>{steps.filter(item => !item.archived).map(item => <option key={item.uid} value={item.uid}>{item.title || "Untitled step"}</option>)}</select></Field>
        <Field description="Equal period after assignment in which success is measured." disabled={disabled} label="Observation window (days)"><Input min={1} onChange={event => setComparison({ observation_window_seconds: Math.max(1, Math.round(Number(event.target.value) * 86400)) })} type="number" value={Math.max(1, Math.round((comparison?.observation_window_seconds ?? 7 * 86400) / 86400))} /></Field>
      </div>
      <Field disabled={disabled} label="Success outcomes">
        <div className="campaign-actions" role="group" aria-label="Success outcomes">
          {(metricStep ?? step).outcomes.filter(outcome => outcome.key).map(outcome => <label className="campaign-check" key={outcome.key}><input checked={comparison?.success_outcome_keys.includes(outcome.key) ?? false} disabled={disabled} onChange={event => setComparison({ success_outcome_keys: event.target.checked ? [...(comparison?.success_outcome_keys ?? []), outcome.key] : (comparison?.success_outcome_keys ?? []).filter(key => key !== outcome.key) })} type="checkbox" /> {outcome.label || outcome.key}</label>)}
        </div>
      </Field>
    </> : null}

    <h3>Input bindings</h3>
    <p className="campaign-muted">Map the prompt's declared inputs to documented data paths: <code>campaign.context.&lt;key&gt;</code>, <code>contact.&lt;field&gt;</code>, <code>participant.context.&lt;key&gt;</code> or <code>previous.&lt;step uid&gt;.result.&lt;field&gt;</code>. Nothing is executed.</p>
    <datalist id="campaign-binding-paths">{BINDING_SUGGESTIONS.map(path => <option key={path} value={path} />)}{steps.filter(item => item.uid !== step.uid && !item.archived).map(item => <option key={item.uid} value={`previous.${item.uid}.result.`}>{`previous result of ${item.title || "step"}`}</option>)}</datalist>
    {bindings.map(([key, path], index) => <div className="campaign-row" key={index}>
      <div className="campaign-inline">
        <Field disabled={disabled} label={`Binding ${index + 1} input`}><Input onChange={event => setBindings(bindings.map((entry, at) => at === index ? [event.target.value, entry[1]] : entry))} value={key} /></Field>
        <Field disabled={disabled} label={`Binding ${index + 1} path`}><Input list="campaign-binding-paths" onChange={event => setBindings(bindings.map((entry, at) => at === index ? [entry[0], event.target.value] : entry))} value={path} /></Field>
      </div>
      <Button disabled={disabled} onClick={() => setBindings(bindings.filter((_, at) => at !== index))} type="button" variant="ghost">Remove</Button>
    </div>)}
    <div><Button disabled={disabled || bindings.length >= 30} onClick={() => setBindings([...bindings, ["", ""]])} type="button" variant="secondary">Add binding</Button></div>

    <div className="campaign-form__actions">
      <Button disabled={disabled} onClick={onRetire} type="button" variant="danger">{isNew ? "Remove step" : "Retire step"}</Button>
    </div>
  </div>;
}
