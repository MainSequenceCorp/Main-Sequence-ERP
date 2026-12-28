import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Button, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ResourceActionConfirmationDialog, ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { ApiError } from "../api";

export function Choice(props: ComponentProps<typeof ResourcePicker>) {
  const field = useFieldControlProps();
  return <ResourcePicker fullWidth searchable {...field} {...props} />;
}

function denied(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

// Supply a stable loader scoped to the current view and user.
export function useRead<T>(load: (signal: AbortSignal) => Promise<T>, preserveDraft = false) {
  const [epoch, setEpoch] = useState(0);
  const [read, setRead] = useState<{ load: typeof load; value?: T; failure?: string }>();
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    void load(signal).then(value => {
      if (!signal.aborted) setRead({ load, value });
    }).catch(error => {
      if (!signal.aborted) setRead(previous => ({
        load,
        value: preserveDraft && !denied(error) && previous?.load === load ? previous.value : undefined,
        failure: denied(error) ? "Access to these experiments is unavailable." : "Could not load experiment data.",
      }));
    }).finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [load, epoch]);

  const current = read?.load === load ? read : undefined;
  const refresh = () => setEpoch(value => value + 1);
  const fallback = current?.failure
    ? <div role="alert">{current.failure} <Button onClick={refresh} disabled={busy}>Retry</Button></div>
    : <p role="status">Loading experiments…</p>;
  return { data: current?.value, busy, refresh, fallback, failed: !!current?.failure };
}

// Store a single immutable intent during uncertain delivery. Re-running the form
// handler would generate a new request UID and could append a second review.
export function useWrite(onConflict: () => void, onDenied: () => void) {
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<() => Promise<void>>();
  const [error, setError] = useState("");
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function submit<T>(request: () => Promise<T>, saved: (value: T) => void) {
    if (lock.current || retry) return;
    async function send() {
      if (lock.current) return;
      lock.current = true;
      setPending(true);
      setError("");
      setRetry(undefined);
      let value: T;
      try {
        value = await request();
      } catch (cause) {
        if (!mounted.current) return;
        if (denied(cause)) onDenied();
        else if (cause instanceof ApiError && cause.status === 409) {
          setError("The record or report changed. Check the latest details and confirm again.");
          onConflict();
        } else if (cause instanceof ApiError && cause.status < 500 && cause.status !== 408) {
          setError(cause.message);
        } else {
          setError("Save unconfirmed. Retry the same request to check the outcome.");
          setRetry(() => send);
        }
        return;
      } finally {
        lock.current = false;
        if (mounted.current) setPending(false);
      }
      if (mounted.current) saved(value);
    }
    void send();
  }

  return {
    submit, locked: pending || !!retry, pending, clearError: () => setError(""),
    feedback: error && <div role="alert" className="experiment-note">{error} {retry &&
      <Button type="button" onClick={retry}>Retry save</Button>}</div>,
  };
}

export function LeaveGuard({ dirty, pending }: { dirty: boolean; pending: boolean }) {
  const [leave, setLeave] = useState<() => void>();
  useEffect(() => {
    if (!dirty && !pending) return;
    function ask(event: Event) {
      event.preventDefault();
      if (!pending) setLeave(() => (event as CustomEvent<{ resume: () => void }>).detail.resume);
    }
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("crm:before-navigate", ask);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("crm:before-navigate", ask);
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty, pending]);
  return <ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?"
    actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue=""
    description="Unsaved experiment details will be lost." onConfirmationValueChange={() => {}}
    onClose={() => setLeave(undefined)} onConfirm={() => { setLeave(undefined); leave?.(); }} />;
}
