// Real browser UI checks for Outreach Sequences with an in-memory HTTP fixture, never the developer API.
// NODE_PATH may point to a bundled playwright installation.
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
const port = Number(process.env.CRM_OUTREACH_SEQUENCES_TEST_PORT ?? 38946);
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
  env: { ...process.env, CRM_LOCAL_API_ORIGIN: "http://127.0.0.1:1", CRM_LOCAL_GUIDE_ORIGIN: "http://127.0.0.1:1" }, stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
server.stdout.on("data", chunk => { serverOutput += chunk; });
server.stderr.on("data", chunk => { serverOutput += chunk; });
const evidence = await mkdtemp(join(tmpdir(), "crm-outreach-sequences-browser-"));
const stamp = "2026-10-24T12:00:00Z";
const actor = "11111111-1111-4111-8111-111111111111";
const contactUid = "22222222-2222-4222-8222-222222222222";
const promptUid = "33333333-3333-4333-8333-333333333333";
const audit = () => ({ created_at: stamp, updated_at: stamp, created_by_uid: actor, updated_by_uid: actor, archived_at: null });
const campaigns = new Map();
const participants = new Map();
const calls = [];
let outreachEnabled = true;
const page_ = (items, url) => { const pageIndex = Number(url.searchParams.get("page_index") ?? 0), pageSize = Number(url.searchParams.get("page_size") ?? 25); return { items: items.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize), pageInfo: { pageIndex, pageSize, totalItems: items.length, hasNextPage: false, hasPreviousPage: pageIndex > 0 } }; };
const prompt = { uid: promptUid, version: 1, name: "GPU first", description: "Lead with GPU hours", inputs: [{ key: "first_name", type: "string", required: false }], result_fields: [{ key: "message", type: "string", required: true }], content_markdown: "# Lead with GPU hours\n\nMention 100 free GPU hours.", ...audit() };
const contact = { uid: contactUid, version: 1, display_name: "Sarah Prospect", first_name: "Sarah", last_name: "Prospect", emails: [], phones: [], tag_uids: [], company_uid: null, company_name: null, owner_uid: null, status_key: null, last_seen: null, open_task_count: 0, socials: {}, ...audit() };

function validation(campaign) {
  const diagnostics = [];
  const active = campaign.steps.filter(step => !step.archived_at);
  if (!campaign.entry_step_uid) diagnostics.push({ code: "entry_missing", message: "Choose the entry step before activation" });
  for (const step of active) for (const outcome of step.outcomes) if (!campaign.transitions.some(t => t.from_step_uid === step.uid && t.outcome_key === outcome.key)) diagnostics.push({ code: "route_missing", message: `Outcome '${outcome.key}' needs a connection`, step_uid: step.uid });
  if (!active.length) diagnostics.push({ code: "graph_empty", message: "Add at least one step" });
  return { runnable: !diagnostics.length, diagnostics };
}
const detail = campaign => ({ ...campaign, validation: validation(campaign), comparisons: [], participant_counts: Object.fromEntries([...participants.values()].filter(p => p.campaign_uid === campaign.uid).reduce((m, p) => m.set(p.status, (m.get(p.status) ?? 0) + 1), new Map())) });

async function fixture(route) {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin !== origin) return route.abort();
  if (url.pathname === "/docs/outreach-sequences/") return route.fulfill({ contentType: "text/html", body: "<h1>Outreach Sequences Help</h1>" });
  if (!url.pathname.startsWith("/api/") && !url.pathname.startsWith("/extensions/")) return route.continue();
  const method = request.method();
  const body = request.postDataJSON();
  calls.push({ method, path: url.pathname, query: Object.fromEntries(url.searchParams), body });
  const send = (payload, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(payload) });
  if (url.pathname === "/api/erp/v1/bootstrap/") return send({
    modules: [{ key: "crm", title: "CRM", provisioned: true, active: true, can_access: true, prerequisites: ["base"] }],
    preferences: { hidden_module_keys: [], version: 1 }, policy_version: 1,
    can_manage: false, organization_environment_uid: actor,
  });
  if (url.pathname === "/api/crm/v1/bootstrap/") return send({
    application_version: "isolated-browser-fixture", current_user: { uid: actor, display_name: "Isolated Fixture User", selectable: true },
    capabilities: ["crm.read", "crm.create", "crm.edit", "crm.archive"],
    settings: { configuration_version: 1, default_currency: "USD", timezone: "UTC", company_sectors: [], contact_statuses: [], deal_categories: [], task_types: [{ value: "follow-up", label: "Follow-up" }] },
    default_pipeline_uid: actor, limits: { list_page_max: 100, bulk_explicit_max: 200, upload_bytes_max: 20971520, transfer_rows_max: 20000 },
    modules: { solution_selling: false, outreach_sequences: outreachEnabled }, readiness: { status: "ready", checks: [] },
    assistant: { enabled: false, runtime: null, agent_uid: null, environment_uid: null, display_name: null },
  });
  if (url.pathname === "/api/crm/v1/contacts/") return send(page_([contact], url));
  if (url.pathname === `/api/crm/v1/contacts/${contactUid}/`) return send(contact);
  const base = "/extensions/outreach-sequences/";
  // Mirror the API's strict list contract: unknown filters or picker sentinels are 422.
  if (method === "GET" && /^\/extensions\/outreach-sequences\/(sequences|prompts|participants)\/$/.test(url.pathname)) {
    const resource = url.pathname.split("/")[3];
    const allowed = { sequences: { status: ["draft", "active", "paused", "completed"], owner_uid: null, archived: ["true", "false", "all"] }, prompts: { archived: ["true", "false", "all"] }, participants: { campaign_uid: null, contact_uid: null, status: ["active", "paused", "completed", "withdrawn"], attention: ["true", "false"] } }[resource];
    for (const [key, value] of url.searchParams) {
      if (["page_index", "page_size", "search"].includes(key)) continue;
      if (!(key in allowed) || (allowed[key] && !allowed[key].includes(value))) return send({ error: { message: `Invalid ${key}` } }, 422);
    }
  }
  if (url.pathname === `${base}prompts/`) return send(page_([prompt].map(({ content_markdown: _, ...summary }) => summary), url));
  if (url.pathname === `${base}prompts/${promptUid}/`) return send(prompt);
  if (url.pathname === `${base}sequences/`) {
    if (method === "POST") {
      const item = { uid: randomUUID(), version: 1, status: "draft", entry_step_uid: null, steps: [], transitions: [], ...body, ...audit() };
      campaigns.set(item.uid, item); return send(detail(item), 201);
    }
    return send(page_([...campaigns.values()].map(detail), url));
  }
  const campaignMatch = url.pathname.match(new RegExp(`^${base}sequences/([^/]+)/(graph/validate/|graph/|archive/|restore/)?$`));
  if (campaignMatch) {
    const item = campaigns.get(campaignMatch[1]);
    if (!item) return send({ error: { message: "Outreach sequence not found" } }, 404);
    if (method === "GET") return send(detail(item));
    if (campaignMatch[2] === "graph/validate/") {
      const candidate = { ...item, entry_step_uid: body.graph.entry_step_uid, steps: body.graph.steps.map(s => ({ ...s, archived_at: s.archived ? stamp : null })), transitions: body.graph.transitions };
      return send({ campaign_uid: item.uid, campaign_version: item.version, validation: validation(candidate), changes: { steps: body.graph.steps.length, layout_steps: 0, transitions: body.graph.transitions.length, changed_step_uids: [], retired_step_uids: [], comparison_changed_step_uids: [] }, impact: { open_work_count: 0, open_work: [], scheduled_to_retired_count: 0, scheduled_to_retired: [] } });
    }
    if (body.expected_version !== item.version) return send({ error: { message: "Outreach sequence version precondition failed" } }, 409);
    if (campaignMatch[2] === "graph/") {
      item.entry_step_uid = body.graph.entry_step_uid;
      item.steps = body.graph.steps.map(step => ({ ...step, campaign_uid: item.uid, version: 1, archived_at: step.archived ? stamp : null, ...audit() }));
      item.transitions = body.graph.transitions.map(t => ({ ...t, campaign_uid: item.uid, version: 1, ...audit() }));
    } else if (method === "PATCH") {
      if (body.changes.status === "active" && !validation(item).runnable) return send({ error: { message: "Invalid graph" } }, 422);
      Object.assign(item, body.changes);
    } else item.archived_at = campaignMatch[2] === "archive/" ? stamp : null;
    item.version += 1;
    return send(detail(item));
  }
  if (url.pathname === `${base}participants/`) {
    if (method === "POST") {
      const campaign = campaigns.get(body.campaign_uid);
      const item = { uid: randomUUID(), version: 1, campaign_uid: body.campaign_uid, contact_uid: body.contact_uid, contact_display_name: contact.display_name, status: "active", context: body.context ?? {}, progress: [], next_step_uid: campaign.entry_step_uid, eligible_at: stamp, finished_at: null, ...audit() };
      participants.set(item.uid, item); return send(item, 201);
    }
    const filter = url.searchParams.get("campaign_uid");
    return send(page_([...participants.values()].filter(p => !filter || p.campaign_uid === filter), url));
  }
  const participantMatch = url.pathname.match(new RegExp(`^${base}participants/([^/]+)/$`));
  if (participantMatch) {
    const item = participants.get(participantMatch[1]);
    if (!item) return send({ error: { message: "Participant not found" } }, 404);
    if (method === "GET") return send(item);
    if (body.expected_version !== item.version) return send({ error: { message: "Stale version" } }, 409);
    Object.assign(item, body.changes, { version: item.version + 1 });
    return send(item);
  }
  if (url.pathname.startsWith(`${base}tasks/`)) {
    const item = participants.get(body.participant_uid);
    const campaign = campaigns.get(item.campaign_uid);
    const stepOf = uid => campaign.steps.find(step => step.uid === uid);
    if (url.pathname.endsWith("advance/")) {
      if (body.expected_version !== item.version) return send({ error: { message: "Stale version" } }, 409);
      const existing = item.progress.find(record => record.step_uid === item.next_step_uid);
      if (existing) return send({ created: false, participant: item });
      const step = stepOf(item.next_step_uid);
      item.progress.push({ step_uid: step.uid, task_uid: randomUUID(), prompt_assignment: { variant_key: step.prompt_variants[0].key, prompt_uid: promptUid, assigned_prompt_version: 1, assigned_at: stamp, comparison: null, comparison_changed: false }, state: "open", outcome_key: null, result: {}, evidence: [], wake_at: null, blocked_reason: null, prepared_with: null, completed_at: null, created_at: stamp, updated_at: stamp });
      item.version += 1;
      return send({ created: true, participant: item });
    }
    const record = item.progress.find(entry => entry.step_uid === body.step_uid);
    const step = stepOf(body.step_uid);
    if (url.pathname.endsWith("prepare/")) return send({
      campaign: { uid: campaign.uid, name: campaign.name, objective: campaign.objective, context: campaign.context, status: campaign.status, version: campaign.version },
      step: { uid: step.uid, title: step.title, task_text: step.task_text, completion_criteria: step.completion_criteria, outcomes: step.outcomes, completion_mode: step.completion_mode, input_bindings: step.input_bindings, version: 1 },
      prompt: { uid: promptUid, name: prompt.name, version: 1, content_markdown: prompt.content_markdown, inputs: prompt.inputs, result_fields: prompt.result_fields },
      assignment: record.prompt_assignment, changed_exposure: false, inputs: { first_name: "Sarah" }, contact: { uid: contactUid, display_name: contact.display_name, first_name: "Sarah" },
      participant: { uid: item.uid, version: item.version, status: item.status, context: item.context }, previous_results: {},
      task: { uid: record.task_uid, version: 1, completed_at: null, archived_at: null },
      transitions: campaign.transitions.filter(t => t.from_step_uid === step.uid).map(({ outcome_key, to_step_uid, delay_seconds }) => ({ outcome_key, to_step_uid, delay_seconds })),
      progress: record, prepared_with: { campaign_version: campaign.version, step_version: 1, prompt_uid: promptUid, prompt_version: 1 }, diagnostics: [], ready: true,
    });
    if (body.expected_version !== item.version) return send({ error: { message: "Stale version" } }, 409);
    if (url.pathname.endsWith("complete/")) {
      const route = campaign.transitions.find(t => t.from_step_uid === step.uid && t.outcome_key === body.outcome_key);
      Object.assign(record, { state: "completed", outcome_key: body.outcome_key, result: body.result, evidence: body.evidence, prepared_with: body.prepared_with, completed_at: stamp });
      item.next_step_uid = route.to_step_uid; item.eligible_at = route.to_step_uid ? stamp : null;
      if (!route.to_step_uid) { item.status = "completed"; item.finished_at = stamp; }
      item.version += 1;
      return send({ accepted: true, participant: item });
    }
    if (url.pathname.endsWith("wait/")) Object.assign(record, { state: "waiting", wake_at: body.wake_at, evidence: [...record.evidence, ...body.evidence] });
    if (url.pathname.endsWith("block/")) Object.assign(record, { state: "blocked", blocked_reason: body.blocked_reason });
    item.version += 1;
    return send(item);
  }
  return send({ error: { message: `Unconfigured isolated fixture: ${method} ${url.pathname}` } }, 404);
}

let browser;
try {
  for (let count = 0; count < 100; count++) {
    if (server.exitCode !== null) throw new Error(serverOutput);
    try { if ((await fetch(origin)).ok) break; } catch { /* wait for our owned server */ }
    await pause(100);
    if (count === 99) throw new Error(`Fixture Vite did not start: ${serverOutput}`);
  }
  browser = await chromium.launch({ headless: true, executablePath: process.env.BASE_TEST_CHROME });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await context.route("**/*", fixture);
  await page.goto(origin + "/outreach-sequences");
  await page.getByText("No outreach sequences yet. Create one to design its task graph.", { exact: true }).waitFor();
  await assertCommandCenterApplicationShell(page, { phase: "ready", navigationDepth: 2 });
  const helpPage = context.waitForEvent("page");
  await page.getByRole("button", { name: "Outreach Sequences help", exact: true }).click();
  const help = await helpPage;
  await help.waitForURL(`${origin}/docs/outreach-sequences/`);
  await help.close();
  // The Status picker's "All active" sentinel must not reach the API as a filter.
  await page.getByRole("button", { name: "Status", exact: true }).click();
  await page.getByRole("option", { name: "Draft", exact: true }).click();
  await page.getByText("No outreach sequences yet. Create one to design its task graph.", { exact: true }).waitFor();
  assert.ok(calls.some(call => call.path === "/extensions/outreach-sequences/sequences/" && call.query?.status === "draft"));
  assert.ok(calls.every(call => call.query?.status !== "all"), "status=all must never be sent");
  await page.getByRole("button", { name: "New outreach sequence", exact: true }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Dubai LinkedIn outreach");
  await page.getByRole("textbox", { name: "Objective", exact: true }).fill("# Pilots with preferred pricing");
  await page.getByRole("textbox", { name: "Shared context", exact: true }).fill('{"offer": {"gpu_hours": 100}}');
  await page.getByRole("button", { name: "Create outreach sequence", exact: true }).click();
  await page.getByRole("button", { name: "Add step", exact: true }).waitFor();
  const [campaign] = campaigns.values();
  assert.equal(campaign.context.offer.gpu_hours, 100);

  // Two steps through the keyboard-reachable editor and outline; one outcome connected to the next step, one to Finish.
  const addStep = async (title) => {
    await page.getByRole("button", { name: "Add step", exact: true }).click();
    await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
    await page.getByRole("textbox", { name: "Task text", exact: true }).fill(`Do: ${title}`);
    await page.getByRole("textbox", { name: "Completion criteria", exact: true }).fill("Evidence recorded");
    await page.getByRole("button", { name: "Choose a step prompt", exact: true }).click();
    await page.getByRole("button", { name: "Variant 1 step prompt", exact: true }).click();
    await page.getByRole("option", { name: "GPU first", exact: true }).click();
  };
  await addStep("Send request");
  await addStep("Await acceptance");
  await page.getByLabel("Send request: next step after Done", { exact: true }).selectOption({ label: "Await acceptance" });
  await page.getByLabel("Await acceptance: next step after Done", { exact: true }).selectOption({ label: "Finish" });
  await page.getByLabel("Send request: delay in hours after Done", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Validate", exact: true }).click();
  await page.getByText("Graph is runnable", { exact: true }).waitFor();
  await assertCommandCenterPageLayout(page, { viewports: [{ width: 1280, height: 900, pointer: "fine" }] });
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await page.getByText("Graph saved.", { exact: true }).waitFor();
  const saved = calls.find(call => call.method === "POST" && call.path.endsWith("/graph/"));
  assert.equal(saved.body.expected_version, 1);
  assert.equal(saved.body.graph.steps.length, 2);
  const [sendStep, awaitStep] = saved.body.graph.steps;
  assert.deepEqual(saved.body.graph.transitions.map(t => [t.from_step_uid, t.to_step_uid, t.delay_seconds]).sort(), [[awaitStep.uid, null, 0], [sendStep.uid, awaitStep.uid, 7200]].sort());
  assert.equal(saved.body.graph.entry_step_uid, saved.body.graph.steps[0].uid);
  assert.equal(campaign.version, 2);
  await page.getByRole("button", { name: "Activate", exact: true }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).waitFor();
  assert.equal(campaign.status, "active");

  // Enroll a Contact and work the first task end to end.
  await page.getByRole("tab", { name: "Participants", exact: true }).click();
  await page.getByRole("button", { name: "Contact", exact: true }).click();
  await page.getByRole("option", { name: "Sarah Prospect", exact: true }).click();
  await page.getByRole("button", { name: "Enroll contact", exact: true }).click();
  await page.getByText("Sarah Prospect enrolled.", { exact: true }).waitFor();
  await page.getByRole("row", { name: /Sarah Prospect/ }).click();
  await page.getByRole("button", { name: "Create next task", exact: true }).click();
  await page.getByText("Task created with its prompt assignment.", { exact: true }).waitFor();
  const [participant] = participants.values();
  assert.equal(participant.progress.length, 1);
  await page.getByRole("button", { name: "Prepare briefing", exact: true }).click();
  await page.getByText("Mention 100 free GPU hours.").waitFor();
  await page.getByRole("button", { name: "Submit outcome", exact: true }).click();
  await page.getByRole("combobox", { name: "Outcome", exact: true }).selectOption({ label: "Done (done)" });
  await page.getByRole("textbox", { name: "message", exact: true }).fill("Sent the connection request");
  await page.getByRole("textbox", { name: "Evidence 1", exact: true }).fill("Request sent from LinkedIn");
  await page.getByRole("button", { name: "Complete step", exact: true }).click();
  await page.getByText("Outcome accepted and the participant routed.", { exact: true }).waitFor();
  const completion = calls.find(call => call.path.endsWith("/tasks/complete/"));
  assert.deepEqual(completion.body.result, { message: "Sent the connection request" });
  assert.equal(completion.body.prepared_with.campaign_version, 3);
  assert.equal(participant.progress[0].state, "completed");
  assert.equal(participant.next_step_uid, saved.body.graph.steps[1].uid);
  await assertCommandCenterPageLayout(page, { viewports: [{ width: 1280, height: 900, pointer: "fine" }] });

  // Phone viewport: the designer's outline and editor stay usable without horizontal overflow.
  const phone = await browser.newContext({ viewport: { width: 375, height: 900 }, hasTouch: true, isMobile: true });
  const small = await phone.newPage();
  await small.route("**/*", fixture);
  await small.goto(`${origin}/outreach-sequences/${campaign.uid}`);
  await small.getByRole("button", { name: "Add step", exact: true }).waitFor();
  await small.getByRole("button", { name: "Send request", exact: true }).click();
  await small.getByRole("textbox", { name: "Title", exact: true }).waitFor();
  assert.ok(await small.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "No page overflow at 375");
  await assertCommandCenterPageLayout(small, { viewports: [{ width: 375, height: 900, pointer: "coarse" }] });
  await small.screenshot({ path: join(evidence, "campaign-designer-375.png"), fullPage: true });
  await phone.close();
  await page.screenshot({ path: join(evidence, "campaign-participant-1280.png"), fullPage: true });
  const extensionCalls = calls.filter(call => call.path.startsWith("/extensions/")).length;
  await page.goto(`${origin}/campaigns/${campaign.uid}`);
  await page.getByText("Page not found", { exact: true }).waitFor();
  assert.equal(new URL(page.url()).pathname, `/campaigns/${campaign.uid}`);
  assert.equal(calls.filter(call => call.path.startsWith("/extensions/")).length, extensionCalls);
  await page.getByRole("button", { name: "Open Outreach Sequences", exact: true }).click();
  await page.waitForURL(`${origin}/outreach-sequences`);
  await page.getByRole("button", { name: "New outreach sequence", exact: true }).waitFor();
  outreachEnabled = false;
  const enabledCalls = calls.filter(call => call.path.startsWith("/extensions/")).length;
  await page.goto(`${origin}/outreach-sequences/${campaign.uid}`);
  await page.getByText("Outreach Sequences is unavailable", { exact: true }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Outreach Sequences", exact: true }).count(), 0);
  assert.equal(calls.filter(call => call.path.startsWith("/extensions/")).length, enabledCalls);
  assert.equal(errors.length, 0, errors.join("\n"));
  assert.ok(calls.every(call => call.path === "/api/erp/v1/bootstrap/" || call.path.startsWith("/api/crm/v1/") || call.path.startsWith("/extensions/outreach-sequences/")));
  console.log(`Outreach Sequences browser checks passed; ${calls.length} isolated fixture requests. Screenshots: ${evidence}`);
} catch (error) {
  console.error(error.report ? JSON.stringify({ violations: error.report.violations }, null, 2) : error);
  console.error(`Screenshots directory: ${evidence}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  await new Promise(resolve => { if (server.exitCode !== null) resolve(); else server.once("exit", resolve); });
  if (campaigns.size === 0) await rm(evidence, { recursive: true, force: true });
}
