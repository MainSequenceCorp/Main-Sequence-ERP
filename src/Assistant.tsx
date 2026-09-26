import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AgentIcon,
  ChatEngineProvider,
  ChatThread,
  createChatBackendConnection,
  ModelProviderSettings,
  useChatEngine,
  useChatRunStatus,
  type ChatAuth,
  type ChatNotice,
} from "@dev-mainsequence/command-center-ai";
import { Badge, Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import type { StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import type { Bootstrap } from "./models";
import type { AssistantConfiguration, PlatformAssistantConfiguration } from "./assistant-config";
import { LocalAssistant } from "./LocalAssistant";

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

function currentLocation() {
  return window.location.pathname + window.location.search + window.location.hash;
}

function requestedSession(location: string): string | null {
  return new URL(location, window.location.origin).searchParams.get("session");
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
    return <LocalAssistant config={props.config} path={props.path} navigate={props.navigate} normalContent={props.normalContent} renderShell={props.renderShell} />;
  }
  return <PlatformAssistantExperience {...props} config={props.config} />;
}

function PlatformAssistantExperience(props: AssistantExperienceProps & { config: PlatformAssistantConfiguration }) {
  const { bootstrap, config, hostUserUid, iframeClient, localDevelopment, location, path, navigate, normalContent, renderShell } = props;
  const expanded = path === "/assistant" || path === "/assistant/providers";
  const providers = path === "/assistant/providers";
  const [railOpen, setRailOpen] = useState(false);
  const [returnLocation, setReturnLocation] = useState("/contacts");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(() => requestedSession(currentLocation()));
  const [notice, setNotice] = useState<ChatNotice | null>(null);
  const [identity, setIdentity] = useState<{ uid: string | null; error: string | null }>({ uid: null, error: null });
  const [identityAttempt, setIdentityAttempt] = useState(0);
  const auth = useMemo<ChatAuth>(() => ({ userUid: bootstrap.current_user.uid }), [bootstrap.current_user.uid]);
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

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 7000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (expanded) setRailOpen(false);
    else setReturnLocation(location);
    if (path === "/assistant") setSelectedSessionId(requestedSession(location));
  }, [expanded, location, path]);

  const openRail = () => {
    if (expanded) {
      navigate(returnLocation);
    }
    setRailOpen(true);
  };
  const expand = (sessionId: string | null) => {
    if (!expanded) setReturnLocation(currentLocation());
    setSelectedSessionId(sessionId);
    setRailOpen(false);
    navigate(sessionId ? `/assistant?session=${encodeURIComponent(sessionId)}` : "/assistant");
  };
  const minimize = () => {
    navigate(returnLocation.startsWith("/assistant") ? "/contacts" : returnLocation);
    setRailOpen(true);
  };
  const openProviders = () => {
    if (!expanded) setReturnLocation(currentLocation());
    setRailOpen(false);
    navigate("/assistant/providers");
  };
  const enabled = identity.uid === bootstrap.current_user.uid && !identity.error;
  const pageContent = identity.error
    ? <AssistantUnavailable message={identity.error} retry={() => setIdentityAttempt(value => value + 1)} />
    : !enabled
      ? <main className="crm-assistant-unavailable" role="status">Connecting to the assistant…</main>
      : <AssistantPage
          auth={auth}
          connection={connection}
          config={config}
          location={returnLocation}
          navigate={navigate}
          onMinimize={minimize}
          onOpenProviders={openProviders}
          notify={setNotice}
          providers={providers}
          selectedSessionId={selectedSessionId}
          setSelectedSessionId={setSelectedSessionId}
          userName={bootstrap.current_user.display_name}
        />;

  if (!enabled) return <>
    {renderShell(expanded ? pageContent : normalContent)}
    {notice && <div className="crm-assistant-notice" role="status"><strong>{notice.title}</strong>{notice.description && <span>{notice.description}</span>}</div>}
  </>;

  return <ChatEngineProvider
    auth={auth}
    connection={connection}
    defaultSession={{ agentUid: config.agentUid, handleUniqueId: "main_sequence_crm_assistant", name: "CRM assistant", status: "ready" }}
    environmentUid={config.environmentUid}
    isVisible={expanded || railOpen}
    notify={setNotice}
    onRequestVisible={openRail}
    onRequestedSessionRemoved={() => { setSelectedSessionId(null); if (expanded) navigate("/assistant"); }}
    requestedSessionId={selectedSessionId}
    showsDefaultSession
    viewContext={{ application: "crm", path: expanded ? returnLocation : path }}
  >
    <div className={`crm-assistant-layout${railOpen && !expanded ? " crm-assistant-layout--rail" : ""}`}>
      <div className="crm-assistant-layout__app">{renderShell(expanded ? pageContent : normalContent)}</div>
      {railOpen && !expanded && <AssistantRail config={config} userUid={auth.userUid} userName={bootstrap.current_user.display_name} onClose={() => setRailOpen(false)} onExpand={expand} onOpenProviders={openProviders} />}
    </div>
    {!expanded && !railOpen && <Button className="crm-assistant-launcher" onClick={openRail} variant="primary">✦ Assistant</Button>}
    {notice && <div className="crm-assistant-notice" role="status"><strong>{notice.title}</strong>{notice.description && <span>{notice.description}</span>}</div>}
  </ChatEngineProvider>;
}

function AssistantRail({ config, userUid, userName, onClose, onExpand, onOpenProviders }: {
  config: PlatformAssistantConfiguration; userUid: string | null; userName: string; onClose: () => void; onExpand: (sessionId: string | null) => void; onOpenProviders: () => void;
}) {
  const engine = useChatEngine();
  return <section aria-label="Assistant" className="crm-assistant-rail">
    <header className="crm-assistant-rail__header">
      <span className="crm-assistant-agent-icon"><AgentIcon agentUid={config.agentUid} fallback={<span aria-hidden="true">✦</span>} /></span>
      <div className="crm-assistant-rail__heading"><strong>{config.displayName}</strong><span>CRM assistant</span></div>
      <Button size="small" onClick={() => onExpand(engine.isDefaultSession ? null : engine.currentSessionId)}>Expand</Button>
      <Button aria-label="Close chat rail" iconOnly onClick={() => { if (engine.hasDirectLaunchSelection()) engine.restoreDefaultSessionSelection(); onClose(); }} variant="ghost">×</Button>
    </header>
    <div className="crm-assistant-rail__body"><ChatThread copy={copy} surface="overlay" viewer={{ uid: userUid, name: userName }} onOpenModelProviderSettings={onOpenProviders} /></div>
  </section>;
}

function AssistantPage({ auth, connection, config, location, navigate, onMinimize, onOpenProviders, notify, providers, selectedSessionId, setSelectedSessionId, userName }: {
  auth: ChatAuth;
  connection: ReturnType<typeof createChatBackendConnection>;
  config: PlatformAssistantConfiguration;
  location: string;
  navigate: Navigate;
  onMinimize: () => void;
  onOpenProviders: () => void;
  notify: (notice: ChatNotice) => void;
  providers: boolean;
  selectedSessionId: string | null;
  setSelectedSessionId: (value: string | null) => void;
  userName: string;
}) {
  const engine = useChatEngine();
  const { runStatus } = useChatRunStatus();
  const [explorerOpen, setExplorerOpen] = useState(() => window.innerWidth >= 1024);
  const [showContext, setShowContext] = useState(false);
  const [search, setSearch] = useState("");
  const sessions = engine.agentSessions.filter(session =>
    (session.agent?.uid === config.agentUid || session.agent?.agentUniqueId === config.agentUid)
    && session.handleUniqueId !== "main_sequence_crm_assistant"
    && session.title.toLowerCase().includes(search.toLowerCase()));
  const activeTitle = engine.agentSessions.find(session => session.id === engine.currentSessionId)?.title ?? "CRM conversation";
  const selectSession = (id: string | null) => {
    setSelectedSessionId(id);
    if (id) navigate(`/assistant?session=${encodeURIComponent(id)}`);
    else { engine.restoreDefaultSessionSelection(); navigate("/assistant"); }
  };
  const statusVariant = runStatus === "error" ? "danger" : runStatus === "complete" ? "success" : runStatus === "queued" ? "warning" : runStatus === "thinking" || runStatus === "responding" ? "primary" : "neutral";
  const statusLabel = runStatus === "thinking" || runStatus === "responding" ? "Working" : runStatus === "queued" ? "Queued" : runStatus === "error" ? "Error" : runStatus === "complete" ? "Complete" : "Idle";

  if (providers) return <main className="crm-assistant-providers">
    <header className="crm-assistant-page__header"><div><h1>Model providers</h1><p>Manage the models available to your assistant.</p></div><div className="crm-assistant-page__actions"><Button onClick={() => navigate(selectedSessionId ? `/assistant?session=${encodeURIComponent(selectedSessionId)}` : "/assistant")}>Back to chat</Button><Button onClick={onMinimize}>Minimize</Button></div></header>
    <div className="crm-assistant-providers__body"><ModelProviderSettings auth={auth} connection={connection} notify={notify} /></div>
  </main>;

  return <main className="crm-assistant-page">
    {explorerOpen && <>
      <div className="crm-assistant-explorer-scrim" onClick={() => setExplorerOpen(false)} aria-hidden="true" />
      <aside className="crm-assistant-explorer" aria-label="Assistant sessions">
        <header><strong>Sessions</strong><div><Button aria-label="New session" iconOnly onClick={() => { engine.createAgentSession(); setSelectedSessionId(null); navigate("/assistant"); }} variant="ghost">＋</Button><Button aria-label="Show or hide context" iconOnly onClick={() => setShowContext(value => !value)} variant="ghost">ⓘ</Button><Button aria-label="Collapse session explorer" iconOnly onClick={() => setExplorerOpen(false)} variant="ghost">‹</Button></div></header>
        {showContext && <div className="crm-assistant-context"><strong>Current CRM view</strong><span>{location}</span></div>}
        <div className="crm-assistant-explorer__search"><Input aria-label="Search sessions" placeholder="Search sessions" value={search} onChange={event => setSearch(event.target.value)} /></div>
        {engine.latestSessionsError && <p role="alert">{engine.latestSessionsError}</p>}
        <div className="crm-assistant-explorer__list">
          <Button className="crm-assistant-session-button" onClick={() => selectSession(null)} variant={!selectedSessionId ? "secondary" : "ghost"}>Default conversation</Button>
          {sessions.map(session => <div className="crm-assistant-session" key={session.id}>
            <Button className="crm-assistant-session-button" onClick={() => selectSession(session.id)} variant={selectedSessionId === session.id ? "secondary" : "ghost"}>
              <AgentIcon agentUid={session.agent?.uid ?? config.agentUid} fallback={<span aria-hidden="true">✦</span>} />
              <span>{session.title}</span>
            </Button>
            <Button aria-label={`Archive ${session.title}`} iconOnly onClick={() => { void engine.archiveAgentSession(session.id).then(archived => { if (archived && selectedSessionId === session.id) selectSession(null); }); }} variant="ghost">⌑</Button>
          </div>)}
        </div>
      </aside>
    </>}
    <section className="crm-assistant-page__conversation" aria-label="Assistant conversation">
      <header className="crm-assistant-page__header">
        <div className="crm-assistant-page__title"><Button aria-label="Toggle session explorer" iconOnly onClick={() => setExplorerOpen(value => !value)} variant="ghost">☰</Button><span className="crm-assistant-agent-icon"><AgentIcon agentUid={engine.activeAgentUid ?? config.agentUid} fallback={<span aria-hidden="true">✦</span>} /></span><div><h1>{config.displayName}</h1><p>{activeTitle}</p></div></div>
        <div className="crm-assistant-page__actions"><Badge variant={statusVariant}>{statusLabel}</Badge><Button onClick={onOpenProviders} size="small">Model providers</Button><Button onClick={onMinimize} size="small">Minimize</Button></div>
      </header>
      <div className="crm-assistant-page__thread"><ChatThread copy={copy} surface="page" viewer={{ uid: auth.userUid, name: userName }} onOpenModelProviderSettings={onOpenProviders} /></div>
    </section>
  </main>;
}
