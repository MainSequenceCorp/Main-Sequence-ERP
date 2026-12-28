import assert from "node:assert/strict";
import test from "node:test";
import {
  evidenceProblem, reviewRequest, type Detail, type ReportSnapshot, type ReviewFields,
} from "../../src/erp/marketing/experiments/model.ts";

const metrics = [{ ref: "requests", label: "Requests", definition: "Submitted events", unit: "events" }];
const variants = ["old", "new", "short"].map(ref => ({ ref, label: "Page " + ref }));
const report: ReportSnapshot = {
  report_ref: "report", revision_ref: "r1", as_of: "2026-12-10T09:00:00Z", coverage: "complete",
  quality_notes: ["Sampled data"], variants, metrics,
  results: [{ metric_ref: "requests", statistic: "Count", value: "0", unit: "events" }],
};
const detail: Detail = {
  status: "current", reviews: [], report,
  experiment: {
    uid: "linked", revision: 3, archived_at: null, name: "Hero", question: "Which layout works?",
    campaign_name: null, campaign_uid: null, metric_refs: [],
    source: { uid: "source", display_name: "Page test", property_name: "Example", installation_uid: "connector",
      property_ref: "property", experiment_ref: "test", variants, metrics },
  },
};
const draft: ReviewFields = {
  metric_refs: ["requests"], decision: " Keep measuring ", rationale: " Need more data ", selected_variant_ref: null,
};

test("a measured zero needs no variant, baseline, sample size or winner", () => {
  const overall = { ...detail, report: { ...report, variants: [] } };
  const { request_uid, ...body } = reviewRequest(overall, draft);
  assert.match(request_uid, /^[a-f0-9-]{36}$/);
  assert.deepEqual(body, {
    expected_revision: 3, report_ref: "report", revision_ref: "r1", decision: "Keep measuring",
    rationale: "Need more data", selected_variant_ref: null, metric_refs: ["requests"],
  });
  assert.throws(() => reviewRequest(detail, { ...draft, decision: "  " }));
  assert.throws(() => reviewRequest(detail, { ...draft, rationale: "  " }));
});

test("incomplete or unavailable evidence, archived tests and removed metrics block a new decision", () => {
  const blocked: Detail[] = [
    { ...detail, report: null },
    { ...detail, status: "disconnected" },
    { ...detail, status: "stale" },
    { ...detail, status: "unavailable" },
    { ...detail, experiment: { ...detail.experiment, archived_at: "2026-12-10T09:00:00Z" } },
    { ...detail, report: { ...report, coverage: "partial" } },
    { ...detail, report: { ...report, coverage: "unknown" } },
    { ...detail, report: { ...report, results: [{ ...report.results[0], value: null, detail: "No measurement" }] } },
    { ...detail, report: { ...report, metrics: [] } },
    { ...detail, report: { ...report, results: [] } },
  ];
  for (const item of blocked) assert.throws(() => reviewRequest(item, draft));
  assert.ok(evidenceProblem(detail, []));
  assert.ok(evidenceProblem(detail, ["requests", "removed"]));
});

test("compare by stable variant reference, including a baseline, independently of array order", () => {
  const comparison = { ...report.results[0], variant_ref: "short", baseline_ref: "old", statistic: "Lift", unit: "%", value: "-1.50" };
  const data = { ...detail, report: { ...report, variants: [...variants].reverse(), results: [comparison] } };
  for (const selected_variant_ref of ["short", "old"]) {
    assert.equal(reviewRequest(data, { ...draft, selected_variant_ref }).selected_variant_ref, selected_variant_ref);
  }
  assert.throws(() => reviewRequest(data, { ...draft, selected_variant_ref: "new" }));
  data.report.variants = variants.filter(v => v.ref !== "old");
  assert.throws(() => reviewRequest(data, draft));
});
