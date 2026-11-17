// Real browser UI checks with an in-memory HTTP fixture, never the developer API.
// NODE_PATH may point to the workspace's bundled playwright installation.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { assertCommandCenterPageLayout } from "@dev-mainsequence/command-center-sdk/layout/testing";
import { assertCommandCenterApplicationShell } from "@dev-mainsequence/command-center-sdk/navigation/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const port = Number(process.env.CRM_PROMPT_TEST_PORT ?? 38944);
assert.ok(Number.isInteger(port) && port >= 1024 && port <= 65535);
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
  env: { ...process.env, CRM_LOCAL_API_ORIGIN: "http://127.0.0.1:1", CRM_LOCAL_GUIDE_ORIGIN: "http://127.0.0.1:1" }, stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
server.stdout.on("data", chunk => { serverOutput += chunk; });
server.stderr.on("data", chunk => { serverOutput += chunk; });
const evidence = await mkdtemp(join(tmpdir(), "crm-prompts-browser-"));
const records = new Map();
const calls = [];
const stamp = "2026-10-13T12:00:00Z";
const actor = "11111111-1111-4111-8111-111111111111";
const markdown = "# Fixed instructions\n\nHello **world** and {{ contact.first_name }}.\n\n- One\n- Two\n\n```python\nprint('{literal}')\n```\n\n| Key | Value |\n| --- | --- |\n| Fixed | Markdown |\n";
let conflictNext = false;
let uncertainNext = false;
let listErrorNext = false;
let browser;

async function fixture(route) {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin !== origin) return route.abort();
  if (url.pathname.startsWith("/docs/")) {
    const file = join("dist", url.pathname.slice(1), url.pathname.endsWith("/") ? "index.html" : "");
    return route.fulfill({ path: file });
  }
  if (!url.pathname.startsWith("/api/") && !url.pathname.startsWith("/extensions/")) return route.continue();
  const method = request.method();
  const body = request.postDataJSON();
  calls.push({ method, path: url.pathname, query: Object.fromEntries(url.searchParams), body });
  const send = (payload, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(payload) });
  if (url.pathname === "/api/crm/v1/bootstrap/") return send({
    application_version: "isolated-browser-fixture", current_user: { uid: actor, display_name: "Isolated Fixture User", selectable: true },
    capabilities: ["crm.read", "crm.create", "crm.edit", "crm.archive"],
    settings: { configuration_version: 1, default_currency: "USD", timezone: "UTC", company_sectors: [], contact_statuses: [], deal_categories: [], task_types: [] },
    default_pipeline_uid: actor, limits: { list_page_max: 100, bulk_explicit_max: 200, upload_bytes_max: 20971520, transfer_rows_max: 20000 },
    modules: { solution_selling: false, google_workspace: false }, readiness: { status: "ready", checks: [] },
    assistant: { enabled: false, runtime: null, agent_uid: null, environment_uid: null, display_name: null },
  });
  const base = "/api/crm/v1/prompts/";
  if (method === "GET" && (url.pathname === base || url.pathname === base + "discovery/")) {
    const filters = JSON.parse(url.searchParams.get("filters") ?? "{}");
    if ("archived" in filters && typeof filters.archived !== "boolean") {
      return send({ error: { message: "Invalid filters.archived: expected a boolean" } }, 400);
    }
  }
  if (url.pathname === base + "discovery/") return send({ contract: "command-center.resource_discovery@v1",
    resource: { id: "prompts", label: "Prompts", item_label: "Prompt", identity: { fields: ["uid"] } },
    list: { controls: { search: { placeholder: "Search prompts", fields: ["name", "description"] }, filters: [], ordering: ["name", "created_at", "updated_at"] },
      columns: ["name", "description", "updated_at"].map((key, index) => ({ id: key.replaceAll("_", "-"), header: ["Prompt", "Description", "Updated"][index], value_path: key, data_type: "text", default_visible: true, hideable: index !== 0, importance: ["primary", "secondary", "tertiary"][index], ...(key !== "description" ? { sortable_key: key } : {}) })) }, bulk_actions: [],
  });
  if (url.pathname === base && method === "GET") {
    if (listErrorNext) { listErrorNext = false; return send({ error: { message: "Isolated list failure" } }, 503); }
    const filter = JSON.parse(url.searchParams.get("filters") ?? "{}");
    const search = (url.searchParams.get("search") ?? "").toLowerCase();
    const pageIndex = Number(url.searchParams.get("page_index") ?? 0), pageSize = Number(url.searchParams.get("page_size") ?? 25);
    const selected = [...records.values()].filter(item => !!item.archived_at === (filter.archived === true) && `${item.name} ${item.description ?? ""}`.toLowerCase().includes(search));
    return send({ items: selected.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize).map(({ content_markdown: _body, ...metadata }) => metadata),
      pageInfo: { pageIndex, pageSize, totalItems: selected.length, hasNextPage: selected.length > (pageIndex + 1) * pageSize, hasPreviousPage: pageIndex > 0 } });
  }
  if (url.pathname === base && method === "POST") {
    const item = { ...body, uid: randomUUID(), version: 1, archived_at: null, created_at: stamp, updated_at: stamp, created_by_uid: actor, updated_by_uid: actor };
    records.set(item.uid, item); return send(item, 201);
  }
  const match = url.pathname.match(/^\/api\/crm\/v1\/prompts\/([^/]+)\/(archive\/|restore\/)?$/);
  if (match) {
    const item = records.get(match[1]);
    if (!item) return send({ error: { message: "Prompt not found" } }, 404);
    if (method === "GET") return send(item);
    if (conflictNext) { conflictNext = false; item.version += 1; item.content_markdown = "# Another author's saved content"; return send({ error: { message: "Record version changed" } }, 409); }
    if (body.expected_version !== item.version) return send({ error: { message: "Stale version" } }, 409);
    if (method === "PATCH") Object.assign(item, body.changes, { version: item.version + 1 });
    else if (method === "POST" && match[2]) Object.assign(item, { archived_at: match[2] === "archive/" ? stamp : null, version: item.version + 1 });
    else return send({ error: { message: "Unexpected fixture request" } }, 405);
    if (uncertainNext) { uncertainNext = false; return route.abort(); }
    return send(item);
  }
  if (method === "GET" && url.pathname === "/api/crm/v1/contacts/") return send({ items: [], pageInfo: { pageIndex: 0, pageSize: 25, totalItems: 0, hasNextPage: false, hasPreviousPage: false } });
  return send({ error: { message: `Unconfigured isolated fixture: ${method} ${url.pathname}` } }, 404);
}

try {
  for (let count = 0; count < 100; count++) {
    if (server.exitCode !== null) throw new Error(serverOutput);
    try { if ((await fetch(origin)).ok) break; } catch { /* wait for our owned server */ }
    await pause(100);
    if (count === 99) throw new Error(`Fixture Vite did not start: ${serverOutput}`);
  }
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await context.route("**/*", fixture);
  await page.goto(origin + "/prompts");
  await page.getByText("No prompts yet. Create a prompt to save Markdown instructions.", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Status", exact: true }).click();
  await page.getByRole("option", { name: "Archived", exact: true }).click();
  await page.getByText("No archived prompts.", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Status", exact: true }).click();
  await page.getByRole("option", { name: "Active", exact: true }).click();
  await page.getByText("No prompts yet. Create a prompt to save Markdown instructions.", { exact: true }).waitFor();
  const helpOpened = context.waitForEvent("page");
  await page.getByRole("button", { name: "Prompt help", exact: true }).click();
  const help = await helpOpened;
  await help.waitForURL(origin + "/docs/prompts/");
  await help.close();
  await page.getByRole("button", { name: "New prompt", exact: true }).click();
  await assertCommandCenterApplicationShell(page, { phase: "ready", navigationDepth: 1 });
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Browser-only prompt");
  const rich = page.getByRole("textbox", { name: "Markdown content", exact: true });
  await rich.fill("Hello fixed {{ literal }}");
  await rich.press("ControlOrMeta+A");
  await page.getByRole("radio", { name: "Bold", exact: true }).click();
  await page.getByRole("button", { name: "Source", exact: true }).click();
  assert.match(await rich.inputValue(), /\{\{ literal \}\}/);
  assert.match(await rich.inputValue(), /\*\*/, "The formatted toolbar must change Markdown, not only presentation");
  await rich.fill(markdown);
  await page.getByRole("button", { name: "Formatted", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown content", exact: true }).waitFor();
  await assertCommandCenterPageLayout(page, { viewports: [{ width: 1280, height: 900, pointer: "fine" }] });
  await page.getByRole("button", { name: "Source", exact: true }).click();
  assert.equal(await rich.inputValue(), markdown, "Switching modes without editing must preserve exact Markdown");
  await page.getByRole("button", { name: "Save prompt", exact: true }).click();
  await page.getByRole("button", { name: "Edit prompt", exact: true }).waitFor();
  const item = [...records.values()][0];
  assert.equal(item.content_markdown, markdown);
  assert.equal(calls.filter(call => call.method === "POST" && call.path === "/api/crm/v1/prompts/").length, 1);
  await page.getByRole("button", { name: "Copy Markdown", exact: true }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), markdown);

  // A stale save must preserve the draft and require a fresh read and explicit decision.
  await page.getByRole("button", { name: "Edit prompt", exact: true }).click();
  await page.getByRole("button", { name: "Source", exact: true }).click();
  const draft = markdown + "\nMy kept draft.\n";
  await rich.fill(draft); conflictNext = true;
  await page.getByRole("button", { name: "Save prompt", exact: true }).click();
  await page.getByRole("button", { name: "Read latest saved version", exact: true }).waitFor();
  assert.equal(await rich.inputValue(), draft);
  assert.ok(await page.getByRole("button", { name: "Save prompt", exact: true }).isDisabled());
  await page.getByRole("button", { name: "Read latest saved version", exact: true }).click();
  await page.getByRole("button", { name: "Keep draft against this version", exact: true }).click();
  await page.getByRole("button", { name: "Save prompt", exact: true }).click();
  await page.getByRole("button", { name: "Edit prompt", exact: true }).waitFor();
  assert.equal(item.content_markdown, draft); assert.equal(item.version, 3);

  // Unsaved navigation/back never silently destroys content.
  await page.getByRole("button", { name: "Edit prompt", exact: true }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Unsaved name");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  assert.equal(await page.getByRole("textbox", { name: "Name", exact: true }).inputValue(), "Unsaved name");
  await page.goBack();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  assert.equal(await page.getByRole("textbox", { name: "Name", exact: true }).inputValue(), "Unsaved name");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Discard changes", exact: true }).click();

  await page.getByRole("button", { name: "Archive prompt", exact: true }).click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await page.getByRole("button", { name: "Restore prompt", exact: true }).waitFor();
  assert.ok(item.archived_at);
  await page.getByRole("button", { name: "Restore prompt", exact: true }).click();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("button", { name: "Edit prompt", exact: true }).waitFor();
  assert.equal(item.archived_at, null);

  // Safe rendering and uncertain-save protection, including a committed-but-lost response.
  await page.getByRole("button", { name: "Edit prompt", exact: true }).click();
  await page.getByRole("button", { name: "Source", exact: true }).click();
  const hostile = `${markdown}\n<script>window.__promptXss = true</script>\n\n[Unsafe](javascript:alert(1))\n\n![Remote](https://tracking.invalid/pixel)\n`;
  await rich.fill(hostile);
  assert.equal(await page.locator('a[href^="javascript:"]').count(), 0);
  assert.equal(await page.locator('img[src^="https://tracking.invalid"]').count(), 0);
  assert.equal(await page.evaluate(() => window.__promptXss), undefined);
  await page.getByRole("button", { name: "Formatted", exact: true }).click();
  await page.getByText("This Markdown needs source mode. Your original content is preserved.").waitFor();
  assert.equal(await rich.inputValue(), hostile, "Unsupported content must not be silently dropped by the formatted editor");
  uncertainNext = true;
  await page.getByRole("button", { name: "Save prompt", exact: true }).click();
  await page.getByText(/The save outcome is uncertain/).waitFor();
  assert.equal(await rich.inputValue(), hostile);
  assert.ok(await page.getByRole("button", { name: "Save prompt", exact: true }).isDisabled());
  await page.getByRole("button", { name: "Read latest saved version", exact: true }).click();
  await page.getByRole("button", { name: "Use saved content", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  // Route, table/editor geometry, and dark/light consumption at all required viewports.
  const touchUid = randomUUID();
  records.set(touchUid, { ...item, uid: touchUid, name: "Touch-only fixture", content_markdown: markdown });
  for (const width of [375, 768, 1280]) {
    const touch = width < 1024;
    const touchContext = touch ? await browser.newContext({ viewport: { width, height: 900 }, hasTouch: true, isMobile: true }) : null;
    const screen = touchContext ? await touchContext.newPage() : page;
    if (touch) {
      await screen.route("**/*", fixture);
      await screen.goto(`${origin}/prompts/${touchUid}`);
      await screen.getByRole("button", { name: "Edit prompt", exact: true }).click();
      await screen.getByRole("textbox", { name: "Markdown content", exact: true }).waitFor();
    }
    await screen.setViewportSize({ width, height: 900 });
    for (const dark of [false, true]) {
      await screen.evaluate(async darkMode => {
        const module = await import("/tests/erp/crm/support/prompt-browser-api.ts");
        module.applyThemePresetToRoot(document.documentElement, { theme: darkMode ? module.mainSequenceSpaceTheme : module.quartzLightTheme });
      }, dark);
      assert.ok(await screen.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `No page overflow at ${width}`);
      await assertCommandCenterApplicationShell(screen, { phase: "ready", navigationDepth: 1 });
      await assertCommandCenterPageLayout(screen, { viewports: [{ width, height: 900, pointer: touch ? "coarse" : "fine" }] });
      await screen.screenshot({ path: join(evidence, `prompt-${width}-${dark ? "dark" : "light"}.png`), fullPage: true });
    }
    await touchContext?.close();
  }
  // Dense metadata lists, long labels, reduced motion, and read-error recovery.
  for (let index = 0; index < 60; index++) {
    const uid = randomUUID();
    records.set(uid, { ...item, uid, name: `Long label ${index} ${"reference instructions ".repeat(9)}`, content_markdown: markdown.repeat(20) });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin + "/prompts");
  await page.getByText(records.get([...records.keys()][2]).name, { exact: true }).waitFor();
  await assertCommandCenterPageLayout(page, { viewports: [{ width: 1280, height: 900, pointer: "fine" }] });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  listErrorNext = true;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await page.getByText(/Isolated list failure/).waitFor();
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await page.getByText(records.get([...records.keys()][2]).name, { exact: true }).waitFor();
  assert.equal(errors.length, 0, errors.join("\n"));
  assert.ok(calls.some(call => call.path === "/api/crm/v1/prompts/" && call.query.page_size === "50"));
  assert.ok(calls.every(call => !call.path.startsWith("/extensions/")), "Core prompts work without extensions");
  console.log(`Prompt browser checks passed; ${calls.length} isolated fixture requests. Screenshots: ${evidence}`);
} catch (error) {
  console.error(error.report ? JSON.stringify({ violations: error.report.violations }, null, 2) : error);
  console.error(`Screenshots directory: ${evidence}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  await new Promise(resolve => { if (server.exitCode !== null) resolve(); else server.once("exit", resolve); });
  // Keep screenshots as failure/verification evidence, remove only our own empty temp directory.
  if (records.size === 0) await rm(evidence, { recursive: true, force: true });
}
