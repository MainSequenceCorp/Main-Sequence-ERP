import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "@dev-mainsequence/command-center-sdk/theme/fonts.css";
import "@dev-mainsequence/command-center-sdk/theme/styles.css";
import "@dev-mainsequence/command-center-sdk/styles.css";
import { applyThemePresetToRoot, quartzLightTheme, mainSequenceSpaceTheme } from "@dev-mainsequence/command-center-sdk/theme";
import { MarketingWorkspace } from "../../../../src/erp/marketing/Workspace";
import { MarketingApi, ApiError } from "../../../../src/erp/marketing/api";
import type { Campaign, Experiment, Experiments, Source, Detail, ReportSnapshot, Review, ReviewRequest } from "../../../../src/erp/marketing/experiments/model";

const params = new URLSearchParams(location.search);
const scenario = params.get("case");
applyThemePresetToRoot(document.documentElement, { theme: params.has("dark") ? mainSequenceSpaceTheme : quartzLightTheme });
const source: Source = {
  uid: "fixture-test", display_name: "Hero image size", property_name: "Example website",
  installation_uid: "installation", property_ref: "property", experiment_ref: "home-42",
  variants: [{ ref: "original", label: "Current hero" }, { ref: "small", label: "Smaller image" }, { ref: "text", label: "Text only" }],
  metrics: [
    { ref: "load", label: "Load time", definition: "95th percentile of page load durations", unit: "ms", analysis_unit: "page load" },
    { ref: "demo", label: "Demo requests", definition: "Eligible sessions with a demo request", unit: "%", analysis_unit: "session" },
  ],
};
const report: ReportSnapshot = {
  report_ref: "home-42", revision_ref: "r17", as_of: "2026-12-10T09:00:00Z",
  period_start: "2026-12-01", period_end: "2026-12-07", time_zone: "Europe/Vienna",
  quality_notes: ["The source sampled page loads."],
  coverage: scenario === "partial" ? "partial" : "complete", variants: source.variants, metrics: source.metrics,
  results: source.variants.flatMap(({ ref }, i) => [
    { variant_ref: ref, metric_ref: "load", value: ["2300", "1650", "1500"][i], unit: "ms", statistic: "p95" },
    { variant_ref: ref, metric_ref: "demo", value: ["3.1", "3.2", "2.6"][i], unit: "%", statistic: "Rate" },
  ]),
};
if (scenario === "counts") {
  report.variants = [];
  report.metrics = [{ ref: "submissions", label: "Submissions", definition: "Successful submission events", unit: "events" }];
  report.results = [{ metric_ref: "submissions", value: "0", statistic: "Count", unit: "events" },
    { metric_ref: "submissions", value: null, statistic: "Estimate", detail: "No estimate supplied", unit: "events" }];
}
const row: Experiment = {
  uid: "linked", name: "Homepage design", question: "Can a smaller image improve page speed without losing demo requests?",
  source, revision: 1, campaign_uid: null, campaign_name: null, metric_refs: [], archived_at: null,
};
const campaigns: Campaign[] = [];
const reviews: Review[] = [];
const writes: ReviewRequest[] = [];
let linked = scenario !== "link";
let failed = false;
const api: Experiments = {
  async list(query) {
    return { items: linked && query.archived === !!row.archived_at && (!query.campaign_uid || query.campaign_uid === row.campaign_uid)
      && row.name.includes(query.search) ? [structuredClone(row)] : [], hasNextPage: false };
  },
  async campaigns() { return [...campaigns]; },
  async sources() { return scenario === "no-source" ? [] : [source]; },
  async detail() {
    const status: Detail["status"] = scenario === "disconnected" ? "disconnected" : "current";
    return structuredClone({ experiment: row, status, report, reviews });
  },
  async createCampaign(body) {
    const campaign = { ...body, uid: crypto.randomUUID(), display_name: body.name, revision: 1, archived_at: null };
    campaigns.push(campaign);
    return campaign;
  },
  async updateCampaign(uid, body) {
    const index = campaigns.findIndex(item => item.uid === uid);
    if (campaigns[index]?.revision !== body.expected_revision) throw new ApiError("Conflict", 409);
    campaigns[index] = { ...campaigns[index], name: body.name, display_name: body.name, objective: body.objective,
      revision: body.expected_revision + 1, archived_at: body.archived ? "2026-12-11T00:00:00Z" : null };
    if (uid === row.campaign_uid) row.campaign_name = body.name;
    return campaigns[index];
  },
  async link(body) {
    if (body.experiment_ref !== source.experiment_ref || body.property_ref !== "property" ||
        body.installation_uid !== "installation") throw new Error("Incorrect selection");
    if (linked) throw new ApiError("This test is already linked.", 422);
    linked = true;
    Object.assign(row, body, { campaign_name: campaigns.find(c => c.uid === body.campaign_uid)?.display_name ?? null });
    return row;
  },
  async edit(uid, body) {
    Object.assign(row, body, { revision: row.revision + 1,
      campaign_name: campaigns.find(c => c.uid === body.campaign_uid)?.display_name ?? null });
    return row;
  },
  async archive(uid, body) {
    row.archived_at = body.archived ? "2026-12-11T00:00:00Z" : null;
    row.revision++;
    return row;
  },
  async review(uid, body) {
    writes.push(structuredClone(body));
    if (scenario === "denied") throw new ApiError("Denied", 403);
    if (!failed && scenario === "conflict") {
      failed = true;
      report.revision_ref = "r18";
      report.results[3].value = "2.9";
      throw new ApiError("Conflict", 409);
    }
    if (failed && scenario === "timeout") {
      if (JSON.stringify(writes[0]) !== JSON.stringify(body)) throw new ApiError("Retry changed", 409);
      return reviews[0];
    }
    if (body.revision_ref !== report.revision_ref || body.expected_revision !== row.revision ||
        "results" in body || "evidence" in body) throw new ApiError("Unexpected review", 422);
    const evidence = structuredClone(report);
    evidence.metrics = evidence.metrics.filter(m => body.metric_refs.includes(m.ref));
    evidence.results = evidence.results.filter(r => body.metric_refs.includes(r.metric_ref));
    const review = { ...body, evidence, uid: crypto.randomUUID(), question: row.question, author: "Test manager", created_at: "2026-12-11T09:00:00Z" };
    reviews.push(review);
    row.revision++;
    if (scenario === "timeout") {
      failed = true;
      report.revision_ref = "r18";
      report.results[3].value = "2.9";
      throw new Error("Response lost after save");
    }
    return review;
  },
};
const mailings = new MarketingApi(async () => { throw new Error("Unexpected request"); });
function Fixture() {
  const [path, setPath] = useState("/marketing/experiments" +
    (scenario === "link" ? "" : scenario === "no-source" ? "/new" : "/linked"));
  function navigate(url: string) {
    const resume = () => setPath(url);
    if (window.dispatchEvent(new CustomEvent("crm:before-navigate", { cancelable: true, detail: { resume } }))) resume();
  }
  return <MarketingWorkspace api={mailings} captureAvailable={false} crmEnabled={false} path={path} navigate={navigate}
    experiments={scenario === "unsupported" ? undefined : api}
    capabilities={scenario === "reader" ? ["marketing.read"] : ["marketing.read", "marketing.manage", "marketing.write"]} />;
}
createRoot(document.getElementById("root")!).render(<StrictMode><Fixture /></StrictMode>);
