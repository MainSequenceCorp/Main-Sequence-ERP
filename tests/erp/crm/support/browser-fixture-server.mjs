import { createServer } from "node:http";

const prefix = "/api/crm/v1/";
const enabled = process.env.CRM_FIXTURE_SOLUTION_SELLING === "true";
const assistantEnabled = process.env.CRM_FIXTURE_ASSISTANT === "true";
const assistantMode = process.env.CRM_FIXTURE_ASSISTANT_MODE === "local" ? "local" : "platform";
const port = Number(process.env.CRM_FIXTURE_PORT ?? "8002");
const uid = "11111111-1111-4111-8111-111111111111";
const now = "2026-09-27T10:00:00Z";
// Local Tau's chat sessions (ms-tau-sdk#47), in the platform's history shape.
const sessions = new Map([["local-fixture-history", {
  sessionUid: "local-fixture-history", title: "Previous CRM question", createdAt: now, updatedAt: now,
  messages: [
    { id: "fixture-user-1", role: "user", createdAt: now, content: [{ type: "text", text: "Previous CRM question" }] },
    { id: "fixture-agent-1", role: "assistant", createdAt: now, content: [{ type: "text", text: "**Fixture** assistant reply." }] },
  ],
}]]);

function canonicalSessionUid(value) {
  if (!value) return "local-fixture-default";
  return value.startsWith("local-") ? value : `local-fixture-${Buffer.from(value).toString("hex").slice(0, 16)}`;
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
}

const bootstrap = {
  application_version: "fixture",
  current_user: { uid, display_name: "Fixture User", selectable: true },
  capabilities: ["crm.read", "crm.create", "crm.edit"],
  settings: { configuration_version: 1, default_currency: "USD", timezone: "UTC", company_sectors: [], contact_statuses: [], deal_categories: [], task_types: [] },
  default_pipeline_uid: uid,
  limits: { list_page_max: 100, bulk_explicit_max: 200, upload_bytes_max: 20_971_520, transfer_rows_max: 20_000 },
  modules: { solution_selling: enabled },
  readiness: { status: "ready", schema_version: "fixture", application_version: "fixture", checks: [] },
  assistant: assistantEnabled
    ? assistantMode === "local"
      ? { enabled: true, runtime: { mode: "local", base_path: "/tau" }, agent_uid: null, environment_uid: null, display_name: "Fixture assistant" }
      : { enabled: true, runtime: { mode: "platform" }, agent_uid: "33333333-3333-4333-8333-333333333333", environment_uid: "44444444-4444-4444-8444-444444444444", display_name: "Fixture assistant" }
    : { enabled: false, runtime: null, agent_uid: null, environment_uid: null, display_name: null },
};

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
  response.setHeader("content-type", "application/json");
  if (url.pathname === "/api/v1/users/me/") {
    response.writeHead(200).end(JSON.stringify({ uid }));
    return;
  }
  const localTau = assistantEnabled && assistantMode === "local";
  if (localTau && request.method === "POST" && url.pathname === "/api/chat") {
    const body = await readJson(request);
    const uid = canonicalSessionUid(body.sessionUid ?? body.runtime_session_uid);
    const latest = [...(body.messages ?? [])].reverse().find(message => message.role === "user");
    const text = (Array.isArray(latest?.content) ? latest.content : [{ type: "text", text: latest?.content ?? "" }])
      .filter(part => part.type === "text").map(part => part.text).join("\n").trim();
    const stamp = new Date().toISOString();
    const item = sessions.get(uid) ?? { sessionUid: uid, title: text.slice(0, 64), createdAt: stamp, updatedAt: stamp, messages: [] };
    const reply = "**Fixture** assistant reply.\n\n| Field | Value |\n| --- | --- |\n| Records | 0 |";
    item.messages.push({ id: `fixture-user-${item.messages.length + 1}`, role: "user", createdAt: stamp, content: [{ type: "text", text }] });
    item.messages.push({ id: `fixture-agent-${item.messages.length + 1}`, role: "assistant", createdAt: stamp, content: [{ type: "text", text: reply }] });
    item.updatedAt = stamp;
    sessions.set(uid, item);
    response.writeHead(200, {
      "content-type": "text/event-stream",
      "x-vercel-ai-ui-message-stream": "v1",
      "X-Agent-Session-Uid": uid,
    });
    for (const frame of [
      { type: "start-step" },
      { type: "text-start", id: "text-1" },
      { type: "text-delta", id: "text-1", textDelta: reply },
      { type: "text-end", id: "text-1" },
      { type: "finish-step", finishReason: "stop" },
      { type: "finish", finishReason: "stop" },
    ]) response.write(`data: ${JSON.stringify(frame)}\n\n`);
    response.end("data: [DONE]\n\n");
    return;
  }
  if (localTau && request.method === "POST" && url.pathname === "/api/chat/session/cancel") {
    const body = await readJson(request);
    response.writeHead(200).end(JSON.stringify({ ok: true, sessionUid: canonicalSessionUid(body.sessionUid), state: "not_running", working: false }));
    return;
  }
  if (request.method !== "GET") {
    response.writeHead(405).end(JSON.stringify({ detail: "Fixture is read-only." }));
    return;
  }
  if (url.pathname === "/api/erp/v1/bootstrap/") {
    response.writeHead(200).end(JSON.stringify({
      modules: [{ key: "crm", title: "CRM", provisioned: true, active: true, can_access: true, prerequisites: ["base"] }],
      preferences: { hidden_module_keys: [], version: 0 }, policy_version: 1, can_manage: false, organization_environment_uid: uid,
    }));
    return;
  }
  if (localTau && (url.pathname === "/ready" || url.pathname === "/health")) {
    response.writeHead(200).end(JSON.stringify({ ok: true, runtime: "tau", mode: "local" }));
    return;
  }
  if (localTau && url.pathname === "/api/chat") {
    response.writeHead(200).end(JSON.stringify({ runtime: "tau", protocol: "ui-message-stream" }));
    return;
  }
  if (localTau && url.pathname === "/api/local/v1/agent") {
    response.writeHead(200).end(JSON.stringify({ name: "fixture_assistant", displayName: "Fixture assistant", description: "" }));
    return;
  }
  if (localTau && url.pathname === "/api/local/v1/chat-sessions") {
    const list = [...sessions.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(({ messages, ...summary }) => ({ ...summary, messageCount: messages.length, latestMessagePreview: summary.title, working: false }));
    response.writeHead(200).end(JSON.stringify({ sessions: list, nextCursor: null }));
    return;
  }
  const historyPath = url.pathname.match(/^\/api\/local\/v1\/chat-sessions\/([^/]+)\/history$/);
  if (localTau && historyPath) {
    const item = sessions.get(canonicalSessionUid(decodeURIComponent(historyPath[1])));
    response.writeHead(200).end(JSON.stringify({
      version: 1,
      session: { sessionId: item?.sessionUid ?? historyPath[1], agentSessionUid: item?.sessionUid ?? null, status: "completed", startedAt: item?.createdAt ?? null, updatedAt: item?.updatedAt ?? null, error: null },
      messages: item?.messages ?? [],
      inProgressMessage: null,
    }));
    return;
  }
  if (url.pathname === `${prefix}readiness/`) {
    response.writeHead(200).end(JSON.stringify({ status: "ready", schema_version: "fixture", application_version: "fixture", checks: [] }));
    return;
  }
  if (url.pathname === `${prefix}bootstrap/`) {
    response.writeHead(200).end(JSON.stringify(bootstrap));
    return;
  }
  if (url.pathname.startsWith(prefix) && url.pathname.endsWith("/")) {
    const pageIndex = Number(url.searchParams.get("page_index") ?? "0");
    const pageSize = Number(url.searchParams.get("page_size") ?? "25");
    response.writeHead(200).end(JSON.stringify({ items: [], pageInfo: { pageIndex, pageSize, totalItems: 0, hasNextPage: false, hasPreviousPage: pageIndex > 0 } }));
    return;
  }
  response.writeHead(404).end(JSON.stringify({ detail: "No fixture route." }));
}).listen(port, "127.0.0.1", () => process.stdout.write(`CRM browser fixture on 127.0.0.1:${port}; Solution Selling ${enabled ? "enabled" : "disabled"}\n`));
