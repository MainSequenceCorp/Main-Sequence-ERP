import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationStatusScreen } from "@dev-mainsequence/command-center-sdk/feedback";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { defineResourceApplication, type ResourceAdapter } from "@dev-mainsequence/command-center-sdk/resource";
import { ResourceIconLabelCell, ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import { ConnectorSiteModal, type SiteContext } from "./ConnectorSiteModal";
import type { StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import { authorizedConnectorCatalog } from "./connector-embed";
import "./connector-frame.css";
import { ErpSettingsError, type ConnectorCatalogEntry, type ConnectorCatalogSettings, type ConnectorSurface,
  type ConnectorSurfaceUids, type ErpIntegration, type ErpSettingsApi, type IntegrationSettings } from "./erp-settings-api";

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

async function readIntegrationSettings(api: ErpSettingsApi, policyVersion: number, signal: AbortSignal): Promise<IntegrationSettings> {
  try {
    return await api.integrations(signal);
  } catch (cause) {
    if (cause instanceof ErpSettingsError && cause.status === 404) {
      return { policy_version: policyVersion, can_manage: false, integrations: [] };
    }
    throw cause;
  }
}

export function useIntegrationSettings(api: ErpSettingsApi, policyVersion: number | null, routeKey: string) {
  return useConnectorRead(api, policyVersion, routeKey, readIntegrationSettings);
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

export function connectorTitle(key: string) {
  return key.split("-").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

type WorkspaceProps = {
  api: ErpSettingsApi;
  catalog: ReturnType<typeof useConnectorCatalog>;
  integrations: ReturnType<typeof useIntegrationSettings>;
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

type Configure = (item: ConnectorCatalogEntry) => void;

function ConnectorCatalog({ connectors, canManage, navigate, configure }: {
  configure: Configure; connectors: ConnectorCatalogEntry[]; canManage: boolean; navigate: WorkspaceProps["navigate"];
}) {
  const adapter = useMemo(() => catalogAdapter(connectors), [connectors]);
  const definition = defineResourceApplication<ConnectorCatalogEntry, string>({
    id: "erp-connectors", label: "Connectors", itemLabel: "Connector", getId: item => item.key, adapter,
    columns: [
      { id: "connector", header: "Connector", importance: "primary", renderCell: item =>
        <ResourceIconLabelCell label={connectorTitle(item.key)}
          meta={canManage && hasPendingApproval(item) ? "Awaiting approval" : undefined} /> },
      { id: "manage", header: "Action", importance: "secondary", renderCell: item => {
        const action = canManage && hasPendingApproval(item) ? "Review" : "Details";
        return <>
          {item.site && <Button id={`configure-${item.key}`} aria-label={`Configure ${connectorTitle(item.key)}`} onClick={() => configure(item)}>Configure</Button>}
          <Button variant="secondary" aria-label={`${action} ${connectorTitle(item.key)}`}
            onClick={() => navigate(`/connectors/${encodeURIComponent(item.key)}`)}>{action}</Button>
        </>;

      } },
    ],
  });
  return <ApplicationPage maxWidth="wide"><ApplicationPageStack>
    <ResourceListPage definition={definition} tablePresentation="auto" searchable searchPlaceholder="Search connectors"
      pageSize={20} emptyContent="No connectors are configured for this environment." />
  </ApplicationPageStack></ApplicationPage>;
}

const surfaces: { key: ConnectorSurface; uid: keyof ConnectorSurfaceUids; title: string }[] = [
  { key: "site", uid: "site_release_uid", title: "Configuration site" },
  { key: "mcp", uid: "mcp_resource_release_uid", title: "MCP server" },
  { key: "agent", uid: "agent_uid", title: "Agent" },
];

function hasPendingApproval(item: ConnectorCatalogEntry) {
  return surfaces.some(surface => {
    const candidate = item.pending?.[surface.uid];
    return candidate && candidate !== item.approved?.[surface.uid];
  });
}

function ConnectorConfiguration({ connector, configure, api, catalog, integrations, refresh, navigate, canManage }:
  WorkspaceProps & { connector: ConnectorCatalogEntry; canManage: boolean; configure: Configure }) {
  const [pending, setPending] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { discovery, setDiscovery, retry } = integrations;
  const settings = discovery.status === "ready" ? discovery.settings : null;
  const workflows = settings?.integrations.filter(workflow => workflow.provisioned && workflow.connector_key === connector.key) ?? [];
  const site = connector.site;
  const mcpUrl = connector.mcp?.url;
  const title = connectorTitle(connector.key);

  async function toggle(workflow: ErpIntegration) {
    if (!settings) return;
    setPending(workflow.key); setFailure(null); setNotice(null);
    try {
      const updated = await api.saveIntegration(workflow.key, !workflow.active, settings.policy_version, crypto.randomUUID());
      setDiscovery({ status: "ready", settings: updated });
      setNotice(`${workflow.title} ${workflow.active ? "disabled" : "enabled"}.`);
      await refresh();
    } catch (cause) { setFailure(errorMessage(cause)); }
    finally { setPending(null); }
  }

  async function setApproval(surface: ConnectorSurface, resourceUid: string | null) {
    setPending(surface); setFailure(null); setNotice(null);
    try {
      await api.saveConnectorApproval(connector.key, surface, resourceUid, connector.version);
      catalog.retry();
    } catch (cause) { setFailure(errorMessage(cause)); }
    finally { setPending(null); }
  }

  async function copyMcpEndpoint(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("MCP endpoint copied.");
    } catch {
      setFailure("Copy the MCP endpoint address from this page.");
    }
  }

  return <ApplicationPage maxWidth="content">
    <ApplicationPageHeader eyebrow="Connectors" title={title}
      actions={<Button onClick={() => navigate("/connectors")}>All connectors</Button>} />
    <ApplicationPageStack>
      {failure ? <ApplicationCard><p role="alert">{failure}</p>
        <Button onClick={() => { catalog.retry(); retry(); }}>Reload settings</Button>
      </ApplicationCard> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {site ? <Button id={`configure-${connector.key}`} onClick={() => configure(connector)} aria-label={`Configure ${title}`}>Configure</Button>
        : <p role="status">Configuration is unavailable for your current access.</p>}
      {canManage ? surfaces.map(surface => {
        const candidate = connector.pending?.[surface.uid];
        const approved = connector.approved?.[surface.uid];
        const awaitingApproval = candidate && candidate !== approved;
        if (!awaitingApproval && !approved) return null;
        const action = awaitingApproval ? "Approve" : "Revoke";
        const name = surface.key === "mcp" ? surface.title : surface.title.toLowerCase();
        return <ApplicationCard key={surface.key} header={<h2>{surface.title}</h2>}>
          <Badge variant={awaitingApproval ? "warning" : "success"}>{awaitingApproval ? "Awaiting approval" : "Approved"}</Badge>
          <p><code>{awaitingApproval ? candidate : approved}</code></p>
          <Button pending={pending === surface.key} disabled={pending !== null && pending !== surface.key}
            onClick={() => void setApproval(surface.key, awaitingApproval ? candidate : null)}>{action} {name}</Button>
          {awaitingApproval && approved ? <Button disabled={pending !== null}
            onClick={() => void setApproval(surface.key, null)}>Revoke current {name}</Button> : null}
        </ApplicationCard>;
      }) : null}
      {mcpUrl ? <ApplicationCard header={<h2>MCP tools</h2>}>
        <p className="erp-connector-endpoint"><code>{mcpUrl}</code></p>
        <Button onClick={() => void copyMcpEndpoint(mcpUrl)}>Copy MCP endpoint</Button>
      </ApplicationCard> : null}
      {connector.agent ? <ApplicationCard header={<h2>Connector agent</h2>}>
        <Button onClick={() => navigate(`/connectors/${encodeURIComponent(connector.key)}/agent`)}>Open agent</Button>
      </ApplicationCard> : null}
      {discovery.status === "error" ? <ApplicationCard><p role="alert">{discovery.message}</p>
        <Button onClick={retry}>Retry workflow settings</Button>
      </ApplicationCard> : null}
      {workflows.map(workflow => {
        return <ApplicationCard key={workflow.key} header={<h2>{workflow.title}</h2>}>
          <Badge variant={workflow.active ? "success" : "neutral"}>{workflow.active ? "Enabled" : "Disabled"}</Badge>
          {settings?.can_manage ? <Button pending={pending === workflow.key} disabled={!!pending && pending !== workflow.key}
            onClick={() => void toggle(workflow)} variant="secondary">{workflow.active ? "Disable" : "Enable"} {workflow.title}</Button> : null}
          {workflow.active && !workflow.can_access ? <p>Your current module permissions do not allow this workflow.</p> : null}
        </ApplicationCard>;
      })}
    </ApplicationPageStack>
  </ApplicationPage>;
}

export function ErpConnectorsPage(props: WorkspaceProps) {
  const { discovery, retry } = props.catalog;
  const entries = discovery.status === "ready" ? discovery.settings.connectors : undefined;
  const connectors = useMemo(() => [...entries ?? []].sort((left, right) => left.key.localeCompare(right.key)), [entries]);
  const [selection, setSelection] = useState<{
    key: string; release: string; revision: string | null; origin: string; person: string; environment: string; route?: string;
  }>();
  const selected = selection && connectors.find(item => item.key === selection.key && item.site?.release_uid === selection.release
    && item.site.revision_uid === selection.revision && item.site.origin === selection.origin
    && props.connectorKey === selection.route && props.context.userUid === selection.person && props.environmentUid === selection.environment);
  useEffect(() => {
    if (selection && !selected) setSelection(undefined);
  }, [selection, selected]);

  function configure(item: ConnectorCatalogEntry) {
    const site = item.site;
    if (!site || !props.context.userUid) return;
    setSelection({ key: item.key, release: site.release_uid, revision: site.revision_uid, origin: site.origin,
      person: props.context.userUid, environment: props.environmentUid, route: props.connectorKey });
  }
  if (discovery.status !== "ready") return <ApplicationStatusScreen variant="contained" state={discovery.status}
    title={discovery.status === "loading" ? "Loading connectors" : "Connectors are unavailable"}
    message={discovery.status === "error" ? discovery.message : "Reading the ERP connector catalog."}
    action={discovery.status === "error" ? { label: "Retry", onSelect: retry } : undefined} />;
  const canManage = discovery.settings.can_manage;
  const current = connectors.find(connector => connector.key === props.connectorKey);
  return <>
    {!props.connectorKey ? <ConnectorCatalog connectors={connectors} canManage={canManage} navigate={props.navigate} configure={configure} />
      : current ? <ConnectorConfiguration key={current.key} {...props} connector={current} canManage={canManage} configure={configure} />
      : <ApplicationStatusScreen variant="contained" state="error" title="Connector unavailable"
          message="This connector is unavailable in the current environment." action={{ label: "All connectors", onSelect: () => props.navigate("/connectors") }} />}
    {selected?.site && <ConnectorSiteModal key={selected.site.release_uid} host={props.host} site={selected.site} title={connectorTitle(selected.key) + " configuration"}
      context={props.context} returnFocusId={`configure-${selected.key}`} onClose={() => setSelection(undefined)} />}
  </>;
}
