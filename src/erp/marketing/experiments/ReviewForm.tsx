import { useState } from "react";
import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { FormField } from "../../FormField";
import { Choice, LeaveGuard, useWrite } from "./controls";
import { Report } from "./Report";
import { evidenceProblem, reviewRequest, type Detail, type Experiments } from "./model";

export function ReviewForm({ api, detail, loading, refresh, denied, onSaved, cancel }: {
  api: Experiments; detail: Detail; loading: boolean; refresh: () => void;
  denied: () => void; onSaved: () => void; cancel: () => void;
}) {
  const { experiment, report } = detail;
  const [decision, setDecision] = useState("");
  const [rationale, setRationale] = useState("");
  const [variant, setVariant] = useState("");
  const [initial] = useState(() => experiment.metric_refs.length ? experiment.metric_refs : report?.metrics.map(m => m.ref) ?? []);
  const [selected, setMetrics] = useState<readonly string[]>(initial);
  const [conflict, setConflict] = useState<Detail>();
  const problem = evidenceProblem(detail, selected);
  const write = useWrite(() => { setConflict(detail); refresh(); }, denied);
  const disabled = loading || write.locked;
  const variants = report?.variants.filter(v => report.results.some(result =>
    selected.includes(result.metric_ref) && (result.variant_ref === v.ref || result.baseline_ref === v.ref)
  )) ?? [];
  const invalidVariant = variant && !variants.some(v => v.ref === variant);
  const dirty = Boolean(variant || decision || rationale || selected !== initial);
  const missing = selected.filter(ref => !report?.metrics.some(m => m.ref === ref));

  return <ApplicationCard header={<h2>Record a decision</h2>}>
    <LeaveGuard dirty={dirty} pending={write.pending} />
    <form onSubmit={event => {
      event.preventDefault();
      if (disabled || problem || conflict || invalidVariant || !decision.trim() || !rationale.trim()) return;
      const body = reviewRequest(detail, {
        decision, rationale, selected_variant_ref: variant || null, metric_refs: [...selected],
      });
      write.submit(() => api.review(experiment.uid, body), onSaved);
    }}>
      <ApplicationPageStack>
        <p>Save the selected evidence with your decision. This leaves the website unchanged.</p>
        <FormField label="Evidence" required disabled={disabled} help="Choose the reported metrics to keep with this review.">
          <Choice ariaLabel="Evidence" mode="multiple" value={selected} disabled={disabled}
            options={[...(report?.metrics.map(m => ({ value: m.ref, label: m.label, subtitle: m.definition })) ?? []),
              ...missing.map(value => ({ value, label: "Unavailable metric" }))]}
            onValueChange={next => { setMetrics(next); setVariant(""); }} />
        </FormField>
        {problem && <p role="status">{problem}</p>}
        <FormField label="Preferred variant" disabled={disabled} help="Optional. Leave this blank when you need more evidence.">
          <Choice ariaLabel="Preferred variant" value={variant || null} disabled={disabled} onValueChange={setVariant}
            placeholder="No preference" options={[{ value: "", label: "No preference" },
              ...variants.map(v => ({ value: v.ref, label: v.label, subtitle: v.description }))]} />
        </FormField>
        {invalidVariant && <p role="alert">Your chosen variant is unavailable. Select another or clear your preference.</p>}
        <FormField label="Decision" required disabled={disabled} help="Summarize what you want to do next.">
          <Input required value={decision} onChange={event => setDecision(event.target.value)} placeholder="e.g. Keep testing the smaller image" />
        </FormField>
        <FormField label="Rationale" required disabled={disabled} help="Explain which observations and limitations informed your decision.">
          <Textarea required value={rationale} onChange={event => setRationale(event.target.value)}
            placeholder="e.g. Page loads were faster, but we need more demo requests to compare the designs." rows={3} />
        </FormField>
        {write.feedback}
        {conflict?.report && <details>
          <summary>Compare with the report you reviewed</summary>
          <p>{conflict.experiment.question}</p>
          <Report snapshot={conflict.report} />
        </details>}
        {conflict && <Button disabled={disabled || !!problem} type="button" onClick={() => { setConflict(undefined); write.clearError(); }}>I checked the latest report</Button>}
        <div className="experiment-actions">
          <Button type="submit" variant="primary" pending={write.pending}
            disabled={disabled || !!conflict || !!problem || !!invalidVariant || !decision.trim() || !rationale.trim()}>
            Save review
          </Button>
          <Button type="button" disabled={disabled} onClick={cancel}>Discard draft</Button>
        </div>
      </ApplicationPageStack>
    </form>
  </ApplicationCard>;
}
