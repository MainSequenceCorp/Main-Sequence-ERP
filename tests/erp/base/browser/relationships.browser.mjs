import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const origin = process.env.BASE_TEST_ORIGIN ?? 'http://127.0.0.1:5175';
const browser = await chromium.launch({headless:true,executablePath:process.env.BASE_TEST_CHROME || '/opt/google/chrome/chrome'});
const context = await browser.newContext();
const page = await context.newPage();
const created = [];
const failures = [];
const suffix = crypto.randomUUID().slice(0,8);
async function trackCreation(resource, response) {
  assert.equal(response.status(),201,await response.text());
  const row = await response.json(); created.push([resource,row.uid]); return row;
}
async function pick(label, name) {
  const picker = page.getByRole('button',{name:label,exact:true});
  await picker.waitFor();
  await picker.locator('.cc-resource-picker__loading').waitFor({state:'hidden'});
  await picker.click();
  await page.getByRole('option').getByText(name,{exact:true}).click();
  await picker.filter({hasText:name}).waitFor();
}
async function save(resource) {
  const invalid = await page.locator('form :invalid').evaluateAll(fields => fields.map(field => field.labels?.[0]?.textContent ?? field.tagName));
  assert.deepEqual(invalid, []);
  const response = page.waitForResponse(r=>r.url().endsWith(`/${resource}/`) && r.request().method()==='POST', {timeout:45000})
    .then(result=>trackCreation(resource,result));
  try {
    const [row] = await Promise.all([response,page.getByRole('button',{name:'Save record',exact:true}).click()]);
    return row;
  } catch (error) {
    // A click can fail after submitting. Track its response before archiving the fixtures.
    await response.catch(()=>{});
    throw error;
  }
}
async function checkDirectoryList(path, title, kind, expected, excluded) {
  await page.goto(`${origin}/directory/${path}`);
  await page.getByRole('heading',{name:title,exact:true}).waitFor();
  const results = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/api/base/v1/parties/' && url.searchParams.get('search') === suffix
      && url.searchParams.get('kind') === kind;
  });
  await page.getByRole('searchbox').fill(suffix);
  const response = await results;
  assert.equal(response.status(),200,await response.text());
  const pageData = await response.json();
  assert.ok(pageData.items.every(item => item.kind === kind));
  await page.getByText(expected.name,{exact:true}).waitFor();
  assert.equal(await page.getByText(excluded.name,{exact:true}).count(),0);
}
try {
  await page.goto(`${origin}/directory/people`);
  await page.getByRole('button',{name:'New person',exact:true}).click();
  await page.getByRole('heading',{name:'New person',exact:true}).waitFor();
  await page.getByRole('textbox',{name:'First name',exact:true}).waitFor();
  assert.equal(await page.getByText('Kind',{exact:true}).count(),0);
  assert.equal(await page.getByRole('textbox',{name:'Website',exact:true}).count(),0);
  await page.getByRole('textbox',{name:'Name',exact:true}).fill(`Browser test person ${suffix}`);
  const person = await save('parties');
  assert.equal(person.kind, 'person');
  await page.goto(`${origin}/directory/business-entities`);
  await page.getByRole('button',{name:'New business entity',exact:true}).click();
  await page.getByRole('heading',{name:'New business entity',exact:true}).waitFor();
  await page.getByRole('textbox',{name:'Website',exact:true}).waitFor();
  assert.equal(await page.getByText('Kind',{exact:true}).count(),0);
  assert.equal(await page.getByRole('textbox',{name:'First name',exact:true}).count(),0);
  await page.getByRole('textbox',{name:'Name',exact:true}).fill(`Browser test business entity ${suffix}`);
  const businessEntity = await save('parties');
  assert.equal(businessEntity.kind, 'organization');
  await checkDirectoryList('people','People','person',person,businessEntity);
  await checkDirectoryList('business-entities','Business entities','organization',businessEntity,person);
  await page.goto(`${origin}/directory/parties`);
  await page.waitForURL('**/directory/people');
  await page.getByRole('heading',{name:'People',exact:true}).waitFor();
  await page.goto(`${origin}/directory/parties/new`);
  await page.waitForURL('**/directory/people/new');
  await page.getByRole('heading',{name:'New person',exact:true}).waitFor();
  for (const [entry, path, heading] of [[person,'people','Edit person'],[businessEntity,'business-entities','Edit business entity']]) {
    await page.goto(`${origin}/directory/parties/${entry.uid}`);
    await page.waitForURL(`**/directory/${path}/${entry.uid}`);
    await page.getByRole('heading',{name:heading,exact:true}).waitFor();
    assert.equal(await page.getByText('Kind',{exact:true}).count(),0);
  }
  await page.goto(`${origin}/directory/affiliations/new`);
  await pick('Person',person.name); await pick('Business entity',businessEntity.name);
  await page.getByRole('textbox',{name:/^Name/}).fill(`Browser test affiliation ${suffix}`);
  await page.getByRole('textbox',{name:/^Role/}).fill('Engineer');
  const affiliation = await save('affiliations');
  assert.equal(affiliation.person_uid,person.uid); assert.equal(affiliation.organization_uid,businessEntity.uid);
  const currencies = await context.request.get(`${origin}/api/base/v1/currencies/`).then(r=>r.json());
  const euro = currencies.items.find(row=>row.code==='EUR');
  const businessEntityList = url => url.pathname === '/api/base/v1/parties/' && url.searchParams.get('kind') === 'organization';
  const [lookup] = await Promise.all([
    page.waitForResponse(response => businessEntityList(new URL(response.url()))),
    page.goto(`${origin}/directory/operating-companies/new`),
  ]);
  const availableBusinessEntities = await lookup.json();
  assert.ok(availableBusinessEntities.items.every(item => item.kind === 'organization'));
  await page.getByRole('heading',{name:'New operating company',exact:true}).waitFor();
  const name = page.getByRole('textbox',{name:'Name',exact:true});
  const nameHelp = page.getByRole('button',{name:'Help for Name',exact:true});
  assert.equal(await name.getAttribute('placeholder'),'e.g. Northstar Austria');
  assert.equal(await nameHelp.getAttribute('aria-expanded'),'false');
  const tooltip = page.getByRole('tooltip');
  const inputPosition = await name.boundingBox();
  await nameHelp.hover();
  await tooltip.waitFor();
  assert.equal(await nameHelp.getAttribute('aria-expanded'),'true');
  assert.match(await tooltip.textContent(), /choose the company/);
  assert.deepEqual(await name.boundingBox(), inputPosition);
  const coveredControls = await tooltip.evaluate(bubble => {
    const bounds = bubble.getBoundingClientRect();
    const controls = bubble.closest('form').querySelectorAll('input, select, textarea, [aria-haspopup="listbox"], button[type="submit"]');
    return [...controls].filter(control => {
      const rect = control.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.left < bounds.right && rect.right > bounds.left
        && rect.top < bounds.bottom && rect.bottom > bounds.top;
    }).length;
  });
  assert.equal(coveredControls,0,'Field help should leave every form control unobstructed');
  await page.keyboard.press('Escape');
  await tooltip.waitFor({state:'hidden'});
  await name.hover();
  await name.focus();
  await page.keyboard.press('Tab');
  await tooltip.waitFor();
  assert.equal(await nameHelp.evaluate(button => button === document.activeElement),true);
  await page.keyboard.press('Escape');
  await tooltip.waitFor({state:'hidden'});
  assert.equal(await nameHelp.getAttribute('aria-expanded'),'false');
  const businessEntityPicker = page.getByRole('button',{name:'Business entity',exact:true});
  await businessEntityPicker.locator('.cc-resource-picker__loading').waitFor({state:'hidden'});
  await businessEntityPicker.click();
  await page.getByRole('option',{name:businessEntity.name,exact:true}).waitFor();
  assert.equal(await page.getByRole('option',{name:person.name,exact:true}).count(),0);
  await page.getByRole('option',{name:businessEntity.name,exact:true}).click();
  await pick('Currency',euro.display_name);
  await name.fill(`Browser test company ${suffix}`);
  const company = await save('operating-companies');
  await page.route(businessEntityList, async route => {
    const response = await route.fetch();
    const result = await response.json();
    await route.fulfill({json:{...result,items:result.items.filter(item => item.uid !== businessEntity.uid)}});
  });
  await page.goto(`${origin}/directory/operating-companies/${company.uid}`);
  const savedBusinessEntity = page.getByRole('button',{name:'Business entity',exact:true}).filter({hasText:businessEntity.name});
  await savedBusinessEntity.waitFor();
  assert.ok(!(await savedBusinessEntity.innerText()).includes(businessEntity.uid));
  assert.equal(company.party_uid,businessEntity.uid);
  await page.unroute(businessEntityList);
  await page.goto(`${origin}/directory/number-sequences/new`);
  await pick('Operating company',company.name);
  await page.getByRole('textbox',{name:/^Name/}).fill(`Browser test sequence ${suffix}`);
  await page.getByRole('textbox',{name:/^Code/}).fill('browser_'+suffix);
  await page.getByRole('textbox',{name:'Prefix',exact:true}).fill('BROWSER-');
  const sequence = await save('number-sequences');
  await page.goto(`${origin}/directory/number-sequences/${sequence.uid}`);
  await page.getByRole('button',{name:'Allocate next number',exact:true}).click();
  await page.getByText('Allocated: BROWSER-000001',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Operating company',exact:true}).isDisabled(),true);
  await page.goto(`${origin}/directory/currencies/${euro.uid}`);
  await page.getByRole('textbox',{name:'Amount',exact:true}).fill('2.345');
  await page.getByRole('button',{name:'Round amount',exact:true}).click();
  await page.getByText('Rounded amount: 2.34',{exact:true}).waitFor();
} catch (error) {
  failures.push(error);
} finally {
  for(const [resource,uid] of created.reverse()) {
    const path = `${origin}/api/base/v1/${resource}/${uid}/`;
    try {
      const record = await context.request.get(path);
      assert.equal(record.status(),200,await record.text());
      const row = await record.json();
      if(!row.archived_at) {
        const result = await context.request.post(path+'archive/',{data:{expected_version:row.version}});
        assert.equal(result.status(),200,await result.text());
      }
    } catch (error) {
      failures.push(new Error(`Could not archive browser test fixture ${resource}/${uid}`,{cause:error}));
    }
  }
  await browser.close().catch(error=>failures.push(error));
}
if(failures.length===1) throw failures[0];
if(failures.length>1) throw new AggregateError(failures,'Base relationship browser checks or fixture cleanup failed');
console.log('PASS: separate people and business entity lists and forms, legacy links, named relationship pickers, affiliation/company creation, scoped numbering and decimal rounding');
