import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { CrmApiError, type CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { SelectControl } from "../records/fields";
import { campaignApi, listCampaignRecords } from "./api";
import { StepEditor } from "./StepEditor";
import { emptyStep, graphIssues, graphOf, type Campaign, type CampaignGraph, type GraphPreview, type GraphStep, type GraphTransition, type StepPromptSummary } from "./types";

const NODE_WIDTH = 230;
const HEADER = 44;
const CHIP = 24;
const FINISH = "__finish__";

type Connecting = { stepUid: string; outcomeKey: string } | null;

function nodeHeight(step: GraphStep): number {
  return HEADER + Math.max(1, step.outcomes.length) * CHIP + 12;
}

/** Steps without a saved position are laid out in columns by graph depth. */
function withLayout(graph: CampaignGraph): CampaignGraph {
  const active = graph.steps.filter(step => !step.archived);
  if (!active.some(step => !step.position)) return graph;
  const depth = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const transition of graph.transitions) if (transition.to_step_uid) outgoing.set(transition.from_step_uid, [...(outgoing.get(transition.from_step_uid) ?? []), transition.to_step_uid]);
  const queue: string[] = graph.entry_step_uid ? [graph.entry_step_uid] : [];
  if (graph.entry_step_uid) depth.set(graph.entry_step_uid, 0);
  while (queue.length) {
    const current = queue.shift()!;
    for (const next of outgoing.get(current) ?? []) if (!depth.has(next)) { depth.set(next, (depth.get(current) ?? 0) + 1); queue.push(next); }
  }
  const rows = new Map<number, number>();
  return {
    ...graph,
    steps: graph.steps.map(step => {
      if (step.archived || step.position) return step;
      const column = depth.get(step.uid) ?? (Math.max(-1, ...depth.values()) + 1);
      const row = rows.get(column) ?? 0;
      rows.set(column, row + 1);
      return { ...step, position: { x: 40 + column * (NODE_WIDTH + 70), y: 40 + row * 170 } };
    }),
  };
}

function routeOf(graph: CampaignGraph, stepUid: string, outcomeKey: string): GraphTransition | undefined {
  return graph.transitions.find(transition => transition.from_step_uid === stepUid && transition.outcome_key === outcomeKey);
}

function setRoute(graph: CampaignGraph, stepUid: string, outcomeKey: string, target: string | null | undefined, delay?: number): CampaignGraph {
  const existing = routeOf(graph, stepUid, outcomeKey);
  const others = graph.transitions.filter(transition => transition !== existing);
  if (target === undefined) return { ...graph, transitions: others };
  const toStep = target === FINISH ? null : target;
  return { ...graph, transitions: [...others, { uid: existing?.uid ?? crypto.randomUUID(), from_step_uid: stepUid, outcome_key: outcomeKey, to_step_uid: toStep, delay_seconds: toStep === null ? 0 : (delay ?? existing?.delay_seconds ?? 0) }] };
}

/** Drop connections that point at retired steps or at outcomes that no longer exist. */
function pruned(graph: CampaignGraph): CampaignGraph {
  const active = new Map(graph.steps.filter(step => !step.archived).map(step => [step.uid, step]));
  return { ...graph, transitions: graph.transitions.filter(transition => {
    const source = active.get(transition.from_step_uid);
    return !!source && source.outcomes.some(outcome => outcome.key === transition.outcome_key) && (transition.to_step_uid === null || active.has(transition.to_step_uid));
  }) };
}

export function GraphDesigner({ api, bootstrap, campaign, onSaved, onReload }: { api: CrmApi; bootstrap: Bootstrap; campaign: Campaign; onSaved: (campaign: Campaign) => void; onReload: () => void }) {
  const canEdit = bootstrap.capabilities.includes("crm.edit");
  const canArchive = bootstrap.capabilities.includes("crm.archive");
  const [graph, setGraph] = useState<CampaignGraph>(() => withLayout(graphOf(campaign)));
  const [baseVersion, setBaseVersion] = useState(campaign.version);
  const [newUids, setNewUids] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<Connecting>(null);
  const [preview, setPreview] = useState<GraphPreview | null>(null);
  const [policy, setPolicy] = useState<"block" | "cancel">("block");
  const [pending, setPending] = useState<"validate" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [prompts, setPrompts] = useState<Map<string, StepPromptSummary>>(new Map());
  const [dragging, setDragging] = useState<{ uid: string; dx: number; dy: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dirty = JSON.stringify(graph) !== JSON.stringify(withLayout(graphOf(campaign)));
  const diverged = campaign.version !== baseVersion;
  const issues = useMemo(() => graphIssues(pruned(graph)), [graph]);
  const active = graph.steps.filter(step => !step.archived);
  const retired = graph.steps.filter(step => step.archived);
  const selectedStep = active.find(step => step.uid === selected) ?? null;

  useEffect(() => {
    const controller = new AbortController();
    void listCampaignRecords<StepPromptSummary>(api, "prompts", { pageIndex: 0, pageSize: 100, signal: controller.signal })
      .then(result => setPrompts(new Map(result.items.map(item => [item.uid, item])))).catch(() => undefined);
    return () => controller.abort();
  }, [api, campaign.version]);

  useEffect(() => {
    // An external save (another author, the assistant) arrives as a new version; a clean
    // designer follows it, a dirty one keeps its draft and asks.
    if (!dirty && campaign.version !== baseVersion) { setGraph(withLayout(graphOf(campaign))); setBaseVersion(campaign.version); setPreview(null); setConflict(false); }
  }, [campaign, baseVersion, dirty]);

  useEffect(() => {
    if (!dirty) return;
    const guard = (event: Event) => { if (!window.confirm("Discard unsaved graph changes?")) { event.preventDefault(); } };
    window.addEventListener("crm:before-navigate", guard);
    return () => window.removeEventListener("crm:before-navigate", guard);
  }, [dirty]);

  const update = (next: CampaignGraph) => { setGraph(next); setPreview(null); };
  const updateStep = (step: GraphStep) => update({ ...graph, steps: graph.steps.map(item => item.uid === step.uid ? step : item) });
  const addStep = () => {
    const uid = crypto.randomUUID();
    const column = active.length ? Math.max(...active.map(step => step.position?.x ?? 0)) + NODE_WIDTH + 70 : 40;
    update({ ...graph, entry_step_uid: graph.entry_step_uid ?? uid, steps: [...graph.steps, emptyStep(uid, { x: column, y: 40 })] });
    setNewUids(current => new Set([...current, uid]));
    setSelected(uid);
  };
  const retireStep = (uid: string) => {
    const next = newUids.has(uid) ? { ...graph, steps: graph.steps.filter(step => step.uid !== uid) } : { ...graph, steps: graph.steps.map(step => step.uid === uid ? { ...step, archived: true } : step) };
    update(pruned({ ...next, entry_step_uid: next.entry_step_uid === uid ? null : next.entry_step_uid }));
    setSelected(null);
  };
  const restoreStep = (uid: string) => update({ ...graph, steps: graph.steps.map(step => step.uid === uid ? { ...step, archived: false } : step) });
  const discard = () => { update(withLayout(graphOf(campaign))); setBaseVersion(campaign.version); setNewUids(new Set()); setSelected(null); setConflict(false); setError(null); };

  async function validate() {
    if (pending) return;
    setPending("validate"); setError(null);
    try { setPreview(await campaignApi.validateGraph(api, campaign.uid, pruned(graph))); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Validation failed."); }
    finally { setPending(null); }
  }

  async function save() {
    if (pending || conflict) return;
    if (issues.length) { setError(issues[0]); return; }
    setPending("save"); setError(null);
    try {
      const saved = await campaignApi.saveGraph(api, campaign.uid, baseVersion, pruned(graph), policy);
      setNewUids(new Set()); setPreview(null); setBaseVersion(saved.version); setGraph(withLayout(graphOf(saved)));
      onSaved(saved);
    } catch (cause) {
      if (cause instanceof CrmApiError && cause.status === 409) { setConflict(true); setError("The outreach sequence changed since you loaded it. Read the saved version, then keep or discard your draft."); }
      else setError(cause instanceof Error ? cause.message : "The graph could not be saved. Read the saved version before trying again; your draft is kept.");
    } finally { setPending(null); }
  }

  // --- canvas geometry ---
  const positions = new Map(active.map(step => [step.uid, step.position ?? { x: 40, y: 40 }]));
  const width = Math.max(800, ...active.map(step => (positions.get(step.uid)?.x ?? 0) + NODE_WIDTH + 260));
  const height = Math.max(420, ...active.map(step => (positions.get(step.uid)?.y ?? 0) + nodeHeight(step) + 60));
  const finishPosition = { x: width - 180, y: 40 };
  const chipAnchor = (step: GraphStep, index: number) => { const position = positions.get(step.uid)!; return { x: position.x + NODE_WIDTH, y: position.y + HEADER + index * CHIP + CHIP / 2 }; };
  const targetAnchor = (uid: string | null) => uid === null ? { x: finishPosition.x, y: finishPosition.y + 22 } : { x: positions.get(uid)!.x, y: positions.get(uid)!.y + 22 };
  const edgePath = (from: { x: number; y: number }, to: { x: number; y: number }) => { const bend = Math.max(40, Math.abs(to.x - from.x) / 2); return `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`; };

  const toCanvas = (event: ReactPointerEvent) => { const rect = svgRef.current!.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; };
  const onNodePointerDown = (step: GraphStep, event: ReactPointerEvent<SVGGElement>) => {
    if (!canEdit) { setSelected(step.uid); return; }
    if (connecting) { connect(step.uid); return; }
    const point = toCanvas(event); const position = positions.get(step.uid)!;
    setDragging({ uid: step.uid, dx: point.x - position.x, dy: point.y - position.y });
    setSelected(step.uid);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const point = toCanvas(event);
    const step = active.find(item => item.uid === dragging.uid);
    if (step) updateStep({ ...step, position: { x: Math.max(0, Math.round(point.x - dragging.dx)), y: Math.max(0, Math.round(point.y - dragging.dy)) } });
  };
  const connect = (target: string | null) => {
    if (!connecting) return;
    update(setRoute(graph, connecting.stepUid, connecting.outcomeKey, target === null ? FINISH : target));
    setConnecting(null);
  };

  const stepLabel = (uid: string | null) => uid === null ? "Finish" : (active.find(step => step.uid === uid)?.title || "Untitled step");
  const diagnosticsFor = (uid: string) => preview?.validation.diagnostics.filter(item => item.step_uid === uid) ?? [];
  const locked = !canEdit || pending !== null;

  return <div className="campaign-designer">
    <div className="campaign-designer__toolbar">
      <FormField help="Choose the first step a newly enrolled Contact will enter." label="Entry step"><SelectControl aria-label="Entry step" className="campaign-select" disabled={locked} onChange={event => update({ ...graph, entry_step_uid: event.target.value || null })} value={graph.entry_step_uid ?? ""}><option value="">Not chosen</option>{active.map(step => <option key={step.uid} value={step.uid}>{step.title || "Untitled step"}</option>)}</SelectControl></FormField>
      <Button disabled={locked || active.length >= 50} onClick={addStep} type="button" variant="secondary">Add step</Button>
      <Button disabled={pending !== null} onClick={() => void validate()} pending={pending === "validate"} type="button">Validate</Button>
      <Button disabled={locked || !dirty || conflict} onClick={() => void save()} pending={pending === "save"} type="button" variant="primary">Save graph</Button>
      <Button disabled={!dirty || pending !== null} onClick={discard} type="button" variant="ghost">Discard changes</Button>
      <Button disabled={pending !== null} onClick={onReload} type="button">Read saved version</Button>
    </div>
    {retired.length ? <FormField help="Choose whether to hold affected tasks for review or cancel and archive them." description="Retired steps keep their history; their open tasks follow the policy below." label="Affected open work on retired steps"><div className="campaign-actions" role="radiogroup" aria-label="Affected open work">
      <label className="campaign-check"><input checked={policy === "block"} name="affected" onChange={() => setPolicy("block")} type="radio" /> Block for reconciliation</label>
      <label className="campaign-check"><input checked={policy === "cancel"} disabled={!canArchive} name="affected" onChange={() => setPolicy("cancel")} type="radio" /> Cancel and archive tasks{canArchive ? "" : " (needs archive permission)"}</label>
    </div></FormField> : null}
    {diverged && dirty ? <p className="campaign-notice" role="status">A newer saved graph (version {campaign.version}) exists. <Button onClick={() => { setBaseVersion(campaign.version); setConflict(false); setError(null); }} type="button" variant="secondary">Keep draft against this version</Button> <Button onClick={discard} type="button" variant="ghost">Use saved graph</Button></p> : null}
    {connecting ? <p className="campaign-notice" role="status">Choose the next step for outcome <strong>{connecting.outcomeKey}</strong> of {stepLabel(connecting.stepUid)}: select a step card or Finish. <Button onClick={() => setConnecting(null)} type="button" variant="ghost">Cancel</Button></p> : null}
    {error ? <p className="campaign-alert" role="alert">{error}</p> : null}
    {issues.length ? <ApplicationCard header={<h3>Before saving</h3>}><ul className="campaign-diagnostics">{issues.map(issue => <li key={issue}>{issue}</li>)}</ul></ApplicationCard> : null}
    {preview ? <ApplicationCard header={<h3>{preview.validation.runnable ? "Graph is runnable" : "Graph is not runnable yet"}</h3>}>
      {preview.validation.diagnostics.length ? <ul className="campaign-diagnostics">{preview.validation.diagnostics.map((item, index) => <li key={index}><strong>{item.code}</strong>: {item.message}{item.step_uid ? ` (${stepLabel(item.step_uid)})` : ""}</li>)}</ul> : <p className="campaign-muted">No diagnostics. Drafts may be saved with diagnostics; activation and live edits require none.</p>}
      <p className="campaign-muted">Changes: {preview.changes.steps} step(s), {preview.changes.layout_steps} layout-only, {preview.changes.transitions} connection(s), {preview.changes.retired_step_uids.length} retired. Impact: {preview.impact.open_work_count} open task(s) affected, {preview.impact.scheduled_to_retired_count} participant(s) scheduled to a retired step. {preview.changes.comparison_changed_step_uids.length ? "Existing A/B assignments will be flagged as changed exposure." : ""}</p>
    </ApplicationCard> : null}

    <div className="campaign-designer__layout">
      <div className="campaign-stack">
        <div className="campaign-canvas" aria-label="Outreach sequence graph canvas">
          <svg height={height} onPointerMove={onPointerMove} onPointerUp={() => setDragging(null)} ref={svgRef} role="img" aria-label={`${active.length} steps`} width={width}>
            <defs><marker id="campaign-arrow" markerHeight="7" markerWidth="8" orient="auto" refX="8" refY="3.5"><path d="M0,0 L8,3.5 L0,7 Z" fill="var(--muted-foreground)" /></marker></defs>
            {graph.transitions.filter(transition => positions.has(transition.from_step_uid) && (transition.to_step_uid === null || positions.has(transition.to_step_uid))).map(transition => {
              const source = active.find(step => step.uid === transition.from_step_uid)!;
              const index = Math.max(0, source.outcomes.findIndex(outcome => outcome.key === transition.outcome_key));
              const from = chipAnchor(source, index); const to = targetAnchor(transition.to_step_uid);
              const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - 8 };
              const label = transition.delay_seconds ? `${transition.outcome_key} · ${Math.round(transition.delay_seconds / 3600)}h` : transition.outcome_key;
              return <g className="campaign-edge" key={transition.uid}><path d={edgePath(from, to)} /><rect height={16} rx={3} width={label.length * 6.5 + 8} x={mid.x - (label.length * 6.5 + 8) / 2} y={mid.y - 12} /><text textAnchor="middle" x={mid.x} y={mid.y}>{label}</text></g>;
            })}
            {active.map(step => {
              const position = positions.get(step.uid)!; const stepHeight = nodeHeight(step);
              const classes = ["campaign-node", selected === step.uid ? "campaign-node--selected" : "", graph.entry_step_uid === step.uid ? "campaign-node--entry" : "", dragging?.uid === step.uid ? "campaign-node--dragging" : ""].filter(Boolean).join(" ");
              return <g className={classes} key={step.uid} onPointerDown={event => onNodePointerDown(step, event)} transform={`translate(${position.x} ${position.y})`}>
                <rect height={stepHeight} rx={8} width={NODE_WIDTH} />
                <text className="campaign-node__title" x={12} y={20}>{(step.title || "Untitled step").slice(0, 28)}</text>
                <text className="campaign-node__meta" x={12} y={36}>{graph.entry_step_uid === step.uid ? "Entry · " : ""}{step.prompt_variants.length === 2 ? `A/B ${step.prompt_variants.map(variant => variant.allocation_percent).join("/")}` : step.prompt_variants.length ? prompts.get(step.prompt_variants[0].prompt_uid)?.name ?? "Prompt" : "No prompt"}{diagnosticsFor(step.uid).length ? ` · ${diagnosticsFor(step.uid).length} issue(s)` : ""}</text>
                {step.outcomes.map((outcome, index) => {
                  const route = routeOf(graph, step.uid, outcome.key);
                  const isConnecting = connecting?.stepUid === step.uid && connecting.outcomeKey === outcome.key;
                  return <g className={`campaign-chip${isConnecting ? " campaign-chip--connecting" : ""}`} key={`${outcome.key}-${index}`} onPointerDown={event => { event.stopPropagation(); if (!locked) setConnecting(isConnecting ? null : { stepUid: step.uid, outcomeKey: outcome.key }); }} transform={`translate(10 ${HEADER + index * CHIP})`}>
                    <rect height={CHIP - 4} rx={4} width={NODE_WIDTH - 20} />
                    <text x={8} y={14}>{(outcome.label || outcome.key || "outcome").slice(0, 20)} → {route ? stepLabel(route.to_step_uid).slice(0, 12) : "…"}</text>
                  </g>;
                })}
              </g>;
            })}
            <g className={`campaign-finish${connecting ? " campaign-finish--target" : ""}`} onPointerDown={() => { if (connecting) connect(null); }} transform={`translate(${finishPosition.x} ${finishPosition.y})`}><rect height={44} rx={22} width={120} /><text textAnchor="middle" x={60} y={27}>Finish</text></g>
          </svg>
        </div>
        <ApplicationCard header={<h3>Steps and connections</h3>}>
          <p className="campaign-muted">Keyboard editing of the same graph: pick each outcome's next step and delay here, or drag cards and click outcome chips on the canvas.</p>
          {active.length ? <ol className="campaign-outline">{active.map(step => <li className={selected === step.uid ? "is-selected" : ""} key={step.uid}>
            <div className="campaign-outline__header"><Button onClick={() => setSelected(selected === step.uid ? null : step.uid)} type="button" variant={selected === step.uid ? "primary" : "secondary"}>{step.title || "Untitled step"}</Button><span className="campaign-muted">{graph.entry_step_uid === step.uid ? "Entry · " : ""}{step.prompt_variants.length === 2 ? "A/B" : step.prompt_variants.length ? "1 prompt" : "no prompt"}{diagnosticsFor(step.uid).map(item => ` · ${item.code}`).join("")}</span></div>
            {step.outcomes.filter(outcome => outcome.key).map(outcome => { const route = routeOf(graph, step.uid, outcome.key); return <div className="campaign-outline__route" key={outcome.key}>
              <span>{outcome.label || outcome.key}</span>
              <FormField help="Choose the task this outcome should lead to, or finish the sequence for this participant." label="Next step" disabled={locked}>
                <SelectControl aria-label={`${step.title || "Untitled step"}: next step after ${outcome.label || outcome.key}`} className="campaign-select" onChange={event => update(setRoute(graph, step.uid, outcome.key, event.target.value === "" ? undefined : event.target.value))} value={route ? (route.to_step_uid ?? FINISH) : ""}>
                  <option value="">Not connected</option><option value={FINISH}>Finish</option>{active.filter(item => item.uid !== step.uid).map(item => <option key={item.uid} value={item.uid}>{item.title || "Untitled step"}</option>)}
                </SelectControl>
              </FormField>
              <FormField help="Set the number of hours to wait before the next step becomes eligible. Use zero to continue immediately." label="Delay (hours)" disabled={locked || !route || route.to_step_uid === null}>
                <Input aria-label={`${step.title || "Untitled step"}: delay in hours after ${outcome.label || outcome.key}`} min={0} onChange={event => route && update(setRoute(graph, step.uid, outcome.key, route.to_step_uid ?? FINISH, Math.max(0, Math.round(Number(event.target.value) * 3600))))} placeholder="24" type="number" value={route && route.to_step_uid !== null ? Math.round(route.delay_seconds / 3600) : ""} />
              </FormField>
            </div>; })}
          </li>)}</ol> : <p className="campaign-muted">No steps yet. Add the first task definition.</p>}
          {retired.length ? <><h4>Retired in this change</h4><ul className="campaign-diagnostics">{retired.filter(step => !campaign.steps.find(saved => saved.uid === step.uid)?.archived_at).map(step => <li key={step.uid}>{step.title} <Button onClick={() => restoreStep(step.uid)} type="button" variant="ghost">Undo</Button></li>)}</ul></> : null}
        </ApplicationCard>
      </div>
      <div className="campaign-stack">
        {selectedStep ? <ApplicationCard header={<h3>{selectedStep.title || "Untitled step"}</h3>}><StepEditor api={api} bootstrap={bootstrap} disabled={locked} isNew={newUids.has(selectedStep.uid)} onChange={updateStep} onRetire={() => retireStep(selectedStep.uid)} step={selectedStep} steps={graph.steps} /></ApplicationCard>
          : <ApplicationCard header={<h3>Step details</h3>}><p className="campaign-muted">Select a step to edit its task text, prompt variants, outcomes and bindings.</p></ApplicationCard>}
      </div>
    </div>
  </div>;
}
