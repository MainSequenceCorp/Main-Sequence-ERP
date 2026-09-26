import { createServer } from "node:http";

const prefix = "/api/crm/v1/";
const enabled = process.env.CRM_FIXTURE_SOLUTION_SELLING === "true";
const assistantEnabled = process.env.CRM_FIXTURE_ASSISTANT === "true";
const port = Number(process.env.CRM_FIXTURE_PORT ?? "8002");
const uid = "11111111-1111-4111-8111-111111111111";

const bootstrap = {
  application_version: "fixture",
  current_user: { uid, display_name: "Fixture User", selectable: true },
  capabilities: ["crm.read", "crm.create", "crm.edit"],
  settings: { configuration_version: 1, default_currency: "USD", timezone: "UTC", company_sectors: [], contact_statuses: [], deal_categories: [], task_types: [] },
  default_pipeline_uid: uid,
  limits: { list_page_max: 100, bulk_explicit_max: 200, upload_bytes_max: 20_971_520, transfer_rows_max: 20_000 },
  modules: { solution_selling: enabled, google_workspace: false },
  readiness: { status: "ready", schema_version: "fixture", application_version: "fixture", checks: [] },
  assistant: assistantEnabled
    ? { enabled: true, runtime: { mode: "platform" }, agent_uid: "33333333-3333-4333-8333-333333333333", environment_uid: "44444444-4444-4444-8444-444444444444", display_name: "Fixture assistant" }
    : { enabled: false, runtime: null, agent_uid: null, environment_uid: null, display_name: null },
};

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
  response.setHeader("content-type", "application/json");
  if (url.pathname === "/api/v1/users/me/") {
    response.writeHead(200).end(JSON.stringify({ uid }));
    return;
  }
  if (request.method !== "GET") {
    response.writeHead(405).end(JSON.stringify({ detail: "Fixture is read-only." }));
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
