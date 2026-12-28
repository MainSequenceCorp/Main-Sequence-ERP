import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { EventEmitter, once } from "node:events";
import { createServer } from "node:http";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { promisify } from "node:util";
import { createLogger, createServer as createViteServer } from "vite";
import { checkBanking, stackStatus } from "../../scripts/erp/crm/banking-readiness.ts";
import { checkoutDescription, resolveApiCheckout } from "../../scripts/erp/crm/local-api.ts";

const exec = promisify(execFile);
const cli = "scripts/erp/crm/check-banking.mjs";
const root = "/api/finance/v1/bank-movements/{movement_uid}/reconciliation/";
const actions = ["vendor-directory/", "vendor-assignment/", "vendor-candidates/", "vendor-settlement/"];
const bootstrap = "/api/erp/v1/bootstrap/";
const catalog = "/api/erp/v1/connector-catalog/";
const finance = "/api/finance/v1/ready/";
const openapi = "/openapi.json";
const enabled = { key: "finance", active: true, provisioned: true, can_access: true };

function schema(routes: string[]) {
  const paths = Object.fromEntries(["candidates/", "vendor-payment/", ...routes].map(name => [root + name, { post: {} }]));
  return { openapi: "3.1.0", paths };
}

async function fixture(t: TestContext) {
  const replies: Record<string, unknown> = {
    "/healthz": { status: "ready" },
    [bootstrap]: { modules: [enabled], preferences: { hidden_module_keys: ["finance"] } },
    [catalog]: { connectors: [{ key: "banking", enabled: true }] },
    [finance]: { capabilities: ["finance.read", "finance.post"] },
    [openapi]: schema(actions),
  };
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    const reply = replies[request.url!];
    if (reply === "timeout") return;
    if (reply === "redirect") return response.writeHead(302, { Location: "/other" }).end();
    response.writeHead(reply === undefined ? 403 : 200, { "Content-Type": "application/json" });
    response.end(reply === undefined ? "PRIVATE_ERROR" : JSON.stringify(reply));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const address = server.address();
  assert(address && typeof address === "object");
  const { port } = address;
  const run = () => exec(process.execPath, [cli, String(port)], {
    env: { ...process.env, ERP_LOCAL_API_PORT: "1", VITE_FINANCE_ENABLED: "true" }, timeout: 5000,
  });
  return { port, replies, requests, run };
}

test("healthy older API lists exactly the four missing POSTs and leaves the frontend available", async t => {
  const { port, replies, requests, run } = await fixture(t);
  replies[openapi] = schema([]);
  assert.equal((await fetch(`http://127.0.0.1:${port}/healthz`)).status, 200);
  const result = await checkBanking(port);
  assert.equal(result.ready, false);
  assert.deepEqual(result.message.split("\n").filter(line => line.startsWith("  POST ")),
    actions.map(name => "  POST " + root + name));
  assert.match(result.message, /ERP_LOCAL_API_CHECKOUT.*Restart/);
  assert.match(stackStatus("site", { ready: true, tauReady: true, bankingReady: result.ready }),
    /^ERP frontend remains available: site .*Banking/);
  await assert.rejects(run(), { code: 1, stdout: result.message + "\n" });
  const probe = [bootstrap, catalog, openapi].map(url => "GET " + url);
  assert.deepEqual(requests, ["GET /healthz", ...probe, ...probe]);
});

test("current API passes through the real CLI and preserves independent readiness failures", async t => {
  const { port, requests, run } = await fixture(t);
  const result = await checkBanking(port);
  assert.equal(result.ready, true);
  assert.match(result.message, /all 4 required vendor POST operations found/);
  assert.equal((await run()).stdout, result.message + "\n");
  assert.equal(stackStatus("site", { ready: true, tauReady: true, bankingReady: result.ready }), "ERP local stack is ready: site");
  assert.match(stackStatus("site", { ready: false, tauReady: false, bankingReady: result.ready }), /backend not ready, Tau not ready/);
  assert(requests.every(item => item.startsWith("GET ")));
});

test("standalone Vite startup checks the actual proxy target and serves ERP on both contracts", { timeout: 15_000 }, async t => {
  const { port, replies, requests } = await fixture(t);
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { ...env, ERP_LOCAL_API_ORIGIN: `http://127.0.0.1:${port}`, VITE_FINANCE_ENABLED: "true" };
  delete process.env.ERP_LOCAL_STACK_LAUNCHER;
  for (const routes of [[], actions]) {
    replies[openapi] = schema(routes);
    requests.length = 0;
    const report = new EventEmitter();
    const reported = once(report, "diagnostic", { signal: AbortSignal.timeout(6000) });
    const logger = createLogger("silent");
    logger.info = logger.warn = message => {
      if (message.includes("Banking")) report.emit("diagnostic", message);
    };
    const vite = await createViteServer({
      customLogger: logger,
      optimizeDeps: { noDiscovery: true },
      server: { host: "127.0.0.1", port: 0, watch: null, hmr: false, preTransformRequests: false },
    });
    try {
      await vite.listen();
      const [message] = await reported;
      assert.match(message, routes.length ? /all 4 required/ : /Missing operations:[\s\S]*vendor-settlement/);
      assert.deepEqual(requests, [bootstrap, catalog, openapi].map(url => "GET " + url));
      const response = await fetch(vite.resolvedUrls!.local[0]);
      assert.equal(response.status, 200);
      assert.match(await response.text(), /id="root"/);
    } finally {
      await vite.close();
    }
  }
});

test("a GET on the correct path cannot stand in for a POST", async t => {
  const { port, replies } = await fixture(t);
  const { paths } = schema(actions);
  replies[openapi] = { openapi: "3.0.3", paths: { ...paths, [root + "vendor-assignment/"]: { get: {} } } };
  const result = await checkBanking(port);
  assert.equal(result.ready, false);
  assert.match(result.message, /POST .*vendor-assignment\//);
  assert.doesNotMatch(result.message, /vendor-directory|vendor-candidates|vendor-settlement/);
});

test("Finance can settle saved movements with Banking off, only with posting access", async t => {
  const { port, replies, requests } = await fixture(t);
  replies[catalog] = { connectors: [{ key: "banking", enabled: false }] };
  replies[openapi] = schema(actions.slice(2));
  assert.match((await checkBanking(port)).message, /all 2 required/);
  replies[openapi] = schema([]);
  const result = await checkBanking(port);
  assert.equal(result.ready, false);
  assert.match(result.message, /vendor-settlement/);
  assert.doesNotMatch(result.message, /vendor-directory|vendor-assignment/);
  requests.length = 0;
  replies[finance] = { capabilities: ["finance.read"] };
  assert.match((await checkBanking(port)).message, /skipped/);
  assert.deepEqual(requests, [bootstrap, catalog, finance].map(url => "GET " + url));
});

test("unavailable Finance skips all Banking discovery regardless of menu preferences", async t => {
  const { port, replies, requests } = await fixture(t);
  assert.equal((await checkBanking(port, { financeIncluded: false })).ready, true);
  assert.deepEqual(requests, []);
  for (const key of ["provisioned", "active", "can_access"]) {
    replies[bootstrap] = { modules: [{ ...enabled, [key]: false }] };
    assert.match((await checkBanking(port)).message, /skipped/);
  }
  assert.deepEqual(requests, Array(3).fill("GET " + bootstrap));
});

test("denied, malformed, redirected and timed-out discovery cannot claim missing or compatible routes", async t => {
  const { port, replies, requests } = await fixture(t);
  for (const value of [undefined, { paths: [] }, { openapi: "3.1.0", paths: null }, "redirect", "timeout"]) {
    replies[openapi] = value;
    const result = await checkBanking(port, { timeoutMs: value === "timeout" ? 75 : 2000 });
    assert.equal(result.ready, false);
    assert.match(result.message, /unverified/);
    assert.doesNotMatch(result.message, /PRIVATE_ERROR|Missing operations/);
    if (value === "timeout") assert.match(result.message, /timeout/);
  }
  assert(!requests.includes("GET /other"));
  replies[catalog] = { connectors: [{ key: "banking" }] };
  assert.match((await checkBanking(port)).message, /activation unknown/);
  replies[bootstrap] = { modules: [{ key: "finance" }] };
  assert.match((await checkBanking(port)).message, /invalid Finance activation/);
  replies[bootstrap] = {};
  assert.match((await checkBanking(port)).message, /invalid ERP bootstrap/);
});

test("port-only CLI rejects arbitrary origins", async () => {
  await assert.rejects(exec(process.execPath, [cli, "https://example.invalid"]), { code: 2 });
});

test("the launcher and Vite resolve overrides identically and report only checkout metadata", async () => {
  // Exercise Git only in the assigned frontend checkout.
  const root = process.cwd();
  assert.equal(resolveApiCheckout(root, " . "), root);
  assert.equal(resolveApiCheckout(root, root), root);
  assert.equal(resolveApiCheckout(root, "   "), resolveApiCheckout(root));
  const description = await checkoutDescription(root);
  assert.match(description, /HEAD [0-9a-f]{40,64}, working tree (dirty|clean)\)$/);
  assert.doesNotMatch(description, /\n/);
  assert.match(await checkoutDescription(path.join(root, "scripts")), /unverified/);
});
