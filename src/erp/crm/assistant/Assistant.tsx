import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ChatEngineProvider,
  ChatLauncher,
  ChatPageLayout,
  ChatRail,
  ChatThread,
  createChatBackendConnection,
  createLocalAgentSource,
  ModelProviderSettings,
  useChatEngine,
  type AgentSessionExplorerAgent,
  type ChatAuth,
  type ChatNotice,
  type ChatViewer,
} from "@dev-mainsequence/command-center-ai";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import type { StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import type { Bootstrap } from "../models";
import type {
  AssistantConfiguration,
  LocalAssistantConfiguration,
  PlatformAssistantConfiguration,
} from "./assistant-config";

type Navigate = (href: string) => void;

interface AssistantExperienceProps {
  bootstrap: Bootstrap;
  config: AssistantConfiguration;
  hostUserUid: string | null;
  iframeClient: StaticSiteIframeClient | null;
  localDevelopment: boolean;
  location: string;
  path: string;
  navigate: Navigate;
  renderShell: (content: ReactNode) => ReactNode;
  normalContent: ReactNode;
}

const copy = {
  emptyTitle: "Ask the CRM assistant",
  emptyDescription: "Discuss CRM work and verify important answers before acting on them.",
  composerPlaceholder: "Ask about your CRM work…",
  disclaimer: "The assistant can make mistakes. Verify important outputs before acting.",
};

// The rail docks beside the CRM from this width and floats over it below.
const DOCKED_RAIL_QUERY = "(min-width: 1400px)";

function currentLocation() {
  return window.location.pathname + window.location.search + window.location.hash;
}

function requestedSession(location: string): string | null {
  return new URL(location, window.location.origin).searchParams.get("session");
}

function useDockedRail() {
  const [docked, setDocked] = useState(() => window.matchMedia(DOCKED_RAIL_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(DOCKED_RAIL_QUERY);
    const update = () => setDocked(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return docked;
}

/** Where the assistant is on screen: the rail beside the CRM, or the expanded rail at `/assistant`. */
function useAssistantRoutes({ location, navigate, path }: Pick<AssistantExperienceProps, "location" | "navigate" | "path">) {
  const expanded = path === "/assistant" || path === "/assistant/providers";
  const providers = path === "/assistant/providers";
  const [railOpen, setRailOpen] = useState(false);
  const [returnLocation, setReturnLocation] = useState("/contacts");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(() => requestedSession(currentLocation()));

  useEffect(() => {
    if (expanded) setRailOpen(false);
    else setReturnLocation(location);
    if (path === "/assistant") setSelectedSessionId(requestedSession(location));
  }, [expanded, location, path]);

  return {
    expanded,
    providers,
    railOpen,
    returnLocation,
    selectedSessionId,
    setSelectedSessionId,
    openRail: () => {
      if (expanded) navigate(returnLocation);
      setRailOpen(true);
    },
    closeRail: () => setRailOpen(false),
    expand: (sessionId: string | null) => {
      if (!expanded) setReturnLocation(currentLocation());
      setSelectedSessionId(sessionId);
      setRailOpen(false);
      navigate(sessionId ? `/assistant?session=${encodeURIComponent(sessionId)}` : "/assistant");
    },
    minimize: () => {
      navigate(returnLocation.startsWith("/assistant") ? "/contacts" : returnLocation);
      setRailOpen(true);
    },
    openSession: (sessionId: string) => {
      setSelectedSessionId(sessionId);
      navigate(`/assistant?session=${encodeURIComponent(sessionId)}`);
    },
    // The engine has selected the new session; the URL drops the old one.
    afterCreateSession: () => {
      setSelectedSessionId(null);
      navigate("/assistant");
    },
    openProviders: () => {
      if (!expanded) setReturnLocation(currentLocation());
      setRailOpen(false);
      navigate("/assistant/providers");
    },
  };
}

type AssistantRoutes = ReturnType<typeof useAssistantRoutes>;

function AssistantNotice({ notice }: { notice: ChatNotice | null }) {
  if (!notice) return null;
  return <div className="crm-assistant-notice" role="status"><strong>{notice.title}</strong>{notice.description && <span>{notice.description}</span>}</div>;
}

function useNotice() {
  const [notice, setNotice] = useState<ChatNotice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 7000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return [notice, setNotice] as const;
}

function AssistantUnavailable({ message, retry }: { message: string; retry: () => void }) {
  return <main className="crm-assistant-unavailable">
    <h1>Assistant unavailable</h1>
    <p>{message}</p>
    <Button onClick={retry}>Retry connection</Button>
  </main>;
}

export function AssistantExperience(props: AssistantExperienceProps) {
  if (props.config.mode === "local") {
    if (!props.localDevelopment) return props.renderShell(props.normalContent);
    return <LocalAssistantExperience {...props} config={props.config} />;
  }
  return <PlatformAssistantExperience {...props} config={props.config} />;
}

/**
 * The rail, the launcher, and the expanded rail, all Command Center AI's, over whichever engine is
 * mounted: the platform's Agent or the developer's local `ms-tau` Agent.
 */
function AssistantSurfaces({ agents, displayName, normalContent, notice, onOpenProviders, providersPage, renderShell, routes, viewer }: {
  agents?: AgentSessionExplorerAgent[];
  displayName: string;
  normalContent: ReactNode;
  notice: ChatNotice | null;
  /** Absent for a source without provider settings. */
  onOpenProviders?: () => void;
  providersPage?: ReactNode;
  renderShell: (content: ReactNode) => ReactNode;
  routes: AssistantRoutes;
  viewer: ChatViewer;
}) {
  const engine = useChatEngine();
  const docked = useDockedRail();
  const railShown = routes.railOpen && !routes.expanded;
  const page = routes.providers && providersPage
    ? providersPage
    : <div className="crm-assistant-page">
        <ChatPageLayout
          explorer={{ agents, onOpenSession: routes.openSession }}
          onCreateSession={routes.afterCreateSession}
          onMinimize={routes.minimize}
        >
          <ChatThread copy={copy} surface="page" viewer={viewer} onOpenModelProviderSettings={onOpenProviders} />
        </ChatPageLayout>
      </div>;

  return <>
    <div className={`crm-assistant-layout${railShown && docked ? " crm-assistant-layout--rail" : ""}`}>
      <div className="crm-assistant-layout__app">{renderShell(routes.expanded ? page : normalContent)}</div>
      {railShown && <ChatRail
        title={displayName}
        subtitle="CRM assistant"
        mode={docked ? "docked" : "overlay"}
        onExpand={() => routes.expand(engine.isDefaultSession ? null : engine.currentSessionId)}
        onClose={routes.closeRail}
      >
        <ChatThread copy={copy} surface="overlay" viewer={viewer} onOpenModelProviderSettings={onOpenProviders} />
      </ChatRail>}
    </div>
    {!routes.expanded && !routes.railOpen && <ChatLauncher label="Assistant" onClick={routes.openRail} />}
    <AssistantNotice notice={notice} />
  </>;
}

/**
 * Local development with the developer's own `ms-tau` Agent (Command Center AI ADR 099). The dev
 * server forwards `config.basePath` to it with the SDK's `localAgentProxy()`; there is no platform
 * session, and the Agent acts as the developer who started it.
 */
function LocalAssistantExperience(props: AssistantExperienceProps & { config: LocalAssistantConfiguration }) {
  const { bootstrap, config, location, navigate, normalContent, path, renderShell } = props;
  const routes = useAssistantRoutes({ location, navigate, path });
  const [notice, setNotice] = useNotice();
  const source = useMemo(() => createLocalAgentSource({
    baseUrl: config.basePath,
    displayName: config.displayName,
    userUid: bootstrap.current_user.uid,
  }), [bootstrap.current_user.uid, config.basePath, config.displayName]);

  // A local Agent has no provider settings: the runtime uses the developer's platform account.
  useEffect(() => { if (routes.providers) navigate("/assistant"); }, [navigate, routes.providers]);

  return <ChatEngineProvider
    source={source}
    isVisible={routes.expanded || routes.railOpen}
    notify={setNotice}
    onRequestVisible={routes.openRail}
    requestedSessionId={routes.selectedSessionId}
    viewContext={{ application: "crm", path: routes.expanded ? routes.returnLocation : path }}
  >
    <AssistantSurfaces
      displayName={config.displayName}
      normalContent={normalContent}
      notice={notice}
      renderShell={renderShell}
      routes={routes}
      viewer={{ uid: bootstrap.current_user.uid, name: bootstrap.current_user.display_name }}
    />
  </ChatEngineProvider>;
}

function PlatformAssistantExperience(props: AssistantExperienceProps & { config: PlatformAssistantConfiguration }) {
  const { bootstrap, config, hostUserUid, iframeClient, localDevelopment, location, path, navigate, normalContent, renderShell } = props;
  const routes = useAssistantRoutes({ location, navigate, path });
  const [notice, setNotice] = useNotice();
  const [identity, setIdentity] = useState<{ uid: string | null; error: string | null }>({ uid: null, error: null });
  const [identityAttempt, setIdentityAttempt] = useState(0);
  const auth = useMemo<ChatAuth>(() => ({ userUid: bootstrap.current_user.uid }), [bootstrap.current_user.uid]);
  const agents = useMemo<AgentSessionExplorerAgent[]>(() => [{ uid: config.agentUid, name: config.displayName }], [config.agentUid, config.displayName]);
  const connection = useMemo(() => createChatBackendConnection({
    // The sender uses only the URL path; no browser credential is included in this base URL.
    apiBaseUrl: window.location.origin,
    sendPlatformRequest: async request => {
      if (!localDevelopment) {
        if (!iframeClient) throw new Error("The Command Center platform connection is unavailable.");
        return iframeClient.sendPlatformRequest(request);
      }
      const { pathname, search } = new URL(request.url);
      const headers = new Headers();
      for (const name of ["accept", "content-type"]) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
      }
      return fetch(`/__mainsequence__${pathname}${search}`, {
        method: request.method,
        headers,
        body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.text(),
        signal: request.signal,
      });
    },
  }), [iframeClient, localDevelopment]);

  useEffect(() => {
    if (!localDevelopment) {
      setIdentity(hostUserUid === bootstrap.current_user.uid
        ? { uid: bootstrap.current_user.uid, error: null }
        : { uid: null, error: "The CRM and Command Center users do not match. Reopen the CRM from Command Center." });
      return;
    }
    const controller = new AbortController();
    setIdentity({ uid: null, error: null });
    void fetch("/__mainsequence__/api/v1/users/me/", { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error(response.status === 503
          ? "Configure the local platform proxy, then restart Vite."
          : `Platform sign-in is unavailable (${response.status}).`);
        const payload: unknown = await response.json();
        const uid = typeof payload === "object" && payload !== null && "uid" in payload ? (payload as { uid: unknown }).uid : null;
        if (uid !== bootstrap.current_user.uid) throw new Error("The local platform and CRM API are signed in as different users.");
        if (!controller.signal.aborted) setIdentity({ uid: String(uid), error: null });
      })
      .catch(error => {
        if (!controller.signal.aborted) setIdentity({ uid: null, error: error instanceof Error ? error.message : "Platform sign-in is unavailable." });
      });
    return () => controller.abort();
  }, [bootstrap.current_user.uid, hostUserUid, localDevelopment, identityAttempt]);

  const enabled = identity.uid === bootstrap.current_user.uid && !identity.error;

  if (!enabled) {
    const blocked = identity.error
      ? <AssistantUnavailable message={identity.error} retry={() => setIdentityAttempt(value => value + 1)} />
      : <main className="crm-assistant-unavailable" role="status">Connecting to the assistant…</main>;
    return <>
      {renderShell(routes.expanded ? blocked : normalContent)}
      <AssistantNotice notice={notice} />
    </>;
  }

  const providersPage = <main className="crm-assistant-providers">
    <header className="crm-assistant-page__header">
      <div className="crm-assistant-page__title"><div><h1>Model providers</h1><p>Manage the models available to your assistant.</p></div></div>
      <div className="crm-assistant-page__actions">
        <Button onClick={() => navigate(routes.selectedSessionId ? `/assistant?session=${encodeURIComponent(routes.selectedSessionId)}` : "/assistant")}>Back to chat</Button>
        <Button onClick={routes.minimize}>Minimize</Button>
      </div>
    </header>
    <div className="crm-assistant-providers__body"><ModelProviderSettings auth={auth} connection={connection} notify={setNotice} /></div>
  </main>;

  return <ChatEngineProvider
    auth={auth}
    connection={connection}
    defaultSession={{ agentUid: config.agentUid, handleUniqueId: "main_sequence_crm_assistant", name: "CRM assistant", status: "ready" }}
    environmentUid={config.environmentUid}
    isVisible={routes.expanded || routes.railOpen}
    notify={setNotice}
    onRequestVisible={routes.openRail}
    onRequestedSessionRemoved={() => { routes.setSelectedSessionId(null); if (routes.expanded) navigate("/assistant"); }}
    requestedSessionId={routes.selectedSessionId}
    showsDefaultSession
    viewContext={{ application: "crm", path: routes.expanded ? routes.returnLocation : path }}
  >
    <AssistantSurfaces
      agents={agents}
      displayName={config.displayName}
      normalContent={normalContent}
      notice={notice}
      onOpenProviders={routes.openProviders}
      providersPage={providersPage}
      renderShell={renderShell}
      routes={routes}
      viewer={{ uid: auth.userUid, name: bootstrap.current_user.display_name }}
    />
  </ChatEngineProvider>;
}
