import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Badge, Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationStatusScreen } from "@dev-mainsequence/command-center-sdk/feedback";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { defineResourceApplication, type ResourceAdapter } from "@dev-mainsequence/command-center-sdk/resource";
import { ResourceIconLabelCell, ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import { ConnectorSiteModal, type SiteContext } from "./ConnectorSiteModal";
import type { StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import { authorizedConnectorCatalog } from "./connector-embed";
import "./connector-frame.css";
import type { ConnectorCatalogEntry, ConnectorCatalogSettings, ErpSettingsApi } from "./erp-settings-api";

const errorMessage = (cause: unknown) => cause instanceof Error ? cause.message : "Connectors are unavailable.";

type SettingsDiscovery<Value> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; settings: Value };

function useConnectorRead<Value>(api: ErpSettingsApi, policyVersion: number | null, routeKey: string,
  read: (api: ErpSettingsApi, policyVersion: number, signal: AbortSignal) => Promise<Value>,
) {
  const scope = useMemo(() => ({ api, policyVersion, routeKey, read }), [api, policyVersion, routeKey, read]);
  const [result, setResult] = useState<{ scope: typeof scope; discovery: SettingsDiscovery<Value> } | null>(null);
  const [reload, setReload] = useState(0);
  const currentRequest = useRef<{ scope: typeof scope; controller: AbortController } | null>(null);
  useEffect(() => {
    if (policyVersion === null) return;
    const load = () => {
      currentRequest.current?.controller.abort();
      const controller = new AbortController();
      currentRequest.current = { scope, controller };
      const { signal } = controller;
      const publish = (discovery: SettingsDiscovery<Value>) => {
        if (!signal.aborted) setResult({ scope, discovery });
      };
      void read(api, policyVersion, signal).then(settings => publish({ status: "ready", settings }))
        .catch(cause => publish({ status: "error", message: errorMessage(cause) }));
    };
    load();
    const timer = window.setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => {
      currentRequest.current?.controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [api, policyVersion, scope, reload, read]);
  const discovery: SettingsDiscovery<Value> = result?.scope === scope ? result.discovery : { status: "loading" };
  const setDiscovery = (next: SettingsDiscovery<Value>) => {
    if (currentRequest.current?.scope !== scope) return;
    currentRequest.current.controller.abort();
    setResult({ scope, discovery: next });
  };
  return {
    discovery,
    setDiscovery,
    retry: () => {
      setDiscovery({ status: "loading" });
      setReload(count => count + 1);
    },
  };
}

export function useConnectorCatalog(
  api: ErpSettingsApi, policyVersion: number | null, routeKey: string,
  host: StaticSiteIframeClient | null, environmentUid: string, localDevelopment: boolean,
) {
  const readConnectorCatalog = useCallback(async (settingsApi: ErpSettingsApi, _: number, signal: AbortSignal): Promise<ConnectorCatalogSettings> => {
    const settings = await settingsApi.connectors(signal);
    return authorizedConnectorCatalog(settings, path => {
      if (localDevelopment) return fetch(`/__mainsequence__${path}`, { signal });
      if (!host) return Promise.reject(new Error("The Command Center platform connection is unavailable."));
      return host.sendPlatformRequest(new Request(new URL(path, window.location.origin), { signal }));
    }, environmentUid, localDevelopment);
  }, [host, environmentUid, localDevelopment]);
  return useConnectorRead(api, policyVersion, routeKey, readConnectorCatalog);
}

const readConnectorWorkflows = (api: ErpSettingsApi, _policyVersion: number, signal: AbortSignal) => api.integrations(signal);

export function useBankReconciliationWorkflow(api: ErpSettingsApi, policyVersion: number | null) {
  const { discovery } = useConnectorRead(api, policyVersion, "bank-reconciliation", readConnectorWorkflows);
  if (discovery.status !== "ready") return undefined;
  return discovery.settings.integrations.find(item =>
    item.key === "banking.finance.bank-reconciliation" && item.active && item.can_access);
}

export function connectorTitle(key: string) {
  return key.split("-").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

type WorkspaceProps = {
  api: ErpSettingsApi;
  catalog: ReturnType<typeof useConnectorCatalog>;
  refresh: () => Promise<void>;
  environmentUid: string;
  context: SiteContext;
  host: StaticSiteIframeClient | null;
  connectorKey?: string;
  navigate: (href: string) => void;
};

function catalogAdapter(connectors: ConnectorCatalogEntry[]): ResourceAdapter<ConnectorCatalogEntry, string> {
  return {
    async list({ pageIndex, pageSize, search }) {
      const query = search?.trim().toLowerCase();
      const matching = query ? connectors.filter(item => item.key.includes(query) ||
        connectorTitle(item.key).toLowerCase().includes(query)) : connectors;
      const start = pageIndex * pageSize;
      return {
        items: matching.slice(start, start + pageSize),
        pageInfo: { pageIndex, pageSize, totalItems: matching.length, hasPreviousPage: pageIndex > 0, hasNextPage: start + pageSize < matching.length },
      };
    },
  };
}

type ConnectorAction = (item: ConnectorCatalogEntry) => void;
type Controls = (item: ConnectorCatalogEntry) => ReactNode;

function ConnectorCatalog({ connectors, controls }: { connectors: ConnectorCatalogEntry[]; controls: Controls }) {
  const adapter = useMemo(() => catalogAdapter(connectors), [connectors]);
  const definition = defineResourceApplication<ConnectorCatalogEntry, string>({
    id: "erp-connectors", label: "Connectors", itemLabel: "Connector", getId: item => item.key, adapter,
    columns: [
      { id: "connector", header: "Connector", importance: "primary", renderCell: item =>
        <ResourceIconLabelCell label={connectorTitle(item.key)} /> },
      { id: "manage", header: "Controls", importance: "secondary", renderCell: controls },
    ],
  });
  return <ResourceListPage definition={definition} tablePresentation="auto" searchable searchPlaceholder="Search connectors"
    pageSize={20} emptyContent="No connectors are available." />;
}

function ConnectorControls({ item, canManage, pendingKey, toggle, configure }: {
  item: ConnectorCatalogEntry; canManage: boolean; pendingKey: string | null; toggle: ConnectorAction; configure: ConnectorAction;
}) {
  const title = connectorTitle(item.key);
  const enabled = item.enabled === true;
  const blocker = item.activation_blocker;
  const blockerId = `activate-${item.key}-blocker`;
  return <div className="erp-connector-controls">
    {canManage && typeof item.enabled === "boolean" ? <Button
      role="switch" aria-checked={enabled} aria-label={title} aria-describedby={blocker ? blockerId : undefined}
      pending={pendingKey === item.key} disabled={(!enabled && !!blocker) || (pendingKey !== null && pendingKey !== item.key)}
      onClick={() => toggle(item)}
    ><span className="erp-connector-switch-track" aria-hidden="true" />{enabled ? "On" : "Off"}</Button>
      : <Badge variant={enabled ? "success" : "neutral"}>
        {typeof item.enabled === "boolean" ? (enabled ? "On" : "Off") : "State unavailable"}
      </Badge>}
    {enabled && item.site && <Button id={`configure-${item.key}`} aria-label={`Configure ${title}`}
      disabled={pendingKey === item.key} onClick={() => configure(item)}>Configure</Button>}
    {blocker && <p id={blockerId} className="erp-connector-blocker">{blocker.message}</p>}
  </div>;
}

export function ErpConnectorsPage(props: WorkspaceProps) {
  const { discovery, retry } = props.catalog;
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const entries = discovery.status === "ready" ? discovery.settings.connectors : undefined;
  const connectors = useMemo(() => [...entries ?? []].sort((left, right) => left.key.localeCompare(right.key)), [entries]);
  const [selection, setSelection] = useState<{
    key: string; release: string; revision: string | null; origin: string; person: string; environment: string; route?: string;
  }>();
  const selected = selection && connectors.find(item => item.key === selection.key && item.enabled === true && item.site?.release_uid === selection.release
    && item.site.revision_uid === selection.revision && item.site.origin === selection.origin
    && props.connectorKey === selection.route && props.context.userUid === selection.person && props.environmentUid === selection.environment);
  useEffect(() => {
    if (selection && !selected) setSelection(undefined);
  }, [selection, selected]);

  function configure(item: ConnectorCatalogEntry) {
    const site = item.site;
    if (item.enabled !== true || !site || !props.context.userUid) return;
    setSelection({ key: item.key, release: site.release_uid, revision: site.revision_uid, origin: site.origin,
      person: props.context.userUid, environment: props.environmentUid, route: props.connectorKey });
  }
  if (discovery.status !== "ready") return <ApplicationStatusScreen variant="contained" state={discovery.status}
    title={discovery.status === "loading" ? "Loading connectors" : "Connectors are unavailable"}
    message={discovery.status === "error" ? discovery.message : "Reading the ERP connector catalog."}
    action={discovery.status === "error" ? { label: "Retry", onSelect: retry } : undefined} />;
  const canManage = discovery.settings.can_manage;
  const current = connectors.find(connector => connector.key === props.connectorKey);

  async function toggle(item: ConnectorCatalogEntry) {
    if (!canManage || pendingKey !== null || typeof item.enabled !== "boolean") return;
    if (!item.enabled && item.activation_blocker) return;
    setPendingKey(item.key);
    setFailure(null);
    try {
      await props.api.setConnectorEnabled(item.key, !item.enabled, item.version, crypto.randomUUID());
      if (item.enabled) {
        setSelection(previous => previous?.key === item.key ? undefined : previous);
      }
      retry();
      await props.refresh();
    } catch (cause) {
      setFailure(errorMessage(cause));
      retry();
    } finally {
      setPendingKey(null);
    }
  }

  const controls: Controls = item => <ConnectorControls item={item} canManage={canManage} pendingKey={pendingKey}
    configure={configure} toggle={item => void toggle(item)} />;
  return <>
    <ApplicationPage maxWidth={props.connectorKey ? "content" : "wide"}><ApplicationPageStack>
      {failure && <ApplicationCard><p role="alert">{failure}</p></ApplicationCard>}
      {!props.connectorKey ? <ConnectorCatalog connectors={connectors} controls={controls} />
        : current ? <>
          <ApplicationPageHeader title={connectorTitle(current.key)}
            actions={<Button onClick={() => props.navigate("/connectors")}>All connectors</Button>} />
          <ApplicationCard>{controls(current)}</ApplicationCard>
        </> : <ApplicationStatusScreen variant="contained" state="error" title="Connector unavailable"
          message="This connector is unavailable in the current environment." action={{ label: "All connectors", onSelect: () => props.navigate("/connectors") }} />}
    </ApplicationPageStack></ApplicationPage>
    {selected?.site && <ConnectorSiteModal key={selected.site.release_uid} host={props.host} site={selected.site} title={connectorTitle(selected.key)}
      context={props.context} returnFocusId={`configure-${selected.key}`} onClose={() => setSelection(undefined)} />}
  </>;
}
