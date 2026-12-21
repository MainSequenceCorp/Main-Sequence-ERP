import type { ConnectorCatalogEntry, ConnectorCatalogSettings } from "./erp-settings-api";

const releaseUid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type PlatformRead = (path: string) => Promise<Response>;
export type CatalogItem = ConnectorCatalogEntry & { configurationUnavailable?: true };
export type VisibleCatalog = Omit<ConnectorCatalogSettings, "connectors"> & { connectors: CatalogItem[] };

export async function authorizedConnectorCatalog(
  settings: ConnectorCatalogSettings,
  read: PlatformRead,
  environmentUid: string,
  localDevelopment: boolean,
): Promise<VisibleCatalog> {
  async function get<T>(collection: "resource-releases" | "agents", uid: string | undefined) {
    if (!uid || !releaseUid.test(uid)) return null;
    try {
      const response = await read(`/api/v1/${collection}/${uid}/`);
      if (!response.ok) return null;
      const item = await response.json() as T & { uid?: string };
      return item?.uid === uid ? item : null;
    } catch {
      return null;
    }
  }

  const connectors = await Promise.all(settings.connectors.map(async (connector): Promise<CatalogItem> => {
    if (connector.enabled !== true) return { ...connector, site: null, mcp: null, agent: null };
    const mcpUid = connector.mcp?.resource_release_uid;
    const [mcp, agent] = await Promise.all([
      get<{ mcp_connection?: { transport: string; url: string; organization_environment_uid?: string } }>(
        "resource-releases", mcpUid,
      ),
      get<{ organization_environment_uid: string }>("agents", connector.agent?.uid),
    ]);
    // The ERP catalog resolves the deployed site. The host authorizes invocation on Configure.
    const site = connector.site;
    const origin = site && URL.canParse(site.origin) ? new URL(site.origin) : null;
    const siteGranted = site && origin && releaseUid.test(site.release_uid) && origin.origin === site.origin &&
      (site.revision_uid ? releaseUid.test(site.revision_uid) : localDevelopment) &&
      (origin.protocol === "https:" || (origin.protocol === "http:" && ["127.0.0.1", "localhost"].includes(origin.hostname)));
    const connection = mcp?.mcp_connection;
    const mcpGranted = mcpUid && connection?.transport === "streamable-http" &&
      (!connection.organization_environment_uid || connection.organization_environment_uid === environmentUid) &&
      URL.canParse(connection.url) && new URL(connection.url).protocol === "https:";
    return {
      ...connector,
      // Remember the missing surface without handing an untrusted URL to the view.
      ...(!siteGranted && (site || connector.approved?.site_release_uid || connector.pending?.site_release_uid)
        ? { configurationUnavailable: true } : {}),
      site: siteGranted ? connector.site : null,
      mcp: mcpGranted ? { resource_release_uid: mcpUid, url: connection.url } : null,
      agent: agent?.organization_environment_uid === environmentUid ? connector.agent : null,
    };
  }));
  return {
    ...settings,
    connectors: connectors.filter(connector => settings.can_manage || connector.site || connector.mcp || connector.agent),
  };
}
