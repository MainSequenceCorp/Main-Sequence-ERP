import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { assertCommandCenterApplicationShell } from '@dev-mainsequence/command-center-sdk/navigation/testing';
import { assertCommandCenterPageLayout, COMMAND_CENTER_LAYOUT_VIEWPORTS } from '@dev-mainsequence/command-center-sdk/layout/testing';
const origin = 'http://127.0.0.1:5175';
const browser = await chromium.launch({ headless: true, executablePath: process.env.BASE_TEST_CHROME || '/opt/google/chrome/chrome' });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
let uid, adopted = false;
const suffix = crypto.randomUUID().slice(0, 8);
const name = `Adoption Browser ${suffix}`;
async function saved(resource, method, action) {
  const waiting = page.waitForResponse(r => r.url().includes(`/api/base/v1/${resource}/`) && r.request().method() === method);
  await action();
  const response = await waiting;
  assert.equal(response.status(), method === 'POST' ? 201 : 200, await response.text());
  return response.json();
}
try {
  await page.goto(`${origin}/directory/people/new`);
  await page.getByRole('heading', { name: 'New person', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Kind', exact: true }).count(), 0);
  await page.getByRole('textbox', { name: 'First name', exact: true }).fill('Adoption');
  await page.getByRole('textbox', { name: 'Last name', exact: true }).fill(`Browser ${suffix}`);
  await page.getByRole('textbox', { name: 'Emails', exact: true }).fill('browser-adoption@example.com');
  await page.getByRole('button', { name: 'Email label: browser-adoption@example.com', exact: true }).click();
  await page.getByRole('option', { name: 'Work', exact: true }).click();
  const party = await saved('parties', 'POST', () => page.getByRole('button', { name: 'Save record', exact: true }).click());
  uid = party.uid;
  assert.equal(party.name, name);
  assert.equal(party.kind, 'person');
  await page.getByRole('searchbox').fill(name);
  await page.getByText(name, { exact: true }).click();
  await page.getByRole('button', { name: 'Add to CRM', exact: true }).waitFor();
  const adopting = page.waitForResponse(r => r.url().endsWith('/contacts/adopt/') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Add to CRM', exact: true }).click();
  const response = await adopting;
  assert.equal(response.status(), 201, await response.text());
  adopted = true;
  assert.equal((await response.json()).uid, uid);
  await page.waitForURL(`**/contacts/${uid}`);
  await page.getByText('browser-adoption@example.com (work)', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Open shared identity', exact: true }).click();
  await page.waitForURL(`**/directory/people/${uid}`);
  await page.getByRole('textbox', { name: 'First name', exact: true }).fill('Updated');
  await saved('parties', 'PUT', () => page.getByRole('button', { name: 'Save record', exact: true }).click());
  await page.getByRole('searchbox').fill(`Updated Browser ${suffix}`);
  await page.getByText(`Updated Browser ${suffix}`, { exact: true }).click();
  await page.getByRole('button', { name: 'Open CRM profile', exact: true }).click();
  await page.getByRole('button', { name: 'Open shared identity', exact: true }).waitFor();
  assert((await page.locator('body').innerText()).includes(`Updated Browser ${suffix}`));
  await assertCommandCenterApplicationShell(page, { navigationDepth: 2, phase: 'ready' });
  await page.getByRole('button', { name: 'Open shared identity', exact: true }).click();
  await page.getByRole('textbox', { name: 'First name', exact: true }).waitFor();
  // A genuine concurrent CRM edit invalidates the Directory form's version.
  const profile = await context.request.get(`${origin}/api/crm/v1/contacts/${uid}/`).then(r => r.json());
  const changed = await context.request.patch(`${origin}/api/crm/v1/contacts/${uid}/`, { data: { expected_version: profile.version, changes: { first_name: 'Concurrent' } } });
  assert.equal(changed.status(), 200, await changed.text());
  await page.getByRole('button', { name: 'Save record', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'changed' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save record', exact: true }).isDisabled(), true);
  await page.getByRole('button', { name: 'Reload saved record', exact: true }).click();
  await page.waitForFunction(() => Array.from(document.querySelectorAll('input')).some(input => input.value === 'Concurrent'));
  for (const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS) {
    const responsiveContext = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, hasTouch: viewport.pointer === 'coarse', isMobile: viewport.pointer === 'coarse' });
    const responsivePage = await responsiveContext.newPage();
    await responsivePage.goto(`${origin}/directory/people/${uid}`);
    await responsivePage.getByRole('textbox', { name: 'First name', exact: true }).waitFor();
    for (const mode of ['light', 'dark']) {
      await responsivePage.evaluate(async ({ mode, path }) => (await import(path)).applyBaseTestTheme(mode), { mode, path: '/@fs/' + process.cwd() + '/tests/erp/base/support/theme.ts' });
      // Wait for the SDK's background transition, then verify the actual token consumers.
      await responsivePage.waitForFunction(() => {
        const picker = document.querySelector('.cc-resource-picker__trigger');
        if (!picker) return false;
        const control = getComputedStyle(picker), root = getComputedStyle(document.documentElement);
        return control.backgroundColor === root.backgroundColor && control.color === root.color;
      });
      await assertCommandCenterPageLayout(responsivePage, { viewports: [viewport] });
    }
    await responsivePage.screenshot({ path: `/tmp/crm-base-adoption-${viewport.width}.png`, fullPage: true });
    await responsiveContext.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS: real local Directory create, labelled identity, explicit CRM adoption, shared navigation, bidirectional edits, stale conflict/reload, desktop/mobile and light/dark layout');
} finally {
  if (uid) {
    if (adopted) {
      const profile = await context.request.get(`${origin}/api/crm/v1/contacts/${uid}/`).then(r => r.json());
      if (!profile.archived_at) {
        const archived = await context.request.post(`${origin}/api/crm/v1/contacts/${uid}/archive/`, { data: { expected_version: profile.version } });
        assert.equal(archived.status(), 200, await archived.text());
      }
    }
    const party = await context.request.get(`${origin}/api/base/v1/parties/${uid}/`).then(r => r.json());
    if (!party.archived_at) {
      const archived = await context.request.post(`${origin}/api/base/v1/parties/${uid}/archive/`, { data: { expected_version: party.version } });
      assert.equal(archived.status(), 200, await archived.text());
    }
    console.log('Archived owned local browser fixture:', uid);
  }
  await browser.close();
}
