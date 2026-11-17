import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:5175';
const browser = await chromium.launch({headless:true,executablePath:process.env.BASE_TEST_CHROME || '/opt/google/chrome/chrome'});
const context = await browser.newContext();
const page = await context.newPage();
const created = [];
const suffix = crypto.randomUUID();
async function create(resource, payload) {
  const response = await context.request.post(`${origin}/api/base/v1/${resource}/`, {data:payload});
  assert.equal(response.status(),201,await response.text());
  const row = await response.json(); created.push([resource,row.uid]); return row;
}
async function pick(label, name) {
  await page.getByRole('button',{name:label,exact:true}).click();
  await page.getByRole('option',{name,exact:true}).click();
}
async function save(resource) {
  const response = page.waitForResponse(r=>r.url().endsWith(`/${resource}/`) && r.request().method()==='POST');
  await page.getByRole('button',{name:'Save record',exact:true}).click();
  const result = await response; assert.equal(result.status(),201,await result.text());
  const row = await result.json(); created.push([resource,row.uid]); return row;
}
try {
  const person = await create('parties',{name:`Person ${suffix}`,kind:'person'});
  const organization = await create('parties',{name:`Organization ${suffix}`,kind:'organization'});
  await page.goto(`${origin}/directory/affiliations/new`);
  await page.getByRole('textbox',{name:/^Name/}).fill(`Affiliation ${suffix}`);
  await pick('Person',person.name); await pick('Organization',organization.name);
  await page.getByRole('textbox',{name:/^Role/}).fill('Engineer');
  const affiliation = await save('affiliations');
  assert.equal(affiliation.person_uid,person.uid); assert.equal(affiliation.organization_uid,organization.uid);
  const currencies = await context.request.get(`${origin}/api/base/v1/currencies/`).then(r=>r.json());
  const euro = currencies.items.find(row=>row.code==='EUR');
  await page.goto(`${origin}/directory/operating-companies/new`);
  await page.getByRole('textbox',{name:/^Name/}).fill(`Company ${suffix}`);
  await pick('Party',organization.name); await pick('Currency',euro.name);
  const company = await save('operating-companies');
  await page.goto(`${origin}/directory/number-sequences/new`);
  await page.getByRole('textbox',{name:/^Name/}).fill(`Sequence ${suffix}`);
  await page.getByRole('textbox',{name:/^Code/}).fill('browser_'+suffix);
  await page.getByRole('textbox',{name:'Prefix',exact:true}).fill('BROWSER-');
  await pick('Operating company',company.name);
  const sequence = await save('number-sequences');
  await page.goto(`${origin}/directory/number-sequences/${sequence.uid}`);
  await page.getByRole('button',{name:'Allocate next number',exact:true}).click();
  await page.getByText('Allocated: BROWSER-000001',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Operating company',exact:true}).isDisabled(),true);
  await page.goto(`${origin}/directory/currencies/${euro.uid}`);
  await page.getByRole('textbox',{name:'Amount',exact:true}).fill('2.345');
  await page.getByRole('button',{name:'Round amount',exact:true}).click();
  await page.getByText('Rounded amount: 2.34',{exact:true}).waitFor();
  console.log('PASS: local relationship pickers, affiliation/company creation, scoped numbering and decimal rounding');
} finally {
  for(const [resource,uid] of created.reverse()) {
    const row = await context.request.get(`${origin}/api/base/v1/${resource}/${uid}/`).then(r=>r.json());
    if(!row.archived_at) {
      const result = await context.request.post(`${origin}/api/base/v1/${resource}/${uid}/archive/`,{data:{expected_version:row.version}});
      assert.equal(result.status(),200,await result.text());
    }
  }
  await browser.close();
}
