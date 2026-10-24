import type { ModuleRecord } from "../crm-records/types";

export type CampaignStatus = "draft" | "active" | "paused" | "completed";
export type ParticipantStatus = "active" | "paused" | "completed" | "withdrawn";
export type ProgressState = "open" | "waiting" | "blocked" | "completed" | "cancelled";
export type ValueType = "string" | "boolean" | "number" | "datetime" | "object" | "array";
export const VALUE_TYPES: readonly ValueType[] = ["string", "boolean", "number", "datetime", "object", "array"];

export interface Outcome { key: string; label: string; description?: string | null }
export interface PromptVariant { key: string; label: string; prompt_uid: string; allocation_percent: number }
export interface PromptComparison {
  key: string;
  control_variant_key: string;
  metric_step_uid: string;
  success_outcome_keys: string[];
  observation_window_seconds: number;
}
export interface Position { x: number; y: number }

export interface StepFields {
  title: string;
  task_text: string;
  prompt_variants: PromptVariant[];
  prompt_comparison: PromptComparison | null;
  completion_mode: "human" | "agent";
  owner_uid: string | null;
  task_type_key: string | null;
  due_after_seconds: number | null;
  input_bindings: Record<string, string>;
  completion_criteria: string;
  outcomes: Outcome[];
  position: Position | null;
}
/** A step inside the candidate graph the designer edits; new steps carry a client UUID. */
export interface GraphStep extends StepFields { uid: string; archived: boolean }
export interface Step extends StepFields, ModuleRecord { campaign_uid: string; archived_at: string | null }
export interface GraphTransition { uid: string; from_step_uid: string; outcome_key: string; to_step_uid: string | null; delay_seconds: number }
export interface Transition extends GraphTransition, ModuleRecord { campaign_uid: string }
export interface CampaignGraph { entry_step_uid: string | null; steps: GraphStep[]; transitions: GraphTransition[] }

export interface Diagnostic { code: string; message: string; step_uid?: string | null; transition_uid?: string | null }
export interface GraphValidation { runnable: boolean; diagnostics: Diagnostic[] }
export interface GraphImpact {
  open_work_count: number;
  open_work: { participant_uid: string; step_uid: string; task_uid: string; state: ProgressState }[];
  scheduled_to_retired_count: number;
  scheduled_to_retired: { participant_uid: string; next_step_uid: string }[];
}
export interface GraphPreview {
  campaign_uid: string;
  campaign_version: number;
  validation: GraphValidation;
  changes: { steps: number; layout_steps: number; transitions: number; changed_step_uids: string[]; retired_step_uids: string[]; comparison_changed_step_uids: string[] };
  impact: GraphImpact;
}

export interface VariantReport {
  variant_key: string; assigned: number; completed: number; cancelled: number; matured: number; successes: number;
  success_rate: number | null; changed_exposures: number;
}
export interface ComparisonReport {
  step_uid: string; comparison_key: string; current: boolean; control_variant_key: string | null; metric_step_uid: string | null;
  success_outcome_keys: string[]; observation_window_seconds: number | null; variants: VariantReport[];
}

export interface CampaignSummary extends ModuleRecord {
  name: string;
  objective: string;
  owner_uid: string;
  context: Record<string, unknown>;
  status: CampaignStatus;
  entry_step_uid: string | null;
  archived_at: string | null;
  participant_counts: Record<string, number>;
}
export interface Campaign extends CampaignSummary {
  steps: Step[];
  transitions: Transition[];
  validation: GraphValidation;
  comparisons: ComparisonReport[];
}

export interface ValueField { key: string; type: ValueType; required: boolean; description?: string | null }
export interface StepPromptSummary extends ModuleRecord {
  name: string; description: string | null; archived_at: string | null; inputs: ValueField[]; result_fields: ValueField[];
}
export interface StepPrompt extends StepPromptSummary { content_markdown: string }

export interface Evidence { summary: string; resource_type?: string | null; resource_uid?: string | null }
export interface PromptAssignment {
  variant_key: string; prompt_uid: string; assigned_prompt_version: number; assigned_at: string;
  comparison: (PromptComparison & { allocation: Record<string, number> }) | null; comparison_changed: boolean;
}
export interface PreparedWith { campaign_version: number; step_version: number; prompt_uid: string; prompt_version: number }
export interface ProgressRecord {
  step_uid: string; task_uid: string; prompt_assignment: PromptAssignment; state: ProgressState; outcome_key: string | null;
  result: Record<string, unknown>; evidence: Evidence[]; wake_at: string | null; blocked_reason: string | null;
  prepared_with: PreparedWith | null; completed_at: string | null; created_at: string; updated_at: string;
}
export interface Participant extends ModuleRecord {
  campaign_uid: string; contact_uid: string; contact_display_name: string; status: ParticipantStatus;
  context: Record<string, unknown>; progress: ProgressRecord[]; next_step_uid: string | null; eligible_at: string | null;
  finished_at: string | null; archived_at: string | null;
}

export interface Briefing {
  campaign: { uid: string; name: string; objective: string; context: Record<string, unknown>; status: CampaignStatus; version: number };
  step: { uid: string; title: string; task_text: string; completion_criteria: string; outcomes: Outcome[]; completion_mode: string; input_bindings: Record<string, string>; version: number };
  prompt: { uid: string; name: string; version: number; content_markdown: string; inputs: ValueField[]; result_fields: ValueField[] } | null;
  assignment: PromptAssignment;
  changed_exposure: boolean;
  inputs: Record<string, unknown>;
  contact: Record<string, unknown>;
  participant: { uid: string; version: number; status: ParticipantStatus; context: Record<string, unknown> };
  previous_results: Record<string, Record<string, unknown>>;
  task: { uid: string; version: number; completed_at: string | null; archived_at: string | null };
  transitions: { outcome_key: string; to_step_uid: string | null; delay_seconds: number }[];
  progress: ProgressRecord;
  prepared_with: PreparedWith | null;
  diagnostics: { code: string; message: string }[];
  ready: boolean;
}

export interface AdvanceResult { created: boolean; participant: Participant }
export interface CompleteResult { accepted: boolean; reason?: string; participant: Participant }

export function emptyStep(uid: string, position: Position): GraphStep {
  return {
    uid, archived: false, title: "", task_text: "", prompt_variants: [], prompt_comparison: null, completion_mode: "human",
    owner_uid: null, task_type_key: null, due_after_seconds: null, input_bindings: {}, completion_criteria: "",
    outcomes: [{ key: "done", label: "Done", description: null }], position,
  };
}

/** The designer's candidate graph: active steps, every transition and the entry. */
export function graphOf(campaign: Campaign): CampaignGraph {
  return {
    entry_step_uid: campaign.entry_step_uid,
    steps: campaign.steps.filter(step => !step.archived_at).map(step => ({
      uid: step.uid, archived: false, title: step.title, task_text: step.task_text, prompt_variants: step.prompt_variants,
      prompt_comparison: step.prompt_comparison, completion_mode: step.completion_mode, owner_uid: step.owner_uid,
      task_type_key: step.task_type_key, due_after_seconds: step.due_after_seconds, input_bindings: step.input_bindings,
      completion_criteria: step.completion_criteria, outcomes: step.outcomes, position: step.position,
    })),
    transitions: campaign.transitions.map(({ uid, from_step_uid, outcome_key, to_step_uid, delay_seconds }) => ({ uid, from_step_uid, outcome_key, to_step_uid, delay_seconds })),
  };
}

export const KEY_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
export const VARIANT_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;
export const COMPARISON_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

/** Client-side checks matching the API's strict contracts, so saves fail early with a clear message. */
export function graphIssues(graph: CampaignGraph): string[] {
  const issues: string[] = [];
  for (const step of graph.steps) {
    const label = step.title.trim() || "an untitled step";
    if (!step.title.trim()) issues.push("Every step needs a title.");
    if (!step.task_text.trim()) issues.push(`${label}: write the task text.`);
    if (!step.completion_criteria.trim()) issues.push(`${label}: write the completion criteria.`);
    if (!step.outcomes.length) issues.push(`${label}: declare at least one outcome.`);
    if (step.outcomes.some(outcome => !KEY_PATTERN.test(outcome.key) || !outcome.label.trim())) issues.push(`${label}: outcome keys use lowercase letters, digits, _ or -, and need a label.`);
    if (new Set(step.outcomes.map(outcome => outcome.key)).size !== step.outcomes.length) issues.push(`${label}: outcome keys must be unique.`);
    if (!step.prompt_variants.length || step.prompt_variants.length > 2) issues.push(`${label}: choose one prompt or two A/B variants.`);
    if (step.prompt_variants.some(variant => !variant.prompt_uid || !VARIANT_KEY_PATTERN.test(variant.key) || !variant.label.trim())) issues.push(`${label}: every variant needs a key, a label and a step prompt.`);
    if (step.prompt_variants.length && step.prompt_variants.reduce((sum, variant) => sum + variant.allocation_percent, 0) !== 100) issues.push(`${label}: variant allocations must sum to 100.`);
    if (step.prompt_variants.length === 2 && !step.prompt_comparison) issues.push(`${label}: two variants need an A/B comparison.`);
    if (step.prompt_comparison && (!COMPARISON_KEY_PATTERN.test(step.prompt_comparison.key) || !step.prompt_comparison.metric_step_uid || !step.prompt_comparison.success_outcome_keys.length || step.prompt_comparison.observation_window_seconds < 1)) issues.push(`${label}: the comparison needs a key, a metric step, success outcomes and a positive window.`);
    if (Object.keys(step.input_bindings).some(key => !KEY_PATTERN.test(key))) issues.push(`${label}: binding names use lowercase letters, digits, _ or -.`);
  }
  for (const transition of graph.transitions) {
    if (transition.to_step_uid === null && transition.delay_seconds) issues.push("A finish connection cannot have a delay.");
  }
  return [...new Set(issues)];
}
