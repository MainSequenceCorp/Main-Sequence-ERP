import { useEffect, useMemo, useState } from "react";
import { Button, Input, Label, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../FormField";
import { normalizeDisplayName } from "../reference-display";
import { SelectControl } from "./records/fields";
import { ActivityIndicator } from "@dev-mainsequence/command-center-sdk/feedback";
import {
  ApplicationCard,
  ApplicationPage,
  ApplicationPageHeader,
  ApplicationPageStack,
} from "@dev-mainsequence/command-center-sdk/layout";
import {
  EntitySummary,
  ResourceDetailShell,
  ResourceIconLabelCell,
  ResourceListPage,
  ResourcePicker,
  ResourceStatusCell,
} from "@dev-mainsequence/command-center-sdk/views";
import { API_ROOT, CrmApi, createResourceDefinition, type CrmRecord } from "./api";
import type { Bootstrap, Transfer } from "./models";

interface TransferPagesProps {
  api: CrmApi;
  bootstrap: Bootstrap;
  parts: string[];
  navigate: (href: string) => void;
}

interface SourceConnection extends CrmRecord {
  name: string;
  adapter_id: AdapterId;
  source_account_key: string;
  version: number;
}

interface SourceConnectionList {
  items: SourceConnection[];
  pageInfo: { hasNextPage: boolean };
}

type AdapterId =
  | "generic-csv-v1"
  | "atomic-csv-v1"
  | "atomic-legacy-json-v1"
  | "atomic-raw-json-v1"
  | "mainsequence-portable-v1";

const adapters: readonly { id: AdapterId; label: string; coverage: string; accepts: string }[] = [
  {
    id: "generic-csv-v1",
    label: "Generic CSV",
    coverage: "One selected entity type with an explicit mapping.",
    accepts: ".csv,text/csv",
  },
  {
    id: "atomic-csv-v1",
    label: "Atomic CSV",
    coverage: "Atomic contacts, companies, or deals CSV exports.",
    accepts: ".csv,text/csv",
  },
  {
    id: "atomic-legacy-json-v1",
    label: "Atomic legacy JSON",
    coverage: "Sales, companies, contacts, notes, and tasks. This is not a full database backup.",
    accepts: ".json,application/json",
  },
  {
    id: "atomic-raw-json-v1",
    label: "Atomic raw table JSON",
    coverage: "The documented Atomic table-array bundle with explicit source mappings.",
    accepts: ".json,application/json",
  },
  {
    id: "mainsequence-portable-v1",
    label: "Main Sequence portable JSON",
    coverage: "The normalized mainsequence.crm.portable@v1 interchange format.",
    accepts: ".json,application/json",
  },
];

const entityTypes = ["company", "contact", "deal", "task", "note", "tag"] as const;
const terminalStatuses = new Set(["partial", "failed", "succeeded", "cancelled", "expired"]);

function sourceConnectionOption(connection: SourceConnection) {
  const label = normalizeDisplayName(connection.name, connection.uid);
  return {
    value: connection.uid,
    label: label ?? "Source connection name unavailable",
    subtitle: adapters.find(adapter => adapter.id === connection.adapter_id)?.label,
    disabled: !label,
  };
}

function SourceConnectionPicker({ connections, value, onChange }: {
  connections: SourceConnection[];
  value: string;
  onChange: (value: string) => void;
}) {
  const control = useFieldControlProps();
  return <ResourcePicker {...control}
    ariaLabel="Source connection"
    fullWidth
    onValueChange={onChange}
    options={connections.map(sourceConnectionOption)}
    placeholder="Select a source connection"
    searchable
    value={value || null}
  />;
}

function transferTone(status: string) {
  if (status === "succeeded") return "success" as const;
  if (["failed", "expired"].includes(status)) return "danger" as const;
  if (["partial", "needs_mapping"].includes(status)) return "warning" as const;
  return "neutral" as const;
}

function TransferOverview({ api, navigate }: Pick<TransferPagesProps, "api" | "navigate">) {
  const definition = useMemo(
    () => createResourceDefinition<Transfer>(
      api,
      "transfers",
      "Data transfers",
      [
        {
          id: "direction",
          header: "Transfer",
          importance: "primary",
          renderCell: transfer => (
            <ResourceIconLabelCell
              label={transfer.direction === "import" ? "Import" : "Export"}
              meta={normalizeDisplayName(transfer.display_name, transfer.uid)}
            />
          ),
        },
        {
          id: "status",
          header: "Status",
          importance: "secondary",
          renderCell: transfer => (
            <ResourceStatusCell label={transfer.status.replaceAll("_", " ")} tone={transferTone(transfer.status)} />
          ),
        },
        {
          id: "updated-at",
          header: "Updated",
          importance: "tertiary",
          renderCell: transfer => new Date(transfer.updated_at).toLocaleString(),
        },
      ],
      "Data transfer",
    ),
    [api],
  );

  return (
    <ApplicationPage maxWidth="full">
      <ApplicationPageStack><ResourceListPage
          definition={definition}
          tablePresentation="auto"
          searchable
          refreshable
          pollIntervalMs={5_000}
          primaryActions={[
            { id: "new-import", label: "New import", tone: "primary", onSelect: () => navigate("/data-transfer/import") },
          ]}
          navigation={{ open: intent => navigate(`/data-transfer/${intent.uid}`) }}
          emptyContent="No imports have been started in this CRM."
        /></ApplicationPageStack>
    </ApplicationPage>
  );
}

function ImportSetup({ api, bootstrap, navigate }: TransferPagesProps) {
  const [connections, setConnections] = useState<SourceConnection[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [connectionMode, setConnectionMode] = useState<"existing" | "new">("existing");
  const [connectionUid, setConnectionUid] = useState("");
  const [connectionName, setConnectionName] = useState("");
  const [sourceAccountKey, setSourceAccountKey] = useState("");
  const [adapterId, setAdapterId] = useState<AdapterId>("generic-csv-v1");
  const [entityType, setEntityType] = useState<(typeof entityTypes)[number]>("contact");
  const [displayName, setDisplayName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingConnections(true);
    async function loadConnections() {
      const items: SourceConnection[] = [];
      let pageIndex = 0;
      let hasNextPage: boolean;
      do {
        const page = await api.request<SourceConnectionList>({
          path: `${API_ROOT}/source-connections/`,
          query: { page_index: pageIndex, page_size: 100 },
          signal: controller.signal,
        });
        items.push(...page.items);
        hasNextPage = page.pageInfo.hasNextPage;
        pageIndex += 1;
      } while (hasNextPage && !controller.signal.aborted);
      if (controller.signal.aborted) return;
      const selectable = items.filter(connection => !sourceConnectionOption(connection).disabled);
      setConnections(items);
      setConnectionUid(current => selectable.some(connection => connection.uid === current) ? current : selectable[0]?.uid ?? "");
      if (selectable.length === 0) setConnectionMode("new");
    }
    void loadConnections().catch(cause => {
      if (!controller.signal.aborted) {
        setConnectionError(cause instanceof Error ? cause.message : "Source connections could not be loaded.");
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingConnections(false);
    });
    return () => controller.abort();
  }, [api]);

  const selectedAdapter = adapters.find(adapter => adapter.id === adapterId)!;
  const csvProfile = adapterId.endsWith("csv-v1");
  const maxMiB = Math.floor(bootstrap.limits.upload_bytes_max / (1024 * 1024));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) {
      setSubmitError("Choose a source file.");
      return;
    }
    if (file.size > bootstrap.limits.upload_bytes_max) {
      setSubmitError(`The source file exceeds the ${maxMiB} MiB CRM limit.`);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      let sourceConnectionUid = connectionUid;
      if (connectionMode === "new") {
        const created = await api.request<SourceConnection>({
          method: "POST",
          path: `${API_ROOT}/source-connections/`,
          body: {
            name: connectionName.trim(),
            adapter_id: adapterId,
            source_account_key: sourceAccountKey.trim(),
          },
        });
        sourceConnectionUid = created.uid;
      }
      if (!sourceConnectionUid) throw new Error("Choose or create a source connection.");
      const job = await api.request<Transfer>({
        method: "POST",
        path: `${API_ROOT}/imports/`,
        body: {
          adapter_id: adapterId,
          source_connection_uid: sourceConnectionUid,
          entity_type: csvProfile ? entityType : null,
          display_name: displayName.trim() || file.name,
        },
      });
      const form = new FormData();
      form.append("file", file, file.name);
      await api.request<Transfer>({
        method: "POST",
        path: `${API_ROOT}/imports/${encodeURIComponent(job.uid)}/file/`,
        body: form,
      });
      navigate(`/data-transfer/${job.uid}`);
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : "The import could not be staged.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ApplicationPage maxWidth="content">
      <ApplicationPageHeader
        eyebrow="Data transfer"
        title="Start an import"
        description="Choose the source account and profile, then upload a bounded CSV or JSON export. Validation and execution remain durable on the server."
        actions={<Button onClick={() => navigate("/data-transfer")} variant="secondary">All transfers</Button>}
      />
      <ApplicationPageStack>
        {loadingConnections ? <ActivityIndicator label="Loading source connections" /> : <form onSubmit={event => void submit(event)}><ApplicationPageStack>
          <ApplicationCard header={<h2>Source connection</h2>}>
            {connections.length > 0 && <div><Input checked={connectionMode === "existing"} disabled={submitting} id="existing-source-connection" name="connection-mode" onChange={() => setConnectionMode("existing")} type="radio" /><Label htmlFor="existing-source-connection">Use an existing source connection</Label></div>}
            {connectionMode === "existing" && connections.length > 0 && <FormField help="Choose the connection that has imported data from this account before to keep source records linked." disabled={submitting} label="Source connection" required>
              <SourceConnectionPicker connections={connections} value={connectionUid} onChange={setConnectionUid} />
            </FormField>}
            <div><Input checked={connectionMode === "new"} disabled={submitting} id="new-source-connection" name="connection-mode" onChange={() => setConnectionMode("new")} type="radio" /><Label htmlFor="new-source-connection">Create a source connection</Label></div>
            {connectionMode === "new" && <><FormField help="Give the source a name you can recognize when you import from it again." disabled={submitting} label="Connection name" required><Input placeholder="Legacy CRM — Europe" maxLength={255} onChange={event => setConnectionName(event.target.value)} required value={connectionName} /></FormField><FormField help="Use the same stable account or instance key for every import from this source." disabled={submitting} label="Source account or instance key" required><Input placeholder="legacy-crm-eu" maxLength={255} onChange={event => setSourceAccountKey(event.target.value)} required value={sourceAccountKey} /></FormField></>}
          </ApplicationCard>
          <ApplicationCard header={<h2>Import profile and file</h2>}>
            <FormField help="Choose the exporter and file format this upload came from." description={selectedAdapter.coverage} disabled={submitting} label="Profile" required><SelectControl value={adapterId} onChange={event => setAdapterId(event.target.value as AdapterId)}>{adapters.map(adapter => <option key={adapter.id} value={adapter.id}>{adapter.label}</option>)}</SelectControl></FormField>
            {csvProfile && <FormField help="Choose the kind of CRM records represented by the rows in this CSV." disabled={submitting} label="Entity type" required><SelectControl value={entityType} onChange={event => setEntityType(event.target.value as typeof entityType)}>{entityTypes.map(entity => <option key={entity} value={entity}>{entity}</option>)}</SelectControl></FormField>}
            <FormField help="Name this import so you can distinguish it from other runs." description="Defaults to the file name." disabled={submitting} label="Transfer name"><Input placeholder="November contact import" maxLength={255} onChange={event => setDisplayName(event.target.value)} value={displayName} /></FormField>
            <FormField help="Choose an exported CRM file that matches the selected profile." description={`Maximum ${maxMiB} MiB and ${bootstrap.limits.transfer_rows_max.toLocaleString()} business rows. Closing this page does not run or cancel a transfer.`} disabled={submitting} label="Source file" required><Input accept={selectedAdapter.accepts} onChange={event => setFile(event.target.files?.[0] ?? null)} required type="file" /></FormField>
          </ApplicationCard>
          {connectionError && <p role="alert">{connectionError}</p>}
          {submitError && <p role="alert">{submitError}</p>}
          <Button disabled={!file || (connectionMode === "existing" && !connectionUid)} pending={submitting} type="submit" variant="primary">Stage import</Button>
        </ApplicationPageStack></form>}
      </ApplicationPageStack>
    </ApplicationPage>
  );
}

function TransferDetail({ api, uid, navigate }: Pick<TransferPagesProps, "api" | "navigate"> & { uid: string }) {
  const [job, setJob] = useState<Transfer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    const load = async () => {
      try {
        const next = await api.request<Transfer>({
          path: `${API_ROOT}/transfers/${encodeURIComponent(uid)}/`,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setJob(next);
        setError(null);
        setLoading(false);
        if (!terminalStatuses.has(next.status)) timer = window.setTimeout(() => void load(), 3_000);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setLoading(false);
          setError(cause instanceof Error ? cause.message : "The transfer could not be loaded.");
        }
      }
    };
    void load();
    return () => {
      controller.abort();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [api, uid, revision]);

  const action = async (name: "cancel" | "retry") => {
    setActionPending(true);
    setError(null);
    try {
      await api.request<Transfer>({
        method: "POST",
        path: `${API_ROOT}/transfers/${encodeURIComponent(uid)}/${name}/`,
      });
      setRevision(value => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `The transfer could not ${name}.`);
    } finally {
      setActionPending(false);
    }
  };

  const downloadErrors = async () => {
    setActionPending(true);
    setError(null);
    try {
      const blob = await api.request<Blob>({ path: `${API_ROOT}/transfers/${encodeURIComponent(uid)}/errors.csv` });
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = "crm-import-errors.csv";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(href), 1_000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The error report could not be downloaded.");
    } finally {
      setActionPending(false);
    }
  };

  const summary = job ? (
    <EntitySummary summary={{
      entity: { id: job.uid, type: "transfer", title: job.direction === "import" ? "CRM import" : "CRM export" },
      badges: [{ key: "status", label: job.status.replaceAll("_", " "), tone: transferTone(job.status) }],
      inline_fields: [
        { key: "updated", label: "Updated", value: new Date(job.updated_at).toLocaleString() },
        { key: "plan", label: "Sealed plan", value: job.plan_hash ?? "Not validated" },
      ],
      highlight_fields: [],
      stats: Object.entries(job.counts).map(([key, count]) => ({ key, label: key, display: String(count), value: count })),
    }} />
  ) : null;

  const actions = job ? (
    <div>
      {["queued", "running"].includes(job.status) && (
        <Button pending={actionPending} onClick={() => void action("cancel")} variant="danger">Request cancellation</Button>
      )}
      {["partial", "failed"].includes(job.status) && (
        <Button pending={actionPending} onClick={() => void action("retry")} variant="primary">Retry eligible rows</Button>
      )}
      {job.direction === "import" && ["partial", "failed"].includes(job.status) && (
        <Button pending={actionPending} onClick={() => void downloadErrors()} variant="secondary">Download error report</Button>
      )}
    </div>
  ) : undefined;

  return (
    <ApplicationPage maxWidth="wide">
      <ApplicationPageStack><ResourceDetailShell
        loading={loading}
        loadingTitle="Loading data transfer"
        loadingDescription="Reading durable server progress."
        error={error}
        breadcrumbs={[{ id: "transfers", label: "Data transfers", onSelect: () => navigate("/data-transfer") }]}
        summary={summary}
        headerActions={actions}
        contentVariant="plain"
      >
        {job && (
          <ApplicationCard header={<h2>Transfer state</h2>}>
            {job.cancel_requested && <p>Cancellation has been requested. A row already committing may finish before the worker stops.</p>}
            {job.status === "staged" && <p>The source file is staged. The server still requires an explicit field and reference mapping before validation.</p>}
            {job.status === "needs_mapping" && <p>The current mapping has blockers. Update the mapping before committing this import.</p>}
            {job.status === "validated" && <p>The validation plan is sealed and ready for an authorized commit request.</p>}
            {job.status === "queued" && <p>The durable job is queued. Closing this page does not stop execution.</p>}
            {job.status === "running" && <p>The durable worker is processing rows. Counts come from persisted server checkpoints.</p>}
            {job.status === "partial" && <p>Some rows committed and others did not. Download the report before retrying eligible rows.</p>}
            {job.status === "failed" && <p>The job stopped with failures. Committed rows remain committed.</p>}
            {job.status === "succeeded" && <p>The transfer completed successfully.</p>}
          </ApplicationCard>
        )}
      </ResourceDetailShell></ApplicationPageStack>
    </ApplicationPage>
  );
}

/** Route module for `/data-transfer`, `/data-transfer/import`, and transfer detail paths. */
export function TransferRoute(props: TransferPagesProps) {
  const child = props.parts[1];
  if (child === "import") return <ImportSetup {...props} />;
  if (child) return <TransferDetail api={props.api} uid={child} navigate={props.navigate} />;
  return <TransferOverview api={props.api} navigate={props.navigate} />;
}
