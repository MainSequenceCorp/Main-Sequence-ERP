import { useCallback, useState } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { FormField, ReadOnlyField } from "../../FormField";
import { Choice, useRead, useWrite } from "./controls";
import { ExperimentEditor } from "./ExperimentEditor";
import { Report, reportTime } from "./Report";
import { ReviewForm } from "./ReviewForm";
import type { Experiments, Query, Review } from "./model";
import "./experiments.css";

const root = "/marketing/experiments";
type Props = {
  api: Experiments; canWrite: boolean; canManage: boolean; navigate: (href: string) => void;
};
type ActiveProps = Props & { denied: () => void };

function ExperimentList({ api, canWrite, navigate }: Props) {
  const [query, setQuery] = useState<Query>({ search: "", page: 0, campaign_uid: null, archived: false });
  const campaigns = useRead(useCallback(signal => api.campaigns(signal), [api]));
  const list = useRead(useCallback(signal => api.list(query, signal), [api, query]));
  const change = (patch: Partial<Query>) => setQuery(current => ({ ...current, page: 0, ...patch }));
  return <>
    <ApplicationPageHeader title="Experiments" description="Review results from connected websites."
      actions={canWrite && <Button variant="primary" onClick={() => navigate(root + "/new")}>Link experiment</Button>} />
    <ApplicationCard>
      <ApplicationPageStack>
        <div className="experiment-facts">
          <FormField label="Search" help="Search linked experiments by name.">
            <Input placeholder="e.g. Homepage" value={query.search} onChange={event => change({ search: event.target.value })} />
          </FormField>
          {campaigns.data ? <FormField label="Campaign" help="Show tests grouped under one campaign.">
            <Choice ariaLabel="Campaign" placeholder="All campaigns" value={query.campaign_uid}
              options={[{ value: "", label: "All campaigns" }, ...campaigns.data.map(c => ({ value: c.uid, label: c.display_name }))]}
              onValueChange={uid => change({ campaign_uid: uid || null })} />
          </FormField> : campaigns.fallback}
        </div>
        <div className="experiment-actions">
          <Button onClick={() => change({ archived: !query.archived })}>{query.archived ? "Show active" : "Show archived"}</Button>
          <Button disabled={list.busy} onClick={list.refresh}>Refresh</Button>
        </div>
        {!list.data ? list.fallback : <>
          {!list.data.items.length && <p>No {query.archived ? "archived" : "active"} experiments match this view.</p>}
          <div>{list.data.items.map(item => <div key={item.uid} className="experiment-list-row">
            <div><h2>{item.name}</h2><p>{item.question}</p>
              <small>{[item.source.property_name, item.campaign_name].filter(Boolean).join(" · ")}</small></div>
            <Button aria-label={"Open " + item.name} onClick={() => navigate(root + "/" + item.uid)}>Open</Button>
          </div>)}</div>
          {(query.page > 0 || list.data.hasNextPage) && <div className="experiment-actions">
            <Button disabled={!query.page} onClick={() => change({ page: query.page - 1 })}>Previous</Button>
            <span>Page {query.page + 1}</span>
            <Button disabled={!list.data.hasNextPage} onClick={() => change({ page: query.page + 1 })}>Next</Button>
          </div>}
        </>}
      </ApplicationPageStack>
    </ApplicationCard>
  </>;
}

function History({ reviews }: { reviews: Review[] }) {
  return <ApplicationCard header={<h2>Review history</h2>}>
    <ApplicationPageStack>
      {!reviews.length && <p>No decisions recorded.</p>}
      {reviews.map(review => <details key={review.uid}>
        <summary>{review.decision} · {review.author} · {reportTime(review.created_at)}</summary>
        <ApplicationPageStack>
          <ReadOnlyField label="Question at review" value={review.question} help="The question saved with this evidence." />
          <ReadOnlyField label="Rationale" value={review.rationale} help="Why the reviewer made this decision." />
          {review.selected_variant_ref && <ReadOnlyField label="Preferred variant" help="The alternative selected in this review."
            value={review.evidence.variants.find(v => v.ref === review.selected_variant_ref)?.label ?? "Unavailable variant"} />}
          <h3>Saved evidence</h3>
          <Report snapshot={review.evidence} />
        </ApplicationPageStack>
      </details>)}
    </ApplicationPageStack>
  </ApplicationCard>;
}

function ExperimentDetail({ uid, api, canManage, canWrite, denied }: ActiveProps & { uid: string }) {
  const [mode, setMode] = useState<"read" | "edit" | "review">("read");
  const view = useRead(useCallback(signal => api.detail(uid, signal), [api, uid]), mode === "review");
  const [notice, setNotice] = useState("");
  const write = useWrite(view.refresh, denied);
  if (!view.data) return view.fallback;
  const detail = view.data;
  const { experiment: item, report } = detail;
  const status = view.failed ? "stale" : detail.status;
  const locked = view.busy || write.locked;
  const archived = !!item.archived_at;
  const close = () => setMode("read");
  const finish = (message: string) => { close(); setNotice(message); view.refresh(); };
  const supported = report?.metrics.map(m => m.ref) ?? [];
  const missing = report && item.metric_refs.some(ref => !supported.includes(ref));
  const ready = status === "current" && report?.coverage === "complete" && report.results.some(row => row.value != null);
  const preferred = new Set(item.metric_refs);
  return <>
    <ApplicationPageHeader title={item.name} description={item.question} />
    <ApplicationCard>
      <ApplicationPageStack>
        <div className="experiment-facts">
          <ReadOnlyField label="Source" help="The connected property and the test being measured."
            value={item.source.property_name + " · " + item.source.display_name} />
          <ReadOnlyField label="Campaign" help="The optional group for this experiment." value={item.campaign_name ?? "No campaign"} />
          <ReadOnlyField label="Report status" help="Whether the latest results are available from the source."
            value={{ current: "Current", stale: "Stale", disconnected: "Disconnected", unavailable: "Unavailable" }[status]} />
        </div>
        {archived && <p>Archived. Earlier reviews are preserved.</p>}
        {notice && <p role="status">{notice}</p>}
        {write.feedback}
        {mode === "read" && <div className="experiment-actions">
          <Button disabled={locked} onClick={() => { setNotice(""); view.refresh(); }}>Refresh report</Button>
          {canWrite && !archived && <Button disabled={locked} onClick={() => setMode("edit")}>Edit details</Button>}
          {canWrite && <Button disabled={locked} onClick={() => {
            const body = { request_uid: crypto.randomUUID(), expected_revision: item.revision, archived: !archived };
            write.submit(() => api.archive(uid, body), () => finish(archived ? "Experiment restored." : "Experiment archived."));
          }}>{archived ? "Restore experiment" : "Archive experiment"}</Button>}
        </div>}
      </ApplicationPageStack>
    </ApplicationCard>
    {mode === "edit" && canWrite && <ExperimentEditor api={api} existing={item} denied={denied} cancel={close}
      saved={() => finish("Details saved.")} reload={() => finish("Check the saved details before editing.")} />}
    <ApplicationCard header={<h2>Latest report</h2>}>
      <ApplicationPageStack>
        {view.failed && view.fallback}
        {status !== "current" && <p className="experiment-note">Current results are unavailable. Earlier evidence remains in review history.</p>}
        {missing && <p role="status">A preferred metric is missing from this report. Check your evidence selection.</p>}
        {report ? <Report snapshot={{ ...report, metrics: [...report.metrics].sort((a,b) =>
          Number(preferred.has(b.ref)) - Number(preferred.has(a.ref))) }} /> : <p>No measurements available.</p>}
        {canManage && !archived && mode === "read" && (ready
          ? <div className="experiment-actions"><Button disabled={locked} variant="primary"
            onClick={() => { setNotice(""); setMode("review"); }}>Record decision</Button></div>
          : <p>A current, complete report with measurements is required to record a decision.</p>)}
      </ApplicationPageStack>
    </ApplicationCard>
    {mode === "review" && canManage && <ReviewForm api={api} detail={detail} denied={denied} cancel={close}
      loading={view.busy || view.failed} refresh={view.refresh} onSaved={() => finish("Review saved.")} />}
    <History reviews={detail.reviews} />
  </>;
}

export function ExperimentsPage({ uid, ...props }: Props & { uid?: string }) {
  const [denied, setDenied] = useState(false);
  const controls = { ...props, denied: () => setDenied(true) };
  return <ApplicationPage maxWidth="wide" className="erp-control-surface marketing-experiments">
    <ApplicationPageStack>
      {uid && <div className="experiment-actions"><Button onClick={() => props.navigate(root)}>Back to experiments</Button></div>}
      {denied ? <p role="alert">Access to this experiment is unavailable.</p> :
        !uid ? <ExperimentList {...props} /> :
        uid === "new" ? props.canWrite ? <ExperimentEditor {...controls}
          saved={item => props.navigate(root + "/" + item.uid)} cancel={() => props.navigate(root)}
          reload={() => props.navigate(root)} /> : <p role="alert">You do not have permission to link experiments.</p>
        : <ExperimentDetail key={uid} uid={uid} {...controls} />}
    </ApplicationPageStack>
  </ApplicationPage>;
}
