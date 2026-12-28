import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

const {chromium}=createRequire(import.meta.url)('playwright');
const docsOrigin=process.env.ERP_TEST_ARTIFACT_ORIGIN || 'http://127.0.0.1:4175';
const appOrigin=process.env.ERP_TEST_APP_ORIGIN || 'http://127.0.0.1:5175';
const browser=await chromium.launch({headless:true,executablePath:process.env.ERP_TEST_CHROME || '/opt/google/chrome/chrome'});
const modules=['CRM','Business Directory','Catalog','Sales','Finance','Projects and services','People','Collaboration','Marketing','Inventory','Purchasing','Manufacturing','Website and commerce','Reporting and automation','Settings'];
function guides(directory) {
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    const path=join(directory,entry.name);
    if(entry.isDirectory())return guides(path);
    if(!/\.mdx?$/.test(entry.name)||entry.name==='SUMMARY.md')return [];
    const source=readFileSync(path,'utf8');
    return [{slug:source.match(/^slug:\s*(\S+)$/m)[1],heading:source.match(/^# (.+)$/m)[1]}];
  });
}
const pages=guides('docs');
async function checkMenu(menu) {
  assert.deepEqual(await menu.locator(':scope > li').evaluateAll(nodes=>nodes.map(node=>node.querySelector('.menu__link').textContent)),['General','Modules']);
  assert.deepEqual(await menu.locator(':scope > li:nth-child(2) > ul > li').evaluateAll(nodes=>nodes.map(node=>node.querySelector('.menu__link').textContent)),modules);
}
async function openMobileMenu(page) {
  await page.getByRole('button',{name:'Toggle navigation bar',exact:true}).click();
  await page.locator('.navbar-sidebar').getByRole('link',{name:'CRM',exact:true}).waitFor();
  await page.waitForFunction(()=>Math.abs(document.querySelector('.navbar-sidebar').getBoundingClientRect().left)<1);
  return page.locator('.navbar-sidebar .theme-doc-sidebar-menu');
}
try {
  for(const mobile of [false,true]) {
    const context=await browser.newContext({viewport:{width:mobile?375:1280,height:900},isMobile:mobile,hasTouch:mobile});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
    for(const guide of pages) {
      const response=await page.goto(`${docsOrigin}/docs${guide.slug}`);
      assert.equal(response.status(),200,guide.slug);
      await page.getByRole('heading',{name:guide.heading,level:1,exact:true}).waitFor();
      await page.locator('html[data-has-hydrated="true"]').waitFor();
      if(!mobile)await checkMenu(page.locator('aside .theme-doc-sidebar-menu'));
      for(const theme of ['light','dark']) {
        await page.evaluate(mode=>document.documentElement.dataset.theme=mode,theme);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`${guide.slug} overflow at ${mobile?'mobile':'desktop'} in ${theme}`);
      }
    }
    await page.goto(`${docsOrigin}/docs/`);
    await page.locator('html[data-has-hydrated="true"]').waitFor();
    const menu=mobile?await openMobileMenu(page):page.locator('aside .theme-doc-sidebar-menu');
    await checkMenu(menu);
    await page.screenshot({path:`/tmp/erp-docs-${mobile?'mobile':'desktop'}-navigation.png`});
    // Each module stays reachable from every guide through the same navigation.
    for(const [label,path,heading] of [
      ['Reporting and automation','/docs/reporting/','Reporting and automation'],
      ['CRM','/docs/crm/','CRM'],
      ['Business Directory','/docs/directory/','Business Directory'],
      ['Catalog','/docs/catalog/','Catalog'],
      ['Sales','/docs/sales/','Sales'],
      ['Finance','/docs/finance/','Finance'],
      ['Projects and services','/docs/projects/','Projects and services'],
      ['People','/docs/people/','People'],
      ['Collaboration','/docs/collaboration/','Collaboration'],
      ['Marketing','/docs/marketing/','Marketing'],
      ['Inventory','/docs/inventory/','Inventory'],
      ['Website and commerce','/docs/commerce/','Website and commerce'],
      ['Manufacturing','/docs/manufacturing/','Manufacturing'],
      ['Purchasing','/docs/purchasing/','Purchasing'],
    ]) {
      // People is both a Directory guide and a module. Check the intended destination.
      await menu.getByRole('link',{name:label,exact:true}).and(page.locator('a[href="'+path+'"]')).click();
      await page.waitForURL(`**${path}`);
      await page.getByRole('heading',{name:heading,level:1,exact:true}).waitFor();
      if(mobile)await openMobileMenu(page);
      await checkMenu(menu);
    }
    await menu.getByRole('button',{name:'Settings',exact:true}).click();
    await menu.getByRole('link',{name:'Currencies',exact:true}).click();
    await page.waitForURL('**/docs/directory/currencies/');
    await page.getByRole('heading',{name:'Currencies',level:1,exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    await context.close();
  }
  // The SDK footer link is available by keyboard on both shell sizes.
  for(const mobile of [false,true]) {
    const page=await browser.newPage({viewport:{width:mobile?375:1280,height:900},isMobile:mobile,hasTouch:mobile});
    await page.goto(`${appOrigin}/catalog/items`);
    await page.getByRole('heading',{name:'Products and services',exact:true}).waitFor();
    if(mobile)await page.getByRole('button',{name:/open.*navigation/i}).click();
    const rail=page.locator('[data-cc-navigation-rail]');
    assert.equal(await rail.getByRole('link',{name:'Administration',exact:true}).count(),0);
    await rail.getByRole('link',{name:'Settings',exact:true}).click();
    assert.equal(new URL(page.url()).pathname,'/catalog/items');
    await page.getByRole('link',{name:'Currencies',exact:true}).waitFor();
    assert.equal(await rail.getByRole('link',{name:'Tutorials',exact:true}).getAttribute('href'),'/tutorials');
    const documentation=rail.getByRole('link',{name:'Documentation',exact:true});
    assert.equal(await documentation.getAttribute('href'),'/docs/');
    await documentation.focus();await page.keyboard.press('Enter');
    await page.waitForURL('**/docs/');
    await page.getByRole('heading',{name:'Help',level:1,exact:true}).waitFor();
    const tutorial=page.getByRole('link',{name:'Open Tutorials',exact:true});
    assert.equal(await tutorial.getAttribute('href'),'/tutorials');
    await tutorial.click();
    await page.getByRole('heading',{name:'Tutorials',level:1,exact:true}).waitFor();
    await page.locator('main').getByRole('link',{name:'Documentation',exact:true}).click();
    await page.getByRole('heading',{name:'Help',level:1,exact:true}).waitFor();
    const back=page.getByRole('link',{name:'Back to application',exact:true});
    await page.locator('html[data-has-hydrated="true"]').waitFor();
    if(mobile) {
      await openMobileMenu(page);
      await page.locator('.navbar-sidebar__back').click();
    }
    await back.click();
    await page.waitForURL(appOrigin+'/');
    await page.locator('[data-cc-navigation-depth]').waitFor();
    await page.close();
  }
  // Navigation never saves a record, and guards unsaved drafts before leaving.
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.goto(`${appOrigin}/catalog/items/new`);
  await page.getByRole('textbox',{name:'Name',exact:true}).fill('Unsaved documentation check');
  for(const label of ['Documentation','Tutorials']) {
    await page.getByRole('link',{name:label,exact:true}).click();
    await page.getByRole('button',{name:'Discard and leave',exact:true}).waitFor();
    assert.equal(new URL(page.url()).pathname,'/catalog/items/new');
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(await page.getByRole('textbox',{name:'Name',exact:true}).inputValue(),'Unsaved documentation check');
  }
  const opened=page.context().waitForEvent('page');
  await page.getByRole('link',{name:'Documentation',exact:true}).click({modifiers:['Control']});
  const popup=await opened;
  await popup.getByRole('heading',{name:'Help',level:1,exact:true}).waitFor();
  assert.equal(await page.getByRole('textbox',{name:'Name',exact:true}).inputValue(),'Unsaved documentation check');
  await popup.close();
  await page.getByRole('link',{name:'Documentation',exact:true}).click();
  await page.getByRole('button',{name:'Discard and leave',exact:true}).click();
  await page.getByRole('heading',{name:'Help',level:1,exact:true}).waitFor();
  console.log(`PASS: ${pages.length} built guides on desktop/mobile and both themes, shared General/Modules sidebar, module links, Settings, SDK footer, keyboard/new-tab navigation and unsaved draft protection; no records saved`);
} finally {await browser.close();}
