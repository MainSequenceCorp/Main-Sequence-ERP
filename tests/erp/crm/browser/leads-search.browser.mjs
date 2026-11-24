// Browser wiring only; PostgreSQL search behavior is verified in the API tests.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { setTimeout as pause } from 'node:timers/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:38952';
const actor = '11111111-1111-4111-8111-111111111111';
const records = [
  { uid: '22222222-2222-4222-8222-222222222222', contact_uid: actor, contact_display_name: 'Eric Nguyen', company_name: 'Mobius Investments', status: 'contacted', version: 1, next_task_uid: null, updated_at: '2026-11-11T09:00:00Z', emails: ['eric@example.com'] },
  { uid: '33333333-3333-4333-8333-333333333333', contact_uid: actor, contact_display_name: 'Ada Lovelace', company_name: 'Harbor Capital', status: 'contacted', version: 1, next_task_uid: null, updated_at: '2026-11-11T10:00:00Z', notes: 'generic professional profile', emails: ['ada@example.com'] },
];
const requests = [], unexpected = [], errors = [];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '38952', '--strictPort'], {
  env: { ...process.env, CRM_LOCAL_API_ORIGIN: 'http://127.0.0.1:1' }, stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '', browser;
server.stdout.on('data', value => output += value);
server.stderr.on('data', value => output += value);
try {
  for (let attempt = 0; ; attempt++) {
    try { if ((await fetch(origin)).ok) break; } catch { /* Await this owned server. */ }
    if (server.exitCode !== null || attempt > 100) throw new Error(output);
    await pause(100);
  }
  browser = await chromium.launch({ headless: true, executablePath: process.env.CRM_TEST_CHROME });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/') && !url.pathname.startsWith('/extensions/')) return route.continue();
    const send = data => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/api/erp/v1/bootstrap/') return send({
      modules: [{ key: 'crm', title: 'CRM', provisioned: true, active: true, can_access: true, prerequisites: ['base'] }],
      preferences: { hidden_module_keys: [], version: 1 }, policy_version: 1,
      can_manage: false, organization_environment_uid: actor,
    });
    if (url.pathname === '/api/crm/v1/bootstrap/') return send({
      application_version: 'fixture', current_user: { uid: actor, display_name: 'Fixture owner', selectable: true }, capabilities: ['crm.read'],
      settings: { configuration_version: 1, default_currency: 'EUR', timezone: 'UTC', company_sectors: [], contact_statuses: [], deal_categories: [], task_types: [] },
      default_pipeline_uid: actor, limits: { list_page_max: 100 }, modules: { solution_selling: true, outreach_sequences: false },
      readiness: { status: 'ready', checks: [] }, assistant: { enabled: false, runtime: null, agent_uid: null, environment_uid: null, display_name: null },
    });
    if (url.pathname === '/extensions/solution-selling/leads/') {
      requests.push(Object.fromEntries(url.searchParams));
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      const items = records.filter(row => [row.contact_display_name, row.company_name, ...row.emails].some(value => value.toLowerCase().includes(search)));
      return send({ items, pageInfo: { pageIndex: 0, pageSize: 25, totalItems: items.length, hasNextPage: false, hasPreviousPage: false } });
    }
    unexpected.push(url.pathname);
    return route.fulfill({ status: 404, body: '{}' });
  });
  await page.goto(origin + '/solution-selling/leads');
  await page.getByText('Ada Lovelace', { exact: true }).waitFor();
  const search = page.getByPlaceholder('Search contact name, email or company', { exact: true });
  for (const term of ['Eric', 'Nguyen', 'Mobius', 'eric@example.com']) {
    const response = page.waitForResponse(response => new URL(response.url()).pathname === '/extensions/solution-selling/leads/' && new URL(response.url()).searchParams.get('search') === term);
    await search.fill(term);
    await response;
    await page.getByText('Ada Lovelace', { exact: true }).waitFor({ state: 'detached' });
    await page.getByText('Eric Nguyen', { exact: true }).waitFor();
  }
  await search.fill('erci');
  await page.getByText('Eric Nguyen', { exact: true }).waitFor({ state: 'detached' });
  await page.getByText('Ada Lovelace', { exact: true }).waitFor({ state: 'detached' });
  await search.fill('');
  await page.getByText('Ada Lovelace', { exact: true }).waitFor();
  await page.getByText('Eric Nguyen', { exact: true }).waitFor();
  assert(requests.some(query => query.search === 'Eric' && query.page_index === '0' && query.page_size === '25'));
  assert.deepEqual(unexpected, []);
  assert.deepEqual(errors, []);
  console.log(`Leads browser search checks passed (${requests.length} isolated requests).`);
} finally {
  await browser?.close();
  server.kill('SIGTERM');
  await new Promise(resolve => server.exitCode !== null ? resolve() : server.once('exit', resolve));
}
