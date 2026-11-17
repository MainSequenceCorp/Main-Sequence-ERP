import { tmpdir } from "node:os";
import { join } from "node:path";
// Real UI with an owned Vite server and in-memory API; no live CRM/provider calls.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import { assertCommandCenterPageLayout, COMMAND_CENTER_LAYOUT_VIEWPORTS } from "@dev-mainsequence/command-center-sdk/layout/testing";
import { assertCommandCenterApplicationShell } from "@dev-mainsequence/command-center-sdk/navigation/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const port = 38947;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
  env: { ...process.env, CRM_LOCAL_API_ORIGIN: "http://127.0.0.1:1", CRM_LOCAL_GUIDE_ORIGIN: "http://127.0.0.1:1" }, stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
server.stdout.on("data", chunk => { output += chunk; });
server.stderr.on("data", chunk => { output += chunk; });
const actor = randomUUID(), contact = randomUUID(), company = randomUUID(), legacy = randomUUID();
const stamp = "2026-10-15T12:00:00Z";
const base = "/extensions/solution-selling/prompters/";
const records = new Map([[legacy, { uid: legacy, name: "Legacy template", kind: "open label", description: null, template: "Hello {{ contact.first_name }}!", version: 1, created_at: stamp, updated_at: stamp, archived_at: null }]]);
const calls = [];
let browser, validationDelay = 0, validationError = false;
const pageInfo = { pageIndex: 0, pageSize: 25, totalItems: 1, hasNextPage: false, hasPreviousPage: false };

function preview(item, text, subject) {
  const max_characters = item.constraints?.max_characters ?? null;
  const max_subject_characters = item.constraints?.max_subject_characters ?? null;
  const character_count = Array.from(text).length;
  const subject_character_count = subject === null ? null : Array.from(subject).length;
  const violations = [];
  if (max_characters !== null && character_count > max_characters) violations.push({ field: "text", code: "max_characters_exceeded", actual: character_count, limit: max_characters });
  if (max_subject_characters !== null && subject_character_count !== null && subject_character_count > max_subject_characters) violations.push({ field: "subject", code: "max_characters_exceeded", actual: subject_character_count, limit: max_subject_characters });
  return { text, subject, character_count, subject_character_count, max_characters, max_subject_characters, is_valid: !violations.length, violations };
}

async function fixture(route) {
  const request = route.request(), url = new URL(request.url());
  if (url.origin !== origin) return route.abort();
  if (!url.pathname.startsWith("/api/") && !url.pathname.startsWith("/extensions/")) return route.continue();
  const method = request.method(), body = request.postDataJSON();
  calls.push({ path: url.pathname, method, body });
  const send = (payload, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(payload) });
  if (url.pathname === "/api/crm/v1/bootstrap/") return send({
    application_version: "isolated-prompter-fixture", current_user: { uid: actor, display_name: "Fixture User", selectable: true },
    capabilities: ["crm.read", "crm.create", "crm.edit", "crm.archive"],
    settings: { configuration_version: 1, default_currency: "USD", timezone: "UTC", company_sectors: [], contact_statuses: [], deal_categories: [], task_types: [] },
    default_pipeline_uid: actor, limits: { list_page_max: 100, bulk_explicit_max: 200, upload_bytes_max: 20971520, transfer_rows_max: 20000 },
    modules: { solution_selling: true, google_workspace: false }, readiness: { status: "ready", checks: [] },
    assistant: { enabled: false, runtime: null, agent_uid: null, environment_uid: null, display_name: null },
  });
  if (url.pathname === base + "discovery/") return send({ contract: "command-center.resource_discovery@v1", resource: { id: "prompters", label: "Prompters", item_label: "Prompter", identity: { fields: ["uid"] } }, list: { controls: { search: { placeholder: "Search prompters", fields: ["name", "kind", "description"] }, filters: [], ordering: [] }, columns: [{ id: "identity", header: "Prompter", value_path: "name", data_type: "text", default_visible: true, hideable: false, importance: "primary" }] }, bulk_actions: [] });
  if (url.pathname === base) {
    if (method === "GET") return send({ items: [...records.values()], pageInfo: { ...pageInfo, totalItems: records.size } });
    if (method === "POST") {
      const item = { ...body, uid: randomUUID(), version: 1, archived_at: null, created_at: stamp, updated_at: stamp };
      records.set(item.uid, item); return send(item, 201);
    }
  }
  const match = url.pathname.match(/^\/extensions\/solution-selling\/prompters\/([^/]+)\/(render\/|validate\/)?$/);
  if (match) {
    const item = records.get(match[1]);
    if (!item) return send({ error: { message: "Unavailable template" } }, 404);
    if (method === "GET") return send(item);
    if (method === "PATCH") {
      if (body.expected_version !== item.version) return send({ error: { message: "Stale version" } }, 409);
      Object.assign(item, body.changes, { version: item.version + 1 }); return send(item);
    }
    if (match[2] === "render/") {
      const render = text => text.replaceAll("{{ contact.first_name }}", "Ada");
      return send(preview(item, render(item.template), item.subject_template == null ? null : render(item.subject_template)));
    }
    if (match[2] === "validate/") {
      await pause(validationDelay);
      if (validationError) return send({ error: { message: "Validation temporarily unavailable" } }, 503);
      return send(preview(item, body.text, body.subject ?? null));
    }
  }
  for (const [resource, uid, values] of [["contacts", contact, { display_name: "Ada", first_name: "Ada" }], ["companies", company, { name: "Example Company" }]]) {
    if (url.pathname === `/api/crm/v1/${resource}/`) return send({ items: [{ uid, ...values }], pageInfo });
    if (url.pathname === `/api/crm/v1/${resource}/${uid}/`) return send({ uid, ...values });
  }
  return send({ error: { message: "Unconfigured isolated request" } }, 404);
}

async function selectContext(page) {
  await page.getByRole("button", { name: "Contact", exact: true }).click();
  await page.getByRole("option", { name: "Ada", exact: true }).click();
  await page.getByRole("button", { name: "Company", exact: true }).click();
  await page.getByRole("option", { name: "Example Company", exact: true }).click();
}

async function applyTheme(page, dark) {
  await page.evaluate(async darkMode => {
    const module = await import("/tests/erp/crm/support/prompt-browser-api.ts");
    module.applyThemePresetToRoot(document.documentElement, { theme: darkMode ? module.mainSequenceSpaceTheme : module.quartzLightTheme });
    // Let finite CSS transitions settle before inspecting component colors.
    await new Promise(requestAnimationFrame);
    await Promise.all(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => {})));
    for (const control of document.querySelectorAll(".solution-editor .cc-input, .solution-editor .cc-textarea, .solution-render .cc-textarea, .solution-render .cc-resource-picker__trigger")) {
      const probe = document.createElement("span");
      probe.style.backgroundColor = "var(--background)";
      probe.style.color = "var(--foreground)";
      control.parentElement.appendChild(probe);
      const actual = getComputedStyle(control), expected = getComputedStyle(probe);
      const observed = { background: actual.backgroundColor, color: actual.color, expectedBackground: expected.backgroundColor, expectedColor: expected.color, theme: document.documentElement.dataset.theme, width: innerWidth };
      const matches = actual.backgroundColor === expected.backgroundColor && actual.color === expected.color;
      probe.remove();
      if (!matches) throw new Error(`Prompter control colors did not follow the applied theme tokens: ${JSON.stringify(observed)}`);
    }
  }, dark);
}

try {
  for (let n = 0; n < 100; n++) {
    if (server.exitCode !== null) throw new Error(output);
    try { if ((await fetch(origin)).ok) break; } catch { /* owned server startup */ }
    await pause(100);
    if (n === 99) throw new Error(output);
  }
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  await context.route("**/*", fixture);
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.goto(origin + "/solution-selling/prompters");
  await page.getByRole("button", { name: "New prompter", exact: true }).click();
  await page.getByRole("textbox", { name: "Prompter name", exact: true }).fill("Subject and limits fixture");
  await page.getByRole("textbox", { name: "Kind", exact: true }).fill("any open purpose");
  await page.getByRole("textbox", { name: "Body template", exact: true }).fill("Hello {{ contact.first_name }}!");
  await page.getByRole("textbox", { name: "Subject template", exact: true }).fill("To {{ contact.first_name }}");
  await page.getByRole("spinbutton", { name: "Body character limit", exact: true }).fill("8");
  await page.getByRole("spinbutton", { name: "Subject character limit", exact: true }).fill("5");
  await assertCommandCenterApplicationShell(page, { phase: "ready", navigationDepth: 2 });
  await assertCommandCenterPageLayout(page, { viewports: [{ width: 1280, height: 900, pointer: "fine" }] });
  await page.getByRole("button", { name: "Create prompter", exact: true }).click();
  await page.getByRole("button", { name: "Edit prompter", exact: true }).waitFor();
  const item = [...records.values()].find(row => row.name === "Subject and limits fixture");
  assert.deepEqual(item.constraints, { max_characters: 8, max_subject_characters: 5 });
  await page.getByRole("tab", { name: "Render draft", exact: true }).click();
  await selectContext(page);
  await page.getByRole("button", { name: "Render draft", exact: true }).click();
  const body = page.getByRole("textbox", { name: "Draft body", exact: true });
  const subject = page.getByRole("textbox", { name: "Draft subject", exact: true });
  await subject.waitFor();
  assert.equal(await body.inputValue(), "Hello Ada!");
  assert.equal(await subject.inputValue(), "To Ada");
  await page.getByText("Body exceeds its limit by 2 characters (10 / 8).", { exact: true }).waitFor();
  await page.getByText("Subject exceeds its limit by 1 character (6 / 5).", { exact: true }).waitFor();
  assert.equal(await body.getAttribute("aria-invalid"), "true");
  assert.equal(await subject.getAttribute("aria-invalid"), "true");
  await body.fill("😀a"); await subject.fill("😀");
  assert.equal(await page.getByRole("alert").count(), 0);
  await page.getByText("2 / 8 characters · 6 remaining", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Validate edited draft", exact: true }).click();
  await page.getByText("Draft meets the saved constraints.", { exact: true }).waitFor();
  item.constraints.max_characters = 1;
  await page.getByRole("button", { name: "Validate edited draft", exact: true }).click();
  await page.getByText("Body exceeds its limit by 1 character (2 / 1).", { exact: true }).waitFor();
  validationDelay = 500;
  await body.fill("a");
  await page.getByRole("button", { name: "Validate edited draft", exact: true }).click();
  await body.fill("latest edit");
  await page.getByRole("button", { name: "Validate edited draft", exact: true }).waitFor({ state: "visible" });
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some(button => button.textContent?.includes("Validate edited draft") && !button.disabled));
  assert.equal(await body.inputValue(), "latest edit");
  await page.getByText("Edited draft: validate it against the current saved constraints.", { exact: true }).waitFor();
  validationDelay = 0; validationError = true;
  await page.getByRole("button", { name: "Validate edited draft", exact: true }).click();
  await page.getByText("Validation temporarily unavailable", { exact: true }).waitFor();
  assert.equal(await body.inputValue(), "latest edit");
  validationError = false;
  // A coarse matrix entry does not change CSS pointer media queries: use a
  // real touch/mobile context for each coarse viewport, as the SDK requires.
  for (const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS) {
    const touch = viewport.pointer === "coarse";
    const matrixContext = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, hasTouch: touch, isMobile: touch, reducedMotion: "reduce" });
    await matrixContext.route("**/*", fixture);
    const screen = await matrixContext.newPage();
    await screen.goto(origin + `/solution-selling/prompters/${item.uid}`);
    await screen.getByRole("button", { name: "Edit prompter", exact: true }).click();
    await screen.getByRole("textbox", { name: "Subject template", exact: true }).waitFor();
    const backgrounds = [];
    for (const dark of [false, true]) {
      await applyTheme(screen, dark);
      await assertCommandCenterPageLayout(screen, { viewports: [viewport] });
      backgrounds.push(await screen.evaluate(() => getComputedStyle(document.body).backgroundColor));
    }
    assert.notEqual(backgrounds[0], backgrounds[1]);
    await screen.getByRole("button", { name: "Cancel", exact: true }).click();
    await screen.getByRole("tab", { name: "Render draft", exact: true }).click();
    await selectContext(screen);
    await screen.getByRole("button", { name: "Render draft", exact: true }).click();
    await screen.getByRole("textbox", { name: "Draft body", exact: true }).waitFor();
    for (const dark of [false, true]) {
      await applyTheme(screen, dark);
      await assertCommandCenterPageLayout(screen, { viewports: [viewport] });
      if (viewport.width === 375 || viewport.width === 1280) {
        await screen.getByRole("textbox", { name: "Draft subject", exact: true }).scrollIntoViewIfNeeded();
        await screen.screenshot({ path: join(tmpdir(), `crm-prompter-${viewport.width}-${dark ? "dark" : "light"}.png`), fullPage: true, animations: "disabled" });
      }
    }
    await matrixContext.close();
  }
  await page.goto(origin + `/solution-selling/prompters/${item.uid}`);
  await page.getByRole("button", { name: "Edit prompter", exact: true }).click();
  await page.getByRole("textbox", { name: "Subject template", exact: true }).fill("");
  await page.getByRole("spinbutton", { name: "Body character limit", exact: true }).fill("");
  await page.getByRole("spinbutton", { name: "Subject character limit", exact: true }).fill("");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page.getByRole("button", { name: "Edit prompter", exact: true }).waitFor();
  assert.equal(item.subject_template, null);
  assert.deepEqual(item.constraints, { max_characters: null, max_subject_characters: null });
  await page.goto(origin + `/solution-selling/prompters/${legacy}`);
  await page.getByRole("tab", { name: "Render draft", exact: true }).click();
  await selectContext(page);
  await page.getByRole("button", { name: "Render draft", exact: true }).click();
  await page.getByRole("textbox", { name: "Draft body", exact: true }).waitFor();
  assert.equal(await page.getByRole("textbox", { name: "Draft subject", exact: true }).count(), 0);
  assert.equal(records.get(legacy).template, "Hello {{ contact.first_name }}!");
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ status: "passed", createEditClear: true, legacy: true, independentLimits: true, unicode: true, serverRevalidation: true, staleResponsePreservesEdits: true, validationErrorPreservesEdits: true, layout: "SDK default viewport matrix in light/dark", apiCalls: calls.length }));
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
  await new Promise(resolve => { if (server.exitCode !== null) resolve(); else server.once("exit", resolve); });
}
