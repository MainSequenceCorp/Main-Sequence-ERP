import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import type { LocalAssistantConfiguration } from "./assistant-config";
import { localTauMessage, localTauResponseText } from "./local-tau";

interface LocalAssistantProps {
  config: LocalAssistantConfiguration;
  path: string;
  navigate: (href: string) => void;
  normalContent: ReactNode;
  renderShell: (content: ReactNode) => ReactNode;
}

interface Turn { id: string; role: "user" | "agent"; text: string }

export function LocalAssistant({ config, path, navigate, normalContent, renderShell }: LocalAssistantProps) {
  const expanded = path === "/assistant";
  const [railOpen, setRailOpen] = useState(false);
  const [returnLocation, setReturnLocation] = useState("/contacts");
  const [contextId, setContextId] = useState(() => crypto.randomUUID());
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { if (path === "/assistant/providers") navigate("/assistant"); }, [path, navigate]);
  useEffect(() => { if (expanded) setRailOpen(false); }, [expanded]);

  const newConversation = () => {
    controller.current?.abort();
    setContextId(crypto.randomUUID());
    setTurns([]);
    setDraft("");
    setPending(false);
    setError(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const prompt = draft.trim();
    if (!prompt || pending) return;
    const request = new AbortController();
    controller.current = request;
    setTurns(value => [...value, { id: crypto.randomUUID(), role: "user", text: prompt }]);
    setDraft("");
    setError(null);
    setPending(true);
    try {
      const response = await fetch(`${config.basePath}/api/a2a/v1/message:send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        signal: request.signal,
        body: JSON.stringify(localTauMessage(contextId, prompt, crypto.randomUUID())),
      });
      if (!response.ok) throw new Error(`Tau request failed (${response.status}).`);
      const text = localTauResponseText(await response.json());
      if (!request.signal.aborted) setTurns(value => [...value, { id: crypto.randomUUID(), role: "agent", text }]);
    } catch (cause) {
      if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : "Tau is unavailable.");
    } finally {
      if (!request.signal.aborted) setPending(false);
      if (controller.current === request) controller.current = null;
    }
  };

  const conversation = (surface: "rail" | "page") => <div className="crm-local-chat">
    <div className="crm-local-chat__turns" role="log" aria-label="Conversation" aria-live="polite">
      {turns.length === 0 && <p>Ask the CRM assistant about your work. Verify important answers before acting on them.</p>}
      {turns.map(turn => <p key={turn.id} className={`crm-local-chat__turn crm-local-chat__turn--${turn.role}`}><strong>{turn.role === "user" ? "You" : config.displayName}</strong><span>{turn.text}</span></p>)}
      {pending && <p role="status">Assistant is working…</p>}
      {error && <p role="alert">{error}</p>}
    </div>
    <form onSubmit={submit} className="crm-local-chat__composer">
      <label htmlFor={`crm-local-prompt-${surface}`}>Message</label>
      <textarea id={`crm-local-prompt-${surface}`} value={draft} onChange={event => setDraft(event.target.value)} rows={3} maxLength={12000} placeholder="Ask about your CRM work…" />
      <Button type="submit" disabled={pending || !draft.trim()} variant="primary">Send</Button>
    </form>
  </div>;

  const page = <main className="crm-assistant-page"><section className="crm-assistant-page__conversation" aria-label="Assistant conversation">
    <header className="crm-assistant-page__header"><div className="crm-assistant-page__title"><span className="crm-assistant-agent-icon" aria-hidden="true">✦</span><div><h1>{config.displayName}</h1><p>Local Tau conversation</p></div></div><div className="crm-assistant-page__actions"><Button size="small" onClick={newConversation}>New conversation</Button><Button size="small" onClick={() => { navigate(returnLocation); setRailOpen(true); }}>Minimize</Button></div></header>
    <div className="crm-assistant-page__thread">{conversation("page")}</div>
  </section></main>;

  return <>
    <div className={`crm-assistant-layout${railOpen && !expanded ? " crm-assistant-layout--rail" : ""}`}>
      <div className="crm-assistant-layout__app">{renderShell(expanded ? page : normalContent)}</div>
      {railOpen && !expanded && <aside aria-label="Assistant" className="crm-assistant-rail"><header className="crm-assistant-rail__header"><span className="crm-assistant-agent-icon" aria-hidden="true">✦</span><div className="crm-assistant-rail__heading"><strong>{config.displayName}</strong><span>Local Tau</span></div><Button size="small" onClick={() => { setReturnLocation(window.location.pathname); setRailOpen(false); navigate("/assistant"); }}>Expand</Button><Button aria-label="Close chat rail" iconOnly onClick={() => setRailOpen(false)} variant="ghost">×</Button></header><div className="crm-assistant-rail__body">{conversation("rail")}</div></aside>}
    </div>
    {!expanded && !railOpen && <Button className="crm-assistant-launcher" onClick={() => setRailOpen(true)} variant="primary">✦ Assistant</Button>}
  </>;
}
