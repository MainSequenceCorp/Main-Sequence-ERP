import { useEffect, useState } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { FormField } from "../FormField";
import { ReferencePicker } from "../ReferencePicker";
import { ApiError, ROOT, type BaseApi, type BaseRecord } from "./api";

interface LocaleRecord extends BaseRecord {
  language_uid: string | null;
  timezone: string;
}

const preferencesPath = `${ROOT}/preferences/`;
const languagesPath = `${ROOT}/languages/`;

function localeValues(record?: LocaleRecord | null) {
  return { language_uid: record?.language_uid ?? null, timezone: record?.timezone ?? "UTC" };
}

export function LocalePreferences({ api }: { api: BaseApi }) {
  const [record, setRecord] = useState<LocaleRecord | null>();
  const [draft, setDraft] = useState(() => localeValues());
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void api.request<{ items: LocaleRecord[] }>({ path: preferencesPath, signal: controller.signal })
      .then(({ items }) => {
        if (controller.signal.aborted) return;
        const current = items[0] ?? null;
        setRecord(current);
        setDraft(localeValues(current));
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Language and time zone are unavailable.");
        }
      });
    return () => controller.abort();
  }, [api, reload]);

  function loadLatest() {
    setError(null);
    setConflict(false);
    setRecord(undefined);
    setReload(current => current + 1);
  }

  async function save() {
    if (record === undefined || saving || conflict) return;
    setSaving(true);
    setSaved(false);
    setError(null);
    const values = { ...draft, timezone: draft.timezone.trim() };
    try {
      const current = await api.request<LocaleRecord>({
        path: record ? `${preferencesPath}${encodeURIComponent(record.uid)}/` : preferencesPath,
        method: record ? "PUT" : "POST",
        body: record ? { ...values, name: record.name, expected_version: record.version } : values,
      });
      setRecord(current);
      setDraft(localeValues(current));
      setSaved(true);
    } catch (cause) {
      setConflict(cause instanceof ApiError && cause.status === 409);
      setError(cause instanceof Error ? cause.message : "Language and time zone could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return <ApplicationCard data-onboarding-anchor="locale-preferences" header={<h2>Language and time zone</h2>}>
    {record === undefined ? (
      error ? <><p role="alert">{error}</p><Button onClick={loadLatest}>Retry loading language and time zone</Button></>
        : <p role="status">Loading language and time zone…</p>
    ) : (
      <form aria-label="Language and time zone" onSubmit={event => { event.preventDefault(); void save(); }}>
        <ApplicationPageStack>
          <FormField label="Language" help="Choose a language or use the shared default." disabled={saving}>
            <ReferencePicker api={api} path={languagesPath} detailPath={languagesPath} label="Language"
              value={draft.language_uid ?? ""} optional placeholder="Use shared default" emptyLabel="Use shared default" emptyMessage="No languages available."
              onChange={value => { setSaved(false); setDraft(current => ({ ...current, language_uid: value || null })); }} />
          </FormField>
          <FormField label="Time zone" help="Enter an IANA time zone name, such as Europe/Vienna or UTC." required disabled={saving}>
            <Input required placeholder="e.g. Europe/Vienna" value={draft.timezone}
              onChange={event => { setSaved(false); setDraft(current => ({ ...current, timezone: event.target.value })); }} />
          </FormField>
          {error && <p role="alert">{error}</p>}
          {saved && <p role="status">Your language and time zone preferences have been saved.</p>}
          <div>
            {conflict ? <Button type="button" onClick={loadLatest}>Reload saved language and time zone</Button>
              : <Button type="submit" variant="primary" pending={saving}>Save language and time zone</Button>}
          </div>
        </ApplicationPageStack>
      </form>
    )}
  </ApplicationCard>;
}
