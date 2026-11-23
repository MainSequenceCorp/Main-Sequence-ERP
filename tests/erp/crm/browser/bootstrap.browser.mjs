// Actual Vite proxy + Chromium + disposable HTTP backend. No login or production data.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { assertCommandCenterApplicationShell } from "@dev-mainsequence/command-center-sdk/navigation/testing";
import { assertCommandCenterPageLayout } from "@dev-mainsequence/command-center-sdk/layout/testing";
import { probeBootstrap } from "../../../../scripts/erp/crm/bootstrap-probe.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const evidence = await mkdtemp(join(tmpdir(), "crm-bootstrap-browser-"));
const actor = "11111111-1111-4111-8111-111111111111";
const failure = { error: { code: "CRM_NOT_READY", message: "CRM setup is incomplete." }, readiness: { status: "not_ready", checks: [
  { id: "catalog", status: "failed", message: "Main Sequence MetaTable catalog did not respond within 75 seconds." },
] } };
const ready = {
  application_version: "isolated-startup-fixture", current_user: { uid: actor, display_name: "Local fixture", selectable: true },
  capabilities: ["crm.read", "crm.create"], settings: { configuration_version: 1, default_currency: "USD", timezone: "UTC", company_sectors: [], contact_statuses: [], deal_categories: [], task_types: [] },
  default_pipeline_uid: actor, limits: { list_page_max: 100 }, modules: { solution_selling: false },
  readiness: { status: "ready", checks: [] }, assistant: { enabled: false, runtime: null, agent_uid: null, environment_uid: null, display_name: null },
};
let mode = "failure";
let calls = 0;
const api = createServer((request, response) => {
  assert.equal(request.method, "GET", "Startup verification must not mutate data");
  if (request.url === "/api/erp/v1/bootstrap/") {
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({
      modules: [{ key: "crm", title: "CRM", provisioned: true, active: true, can_access: true, prerequisites: ["base"] }],
      preferences: { hidden_module_keys: [], version: 0 }, policy_version: 1, can_manage: false, organization_environment_uid: actor,
    }));
    return;
  }
  if (request.url !== "/api/crm/v1/bootstrap/") { response.writeHead(404); response.end(); return; }
  calls += 1;
  if (mode === "hang") return;
  if (mode === "bodyhang") {
    response.writeHead(503, { "Content-Type": "application/json" });
    response.write('{"error":');
    return;
  }
  response.writeHead(mode === "failure" ? 503 : 200, { "Content-Type": "application/json" });
  response.end(JSON.stringify(mode === "failure" ? failure : ready));
});
await new Promise(resolve => api.listen(0, "127.0.0.1", resolve));
const apiOrigin = `http://127.0.0.1:${api.address().port}`;
const origin = "http://127.0.0.1:38944";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "38944", "--strictPort"], {
  env: { ...process.env, ERP_LOCAL_API_ORIGIN: apiOrigin, CRM_LOCAL_API_ORIGIN: "http://127.0.0.1:1", CRM_LOCAL_TAU_ORIGIN: "http://127.0.0.1:1", CRM_LOCAL_GUIDE_ORIGIN: "http://127.0.0.1:1" }, stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
server.stdout.on("data", chunk => { output += chunk; });
server.stderr.on("data", chunk => { output += chunk; });
let browser;
try {
  for (let count = 0; count < 100; count++) {
    if (server.exitCode !== null) throw new Error(output);
    try { if ((await fetch(origin)).ok) break; } catch { /* owned process still starting */ }
    await pause(100);
    if (count === 99) throw new Error(output);
  }
  mode = "hang";
  const timeout = await probeBootstrap(origin + "/api/crm/v1/bootstrap/", { timeoutMs: 50 });
  assert.equal(timeout.ready, false);
  assert.match(timeout.message, /did not complete within 0.05 seconds/);
  assert.equal((await fetch(origin)).status, 200, "A bootstrap timeout must not stop Vite");
  mode = "failure";
  const rejected = await probeBootstrap(origin + "/api/crm/v1/bootstrap/");
  assert.equal(rejected.ready, false);
  assert.match(rejected.message, /503 \(CRM_NOT_READY\).*catalog: Main Sequence MetaTable catalog/);
  assert.equal(server.exitCode, null);
  browser = await chromium.launch({ headless: true, ...(process.env.CRM_TEST_CHROME ? { executablePath: process.env.CRM_TEST_CHROME } : {}) });
  mode = "hang";
  const entry = await browser.newPage();
  await entry.goto(origin);
  await entry.getByRole("heading", { name: "Opening ERP", exact: true }).waitFor();
  await assertCommandCenterApplicationShell(entry, { phase: "startup", navigationDepth: 2 });
  await entry.close();
  const errors = [];
  for (const width of [375, 768, 1280]) {
    const touch = width < 1024;
    const context = await browser.newContext({ viewport: { width, height: width === 375 ? 812 : 900 }, hasTouch: touch, isMobile: touch, reducedMotion: "reduce" });
    await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(String(error)));
    for (const dark of [false, true]) {
      mode = "failure";
      await page.goto(origin + "/prompts/new");
      await page.getByRole("heading", { name: "CRM is unavailable", exact: true }).waitFor();
      await page.evaluate(async darkMode => {
        const theme = await import("/tests/erp/crm/support/prompt-browser-api.ts");
        theme.applyThemePresetToRoot(document.documentElement, { theme: darkMode ? theme.mainSequenceSpaceTheme : theme.quartzLightTheme });
      }, dark);
      const status = page.locator("[data-cc-application-status-screen]");
      assert.match(await status.textContent(), /HTTP 503 \(CRM_NOT_READY\): CRM setup is incomplete/);
      assert.match(await status.textContent(), /catalog: Main Sequence MetaTable catalog did not respond within 75 seconds/);
      await assertCommandCenterApplicationShell(page, { phase: "startup", navigationDepth: 2 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, "Startup error must not overflow horizontally");
      await page.screenshot({ path: join(evidence, `error-${width}-${dark ? "dark" : "light"}.png`), fullPage: true });
      mode = "ready";
      await page.getByRole("button", { name: "Retry", exact: true }).focus();
      await page.keyboard.press("Enter");
      await page.getByRole("heading", { name: "New prompt", exact: true }).waitFor();
      await assertCommandCenterApplicationShell(page, { phase: "ready", navigationDepth: 2 });
      await assertCommandCenterPageLayout(page, { viewports: [{ width, height: width === 375 ? 812 : 900, pointer: touch ? "coarse" : "fine" }] });
    }
    await context.close();
  }
  // Exercise the browser's own elapsed deadline without waiting 110 seconds.
  const context = await browser.newContext();
  await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.addInitScript(() => {
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = milliseconds => timeout(milliseconds === 110_000 ? 50 : milliseconds);
  });
  const page = await context.newPage();
  for (const pendingMode of ["hang", "bodyhang"]) {
    mode = pendingMode;
    await page.goto(origin + "/prompts/new");
    await page.getByRole("heading", { name: "CRM is unavailable", exact: true }).waitFor();
    const message = await page.locator("[data-cc-application-status-screen]").textContent();
    assert.match(message, /No complete backend response was received/);
    assert.doesNotMatch(message, /API process is reachable/);
    assert.equal((await fetch(origin)).status, 200);
  }
  await context.close();
  assert.deepEqual(errors, []);
  console.log(`Bootstrap failure/deadline checks passed; Vite remained available and Retry recovered. ${calls} isolated GET requests. Screenshots: ${evidence}`);
} catch (error) {
  console.error(error.report ? JSON.stringify({ violations: error.report.violations }) : error);
  console.error(`Evidence: ${evidence}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  await new Promise(resolve => { if (server.exitCode !== null) resolve(); else server.once("exit", resolve); });
  api.closeAllConnections();
  await new Promise(resolve => api.close(resolve));
}
