import {ReportingApi, ROOT as REPORTING_ROOT} from "../erp/reporting/api";
import {ReportingWorkspace} from "../erp/reporting/Workspace";
import {buildReportingApplication} from "../erp/reporting/navigation";
import {CommerceApi, ROOT as COMMERCE_ROOT} from "../erp/commerce/api";
import {CommerceWorkspace} from "../erp/commerce/Workspace";
import {buildCommerceApplication} from "../erp/commerce/navigation";
import {ManufacturingApi, ROOT as MANUFACTURING_ROOT} from "../erp/manufacturing/api";
import {ManufacturingWorkspace} from "../erp/manufacturing/Workspace";
import {buildManufacturingApplication} from "../erp/manufacturing/navigation";
import {PurchasingApi, ROOT as PURCHASING_ROOT} from "../erp/purchasing/api";
import {PurchasingWorkspace} from "../erp/purchasing/Workspace";
import {buildPurchasingApplication} from "../erp/purchasing/navigation";
import {InventoryApi, ROOT as INVENTORY_ROOT} from "../erp/inventory/api";
import {InventoryWorkspace} from "../erp/inventory/Workspace";
import {buildInventoryApplication} from "../erp/inventory/navigation";
import {MarketingApi, ROOT as MARKETING_ROOT} from "../erp/marketing/api";
import {MarketingWorkspace} from "../erp/marketing/Workspace";
import {buildMarketingApplication} from "../erp/marketing/navigation";
import {CollaborationApi, ROOT as COLLABORATION_ROOT} from "../erp/collaboration/api";
import {CollaborationWorkspace} from "../erp/collaboration/Workspace";
import {buildCollaborationApplication} from "../erp/collaboration/navigation";
import {PeopleApi, ROOT as PEOPLE_ROOT} from "../erp/people/api";
import {PeopleWorkspace} from "../erp/people/Workspace";
import {buildPeopleApplication} from "../erp/people/navigation";
import {ProjectsApi, ROOT as PROJECTS_ROOT} from "../erp/projects/api";
import {ProjectsWorkspace} from "../erp/projects/Workspace";
import {buildProjectsApplication} from "../erp/projects/navigation";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createStaticSiteIframeClient, type StaticSiteIframeClient, type StaticSiteIframeContext } from "@dev-mainsequence/command-center-sdk/embed";
import { ApplicationPage } from "@dev-mainsequence/command-center-sdk/layout";
import { ApplicationStatusScreen, type ProgressStageDefinition } from "@dev-mainsequence/command-center-sdk/feedback";
import { ApplicationNavigationPanelShell, ApplicationNavigationShell, type NavigationApplicationDefinition } from "@dev-mainsequence/command-center-sdk/navigation";
import { applyThemePresetToRoot, mainSequenceSpaceTheme, quartzLightTheme, resolveCommandCenterThemeById } from "@dev-mainsequence/command-center-sdk/theme";
import {FinanceApi, ROOT as FINANCE_ROOT} from "../erp/finance/api";
import {FinanceWorkspace} from "../erp/finance/Workspace";
import { BankReconciliation, type Submitted } from "../erp/finance/BankReconciliation";
import { bankReconciliationPath, buildFinanceApplication, financeDestinationId } from "../erp/finance/navigation";
import {SalesApi, ROOT as SALES_ROOT} from "../erp/sales/api";
import {SalesWorkspace} from "../erp/sales/Workspace";
import {buildSalesApplication} from "../erp/sales/navigation";
import { documentationApplication, documentationDestination, tutorialsApplication, tutorialsDestination } from "./navigation";
import { TutorialLayer, TutorialsPage, useErpTours } from "./tutorials/Tutorials";
import { CatalogApi, ROOT as CATALOG_ROOT, type ResourceInfo as CatalogResourceInfo } from "../erp/catalog/api";
import { CatalogWorkspace } from "../erp/catalog/Workspace";
import { buildCatalogApplication } from "../erp/catalog/navigation";
import { BaseApi, ROOT as BASE_ROOT, type ResourceInfo } from "../erp/base/api";
import { normalizeDisplayName } from "../erp/reference-display";
import { DirectoryWorkspace } from "../erp/base/Workspace";
import { partyDirectories, partyDirectoryForRoute, type DirectoryNavigate } from "../erp/base/directory-routes";
import { baseNavigationId, buildAdministrationApplication, buildDirectoryApplication } from "../erp/base/navigation";
import { CrmApi, CrmApiError, API_ROOT } from "../erp/crm/api";
import type { Bootstrap } from "../erp/crm/models";
import { ResourceRoute } from "../erp/crm/Resources";
import { PipelinePage, SettingsPage } from "../erp/crm/Pages";
import { TransferRoute } from "../erp/crm/TransferPages";
import { InteractionRoute, SolutionSellingRoute } from "../erp/crm/records/Pages";
import { buildCrmApplication, buildOutreachSequencesApplication, buildSolutionSellingApplication, destinationHref } from "../erp/crm/navigation";
import { OUTREACH_SEQUENCES_PATH, OUTREACH_SEQUENCES_SLUG, resolveApplicationRoute } from "../erp/crm/routes";
import { assistantConfiguration } from "./assistant/assistant-config";
import { crmErrorDetail } from "../erp/crm/api-error";
import { hostedBridgeReplyTimeoutMs, isUnmatchedIframeReply } from "../platform/command-center/iframe-session";
import { applyCrmLocale } from "../platform/localization/localization";
import { ERP_BOOTSTRAP_PATH, ERP_ROOT, ErpSettingsApi, moduleAccess, routeModule, visibleModule, type ErpBootstrap, type ModuleSettings } from "./erp-settings-api";
import { ModuleSettingsPage, UserPreferencesPage } from "./ErpSettingsPages";
import { connectorTitle, ErpConnectorsPage, useConnectorCatalog } from "./ErpConnectorsPage";
import "./navigation.css";

const AssistantExperience = lazy(() => import("./assistant/Assistant").then(module => ({ default: module.AssistantExperience })));
const EmailsRoute = lazy(() => import("../erp/crm/emails/EmailsRoute"));
const PromptsRoute = lazy(() => import("../erp/crm/prompts/PromptsRoute"));
const OutreachSequencesRoute = lazy(() => import("../erp/crm/campaigns/CampaignsRoute"));

type GateStage = "host" | "transport" | "readiness" | "ready";
interface ReadySession { api: CrmApi; bootstrap: Bootstrap }
const channel = "mainsequence.crm" as const;
// A hosted build trusts the parent origin the platform sets in every Vite build it makes (it is the
// Command Center that embeds the site, http://localhost:5173 on the local development platform);
// a workflow cannot set it. VITE_COMMAND_CENTER_PARENT_ORIGIN and VITE_ALLOW_LOOPBACK_PARENT are
// only for a local host harness configured in .env.local.
const platformParentOrigin = (import.meta.env.VITE_COMMAND_CENTER_ORIGIN as string | undefined)?.trim() || undefined;
const parentOrigin = platformParentOrigin ?? (import.meta.env.VITE_COMMAND_CENTER_PARENT_ORIGIN as string | undefined);
const allowLoopbackParent = Boolean(platformParentOrigin) || import.meta.env.DEV || import.meta.env.VITE_ALLOW_LOOPBACK_PARENT === "true";
// The previous binding name is accepted when it points to the composed ERP API.
const erpReleaseUid = (import.meta.env.VITE_ERP_FASTAPI_RELEASE_UID as string | undefined)?.trim()
  || (import.meta.env.VITE_CRM_FASTAPI_RELEASE_UID as string | undefined)?.trim();
const reportingIncluded = import.meta.env.VITE_REPORTING_ENABLED !== "false";
const commerceIncluded = import.meta.env.VITE_COMMERCE_ENABLED !== "false";
const manufacturingIncluded = import.meta.env.VITE_MANUFACTURING_ENABLED !== "false";
const purchasingIncluded = import.meta.env.VITE_PURCHASING_ENABLED !== "false";
const inventoryIncluded = import.meta.env.VITE_INVENTORY_ENABLED !== "false";
const marketingIncluded = import.meta.env.VITE_MARKETING_ENABLED !== "false";
const collaborationIncluded = import.meta.env.VITE_COLLABORATION_ENABLED !== "false";
const peopleIncluded = import.meta.env.VITE_PEOPLE_ENABLED !== "false";
const projectsIncluded = import.meta.env.VITE_PROJECTS_ENABLED !== "false";
const financeIncluded = import.meta.env.VITE_FINANCE_ENABLED !== "false";
const salesIncluded = import.meta.env.VITE_SALES_ENABLED !== "false";
const catalogIncluded = import.meta.env.VITE_CATALOG_ENABLED !== "false";
const localDevelopment = import.meta.env.DEV && window.parent === window;
const hostSessionTimeoutMs = 15_000;
const bootstrapTimeoutMs = 110_000;
const erpBootstrapRetry = { maxAttempts: 5, baseDelayMs: 3000, maxDelayMs: 8000 };

function CurrentUserIndicator({ name }: { name: string }) {
  return <div className="crm-current-user-indicator">
    <div className="crm-current-user-indicator__badge">
      <span>Signed in as</span>
      <strong title={name}>{name}</strong>
    </div>
  </div>;
}

function preferencesRoute(href: string) {
  return /^\/directory\/preferences(?:[/#?]|$)/.test(href) ? "/user-preferences" : href;
}

function usePath() {
  const getLocation = () => window.location.pathname + window.location.search + window.location.hash;
  const [location, setLocation] = useState(() => preferencesRoute(getLocation()));
  const current = useRef({ index: 0, reverting: false });
  const canLeave = (resume: () => void) => window.dispatchEvent(new CustomEvent("crm:before-navigate", { cancelable: true, detail: { resume } }));
  useEffect(() => {
    const href = getLocation();
    const target = preferencesRoute(href);
    window.history.replaceState({ ...window.history.state, crmNavigationIndex: 0 }, "", target === href ? undefined : target);
    const onPop = () => {
      const nextIndex = window.history.state?.crmNavigationIndex;
      if (current.current.reverting) { current.current.reverting = false; return; }
      if (!canLeave(() => window.history.go(nextIndex - current.current.index))) {
        if (typeof nextIndex === "number") { current.current.reverting = true; window.history.go(current.current.index - nextIndex); }
        return;
      }
      current.current.index = typeof nextIndex === "number" ? nextIndex : 0;
      const href = getLocation();
      const target = preferencesRoute(href);
      if (target !== href) window.history.replaceState(window.history.state, "", target);
      setLocation(target);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const navigate: DirectoryNavigate = useCallback(function go(destination, { replace = false } = {}) {
    const href = preferencesRoute(destination);
    if (getLocation() !== href && canLeave(() => go(href, { replace }))) {
      if (href.startsWith("/docs/")) { window.location.assign(href); return; }
      if (replace) {
        window.history.replaceState({ ...window.history.state, crmNavigationIndex: current.current.index }, "", href);
      } else {
        current.current.index += 1;
        window.history.pushState({ crmNavigationIndex: current.current.index }, "", href);
      }
      setLocation(getLocation());
    }
  }, []);
  return { path: new URL(location, window.location.origin).pathname, location, navigate };
}

function theme(context: StaticSiteIframeContext) {
  const preset = resolveCommandCenterThemeById(context.themeId) ?? (context.themeMode === "dark" ? mainSequenceSpaceTheme : quartzLightTheme);
  applyThemePresetToRoot(document.documentElement, { theme: preset });
}

export default function App() {
  const { path, location, navigate } = usePath();
  const inUserPreferences = path === "/user-preferences";
  const inModuleSettings = path === "/module-settings";
  const connectorRoute = /^\/connectors(?:\/([a-z0-9-]+)(\/agent(?:\/providers)?)?)?\/?$/.exec(path);
  const inConnectors = connectorRoute !== null;
  const connectorAgentPath = connectorRoute?.[2] ? `/connectors/${connectorRoute[1]}/agent` : null;
  const inTutorials = path === tutorialsDestination.href;
  const inErpSettings = inTutorials || inUserPreferences || inModuleSettings || inConnectors;
  const inDirectory = path === "/directory" || path.startsWith("/directory/");
  const inReporting = path === "/reporting" || path.startsWith("/reporting/");
  const [reporting,setReporting] = useState<{api:ReportingApi;capabilities:string[]}|null>(null);
  const inCommerce = path === "/commerce" || path.startsWith("/commerce/");
  const [commerce,setCommerce] = useState<{api:CommerceApi;capabilities:string[];financeEnabled:boolean}|null>(null);
  const inManufacturing = path === "/manufacturing" || path.startsWith("/manufacturing/");
  const [manufacturing,setManufacturing] = useState<{api:ManufacturingApi;capabilities:string[];financeEnabled:boolean}|null>(null);
  const inPurchasing = path === "/purchasing" || path.startsWith("/purchasing/");
  const [purchasing,setPurchasing] = useState<{api:PurchasingApi;capabilities:string[];inventoryEnabled:boolean;financeEnabled:boolean}|null>(null);
  const inInventory = path === "/inventory" || path.startsWith("/inventory/");
  const [inventory,setInventory] = useState<{api:InventoryApi;capabilities:string[];salesEnabled:boolean;financeEnabled:boolean}|null>(null);
  const [inventoryAccounting, setInventoryAccounting] = useState<InventoryApi>();
  const inMarketing = path === "/marketing" || path.startsWith("/marketing/");
  const [marketing,setMarketing] = useState<{api:MarketingApi;capabilities:string[];crmEnabled:boolean;captureAvailable:boolean}|null>(null);
  const inCollaboration = path === "/collaboration" || path.startsWith("/collaboration/");
  const [collaboration,setCollaboration] = useState<{api:CollaborationApi;capabilities:string[];projectsEnabled:boolean}|null>(null);
  const inPeople = path === "/people" || path.startsWith("/people/");
  const [people,setPeople] = useState<{api:PeopleApi;capabilities:string[];projectsEnabled:boolean;actorUid:string}|null>(null);
  const inProjects = path === "/projects" || path.startsWith("/projects/");
  const [projects,setProjects] = useState<{api:ProjectsApi;capabilities:string[];salesEnabled:boolean;financeEnabled:boolean}|null>(null);
  const inFinance = !inConnectors && (path === "/finance" || path.startsWith("/finance/"));
  const inBankReconciliation = path === bankReconciliationPath || path === bankReconciliationPath + "/";
  const [finance,setFinance] = useState<{api:FinanceApi;capabilities:string[];salesEnabled:boolean}|null>(null);
  const inSales = path === "/sales" || path.startsWith("/sales/");
  const [sales,setSales] = useState<{api:SalesApi;capabilities:string[]}|null>(null);
  const inCatalog = path === "/catalog" || path.startsWith("/catalog/");
  const inAssistant = path === "/assistant" || path.startsWith("/assistant/");
  const defaultNavigationId = inErpSettings ? "administration" : inReporting ? "reporting" : inCommerce ? "commerce" : inManufacturing ? "manufacturing" : inPurchasing ? "purchasing" : inInventory ? "inventory" : inMarketing ? "marketing" : inCollaboration ? "collaboration" : inPeople ? "people" : inProjects ? "projects" : inFinance ? "finance" : inSales ? "sales" : inCatalog ? "catalog" : inDirectory ? baseNavigationId(path) : "crm";
  const moduleName = inErpSettings ? "Settings" : inReporting ? "Reporting and automation" : inCommerce ? "Website and commerce" : inManufacturing ? "Manufacturing" : inPurchasing ? "Purchasing" : inInventory ? "Inventory" : inMarketing ? "Marketing" : inCollaboration ? "Collaboration" : inPeople ? "People" : inProjects ? "Projects and services" : inFinance ? "Finance" : inSales ? "Sales" : inCatalog ? "Catalog" : inDirectory ? (defaultNavigationId === "administration" ? "Settings" : "Business Directory") : "CRM";
  const [catalog, setCatalog] = useState<{ api: CatalogApi; resources: CatalogResourceInfo[] } | null>(null);
  const [directory, setDirectory] = useState<{ api: BaseApi; crmApi?: BaseApi; resources: ResourceInfo[] } | null>(null);
  const [context, setContext] = useState<StaticSiteIframeContext | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [moduleGeneration, setModuleGeneration] = useState(0);
  const [hostAttempt, setHostAttempt] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [gate, setGate] = useState<GateStage>("host");
  const [applicationReady, setApplicationReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionRetry, setConnectionRetry] = useState<string | null>(null);
  const [ready, setReady] = useState<ReadySession | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [openApplicationId, setOpenApplicationId] = useState<string | null>(defaultNavigationId);
  const iframeRef = useRef<StaticSiteIframeClient | null>(null);
  const principalRef = useRef<string | null | undefined>(undefined);
  const blockedRef = useRef(false);
  const startupAbortRef = useRef<AbortController | null>(null);
  const [erp, setErp] = useState<ErpBootstrap | null>(null);
  const erpSnapshotRef = useRef<ErpBootstrap | null>(null);
  const erpRefreshRef = useRef(0);
  const erpTransport = useCallback(async (path: string, init: RequestInit) => {
    let response: Response;
    if (localDevelopment) {
      response = await fetch(path, { ...init, credentials: "same-origin", redirect: "error" });
    } else {
      const iframe = iframeRef.current;
      if (!iframe || !erpReleaseUid) throw new Error("The ERP API has not been connected to this site.");
      const retry = path === ERP_BOOTSTRAP_PATH && init.method === "GET" ? erpBootstrapRetry : false;
      response = await iframe.fetchFastApi({ resourceReleaseUid: erpReleaseUid, path, retry }, init);
    }
    if (response.status === 403) {
      const payload = await response.clone().json().catch(() => null);
      const code = payload?.error?.code ?? payload?.detail?.code ?? payload?.code;
      if (["module_disabled", "integration_disabled", "integration_admin_required"].includes(code)) {
        window.dispatchEvent(new Event("erp:module-policy-changed"));
      }
    }
    return response;
  }, []);
  const erpApi = useMemo(() => new ErpSettingsApi(erpTransport), [erpTransport, context?.userUid, epoch]);
  const readBankSubmissions = useCallback((signal?: AbortSignal) =>
    erpApi.request<{ items: Submitted[] }>(`${ERP_ROOT}/intake/finance/`, "GET", undefined, signal), [erpApi]);
  const baseApi = useMemo(() => new BaseApi(erpTransport), [erpTransport]);
  const erpApiRef = useRef(erpApi);
  erpApiRef.current = erpApi;
  const erpReady = erp !== null;
  const currentModule = routeModule(path);
  const routeAccess = currentModule ? moduleAccess(erp, currentModule) : erpReady ? "allowed" : "loading";
  const connectorCatalog = useConnectorCatalog(erpApi, inConnectors ? erp?.policy_version ?? null : null,
    connectorAgentPath ?? path, iframeRef.current, erp?.organization_environment_uid ?? "", localDevelopment);
  const activeNavigationId = defaultNavigationId;

  const clearModuleData = useCallback(() => {
    setReady(null); setDirectory(null); setCatalog(null); setSales(null); setFinance(null); setProjects(null); setPeople(null); setCollaboration(null); setMarketing(null); setInventory(null); setPurchasing(null); setManufacturing(null); setCommerce(null); setReporting(null);
  }, []);
  const applyErpSnapshot = useCallback((next: ErpBootstrap) => {
    const previous = erpSnapshotRef.current;
    if (previous && (previous.policy_version !== next.policy_version || previous.organization_environment_uid !== next.organization_environment_uid || JSON.stringify(previous.modules) !== JSON.stringify(next.modules))) {
      startupAbortRef.current?.abort(); clearModuleData(); setModuleGeneration(value => value + 1);
    }
    erpSnapshotRef.current = next; setErp(next);
  }, [clearModuleData]);
  const refreshErp = useCallback(async () => {
    const refreshGeneration = ++erpRefreshRef.current;
    try {
      const next = await erpApi.bootstrap();
      if (erpApiRef.current !== erpApi || refreshGeneration !== erpRefreshRef.current) return;
      applyErpSnapshot(next);
    } catch (cause) {
      if (erpApiRef.current === erpApi && refreshGeneration === erpRefreshRef.current) { startupAbortRef.current?.abort(); clearModuleData(); erpSnapshotRef.current = null; setErp(null); setApplicationReady(false); setError(cause instanceof Error ? cause.message : "ERP settings are unavailable."); }
      throw cause;
    }
  }, [applyErpSnapshot, clearModuleData, erpApi]);
  const applyModulePolicy = useCallback((policy: ModuleSettings) => {
    const current = erpSnapshotRef.current;
    if (erpApiRef.current !== erpApi || !current || policy.policy_version < current.policy_version) return;
    ++erpRefreshRef.current;
    applyErpSnapshot({ ...current, modules: policy.modules, policy_version: policy.policy_version });
  }, [applyErpSnapshot, erpApi]);

  const blockSession = (message: string) => {
    blockedRef.current = true;
    startupAbortRef.current?.abort();
    erpSnapshotRef.current = null; setErp(null);
    setReady(null); setDirectory(null); setCatalog(null); setSales(null); setFinance(null); setProjects(null); setPeople(null); setCollaboration(null); setMarketing(null); setInventory(null); setPurchasing(null); setManufacturing(null); setCommerce(null); setReporting(null); setApplicationReady(false);
    setGate("transport");
    setError(message);
  };

  useEffect(() => {
    if (localDevelopment) {
      applyThemePresetToRoot(document.documentElement, { theme: quartzLightTheme });
      setGate("transport");
      return;
    }
    const trustedOrigin = !!parentOrigin && URL.canParse(parentOrigin) && (/^https:\/\/[^/]+$/.test(parentOrigin) || (allowLoopbackParent && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(parentOrigin)));
    if (!trustedOrigin || window.parent === window) {
      setError("Open Main Sequence ERP from Command Center.");
      return;
    }
    const expectedParentOrigin = new URL(parentOrigin!).origin;
    const actualParentOrigin = window.location.ancestorOrigins?.item(0);
    if (actualParentOrigin && actualParentOrigin !== expectedParentOrigin) {
      setError(`This ERP release expects Command Center at ${expectedParentOrigin}. Ask an administrator to rebuild the release for ${actualParentOrigin}.`);
      return;
    }
    let hostSessionTimer: number | undefined;
    const client = createStaticSiteIframeClient({
      channel, hostOrigin: expectedParentOrigin, parentWindow: window.parent,
      credentialRequestTimeoutMs: hostedBridgeReplyTimeoutMs,
      webSocketTicketRequestTimeoutMs: hostedBridgeReplyTimeoutMs,
      onContext: next => {
        window.clearTimeout(hostSessionTimer);
        theme(next);
        applyCrmLocale(next.locale);
        if (principalRef.current !== next.userUid) {
          principalRef.current = next.userUid;
          blockedRef.current = false;
          startupAbortRef.current?.abort();
          erpSnapshotRef.current = null; setErp(null);
          setReady(null); setDirectory(null); setCatalog(null); setSales(null); setFinance(null); setProjects(null); setPeople(null); setCollaboration(null); setMarketing(null); setInventory(null); setPurchasing(null); setManufacturing(null); setCommerce(null); setReporting(null); setApplicationReady(false);
          setEpoch(value => value + 1);
        }
        setContext(next);
      },
      onFastApiStateChange: state => {
        if (state.resourceReleaseUid !== erpReleaseUid) return;
        setConnectionRetry(state.retryDelayMs === undefined ? null
          : state.status === "runtime-starting" ? "The ERP API is starting. Retrying automatically."
          : state.status === "transient" ? "The ERP API connection was interrupted. Retrying automatically."
          : null);
        // Route-level authorization and lookup errors belong to the requesting page.
        const credentialDenied = state.status === "forbidden" && state.responseStatus === undefined;
        if (credentialDenied || ["authentication-failed", "unavailable", "unsupported", "invalid"].includes(state.status)) {
          blockSession(`FastAPI transport is ${state.status.replaceAll("-", " ")}.`);
        }
      },
      onProtocolError: message => {
        // Log only the SDK's diagnostic, never the message payload or credential.
        console.warn("ERP iframe protocol diagnostic:", message);
        if (isUnmatchedIframeReply(message)) return;
        blockSession(`Command Center iframe error: ${message}`);
      },
    });
    iframeRef.current = client;
    const onMessage = (event: MessageEvent) => client.handleMessage(event);
    const disconnect = () => {
      window.clearTimeout(hostSessionTimer);
      window.removeEventListener("message", onMessage);
      if (iframeRef.current === client) {
        client.dispose();
        iframeRef.current = null;
      }
    };
    window.addEventListener("message", onMessage);
    hostSessionTimer = window.setTimeout(() => {
      disconnect();
      setError(`Command Center did not establish a session within ${hostSessionTimeoutMs / 1000} seconds. Use Retry to try again.`);
    }, hostSessionTimeoutMs);
    client.announceReady();
    return disconnect;
  }, [hostAttempt]);

  useEffect(() => {
    if (!localDevelopment && (!context || !iframeRef.current)) return;
    const controller = new AbortController();
    setErp(null); setGate("transport"); setError(null); setConnectionRetry(null);
    void erpApi.bootstrap(controller.signal).then(next => {
      if (controller.signal.aborted || blockedRef.current) return;
      erpSnapshotRef.current = next; setErp(next); setGate("readiness");
    }).catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "ERP settings are unavailable."); });
    return () => controller.abort();
  }, [erpApi, context?.userUid, attempt]);

  useEffect(() => {
    if (!erpReady) return;
    const refresh = () => { void refreshErp().catch(() => undefined); };
    window.addEventListener("focus", refresh);
    window.addEventListener("erp:module-policy-changed", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("erp:module-policy-changed", refresh); };
  }, [erpReady, refreshErp]);

  useEffect(() => {
    if (!erpReady) return;
    if (path === "/" && !visibleModule(erp, "crm")) { navigate(partyDirectories.people.path); return; }
    if (inErpSettings || inAssistant || routeAccess !== "allowed") { setGate("ready"); setApplicationReady(true); }
  }, [erpReady, path, routeAccess, inErpSettings, inAssistant]);

  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed" || inErpSettings || inAssistant) return;
    if (path === "/" && !visibleModule(erp, "crm")) return;
    if (inDirectory || inCatalog || inSales || inFinance || inProjects || inPeople || inCollaboration || inMarketing || inInventory || inPurchasing || inManufacturing || inCommerce || inReporting) return;
    if (!localDevelopment && (!context || !iframeRef.current)) return;
    const controller = new AbortController();
    startupAbortRef.current = controller;
    const api = localDevelopment
      ? CrmApi.localDevelopment(() => blockSession("The CRM API session is unavailable. Check your sign-in and retry."))
      : CrmApi.delegated(iframeRef.current!, erpReleaseUid!);
    setReady(null); setGate("transport"); setError(null);
    const run = async () => {
      // VS Code starts Vite and FastAPI concurrently. Give the local API time to
      // bind its port and finish startup instead of making the first proxy race
      // a terminal application error.
      const maxAttempts = localDevelopment ? 8 : 5;
      for (let index = 0; index < maxAttempts; index++) {
        try {
          setGate("readiness");
          const bootstrapSignal = localDevelopment
            ? AbortSignal.any([controller.signal, AbortSignal.timeout(bootstrapTimeoutMs)])
            : controller.signal;
          const bootstrap = await api.request<Bootstrap>({ path: `${API_ROOT}/bootstrap/`, signal: bootstrapSignal });
          if (bootstrap.readiness.status !== "ready") {
            const detail = crmErrorDetail(bootstrap, 503, "CRM dependencies are not ready.");
            throw new CrmApiError(detail.message, 503, detail.code);
          }
          if (!bootstrap.capabilities.includes("crm.read")) throw new Error("The CRM bootstrap response does not permit access.");
          if (controller.signal.aborted || blockedRef.current) return;
          setGate("ready"); setReady({ api, bootstrap }); setApplicationReady(true);
          return;
        } catch (cause) {
          if (controller.signal.aborted || blockedRef.current) return;
          if (localDevelopment && cause instanceof DOMException && cause.name === "TimeoutError") {
            setError(`GET /api/crm/v1/bootstrap/ did not complete within ${bootstrapTimeoutMs / 1000} seconds. No complete backend response was received. Check the API terminal for the underlying error, then use Retry.`);
            return;
          }
          const transient = cause instanceof CrmApiError
            ? (localDevelopment ? [502, 504].includes(cause.status) : [502, 503, 504].includes(cause.status))
            : localDevelopment && cause instanceof TypeError;
          if (transient) setGate("readiness");
          if (!transient || index === maxAttempts - 1) {
            setError(cause instanceof CrmApiError
              ? `GET /api/crm/v1/bootstrap/ returned HTTP ${cause.status}${cause.code ? ` (${cause.code})` : ""}: ${cause.message}`
              : cause instanceof Error ? cause.message : "CRM startup failed.");
            return;
          }
          setGate("readiness");
          await new Promise<void>(resolve => { const timeout = window.setTimeout(resolve, Math.min(1000 * 2 ** index, 8000)); controller.signal.addEventListener("abort", () => { window.clearTimeout(timeout); resolve(); }, { once: true }); });
        }
      }
    };
    void run();
    return () => {
      controller.abort();
      if (startupAbortRef.current === controller) startupAbortRef.current = null;
    };
  }, [context?.userUid, epoch, moduleGeneration, attempt, inDirectory, inCatalog, inSales, inFinance, inProjects, inPeople, inCollaboration, inMarketing, inInventory, inPurchasing, inManufacturing, inCommerce, inReporting, erpReady, routeAccess, inErpSettings, inAssistant]);

  useEffect(() => {
    if (!erpReady) return;
    if (!inDirectory) return;
    if (!localDevelopment && (!context || !iframeRef.current)) return;
    const controller = new AbortController();
    startupAbortRef.current = controller;
    setDirectory(null); setGate("transport"); setError(null); blockedRef.current = false;
    const api = new BaseApi(erpTransport);
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]);
    void (async () => {
      try {
        setGate("readiness");
        await api.request({ path: `${BASE_ROOT}/ready/`, signal });
        const catalog = await api.request<{ resources: ResourceInfo[] }>({ path: `${BASE_ROOT}/catalog/`, signal });
        if (!controller.signal.aborted && !blockedRef.current) {
          setDirectory({ api, resources: catalog.resources, crmApi: moduleAccess(erp, "crm") === "allowed" ? api : undefined }); setGate("ready"); setApplicationReady(true);
        }
      } catch (cause) {
        if (!controller.signal.aborted && !blockedRef.current) setError(cause instanceof Error ? cause.message : "Business Directory is unavailable.");
      }
    })();
    return () => { controller.abort(); if (startupAbortRef.current === controller) startupAbortRef.current = null; };
  }, [context?.userUid, epoch, moduleGeneration, attempt, inDirectory, erpReady, erpTransport]);

  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inCatalog) return;
    if (!localDevelopment && (!context || !iframeRef.current)) return;
    setCatalog(null); setGate("transport"); setError(null);
    if (!catalogIncluded) { setError("Catalog has not been connected to this site."); return; }
    const controller = new AbortController(); startupAbortRef.current = controller; blockedRef.current = false;
    const api = new CatalogApi(erpTransport);
    void (async () => {
      try {
        setGate("readiness");
        await api.request({ path: `${CATALOG_ROOT}/ready/`, signal: controller.signal });
        const metadata = await api.request<{ resources: CatalogResourceInfo[] }>({ path: `${CATALOG_ROOT}/resources/`, signal: controller.signal });
        if (!controller.signal.aborted && !blockedRef.current) {
          setCatalog({ api, resources: metadata.resources }); setGate("ready"); setApplicationReady(true);
        }
      } catch (cause) { if (!controller.signal.aborted && !blockedRef.current) setError(cause instanceof Error ? cause.message : "Catalog is unavailable."); }
    })();
    return () => { controller.abort(); if (startupAbortRef.current === controller) startupAbortRef.current = null; };
  }, [context?.userUid, epoch, moduleGeneration, attempt, inCatalog, erpReady, routeAccess, erpTransport]);

  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inSales || !localDevelopment && (!context || !iframeRef.current)) return;
    setSales(null);setGate("transport");setError(null);
    if(!salesIncluded){setError("Sales has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new SalesApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[]}>({path:`${SALES_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){setSales({api,capabilities:metadata.capabilities});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"Sales is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inSales, erpReady, routeAccess, erpTransport]);

  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inFinance || !localDevelopment && (!context || !iframeRef.current)) return;
    setFinance(null);setGate("transport");setError(null);
    if(!financeIncluded){setError("Finance has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    setGate("readiness");
    void new FinanceApi(erpTransport).request<{ capabilities: string[]; sales_enabled: boolean; contracts?: string[]; accounting_session?: string }>({
      path: `${FINANCE_ROOT}/ready/`, signal: controller.signal,
    }).then(metadata => {
      if (controller.signal.aborted || blockedRef.current) return;
      const api = new FinanceApi(erpTransport, Array.isArray(metadata.contracts) ? metadata.contracts : [],
        metadata.capabilities.includes("finance.read") ? metadata.accounting_session : undefined);
      setFinance({ api, capabilities: metadata.capabilities, salesEnabled: metadata.sales_enabled });
      setGate("ready");
      setApplicationReady(true);
    }).catch(cause => {
      if (!controller.signal.aborted && !blockedRef.current) setError(cause instanceof Error ? cause.message : "Finance is unavailable.");
    });
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inFinance, erpReady, routeAccess, erpTransport]);

  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inProjects || !localDevelopment && (!context || !iframeRef.current)) return;
    setProjects(null);setGate("transport");setError(null);
    if(!projectsIncluded){setError("Projects and services has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new ProjectsApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[];sales_enabled:boolean;finance_enabled:boolean}>({path:`${PROJECTS_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){setProjects({api,capabilities:metadata.capabilities,salesEnabled:metadata.sales_enabled,financeEnabled:metadata.finance_enabled});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"Projects and services is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inProjects, erpReady, routeAccess, erpTransport]);

  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inPeople || !localDevelopment && (!context || !iframeRef.current)) return;
    setPeople(null);setGate("transport");setError(null);
    if(!peopleIncluded){setError("People has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new PeopleApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[];projects_enabled:boolean;actor_uid:string;contracts?:string[]}>({path:`${PEOPLE_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){api.contracts=metadata.contracts??[];setPeople({api,capabilities:metadata.capabilities,projectsEnabled:metadata.projects_enabled,actorUid:metadata.actor_uid});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"People is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inPeople, erpReady, routeAccess, erpTransport]);
  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inCollaboration || !localDevelopment && (!context || !iframeRef.current)) return;
    setCollaboration(null);setGate("transport");setError(null);
    if(!collaborationIncluded){setError("Collaboration has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new CollaborationApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[];projects_enabled:boolean}>({path:`${COLLABORATION_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){setCollaboration({api,capabilities:metadata.capabilities,projectsEnabled:metadata.projects_enabled});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"Collaboration is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inCollaboration, erpReady, routeAccess, erpTransport]);
  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inMarketing || !localDevelopment && (!context || !iframeRef.current)) return;
    setMarketing(null);setGate("transport");setError(null);
    if(!marketingIncluded){setError("Marketing has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new MarketingApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[];crm_enabled:boolean;capture_available:boolean}>({path:`${MARKETING_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){setMarketing({api,capabilities:metadata.capabilities,crmEnabled:metadata.crm_enabled,captureAvailable:metadata.capture_available});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"Marketing is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inMarketing, erpReady, routeAccess, erpTransport]);
  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inInventory || !localDevelopment && (!context || !iframeRef.current)) return;
    setInventory(null);setGate("transport");setError(null);
    if(!inventoryIncluded){setError("Inventory has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new InventoryApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[];sales_enabled:boolean;finance_enabled:boolean}>({path:`${INVENTORY_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){setInventory({api,capabilities:metadata.capabilities,salesEnabled:metadata.sales_enabled,financeEnabled:metadata.finance_enabled});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"Inventory is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inInventory, erpReady, routeAccess, erpTransport]);
  // An Inventory deep link can open before the user visits Finance.
  const checkInventoryAccounting = inInventory && erpReady && routeAccess === "allowed" &&
    inventory?.financeEnabled && financeIncluded && moduleAccess(erp, "finance") === "allowed";
  useEffect(() => {
    setInventoryAccounting(undefined);
    if (!checkInventoryAccounting || !inventory) return;
    const controller = new AbortController();
    void new FinanceApi(erpTransport).request<{ capabilities: string[]; contracts?: string[]; accounting_session?: string }>({
      path: `${FINANCE_ROOT}/ready/`, signal: controller.signal,
    }).then(metadata => {
      if (controller.signal.aborted || blockedRef.current || !metadata.capabilities.includes("finance.read")) return;
      if (new FinanceApi(erpTransport, metadata.contracts, metadata.accounting_session).accounting) {
        setInventoryAccounting(inventory.api);
      }
    }).catch(() => { /* An optional Finance outage must leave stock movements readable. */ });
    return () => controller.abort();
  }, [inventory, checkInventoryAccounting, erpTransport]);
  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inPurchasing || !localDevelopment && (!context || !iframeRef.current)) return;
    setPurchasing(null);setGate("transport");setError(null);
    if(!purchasingIncluded){setError("Purchasing has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new PurchasingApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[];inventory_enabled:boolean;finance_enabled:boolean}>({path:`${PURCHASING_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){setPurchasing({api,capabilities:metadata.capabilities,inventoryEnabled:metadata.inventory_enabled,financeEnabled:metadata.finance_enabled});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"Purchasing is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inPurchasing, erpReady, routeAccess, erpTransport]);
  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inManufacturing || !localDevelopment && (!context || !iframeRef.current)) return;
    setManufacturing(null);setGate("transport");setError(null);
    if(!manufacturingIncluded){setError("Manufacturing has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new ManufacturingApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[];finance_enabled:boolean}>({path:`${MANUFACTURING_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){setManufacturing({api,capabilities:metadata.capabilities,financeEnabled:metadata.finance_enabled});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"Manufacturing is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inManufacturing, erpReady, routeAccess, erpTransport]);
  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inCommerce || !localDevelopment && (!context || !iframeRef.current)) return;
    setCommerce(null);setGate("transport");setError(null);
    if(!commerceIncluded){setError("Website and commerce has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new CommerceApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[];finance_enabled:boolean}>({path:`${COMMERCE_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){setCommerce({api,capabilities:metadata.capabilities,financeEnabled:metadata.finance_enabled});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"Website and commerce is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inCommerce, erpReady, routeAccess, erpTransport]);
  useEffect(() => {
    if (!erpReady || routeAccess !== "allowed") return;
    if (!inReporting || !localDevelopment && (!context || !iframeRef.current)) return;
    setReporting(null);setGate("transport");setError(null);
    if(!reportingIncluded){setError("Reporting and automation has not been connected to this site.");return;}
    const controller=new AbortController();startupAbortRef.current=controller;blockedRef.current=false;
    const api=new ReportingApi(erpTransport);
    void(async()=>{try{setGate("readiness");const metadata=await api.request<{capabilities:string[]}>({path:`${REPORTING_ROOT}/ready/`,signal:controller.signal});if(!controller.signal.aborted&&!blockedRef.current){setReporting({api,capabilities:metadata.capabilities});setGate("ready");setApplicationReady(true);}}catch(cause){if(!controller.signal.aborted&&!blockedRef.current)setError(cause instanceof Error?cause.message:"Reporting and automation is unavailable.");}})();
    return()=>{controller.abort();if(startupAbortRef.current===controller)startupAbortRef.current=null;};
  },[context?.userUid,epoch,moduleGeneration,attempt,inReporting, erpReady, routeAccess, erpTransport]);

  useEffect(() => {
    if (ready && path.startsWith("/solution-selling") && !ready.bootstrap.modules?.solution_selling) navigate("/contacts");
  }, [ready, path]);
  useEffect(() => {
    setOpenApplicationId(activeNavigationId);
  }, [path, activeNavigationId]);
  const hostReady = localDevelopment || !!context;
  const stages: ProgressStageDefinition[] = [
    { id: "host", label: "Prepare session", status: !hostReady ? (error && gate === "host" ? "error" : "active") : "complete" },
    { id: "transport", label: "Connect", status: !hostReady ? "pending" : gate === "transport" ? (error ? "error" : "active") : "complete" },
    { id: "readiness", label: erpReady ? `Load ${moduleName}` : "Load ERP settings", status: gate === "readiness" ? (error ? "error" : "active") : gate === "ready" ? "complete" : "pending" },
  ];

  const startupRetryMessage = !erpReady ? connectionRetry : null;
  const status = <ApplicationStatusScreen variant={applicationReady ? "contained" : "viewport"} state={error ? "error" : startupRetryMessage ? "retrying" : "loading"} title={error ? `${erpReady ? moduleName : "ERP"} is unavailable` : applicationReady ? `Loading ${moduleName}` : "Opening ERP"} message={error ?? startupRetryMessage ?? (applicationReady ? "Loading page data." : "Establishing the application session.")} stages={applicationReady ? undefined : stages} action={error ? { label: "Retry", onSelect: () => {
    if (!hostReady) {
      setError(null);
      setHostAttempt(value => value + 1);
      return;
    }
    blockedRef.current = false;
    iframeRef.current?.clearFastApiCredentials();
    setError(null);
    setAttempt(value => value + 1);
    iframeRef.current?.announceReady();
  } } : undefined} />;
  const viewerUid = erp?.current_user?.uid ?? context?.userUid;
  const helpLinks = viewerUid ? [tutorialsApplication, documentationApplication] : [documentationApplication];
  const shell = (applications: NavigationApplicationDefinition[], activeDestinationId: string, page: ReactNode) => <>
    {viewerUid && <TutorialLayer tours={tours} path={path} ready={gate === "ready" && !error} userUid={viewerUid} navigate={navigate} />}
    {applications.length === 1 ? <ApplicationNavigationPanelShell
    application={{ ...applications[0], subApplications: [...applications[0].subApplications, { id: "erp.help", label: "Help", destinations: helpLinks }] }} activeDestinationId={activeDestinationId} ariaLabel="ERP navigation"
    className="erp-navigation" menuOpen={menuOpen} onMenuOpenChange={setMenuOpen} presentation="auto"
    onNavigate={intent => { const href = helpLinks.find(item => item.id === intent.destinationId)?.href ?? destinationHref(applications, intent.destinationId); if (href) navigate(href); }}
  >{page}</ApplicationNavigationPanelShell> : <ApplicationNavigationShell
    activeApplicationId={applications.some(item => item.id === activeNavigationId) ? activeNavigationId : "administration"}
    activeDestinationId={activeDestinationId} applications={applications} footerApplications={helpLinks}
    ariaLabel="ERP navigation" className="erp-navigation" label="ERP" collapsed={railCollapsed}
    menuOpen={menuOpen} onCollapsedChange={setRailCollapsed} onMenuOpenChange={setMenuOpen}
    onNavigate={intent => { const href = destinationHref(applications, intent.destinationId); if (href) navigate(href); }}
    onOpenApplicationChange={id => {
      const help = helpLinks.find(item => item.id === id);
      if (help?.href) { setMenuOpen(false); navigate(help.href); }
      else setOpenApplicationId(id);
    }} openApplicationId={applications.some(item => item.id === openApplicationId) ? openApplicationId : "administration"}
    overlayTrigger="floating" presentation="auto"
  >{page}</ApplicationNavigationShell>}
  </>;
  const resolvedAssistant = erp?.current_user ? assistantConfiguration(erp) : null;
  const assistantConfig = resolvedAssistant?.mode === "local" && !localDevelopment ? null : resolvedAssistant;
  const crmApplication = buildCrmApplication(ready?.bootstrap.capabilities ?? []);
  const solutionSellingEnabled = ready?.bootstrap.modules?.solution_selling === true;
  const outreachSequencesEnabled = ready?.bootstrap.modules?.outreach_sequences === true;
  const application = { ...crmApplication, subApplications: [...crmApplication.subApplications,
    ...(solutionSellingEnabled ? buildSolutionSellingApplication().subApplications : []),
    ...(outreachSequencesEnabled ? buildOutreachSequencesApplication().subApplications : []),
  ] };
  const accountingEnabled = !!finance?.api.accounting && finance.capabilities.includes("finance.read")
    && moduleAccess(erp, "finance") === "allowed";
  const applications = [
    ...(visibleModule(erp, "crm") ? [application] : []),
    buildDirectoryApplication(),
    ...(catalogIncluded && visibleModule(erp, "catalog") ? [buildCatalogApplication()] : []),
    ...(salesIncluded && visibleModule(erp, "sales") ? [buildSalesApplication()] : []),
    ...(financeIncluded && visibleModule(erp, "finance") ? [buildFinanceApplication(accountingEnabled)] : []),
    ...(projectsIncluded && visibleModule(erp, "projects") ? [buildProjectsApplication()] : []),
    ...(peopleIncluded && visibleModule(erp, "people") ? [buildPeopleApplication()] : []),
    ...(collaborationIncluded && visibleModule(erp, "collaboration") ? [buildCollaborationApplication()] : []),
    ...(marketingIncluded && visibleModule(erp, "marketing") ? [buildMarketingApplication()] : []),
    ...(inventoryIncluded && visibleModule(erp, "inventory") ? [buildInventoryApplication()] : []),
    ...(purchasingIncluded && visibleModule(erp, "purchasing") ? [buildPurchasingApplication()] : []),
    ...(manufacturingIncluded && visibleModule(erp, "manufacturing") ? [buildManufacturingApplication()] : []),
    ...(commerceIncluded && visibleModule(erp, "commerce") ? [buildCommerceApplication()] : []),
    ...(reportingIncluded && visibleModule(erp, "reporting") ? [buildReportingApplication()] : []),
    buildAdministrationApplication(erp?.can_manage),
  ];
  const tours = useErpTours(applications, JSON.stringify([epoch, erp?.organization_environment_uid, viewerUid]));
  const visibleDestinationIds = new Set(application.subApplications
    .flatMap(section => section.destinations.map(destination => destination.id)));
  const { activeDestinationId, routeParts, problem: routeProblem } = resolveApplicationRoute(path, visibleDestinationIds, solutionSellingEnabled, outreachSequencesEnabled);
  const directoryKey = path.split("/")[2];
  const directoryResource = partyDirectoryForRoute(directoryKey)?.key ??
    directory?.resources.find(item => item.key === directoryKey && item.key !== "parties")?.key ?? partyDirectories.people.key;
  const catalogResource = catalog?.resources.find(item => item.key === path.split("/")[2])?.key ?? "items";
  const selectedDestination = inBankReconciliation ? "finance.bank-reconciliation" :
    inReporting ? `reporting.${["runs","schedules"].includes(path.split("/")[2]) ? path.split("/")[2] : "definitions"}` : inCommerce ? `commerce.${["offers","grants","checkouts"].includes(path.split("/")[2]) ? path.split("/")[2] : "sites"}` : inManufacturing ? `manufacturing.${path.split("/")[2] === "orders" ? "orders" : "boms"}` : inPurchasing ? "purchasing.orders" : inInventory ? `inventory.${["balances","stock-items","locations"].includes(path.split("/")[2])?path.split("/")[2]:"movements"}` : inMarketing ? `marketing.${path.split("/")[2] === "subscribers" ? "subscribers" : "mailings"}` : inCollaboration ? `collaboration.${path.split("/")[2] === "projects" ? "projects" : "shared"}` : inPeople ? `people.${["departments","absences"].includes(path.split("/")[2]) ? path.split("/")[2] : "employees"}` : inProjects ? `projects.${path.split("/")[2] === "tasks" ? "tasks" : "projects"}` : inFinance ? financeDestinationId(path, accountingEnabled) : inSales ? "sales.orders" : inCatalog ? `catalog.${catalogResource}` : inDirectory ? `directory.${directoryResource}` : activeDestinationId;
  if (!erpReady || !applicationReady) return status;
  const renderPage = (destination: string, page: ReactNode) => {
    const renderShell = (content: ReactNode) => shell(applications, destination, content);
    const viewer = erp?.current_user;
    if (!assistantConfig || !viewer) return renderShell(page);

    return <Suspense fallback={renderShell(inAssistant ? <ApplicationPage><p role="status">Preparing assistant…</p></ApplicationPage> : page)}>
      <AssistantExperience
        key={JSON.stringify([viewer.uid, erp.organization_environment_uid, assistantConfig])}
        viewer={viewer}
        config={assistantConfig}
        hostUserUid={context?.userUid ?? null}
        iframeClient={iframeRef.current}
        localDevelopment={localDevelopment}
        location={location}
        path={path}
        navigate={navigate}
        normalContent={page}
        renderShell={renderShell}
      />
    </Suspense>;
  };

  if (inTutorials) return renderPage(tutorialsDestination.id, viewerUid ? <TutorialsPage tours={tours} /> :
    <ApplicationStatusScreen variant="contained" state="error" title="Tutorials unavailable"
      message="Open ERP with your account to start a tour." action={{ label: "Documentation", onSelect: () => navigate(documentationDestination.href) }} />);
  if (inAssistant) return renderPage(selectedDestination, <ApplicationStatusScreen
    variant="contained" state="error" title="ERP assistant unavailable"
    message="The assistant is unavailable for this session."
    action={{ label: "Open Business Directory", onSelect: () => navigate(partyDirectories.people.path) }}
  />);
  if (inUserPreferences && erp) return renderPage("erp.user-preferences", <UserPreferencesPage
    key={`${epoch}:${erp.organization_environment_uid}:${erp.current_user?.uid ?? "local"}`}
    api={erpApi} baseApi={baseApi} bootstrap={erp} refresh={refreshErp}
  />);
  if (inModuleSettings && erp) return renderPage("erp.modules", <ModuleSettingsPage api={erpApi} bootstrap={erp} onPolicyChange={applyModulePolicy} />);
  if (connectorAgentPath && erp) {
    const { discovery, retry } = connectorCatalog;
    const connectorKey = connectorRoute![1];
    const returnPath = `/connectors/${connectorKey}`;
    const viewer = erp.current_user;
    const connector = discovery.status === "ready" ? discovery.settings.connectors.find(item => item.key === connectorKey) : undefined;
    const renderShell = (content: ReactNode) => shell(applications, "erp.connectors", content);
    const unavailable = <ApplicationStatusScreen variant="contained" state="error" title="Connector agent unavailable"
      message={discovery.status === "error" ? discovery.message : "The agent is unavailable for your current access."}
      action={discovery.status === "error" ? { label: "Retry", onSelect: retry } : { label: "Back to connector", onSelect: () => navigate(returnPath) }} />;
    const loading = <ApplicationStatusScreen variant="contained" state="loading" title="Loading connector agent" />;
    if (discovery.status === "loading") return renderShell(loading);
    if (connector?.enabled !== true || !connector.agent || !viewer) return renderShell(unavailable);
    return <Suspense fallback={renderShell(loading)}>
      <AssistantExperience
        key={JSON.stringify([viewer.uid, erp.organization_environment_uid, connector.agent.uid])}
        viewer={viewer}
        config={{ mode: "platform", agentUid: connector.agent.uid, environmentUid: erp.organization_environment_uid, displayName: connectorTitle(connectorKey) }}
        route={{ basePath: connectorAgentPath, returnPath, handleUniqueId: `erp_connector_${connectorKey.replaceAll("-", "_")}` }}
        hostUserUid={context?.userUid ?? null}
        iframeClient={iframeRef.current}
        localDevelopment={localDevelopment}
        location={location}
        path={path}
        navigate={navigate}
        normalContent={unavailable}
        renderShell={renderShell}
      />
    </Suspense>;
  }
  if (inConnectors && erp) return renderPage("erp.connectors", <ErpConnectorsPage key={epoch} host={iframeRef.current} api={erpApi} catalog={connectorCatalog} refresh={refreshErp} environmentUid={erp.organization_environment_uid}
    context={{ themeId: context?.themeId ?? quartzLightTheme.id, themeMode: context?.themeMode ?? "light",
      locale: context?.locale ?? document.documentElement.lang, userUid: context?.userUid ?? erp.current_user?.uid ?? null }} connectorKey={connectorRoute[1]} navigate={navigate} />);
  if (routeAccess !== "allowed") return renderPage(selectedDestination, <ApplicationStatusScreen variant="contained" state="error" title={routeAccess === "disabled" ? `${moduleName} is inactive` : `${moduleName} is unavailable`} message={routeAccess === "disabled" ? "An administrator has deactivated this module for the environment." : routeAccess === "denied" ? "You do not have permission to access this module." : "This module has not been approved and provisioned for this environment."} action={{ label: "Open Business Directory", onSelect: () => navigate(partyDirectories.people.path) }} />);
  if (inReporting ? !reporting : inCommerce ? !commerce : inManufacturing ? !manufacturing : inPurchasing ? !purchasing : inInventory ? !inventory : inMarketing ? !marketing : inCollaboration ? !collaboration : inPeople ? !people : inProjects ? !projects : inFinance ? !finance : inSales ? !sales : inCatalog ? !catalog : inDirectory ? !directory : !ready) return renderPage(selectedDestination, <ApplicationPage maxWidth="wide">{status}</ApplicationPage>);
  if (inReporting && reporting) return renderPage(selectedDestination, <ReportingWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={reporting.api} capabilities={reporting.capabilities} path={path} navigate={navigate} />);
  if (inCommerce && commerce) return renderPage(selectedDestination, <CommerceWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={commerce.api} capabilities={commerce.capabilities} financeEnabled={commerce.financeEnabled && moduleAccess(erp, "finance") === "allowed"} path={path} navigate={navigate} />);
  if (inManufacturing && manufacturing) return renderPage(selectedDestination, <ManufacturingWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={manufacturing.api} capabilities={manufacturing.capabilities} financeEnabled={manufacturing.financeEnabled && moduleAccess(erp, "finance") === "allowed"} path={path} navigate={navigate} />);
  if (inPurchasing && purchasing) return renderPage(selectedDestination, <PurchasingWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={purchasing.api} capabilities={purchasing.capabilities} inventoryEnabled={purchasing.inventoryEnabled && moduleAccess(erp, "inventory") === "allowed"} financeEnabled={purchasing.financeEnabled && moduleAccess(erp, "finance") === "allowed"} path={path} navigate={navigate} />);
  if (inInventory && inventory) return renderPage(selectedDestination, <InventoryWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={inventory.api} capabilities={inventory.capabilities} salesEnabled={inventory.salesEnabled && moduleAccess(erp, "sales") === "allowed"} accountingEnabled={!!checkInventoryAccounting && inventoryAccounting === inventory.api} financeEnabled={inventory.financeEnabled && moduleAccess(erp, "finance") === "allowed"} path={path} navigate={navigate} />);
  if (inMarketing && marketing) return renderPage(selectedDestination, <MarketingWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={marketing.api} capabilities={marketing.capabilities} crmEnabled={marketing.crmEnabled && moduleAccess(erp, "crm") === "allowed"} captureAvailable={marketing.captureAvailable} path={path} navigate={navigate} />);
  if (inCollaboration && collaboration) return renderPage(selectedDestination, <CollaborationWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={collaboration.api} capabilities={collaboration.capabilities} projectsEnabled={collaboration.projectsEnabled && moduleAccess(erp, "projects") === "allowed"} path={path} navigate={navigate} />);
  if (inPeople && people) return renderPage(selectedDestination, <PeopleWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={people.api} capabilities={people.capabilities} projectsEnabled={people.projectsEnabled && moduleAccess(erp, "projects") === "allowed"} actorUid={people.actorUid} path={path} navigate={navigate} />);
  if (inProjects && projects) return renderPage(selectedDestination, <ProjectsWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={projects.api} capabilities={projects.capabilities} salesEnabled={projects.salesEnabled && moduleAccess(erp, "sales") === "allowed"} financeEnabled={projects.financeEnabled && moduleAccess(erp, "finance") === "allowed"} path={path} navigate={navigate} />);
  if (inBankReconciliation && finance) return renderPage(selectedDestination, <BankReconciliation key={`${epoch}:${context?.userUid ?? "local"}:${location}`}
    movementUid={new URL(location, window.location.origin).searchParams.get("movement_uid")}
    api={finance.api} capabilities={finance.capabilities} readSubmitted={readBankSubmissions} />);
  if (inFinance && finance) return renderPage(selectedDestination, <FinanceWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={finance.api} capabilities={finance.capabilities} salesEnabled={finance.salesEnabled && moduleAccess(erp, "sales") === "allowed"} path={path} navigate={navigate} />);
  if (inSales && sales) return renderPage(selectedDestination, <SalesWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={sales.api} capabilities={sales.capabilities} path={path} navigate={navigate} />);
  if (inCatalog && catalog) return renderPage(selectedDestination,
    <CatalogWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={catalog.api} resources={catalog.resources} path={path} navigate={navigate} />);
  if (inDirectory && directory) return renderPage(selectedDestination,
    <DirectoryWorkspace key={`${epoch}:${context?.userUid ?? "local"}`} api={directory.api} crmApi={directory.crmApi} resources={directory.resources} path={path} navigate={navigate} />);
  if (!ready) return null;
  if (routeProblem) {
    const retired = routeProblem === "retired-outreach-route";
    return renderPage(activeDestinationId, <ApplicationStatusScreen variant="contained" state="error"
      title={retired ? "Page not found" : "Outreach Sequences is unavailable"}
      message={retired ? "This link has been retired. The feature is now called Outreach Sequences." : "Outreach Sequences is not enabled for this CRM connection."}
      action={outreachSequencesEnabled
        ? { label: "Open Outreach Sequences", onSelect: () => navigate(OUTREACH_SEQUENCES_PATH) }
        : { label: "Open Contacts", onSelect: () => navigate("/contacts") }} />);
  }
  const routeKey = `${epoch}:${ready.bootstrap.current_user.uid}:${routeParts.join(":")}`;
  const content = routeParts[0] === "solution-selling" && solutionSellingEnabled
    ? <SolutionSellingRoute api={ready.api} bootstrap={ready.bootstrap} parts={routeParts} navigate={navigate} key={routeKey} />
    : routeParts[0] === OUTREACH_SEQUENCES_SLUG && outreachSequencesEnabled
      ? <Suspense fallback={<main role="status">Loading Outreach Sequences…</main>}><OutreachSequencesRoute api={ready.api} bootstrap={ready.bootstrap} parts={routeParts} navigate={navigate} key={routeKey} /></Suspense>
    : routeParts[0] === "emails"
      ? <Suspense fallback={<main role="status">Loading Emails…</main>}><EmailsRoute api={ready.api} bootstrap={ready.bootstrap} parts={routeParts} navigate={navigate} key={routeKey} /></Suspense>
    : routeParts[0] === "prompts"
      ? <Suspense fallback={<main role="status">Loading Prompts…</main>}><PromptsRoute api={ready.api} bootstrap={ready.bootstrap} parts={routeParts} navigate={navigate} key={routeKey} /></Suspense>
    : routeParts[0] === "interactions"
      ? <InteractionRoute api={ready.api} bootstrap={ready.bootstrap} parts={routeParts} navigate={navigate} key={routeKey} />
      : routeParts[0] === "deals" && routeParts.length === 1
    ? <PipelinePage api={ready.api} bootstrap={ready.bootstrap} navigate={navigate} key={routeKey} />
    : routeParts[0] === "data-transfer"
      ? <TransferRoute api={ready.api} bootstrap={ready.bootstrap} parts={routeParts} navigate={navigate} key={routeKey} />
      : routeParts[0] === "settings"
        ? <SettingsPage api={ready.api} bootstrap={ready.bootstrap} navigate={navigate} key={routeKey} />
        : <ResourceRoute api={ready.api} bootstrap={ready.bootstrap} parts={routeParts.length ? routeParts : ["contacts"]} navigate={navigate} key={routeKey} />;

  return renderPage(activeDestinationId, <>
    <CurrentUserIndicator name={normalizeDisplayName(ready.bootstrap.current_user.display_name, ready.bootstrap.current_user.uid) ?? "Account name unavailable"} />
    {content}
  </>);
}
