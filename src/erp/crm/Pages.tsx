import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../FormField";
import { normalizeDisplayName } from "../reference-display";
import { ApplicationStatusScreen } from "@dev-mainsequence/command-center-sdk/feedback";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceStatusCell } from "@dev-mainsequence/command-center-sdk/views";
import { API_ROOT, CrmApi } from "./api";
import type { Board, Bootstrap, Deal, Settings } from "./models";
import { ResourceCollection } from "./Resources";

interface PageProps {
  api: CrmApi;
  bootstrap: Bootstrap;
  navigate: (href: string) => void;
}

function money(amounts: Record<string, string>): string {
  const entries = Object.entries(amounts);
  if (!entries.length) return "No value";
  return entries.map(([currency, value]) => `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Number(value))} ${currency}`).join(" · ");
}

function dealAmount(deal: Deal): string {
  if (!deal.amount) return "Value not set";
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Number(deal.amount))} ${deal.currency}`;
}

export function PipelinePage({ api, bootstrap, navigate }: PageProps) {
  const [mode, setMode] = useState<"board" | "list">("board");
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generation, setGeneration] = useState(0);
  const refresh = useCallback(() => setGeneration(value => value + 1), []);

  useEffect(() => {
    if (mode !== "board") return;
    const controller = new AbortController();
    setError(null);
    api.request<Board>({ path: `${API_ROOT}/pipelines/${encodeURIComponent(bootstrap.default_pipeline_uid)}/board/`, query: { page_size: 25 }, signal: controller.signal })
      .then(setBoard)
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "The pipeline could not be loaded."); });
    return () => controller.abort();
  }, [api, bootstrap.default_pipeline_uid, generation, mode]);

  const totals = useMemo(() => board?.columns.reduce((sum, column) => sum + column.total_items, 0) ?? 0, [board]);

  return <ApplicationPage className="crm-pipeline-page" maxWidth="full">
    <ApplicationPageHeader data-onboarding-anchor="deal-views"
      eyebrow="Sales · Deals"
      title={mode === "board" ? "Deal pipeline" : "All deals"}
      description={mode === "board" ? "Track every active opportunity across the CRM pipeline. Open a card for its complete CRM record." : "Search and inspect the complete deal collection in a compact table."}
      actions={<>{mode === "board" ? <Button onClick={refresh} variant="secondary">Refresh</Button> : null}<Button onClick={() => setMode(current => current === "board" ? "list" : "board")} variant="primary">{mode === "board" ? "List view" : "Board view"}</Button></>}
    />
    <ApplicationPageStack>
      {mode === "list" ? <ResourceCollection api={api} bootstrap={bootstrap} resource="deals" navigate={navigate} embedded /> : error ? <ApplicationStatusScreen action={{ label: "Retry", onSelect: refresh }} message={error} state="error" title="Pipeline could not load" variant="contained" /> : board === null ? <ApplicationStatusScreen message="Reading the active pipeline and its stages." state="loading" title="Loading pipeline" variant="contained" /> : <>
        <section aria-label="Pipeline summary" className="pipeline-summary">
          <div><span>Active deals</span><strong>{totals.toLocaleString()}</strong></div>
          <div><span>Pipeline stages</span><strong>{board.columns.length.toLocaleString()}</strong></div>
          <div><span>Board version</span><strong>{board.board_version.toLocaleString()}</strong></div>
        </section>
        <div aria-label="Deal stages" className="pipeline-board">
          {board.columns.map(column => <section className="pipeline-column" key={column.stage.uid}>
            <header className="pipeline-column__header">
              <div><span className="pipeline-column__position">{column.stage.position + 1}</span><strong>{column.stage.label}</strong></div>
              <span>{column.total_items}</span>
            </header>
            <p className="pipeline-column__amount">{money(column.amounts_by_currency)}</p>
            <div className="pipeline-column__cards">
              {column.items.map(deal => <Button className="deal-card" key={deal.uid} onClick={() => navigate(`/deals/${deal.uid}`)} variant="ghost">
                <strong>{deal.name}</strong>
                <span>{deal.company_uid ? "Linked company" : "No company"}</span>
                <footer><b>{dealAmount(deal)}</b>{deal.expected_closing_date ? <time dateTime={deal.expected_closing_date}>{new Date(deal.expected_closing_date).toLocaleDateString()}</time> : <span>No close date</span>}</footer>
              </Button>)}
              {!column.items.length ? <div className="pipeline-column__empty"><span>No deals in this stage</span></div> : null}
            </div>
          </section>)}
        </div>
      </>}
    </ApplicationPageStack>
  </ApplicationPage>;
}

export function SettingsPage({ api, bootstrap }: PageProps) {
  const [settings, setSettings] = useState<Settings>(bootstrap.settings);
  const [currency, setCurrency] = useState(bootstrap.settings.default_currency);
  const [timezone, setTimezone] = useState(bootstrap.settings.timezone);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true); setMessage(null); setError(null);
    try {
      const next = await api.request<Settings>({ method: "PATCH", path: `${API_ROOT}/settings/`, body: { expected_version: settings.configuration_version, changes: { default_currency: currency.trim().toUpperCase(), timezone: timezone.trim() } } });
      setSettings(next); setCurrency(next.default_currency); setTimezone(next.timezone); setMessage("CRM settings saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Settings could not be saved.");
    } finally { setPending(false); }
  }

  return <ApplicationPage className="crm-settings-page" maxWidth="wide">
    <ApplicationPageHeader eyebrow="CRM" title="CRM settings" description="Set the defaults used for deal values and dates." />
    <ApplicationPageStack>
      <ApplicationCard header={<div className="card-heading"><h2>Regional defaults</h2><p>Applied to new records and date displays in this CRM.</p></div>}>
        <form onSubmit={submit}>
          <FormField help="New deals start with this currency unless a different one is selected." description="Three-letter ISO currency code used as the default for new deal values." label="Default currency" required>
            <Input placeholder="USD" autoCapitalize="characters" maxLength={3} minLength={3} onChange={event => setCurrency(event.target.value)} required value={currency} />
          </FormField>
          <FormField help="Use a region and city so CRM dates follow local daylight saving time." description="IANA timezone used for CRM dates." label="Timezone" required>
            <Input placeholder="Europe/Vienna" onChange={event => setTimezone(event.target.value)} required value={timezone} />
          </FormField>
          {error ? <p role="alert">{error}</p> : null}
          {message ? <p role="status">{message}</p> : null}
          <Button pending={pending} type="submit" variant="primary">Save settings</Button>
        </form>
      </ApplicationCard>
      <ApplicationCard header={<div className="card-heading"><h2>CRM access</h2><p>Identity and permissions are supplied by Main Sequence.</p></div>}>
        <dl className="settings-facts">
          <div><dt>Signed in as</dt><dd>{normalizeDisplayName(bootstrap.current_user.display_name, bootstrap.current_user.uid) ?? "Account name unavailable"}</dd></div>
          <div><dt>Configuration</dt><dd>Version {settings.configuration_version}</dd></div>
          <div><dt>Access</dt><dd><ResourceStatusCell label={`${bootstrap.capabilities.length} capabilities`} tone="success" /></dd></div>
        </dl>
      </ApplicationCard>
    </ApplicationPageStack>
  </ApplicationPage>;
}
