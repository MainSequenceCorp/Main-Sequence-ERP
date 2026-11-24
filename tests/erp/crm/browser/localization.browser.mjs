// Cross-origin SDK host + actual ERP frontend + disposable, read-only HTTP fixture.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { setTimeout as pause } from "node:timers/promises";
import { COMMAND_CENTER_LAYOUT_VIEWPORTS, assertCommandCenterPageLayout } from "@dev-mainsequence/command-center-sdk/layout/testing";
import { assertCommandCenterApplicationShell } from "@dev-mainsequence/command-center-sdk/navigation/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const childOrigin = `http://127.0.0.1:${Number(process.env.CRM_LOCALE_TEST_PORT ?? 38954)}`;
const actor = "11111111-1111-4111-8111-111111111111";
const release = "22222222-2222-4222-8222-222222222222";
const reads = [];
const errors = [];
let directoryStatus = 403;
const fixture = createServer((request, response) => {
  response.setHeader("access-control-allow-origin", childOrigin);
  response.setHeader("access-control-allow-methods", "GET, OPTIONS");
  response.setHeader("access-control-allow-headers", "authorization, content-type, x-resource-release-uid");
  if (request.method === "OPTIONS") { response.writeHead(204).end(); return; }
  const url = new URL(request.url, "http://fixture.invalid");
  if (url.pathname === "/") {
    response.setHeader("content-type", "text/html");
    response.end(`<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script type="module" src="${childOrigin}/tests/erp/crm/support/localization-host.ts"></script></body></html>`);
    return;
  }
  assert.equal(request.method, "GET", "Language verification must not write CRM data");
  assert.equal(request.headers["x-resource-release-uid"], release);
  reads.push(url.pathname);
  const send = data => { response.setHeader("content-type", "application/json"); response.end(JSON.stringify(data)); };
  if (url.pathname === "/api/erp/v1/bootstrap/") return send({
    modules: [{ key: "crm", title: "CRM", provisioned: true, active: true, can_access: true, prerequisites: ["base"] }],
    preferences: { hidden_module_keys: [], version: 0 }, policy_version: 1, can_manage: false, organization_environment_uid: actor,
  });
  if (url.pathname === "/api/base/v1/ready/") {
    response.statusCode = directoryStatus;
    return send({ error: { message: directoryStatus === 403 ? "Fixture Directory route denied" : "Fixture Directory route unavailable" } });
  }
  if (url.pathname === "/api/crm/v1/bootstrap/") return send({
    application_version: "isolated-language-fixture", current_user: { uid: actor, display_name: "Language fixture", selectable: true },
    capabilities: ["crm.read", "crm.create"],
    settings: { configuration_version: 1, default_currency: "EUR", timezone: "Europe/Vienna", company_sectors: [], contact_statuses: [], deal_categories: [], task_types: [] },
    default_pipeline_uid: actor, limits: { list_page_max: 100 }, modules: {},
    readiness: { status: "ready", checks: [] }, assistant: { enabled: false, runtime: null, agent_uid: null, environment_uid: null, display_name: null },
  });
  const resource = url.pathname.split("/")[4];
  if (url.pathname.endsWith("/discovery/")) return send({
    contract: "command-center.resource_discovery@v1",
    resource: { id: resource, label: resource === "contacts" ? "Contacts" : "Prompts", item_label: resource === "contacts" ? "Contact" : "Prompt", identity: { fields: ["uid"] } },
    list: { controls: { search: null, filters: [], ordering: [] }, columns: [{ id: "identity", header: "Name", value_path: "display_name", data_type: "text", default_visible: true, hideable: false, importance: "primary" }] },
    bulk_actions: [],
  });
  if (url.pathname === "/api/crm/v1/contacts/" || url.pathname === "/api/crm/v1/prompts/") {
    const pageIndex = Number(url.searchParams.get("page_index") ?? 0), pageSize = Number(url.searchParams.get("page_size") ?? 25);
    const all = resource === "contacts" ? Array.from({ length: 26 }, (_, index) => ({ uid: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`, display_name: `Fixture contact ${index + 1}`, version: 1 })) : [];
    return send({ items: all.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize), pageInfo: { pageIndex, pageSize, totalItems: all.length, hasNextPage: (pageIndex + 1) * pageSize < all.length, hasPreviousPage: pageIndex > 0 } });
  }
  response.writeHead(404).end(JSON.stringify({ error: { message: "Unconfigured language fixture route" } }));
});
await new Promise(resolve => fixture.listen(0, "127.0.0.1", resolve));
const hostOrigin = `http://127.0.0.1:${fixture.address().port}`;
const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", new URL(childOrigin).port, "--strictPort"], {
  env: { ...process.env, VITE_COMMAND_CENTER_ORIGIN: hostOrigin, VITE_ERP_FASTAPI_RELEASE_UID: release, VITE_CRM_FASTAPI_RELEASE_UID: actor, ERP_LOCAL_API_ORIGIN: "http://127.0.0.1:1", CRM_LOCAL_GUIDE_ORIGIN: "http://127.0.0.1:1" },
  stdio: ["ignore", "pipe", "pipe"],
});
let output = "", browser;
vite.stdout.on("data", chunk => { output += chunk; });
vite.stderr.on("data", chunk => { output += chunk; });

async function openHost(viewport) {
  const touch = viewport.pointer === "coarse";
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, hasTouch: touch, isMobile: touch, reducedMotion: "reduce" });
  await context.route("**/*", route => [hostOrigin, childOrigin].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(String(error)));
  await page.goto(`${hostOrigin}/?childOrigin=${encodeURIComponent(childOrigin)}`);
  const frame = await page.locator("iframe").elementHandle().then(handle => handle.contentFrame());
  await frame.getByRole("button", { name: "Weiter", exact: true }).waitFor();
  await frame.waitForFunction(() => document.documentElement.lang === "de");
  return { context, page, frame };
}

const shellCounts = page => page.evaluate(() => ({ ...window.localeFixtureCounts }));
const bootstrapCount = () => reads.filter(path => path === "/api/crm/v1/bootstrap/").length;
const locale = async (page, frame, next) => {
  await page.evaluate(value => window.changeFixtureLocale(value), next);
  await frame.waitForFunction(value => document.documentElement.lang === value, ["en", "de", "es", "fr", "it"].includes(next) ? next : next.startsWith("de-") ? "de" : "en");
};

try {
  for (let index = 0; index < 100; index++) {
    if (vite.exitCode !== null) throw new Error(output);
    try { if ((await fetch(childOrigin)).ok) break; } catch { /* owned Vite is starting */ }
    await pause(100);
    if (index === 99) throw new Error(output);
  }
  browser = await chromium.launch({ headless: true, ...(process.env.CRM_TEST_CHROME ? { executablePath: process.env.CRM_TEST_CHROME } : {}) });
  const { context, page, frame } = await openHost({ width: 1280, height: 900, pointer: "fine" });
  await frame.getByRole("button", { name: "Weiter", exact: true }).press("Enter");
  await frame.getByText("Fixture contact 26", { exact: true }).waitFor();
  const initial = await shellCounts(page), initialReads = reads.length, initialBootstrap = bootstrapCount();
  assert.equal(initial.credentials, 1, "Settings and CRM use the same delegated credential");
  for (const [tag, nextLabel] of [["es", "Siguiente"], ["fr", "Suivant"], ["it", "Successivo"], ["en", "Next"], ["de-AT", "Weiter"], ["sv-SE", "Next"]]) {
    await locale(page, frame, tag);
    await frame.getByRole("button", { name: nextLabel, exact: true }).waitFor();
    assert.equal(await frame.getByText("Fixture contact 26", { exact: true }).isVisible(), true);
  }
  assert.deepEqual(await shellCounts(page), initial, "Language-only changes must preserve iframe, handshake, and credentials");
  assert.equal(reads.length, initialReads, "Language-only changes must not reload lists or discovery");
  assert.equal(bootstrapCount(), initialBootstrap);
  await locale(page, frame, "de");
  await page.evaluate(() => window.sendLegacyFixtureContext());
  await frame.waitForFunction(() => document.documentElement.lang === "en");
  await frame.getByRole("button", { name: "Next", exact: true }).waitFor();

  for (const [status, message] of [[403, "Fixture Directory route denied"], [404, "Fixture Directory route unavailable"]]) {
    directoryStatus = status;
    await frame.getByRole("link", { name: "Business Directory", exact: true }).click();
    await frame.locator('a[data-cc-navigation-destination][href="/directory/people"]').click();
    await frame.getByText(message, { exact: true }).waitFor();
    await assertCommandCenterApplicationShell(frame, { phase: "ready", navigationDepth: 2 });
    await frame.getByRole("link", { name: "CRM", exact: true }).click();
    await frame.getByRole("link", { name: "Contacts", exact: true }).click();
    await frame.getByRole("heading", { name: "Contacts", exact: true }).waitFor();
  }
  assert.equal(reads.filter(path => path === "/api/base/v1/ready/").length, 2);
  assert.equal((await shellCounts(page)).credentials, initial.credentials, "Business Directory reuses the ERP release credential");

  await frame.locator('a[href="/prompts"]').click();
  await frame.getByRole("button", { name: "New prompt", exact: true }).click();
  const name = frame.getByRole("textbox", { name: "Name", exact: true });
  await name.fill("Unsaved language-switch draft");
  const input = await name.elementHandle(), beforeDraft = await shellCounts(page), beforeDraftBootstrap = bootstrapCount();
  for (const tag of ["de", "es", "fr", "it", "en"]) {
    await locale(page, frame, tag);
    assert.equal(await name.inputValue(), "Unsaved language-switch draft");
    assert.equal(await input.evaluate(element => element.isConnected), true, "The input must not remount");
  }
  await assertCommandCenterApplicationShell(frame, { phase: "ready", navigationDepth: 2 });
  assert.deepEqual(await shellCounts(page), beforeDraft);
  assert.equal(bootstrapCount(), beforeDraftBootstrap);
  assert.equal(new URL(frame.url()).pathname, "/prompts/new");
  await context.close();

  for (const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS) {
    const { context, page, frame } = await openHost(viewport);
    const adapter = { evaluate: frame.evaluate.bind(frame), setViewportSize: page.setViewportSize.bind(page), viewportSize: page.viewportSize.bind(page) };
    const foregrounds = [];
    for (const dark of [false, true]) {
      await page.evaluate(value => window.changeFixtureTheme(value), dark);
      await frame.waitForFunction(theme => document.documentElement.dataset.theme === theme, dark ? "main-sequence-space" : "quartz-light");
      // The controls transition their colors after the root tokens change.
      await frame.waitForFunction(() => {
        const probe = document.createElement("span");
        probe.style.cssText = "color:var(--foreground);border-color:var(--border)";
        document.body.append(probe);
        const actual = getComputedStyle(document.querySelector(".cc-resource-pagination__button--direction"));
        const expected = getComputedStyle(probe);
        const settled = actual.color === expected.color && actual.borderTopColor === expected.borderTopColor;
        probe.remove();
        return settled;
      });
      await assertCommandCenterApplicationShell(frame, { phase: "ready", navigationDepth: 2 });
      await assertCommandCenterPageLayout(adapter, { viewports: [viewport] });
      const colors = await frame.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.cssText = "color:var(--foreground);border-color:var(--border)";
        document.body.append(probe);
        const button = getComputedStyle(document.querySelector(".cc-resource-pagination__button--direction"));
        const tokens = getComputedStyle(probe);
        const result = { color: button.color, expectedColor: tokens.color, border: button.borderTopColor, expectedBorder: tokens.borderTopColor };
        probe.remove();
        return result;
      });
      assert.equal(colors.color, colors.expectedColor);
      assert.equal(colors.border, colors.expectedBorder);
      foregrounds.push(colors.color);
      assert.equal(await frame.getByRole("button", { name: "Weiter", exact: true }).isVisible(), true);
    }
    assert.notEqual(foregrounds[0], foregrounds[1], "Localized controls must consume the changed theme tokens");
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log("Locale browser checks passed: five languages, regional/unsupported/legacy fallback, stable pagination/draft/credentials/bootstrap, and six SDK viewports in both themes. Only disposable fixture reads were used.");
} catch (error) {
  console.error(error.report ? JSON.stringify(error.report) : error);
  console.error(output.slice(-2500));
  process.exitCode = 1;
} finally {
  await browser?.close();
  vite.kill("SIGTERM");
  await new Promise(resolve => vite.exitCode !== null ? resolve() : vite.once("exit", resolve));
  fixture.closeAllConnections();
  await new Promise(resolve => fixture.close(resolve));
}
