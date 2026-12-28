import { useCallback, useEffect, useState } from "react";
import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { FormField, ReadOnlyField } from "../../FormField";
import { Choice, LeaveGuard, useRead, useWrite } from "./controls";
import type { Campaign, Experiment, Experiments, Source } from "./model";

export function ExperimentEditor({ api, existing, saved, denied, cancel, reload }: {
  api: Experiments; existing?: Experiment; saved: (experiment: Experiment) => void;
  denied: () => void; cancel: () => void; reload: () => void;
}) {
  const options = useRead(useCallback(async (signal: AbortSignal) => {
    const [campaigns, sources] = await Promise.all([
      api.campaigns(signal), existing ? [] : api.sources(signal),
    ]);
    return { campaigns, sources };
  }, [api, existing]));
  const [source, setSource] = useState<Source | undefined>(existing?.source);
  const [name, setName] = useState(existing?.name ?? "");
  const [question, setQuestion] = useState(existing?.question ?? "");
  const [metrics, setMetrics] = useState<readonly string[]>(existing?.metric_refs ?? []);
  const [campaign, setCampaign] = useState(existing?.campaign_uid ?? "");
  const [changes, setChanges] = useState<Campaign[]>([]);
  const [group, setGroup] = useState<"new" | Campaign>();
  const [title, setTitle] = useState("");
  const [objective, setObjective] = useState("");
  const [done, setDone] = useState<Experiment>();
  const [conflict, setConflict] = useState(false);
  const write = useWrite(() => setConflict(true), denied);
  useEffect(() => { if (done) saved(done); }, [done, saved]);
  if (done) return <p role="status">Saved.</p>;
  if (!options.data) return options.fallback;
  const { sources, campaigns } = options.data;
  if (!existing && !sources.length) return <ApplicationCard header={<h1>Link an experiment</h1>}>
    <p>No identifiable tests are available. Check the experiment identifiers on the connected site.</p>
  </ApplicationCard>;
  const all = [...new Map([...campaigns, ...changes].map(c => [c.uid, c])).values()];
  const selectedCampaign = all.find(c => c.uid === campaign);
  const editing = group && group !== "new" ? group : null;
  const missingMetrics = metrics.filter(ref => !source?.metrics.some(m => m.ref === ref));
  const locked = write.locked || conflict;
  const canSave = !locked && !group && source && name.trim() && question.trim() && !missingMetrics.length
    && (!campaign || !selectedCampaign?.archived_at || existing?.campaign_uid === campaign);

  function openCampaign(item?: Campaign) {
    setTitle(item?.name ?? "");
    setObjective(item?.objective ?? "");
    setGroup(item ?? "new");
    write.clearError();
  }

  function saveCampaign(archived: boolean) {
    if (locked || !title.trim()) return;
    const body = { name: title.trim(), objective: objective.trim() || null, request_uid: crypto.randomUUID() };
    const request = editing
      ? () => api.updateCampaign(editing.uid, { ...body, expected_revision: editing.revision, archived })
      : () => api.createCampaign(body);
    write.submit(request, item => {
      setChanges(old => [...old.filter(c => c.uid !== item.uid), item]);
      setCampaign(item.archived_at && existing?.campaign_uid !== item.uid ? "" : item.uid);
      setGroup(undefined);
    });
  }

  return <ApplicationCard header={existing ? <h2>Edit details</h2> : <h1>Link an experiment</h1>}>
    <LeaveGuard dirty={Boolean(name || question || source || title || objective || campaign)} pending={write.pending} />
    <form onSubmit={event => {
      event.preventDefault();
      if (locked) return;
      if (group) return saveCampaign(Boolean(editing?.archived_at));
      if (!canSave || !source) return;
      const fields = {
        request_uid: crypto.randomUUID(), name: name.trim(), question: question.trim(),
        campaign_uid: campaign || null, metric_refs: [...metrics],
      };
      if (existing) {
        write.submit(() => api.edit(existing.uid, { ...fields, expected_revision: existing.revision }), setDone);
      } else {
        const { installation_uid, property_ref, experiment_ref } = source;
        write.submit(() => api.link({ ...fields, installation_uid, property_ref, experiment_ref }), setDone);
      }
    }}>
      <ApplicationPageStack>
        {group ? <>
          <FormField label="Campaign name" required disabled={locked} help="A name to group related experiments.">
            <Input required placeholder="e.g. December demo requests" value={title} onChange={event => setTitle(event.target.value)} />
          </FormField>
          <FormField label="Objective" disabled={locked} help="Optional. Describe the goal shared by these experiments.">
            <Input placeholder="e.g. Make it easier for visitors to request a demo" value={objective} onChange={event => setObjective(event.target.value)} />
          </FormField>
          <p>{editing ? "Changes apply to this campaign across all experiments. Archiving preserves existing links."
            : "Saving creates the campaign immediately. You can finish linking the experiment next."}</p>
          <div className="experiment-actions">
            <Button type="submit" variant="primary" pending={write.pending} disabled={locked || !title.trim()}>Save campaign</Button>
            {editing && <Button type="button" disabled={locked || title !== editing.name || objective !== (editing.objective ?? "")}
              onClick={() => saveCampaign(!editing.archived_at)}>{editing.archived_at ? "Restore campaign" : "Archive campaign"}</Button>}
            <Button type="button" disabled={write.locked} onClick={() => setGroup(undefined)}>Cancel</Button>
          </div>
        </> : <>
          {existing ? <ReadOnlyField label="Source" value={existing.source.display_name} help="The linked test stays fixed to preserve the evidence." /> :
            <FormField label="Connected test" required disabled={locked} help="Choose the website and existing test to review. Linking makes no changes to the site.">
              <Choice ariaLabel="Connected test" placeholder="Find a test" disabled={locked}
                value={source?.uid ?? null} options={sources.map(s => ({ value: s.uid, label: s.display_name, subtitle: s.property_name }))}
                onValueChange={uid => {
                  setSource(sources.find(s => s.uid === uid));
                  setMetrics([]);
                }} />
            </FormField>}
          {source && <>
            <ReadOnlyField label="Reported variants" help="The alternatives identified by this source."
              value={source.variants.map(v => v.label).join(" · ") || "Overall results only"} />
            <FormField label="Preferred metrics" disabled={locked} help="Leave empty to show all metrics. You can choose evidence separately when reviewing.">
              <Choice mode="multiple" ariaLabel="Preferred metrics" disabled={locked} value={metrics} onValueChange={setMetrics}
                placeholder="All metrics" options={[...source.metrics.map(m => ({ value: m.ref, label: m.label, subtitle: m.definition })),
                  ...missingMetrics.map(value => ({ value, label: "Unavailable metric" }))]} />
            </FormField>
            {!!missingMetrics.length && <p role="status">Remove unavailable metrics before saving changes.</p>}
          </>}
          <FormField label="Experiment name" required disabled={locked} help="Give this test a short name for the experiment list.">
            <Input required value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Homepage headline" />
          </FormField>
          <FormField label="Question" required disabled={locked} help="What do you want to learn from the reported measurements?">
            <Textarea required value={question} onChange={event => setQuestion(event.target.value)} placeholder="e.g. Which headline led to more demo requests?" rows={2} />
          </FormField>
          <FormField label="Campaign" disabled={locked} help="Optionally group this test with other experiments.">
            <Choice ariaLabel="Campaign" placeholder="No campaign" disabled={locked} value={campaign || null}
              options={[{ value: "", label: "No campaign" }, ...all.map(c => ({ value: c.uid, label: c.display_name,
                meta: c.archived_at ? "Archived" : undefined, disabled: !!c.archived_at })),
                ...(campaign && !all.some(c => c.uid === campaign)
                  ? [{ value: campaign, label: existing?.campaign_name ?? "Unavailable campaign", disabled: true }] : [])]}
              onValueChange={setCampaign} />
          </FormField>
          <div className="experiment-actions">
            <Button type="submit" variant="primary" pending={write.pending} disabled={!canSave}>{existing ? "Save changes" : "Link experiment"}</Button>
            <Button type="button" disabled={locked} onClick={() => openCampaign()}>New campaign</Button>
            {selectedCampaign && <Button type="button" disabled={locked} onClick={() => openCampaign(selectedCampaign)}>Edit campaign</Button>}
            {existing && <Button type="button" disabled={write.locked} onClick={cancel}>Cancel</Button>}
          </div>
        </>}
        {write.feedback}
        {conflict && <Button type="button" onClick={reload}>Reload saved details</Button>}
      </ApplicationPageStack>
    </form>
  </ApplicationCard>;
}
