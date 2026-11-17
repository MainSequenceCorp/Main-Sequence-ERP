import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { assertCommandCenterApplicationShell } from '@dev-mainsequence/command-center-sdk/navigation/testing';
import { assertCommandCenterPageLayout, COMMAND_CENTER_LAYOUT_VIEWPORTS } from '@dev-mainsequence/command-center-sdk/layout/testing';
const { chromium } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:5175';
const browser = await chromium.launch({ headless: true, executablePath: '/opt/google/chrome/chrome' });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const owned = [], errors = [];
page.on('pageerror', error => errors.push(error.message));
const suffix = crypto.randomUUID().slice(0,8).toUpperCase();
const names = { group: `Browser quantity ${suffix}`, reference: `Browser single ${suffix}`, dozen: `Browser dozen ${suffix}`, category: `Browser category ${suffix}`, item: `Browser service ${suffix}` };
async function choose(label, option) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option, exact: false }).click();
}
async function create(resource, name, fill) {
  await page.goto(`${origin}/catalog/${resource}/new`);
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await page.getByRole('textbox', { name: 'Code', exact: true }).fill(`${resource.toUpperCase()}-${suffix}-${owned.length}`);
  await fill?.();
  const responsePromise = page.waitForResponse(r => r.url().endsWith(`/api/catalog/v1/${resource}/`) && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Save record', exact: true }).click();
  const response = await responsePromise;
  assert.equal(response.status(), 201, await response.text());
  const row = await response.json(); owned.push([resource,row.uid]);
  await page.waitForURL(`**/catalog/${resource}/${row.uid}`);
  await page.getByRole('textbox', { name: 'Name', exact: true }).waitFor();
  return row;
}
try {
  // Catalog starts independently: no requests to either prerequisite-free business API.
  let otherRequests = 0;
  await page.route(/\/api\/(crm|base)\//, route => { otherRequests++; return route.abort(); });
  const group = await create('unit-groups', names.group);
  const reference = await create('units', names.reference, async () => {
    await choose('Unit group', names.group);
    await choose('Reference unit', 'Yes');
    await page.getByRole('textbox', { name: 'Rounding increment', exact: true }).fill('0.05');
  });
  const dozen = await create('units', names.dozen, async () => {
    await choose('Unit group', names.group);
    await page.getByRole('textbox', { name: 'Conversion factor', exact: true }).fill('12');
    await page.getByRole('textbox', { name: 'Rounding increment', exact: true }).fill('1');
  });
  await page.getByRole('textbox', { name: 'Quantity', exact: true }).fill('2');
  await choose('Convert to', names.reference);
  await page.getByRole('button', { name: 'Convert quantity', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Converted quantity: 24.00 (exact)' }).waitFor();
  const category = await create('categories', names.category);
  const item = await create('items', names.item, async () => {
    await choose('Kind', 'Service');
    await choose('Default unit', names.reference);
    await choose('Product category', names.category);
    await choose('Purchase unit', names.dozen);
    await page.getByRole('textbox', { name: 'Sales description', exact: true }).fill('Customer-facing service description');
  });
  assert.equal(otherRequests,0);
  assert.equal(item.kind,'service'); assert.equal(item.category_uid,category.uid);
  assert.equal(item.purchase_unit_uid,dozen.uid);
  assert.equal(await page.getByRole('button',{name:'Default unit',exact:true}).isDisabled(),true);
  await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'ready'});
  // Shared normal navigation expands without changing the current record.
  await page.getByRole('link',{name:'Business Directory',exact:true}).click();
  assert.equal(new URL(page.url()).pathname,`/catalog/items/${item.uid}`);
  await page.getByRole('link',{name:'Catalog',exact:true}).click();
  assert.equal(new URL(page.url()).pathname,`/catalog/items/${item.uid}`);
  // Unsaved edits prevent silent navigation, then explicit discard follows the original intent.
  await page.getByRole('textbox',{name:'Name',exact:true}).fill('Unsaved Catalog edit');
  await page.getByRole('link',{name:'Units of measure',exact:true}).click();
  await page.getByRole('button',{name:'Discard and leave',exact:true}).click();
  await page.getByRole('heading',{name:'Units of measure',exact:true}).waitFor();
  await page.goBack();
  await page.getByRole('textbox',{name:'Name',exact:true}).waitFor();
  // A concurrent edit causes a real version conflict, followed by reload.
  const updated = await context.request.put(`${origin}/api/catalog/v1/items/${item.uid}/`, { data: {
    name:'Concurrent '+names.item,code:item.code,description:item.description,kind:item.kind,unit_uid:item.unit_uid,
    category_uid:item.category_uid,purchase_unit_uid:item.purchase_unit_uid,sale_description:item.sale_description,
    purchase_description:item.purchase_description,saleable:item.saleable,purchasable:item.purchasable,expected_version:item.version,
  } });
  assert.equal(updated.status(),200,await updated.text());
  await page.getByRole('textbox',{name:'Description',exact:true}).fill('Stale edit');
  await page.getByRole('button',{name:'Save record',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'changed'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Save record',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Reload saved record',exact:true}).click();
  await page.waitForFunction(name => document.querySelector('input')?.value === name, 'Concurrent '+names.item);
  await page.getByRole('button',{name:'Archive record',exact:true}).click();
  await page.getByRole('button',{name:'Archive',exact:true}).click();
  await page.getByRole('button',{name:'Restore record',exact:true}).waitFor();
  await page.getByRole('button',{name:'Restore record',exact:true}).click();
  await page.getByRole('button',{name:'Restore',exact:true}).click();
  await page.getByRole('button',{name:'Archive record',exact:true}).waitFor();
  for (const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS) {
    const responsiveContext=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},hasTouch:viewport.pointer==='coarse',isMobile:viewport.pointer==='coarse'});
    const responsive=await responsiveContext.newPage();
    await responsive.goto(`${origin}/catalog/items/${item.uid}`);
    await responsive.getByRole('textbox',{name:'Name',exact:true}).waitFor();
    for(const mode of ['light','dark']) {
      await responsive.evaluate(async ({mode,path}) => (await import(path)).applyBaseTestTheme(mode),{mode,path:'/@fs/'+process.cwd()+'/tests/erp/base/support/theme.ts'});
      await responsive.waitForFunction(()=>{
        const input=document.querySelector('input'); if(!input)return false;
        return getComputedStyle(input).color===getComputedStyle(document.documentElement).color;
      });
      await assertCommandCenterPageLayout(responsive,{viewports:[viewport]});
    }
    await responsive.screenshot({path:`/tmp/catalog-${viewport.width}.png`,fullPage:true});
    await responsiveContext.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: real local Catalog create/category/unit/item, compatible conversion, independent startup, navigation, dirty guard, stale edit/reload, archive/restore and six viewport light/dark matrix');
} finally {
  for(const [resource,uid] of [...owned].reverse()) {
    const row=await context.request.get(`${origin}/api/catalog/v1/${resource}/${uid}/`).then(r=>r.json());
    if(!row.archived_at) {
      const response=await context.request.post(`${origin}/api/catalog/v1/${resource}/${uid}/archive/`,{data:{expected_version:row.version}});
      assert.equal(response.status(),200,await response.text());
    }
  }
  console.log('Archived owned Catalog browser fixtures:',JSON.stringify(owned));
  await browser.close();
}
