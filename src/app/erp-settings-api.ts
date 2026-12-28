import type { AssistantMetadata, AssistantViewer } from "./assistant/contracts";
export const ERP_ROOT = "/api/erp/v1";
export const ERP_BOOTSTRAP_PATH = `${ERP_ROOT}/bootstrap/`;
const moduleCatalogTimeoutMs = 120_000;

export const optionalModuleKeys = ["crm", "catalog", "sales", "finance", "projects", "people", "collaboration", "marketing", "inventory", "purchasing", "manufacturing", "commerce", "reporting"] as const;
export type OptionalModuleKey = typeof optionalModuleKeys[number];
export interface ErpModule {
  key: string;
  title: string;
  provisioned: boolean;
  active: boolean;
  can_access: boolean;
  prerequisites: string[];
}
export interface UserPreferences { hidden_module_keys: string[]; version: number }
export interface ErpBootstrap {
  modules: ErpModule[];
  preferences: UserPreferences;
  policy_version: number;
  can_manage: boolean;
  organization_environment_uid: string;
  current_user?: AssistantViewer;
  assistant?: AssistantMetadata;
}
export interface ModuleSettings { active_module_keys: string[]; policy_version: number; modules: ErpModule[] }
export type WorkflowPlacement = "connector_menu" | "module_menu" | "settings";

export interface ErpIntegration {
  key: string;
  title: string;
  connector_key: string;
  workflow_key: string;
  module_key: string;
  capability: string;
  provisioned: boolean;
  active: boolean;
  can_access: boolean;
  frontend?: { release_uid: string; origin: string } | null;
  connector_release_uid: string | null;
  admin_only?: boolean;
  placement?: WorkflowPlacement | null;
  binding_generation?: number;
}
export interface IntegrationSettings {
  registry_revision?: number;
  integrations: ErpIntegration[];
  policy_version: number;
  can_manage: boolean;
}
export interface ConnectorSite {
  release_uid: string;
  revision_uid: string | null;
  origin: string;
}
export type ConnectorSurface = "site" | "mcp" | "agent";
export interface ConnectorSurfaceUids {
  site_release_uid: string | null;
  mcp_resource_release_uid: string | null;
  agent_uid: string | null;
}
export interface ConnectorCatalogEntry {
  key: string;
  installation_uid: string;
  version: number;
  enabled?: boolean;
  required_module_keys?: string[] | null;
  activation_blocker?: {
    code: "connector_module_requirements_missing" | "connector_required_modules_inactive";
    module_keys: string[];
    message: string;
  } | null;
  site: ConnectorSite | null;
  mcp: { resource_release_uid: string; url?: string } | null;
  agent: { uid: string } | null;
  pending: ConnectorSurfaceUids | null;
  approved: ConnectorSurfaceUids | null;
}
export interface ConnectorCatalogSettings {
  can_manage: boolean;
  connectors: ConnectorCatalogEntry[];
}
interface ConnectorWriteReceipt { installation_uid: string; version: number }
export interface ModulePreflight {
  valid: boolean;
  active_module_keys: string[];
  required_module_keys: string[];
  blockers: { code: string; module_key: string; related_module_keys: string[] }[];
  affected_features: { key?: string; title?: string; module_key?: string; required_modules?: string[]; [key: string]: unknown }[];
}
export class ErpSettingsError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(message: string, status: number, code?: string) { super(message); this.name = "ErpSettingsError"; this.status = status; this.code = code; }
}

export class ErpSettingsApi {
  private readonly transport: (path: string, init: RequestInit) => Promise<Response>;
  constructor(transport: (path: string, init: RequestInit) => Promise<Response>) { this.transport = transport; }
  async request<T>(path: string, method: "GET" | "POST" | "PUT" = "GET", body?: unknown, signal?: AbortSignal, timeoutMs = 30_000): Promise<T> {
    if (!path.startsWith(`${ERP_ROOT}/`)) throw new Error("ERP settings path is outside the configured API root.");
    const response = await this.transport(path, {
      method, signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(timeoutMs)]),
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const payload = await response.json();
    if (!response.ok) {
      const detail = payload.error ?? payload.detail;
      throw new ErpSettingsError(typeof detail === "string" ? detail : detail?.message ?? `ERP settings request failed (${response.status}).`, response.status, detail?.code);
    }
    return payload as T;
  }
  bootstrap(signal?: AbortSignal) { return this.request<ErpBootstrap>(ERP_BOOTSTRAP_PATH, "GET", undefined, signal, moduleCatalogTimeoutMs); }
  getPreferences(signal?: AbortSignal) { return this.request<UserPreferences>(`${ERP_ROOT}/user-preferences/`, "GET", undefined, signal); }
  preferences(hidden_module_keys: string[], expected_version: number) { return this.request<UserPreferences>(`${ERP_ROOT}/user-preferences/`, "PUT", { hidden_module_keys, expected_version }); }
  modules(signal?: AbortSignal) { return this.request<ModuleSettings>(`${ERP_ROOT}/modules/`, "GET", undefined, signal, moduleCatalogTimeoutMs); }
  preflight(active_module_keys: string[], expected_version: number) { return this.request<ModulePreflight>(`${ERP_ROOT}/modules/preflight/`, "POST", { active_module_keys, expected_version }, undefined, moduleCatalogTimeoutMs); }
  saveModules(active_module_keys: string[], expected_version: number, request_uid: string) { return this.request<ModuleSettings>(`${ERP_ROOT}/modules/`, "PUT", { active_module_keys, expected_version, request_uid }, undefined, moduleCatalogTimeoutMs); }
  connectors(signal?: AbortSignal) { return this.request<ConnectorCatalogSettings>(`${ERP_ROOT}/connector-catalog/`, "GET", undefined, signal); }
  setConnectorEnabled(key: string, enabled: boolean, expected_version: number, request_uid: string) {
    return this.request<ConnectorWriteReceipt>(`${ERP_ROOT}/connector-catalog/${encodeURIComponent(key)}/activation/`, "PUT", { enabled, expected_version, request_uid });
  }
  saveConnectorApproval(key: string, surface: ConnectorSurface, resource_uid: string | null, expected_version: number) {
    return this.request<ConnectorWriteReceipt>(`${ERP_ROOT}/connector-catalog/${encodeURIComponent(key)}/approval/`, "PUT", { surface, resource_uid, expected_version });
  }
  integrations(signal?: AbortSignal) { return this.request<IntegrationSettings>(`${ERP_ROOT}/integrations/`, "GET", undefined, signal); }
  saveIntegration(key: string, active: boolean, expected_version: number, request_uid: string) { return this.request<IntegrationSettings>(`${ERP_ROOT}/integrations/${encodeURIComponent(key)}/`, "PUT", { active, expected_version, request_uid }); }
}

export function isOptionalModule(key: string): key is OptionalModuleKey {
  return (optionalModuleKeys as readonly string[]).includes(key);
}
export function moduleAccess(bootstrap: ErpBootstrap | null, key: string): "loading" | "allowed" | "unprovisioned" | "disabled" | "denied" {
  if (!bootstrap) return "loading";
  const module = bootstrap.modules.find(item => item.key === key);
  if (!module?.provisioned) return "unprovisioned";
  if (!module.active) return "disabled";
  return module.can_access ? "allowed" : "denied";
}
export function visibleModule(bootstrap: ErpBootstrap | null, key: string): boolean {
  return moduleAccess(bootstrap, key) === "allowed" && !bootstrap!.preferences.hidden_module_keys.includes(key);
}

/** Existing CRM URLs stay owned by CRM; Base and ERP settings are permanent destinations. */
export function routeModule(path: string): OptionalModuleKey | null {
  const root = path.split("/")[1];
  if (["directory", "user-preferences", "module-settings", "connectors", "assistant", "tutorials", "docs"].includes(root)) return null;
  return isOptionalModule(root) ? root : "crm";
}
