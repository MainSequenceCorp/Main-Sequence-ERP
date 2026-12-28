// View data for one authorized company. No provider payloads or visitor records.
export type Variant = { ref: string; label: string; description?: string };
export type Metric = {
  ref: string; label: string; definition: string; unit: string;
  analysis_unit?: string; window?: string;
};
export type Result = {
  metric_ref: string; variant_ref?: string | null; baseline_ref?: string | null;
  statistic: string; value: string | null; unit: string; method?: string; detail?: string;
};
export type ReportSnapshot = {
  report_ref: string;
  revision_ref: string;
  as_of: string;
  coverage: "complete" | "partial" | "unknown";
  period_start?: string;
  period_end?: string;
  time_zone?: string;
  quality_notes?: string[];
  variants: Variant[];
  metrics: Metric[];
  results: Result[];
};
export type Source = {
  uid: string; display_name: string; property_name: string;
  installation_uid: string; property_ref: string; experiment_ref: string;
  variants: Variant[]; metrics: Metric[];
};
export type CampaignFields = { name: string; objective: string | null };
export type Campaign = CampaignFields & {
  uid: string; display_name: string; revision: number; archived_at: string | null;
};
export type ExperimentFields = {
  name: string; question: string; campaign_uid: string | null; metric_refs: string[];
};
export type Experiment = ExperimentFields & {
  uid: string; revision: number; archived_at: string | null;
  source: Source; campaign_name: string | null;
};
export type ReviewFields = {
  decision: string; rationale: string; selected_variant_ref: string | null; metric_refs: string[];
};
export type Review = Omit<ReviewFields, "metric_refs"> & {
  uid: string; question: string; author: string; created_at: string; evidence: ReportSnapshot;
};
export type Version = { expected_revision: number; request_uid: string };
export type ReviewRequest = Version & ReviewFields & Pick<ReportSnapshot, "report_ref" | "revision_ref">;
export type LinkRequest = ExperimentFields & Pick<Source, "installation_uid" | "property_ref" | "experiment_ref"> & { request_uid: string };
export type Detail = {
  experiment: Experiment; reviews: Review[];
  report: ReportSnapshot | null; status: "current" | "stale" | "disconnected" | "unavailable";
};
export type Query = { search: string; archived: boolean; page: number; campaign_uid: string | null };

// Frontend boundary. The release adapter is pending the published Marketing API.
// A denied read or write must reject with ApiError (401/403), never cached data.
export interface Experiments {
  list(query: Query, signal: AbortSignal): Promise<{ items: Experiment[]; hasNextPage: boolean }>;
  campaigns(signal: AbortSignal): Promise<Campaign[]>;
  sources(signal: AbortSignal): Promise<Source[]>;
  detail(uid: string, signal: AbortSignal): Promise<Detail>;
  createCampaign(body: CampaignFields & { request_uid: string }): Promise<Campaign>;
  updateCampaign(uid: string, body: CampaignFields & Version & { archived: boolean }): Promise<Campaign>;
  link(body: LinkRequest): Promise<Experiment>;
  edit(uid: string, body: Version & ExperimentFields): Promise<Experiment>;
  archive(uid: string, body: Version & { archived: boolean }): Promise<Experiment>;
  review(uid: string, body: ReviewRequest): Promise<Review>;
}

export function evidenceProblem(detail: Detail, selected: readonly string[]): string | null {
  const { report, status, experiment } = detail;
  if (experiment.archived_at) return "Restore this experiment before recording a review.";
  if (!report || status !== "current") return "A current report is required to record a review.";
  if (report.coverage !== "complete") return "Wait for a complete report before reviewing.";
  if (!selected.length) return "Choose at least one metric to review.";
  if (selected.some(ref => !report.metrics.some(metric => metric.ref === ref))) {
    return "A selected metric is no longer available. Review your selection.";
  }
  const variants = new Set(report.variants.map(item => item.ref));
  const results = report.results.filter(result => selected.includes(result.metric_ref));
  if (results.some(row => [row.variant_ref, row.baseline_ref].some(ref => ref != null && !variants.has(ref)))) {
    return "The report contains an unidentified variant. Refresh before reviewing.";
  }
  return results.some(row => row.value != null && row.value.trim() !== "")
    ? null : "No measured values are available for this selection.";
}

export function reviewRequest(detail: Detail, fields: ReviewFields): ReviewRequest {
  const { report, experiment } = detail;
  const problem = evidenceProblem(detail, fields.metric_refs);
  if (!report || problem) throw new Error(problem ?? "Report unavailable.");
  if (!fields.decision.trim() || !fields.rationale.trim()) throw new Error("Enter a decision and rationale.");
  if (fields.selected_variant_ref && !report.results.some(row =>
    fields.metric_refs.includes(row.metric_ref) && (row.variant_ref === fields.selected_variant_ref || row.baseline_ref === fields.selected_variant_ref)
  )) throw new Error("Select a variant included in the reviewed metrics.");
  // Submit only the reference to server-held evidence. Keep this object for an uncertain retry.
  return {
    request_uid: crypto.randomUUID(), expected_revision: experiment.revision,
    report_ref: report.report_ref, revision_ref: report.revision_ref,
    metric_refs: [...fields.metric_refs], selected_variant_ref: fields.selected_variant_ref,
    decision: fields.decision.trim(), rationale: fields.rationale.trim(),
  };
}
