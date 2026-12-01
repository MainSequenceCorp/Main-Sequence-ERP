import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceActionConfirmationDialog } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "../FormField";
import { ReferencePicker } from "../ReferencePicker";
import { recordDisplayName } from "../reference-display";
import { ApiError, BUSINESS_ENTITY_KIND, ROOT, type BaseApi, type BaseRecord } from "./api";

const PARTIES = `${ROOT}/parties/`;
const businessEntities = { kind: BUSINESS_ENTITY_KIND };

export function MergeBusinessEntity({ api, source, disabled, onMerged, onReload }: {
  api: BaseApi;
  source: BaseRecord;
  disabled: boolean;
  onMerged: (target: BaseRecord) => void;
  onReload: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [targetUid, setTargetUid] = useState("");
  const [target, setTarget] = useState<BaseRecord>();
  const [pending, setPending] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const selected = target?.uid === targetUid ? target : undefined;
  const chooserId = useId();
  const trigger = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    setConfirming(false);
    setTargetUid("");
    setTarget(undefined);
    setConflict(false);
    setError("");
  }

  useEffect(() => {
    if (!targetUid) return;
    const controller = new AbortController();
    void api.request<BaseRecord>({
      path: `${PARTIES}${encodeURIComponent(targetUid)}/`,
      signal: controller.signal,
    }).then(item => {
      if (controller.signal.aborted) return;
      if (item.uid !== targetUid || item.archived_at || item.kind !== BUSINESS_ENTITY_KIND) {
        setError("Choose an active business entity to keep.");
        return;
      }
      setTarget(item);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Could not load the selected business entity.");
    });
    return () => controller.abort();
  }, [api, targetUid]);

  async function merge() {
    if (!selected || pending || conflict) return;
    setPending(true);
    setError("");
    try {
      const survivor = await api.request<BaseRecord>({
        path: `${PARTIES}${encodeURIComponent(source.uid)}/merge/`,
        method: "POST",
        body: {
          target_uid: selected.uid,
          expected_version: source.version,
          expected_target_version: selected.version,
        },
      });
      close();
      onMerged(survivor);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not confirm the merge. Reload the record to check its current state.");
      setConflict(!(cause instanceof ApiError) || cause.status === 409);
    } finally {
      setPending(false);
    }
  }

  return <>
    <div><Button
      ref={trigger}
      disabled={disabled || pending}
      aria-controls={open ? chooserId : undefined}
      aria-expanded={open}
      onClick={() => { if (open) close(); else setOpen(true); }}
    >Merge duplicate</Button></div>
    {open && <section id={chooserId} aria-label="Choose a business entity to keep">
      <ApplicationCard>
        <ApplicationPageStack>
          <FormField
            label="Business entity to keep"
            help="Choose the record whose current name and details should stay in the directory."
            required
          >
            <ReferencePicker
              api={api}
              path={PARTIES}
              detailPath={PARTIES}
              query={businessEntities}
              match={businessEntities}
              excludeUid={source.uid}
              label="Business entity to keep"
              placeholder="Select a business entity"
              emptyMessage="No other active business entities available."
              value={targetUid}
              onChange={uid => {
                if (uid === targetUid) return;
                setTarget(undefined);
                setTargetUid(uid);
                setError("");
                setConflict(false);
              }}
            />
          </FormField>
          {error && !confirming && <p role="alert">{error}</p>}
          <div className="base-merge-actions">
            <Button disabled={disabled || !selected || conflict} onClick={() => setConfirming(true)}>Review merge</Button>
            <Button onClick={() => { close(); trigger.current?.focus(); }}>Cancel</Button>
          </div>
        </ApplicationPageStack>
      </ApplicationCard>
    </section>}
    <ResourceActionConfirmationDialog
      open={confirming}
      title="Merge business entity"
      actionLabel="Merge business entity"
      confirmButtonLabel="Merge records"
      description={`Merge ${recordDisplayName(source) ?? source.name} into ${selected?.display_name ?? selected?.name ?? "the selected business entity"}. Its old names and links will lead to the record you keep.`}
      confirmationValue=""
      onConfirmationValueChange={() => {}}
      onClose={() => {
        if (pending) return;
        if (conflict) close();
        else setConfirming(false);
      }}
      onConfirm={() => void merge()}
      pending={pending}
      confirmDisabled={!selected || conflict}
      error={error || undefined}
    >
      {conflict && <Button onClick={() => { close(); onReload(); }}>Reload saved record</Button>}
    </ResourceActionConfirmationDialog>
  </>;
}
