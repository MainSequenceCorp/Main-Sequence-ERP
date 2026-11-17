import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({headless:true,executablePath:process.env.BASE_TEST_CHROME || '/opt/google/chrome/chrome'});
const navigation = JSON.parse(readFileSync('documentation/base/navigation.json','utf8'));
try {
  for (const width of [375,1280]) {
    const page = await browser.newPage({viewport:{width,height:900}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
    for(const feature of [{id:'',label:'Help'},...navigation.navigation]) {
      const response = await page.goto(`http://127.0.0.1:4175/docs/${feature.id ? feature.id+'/' : ''}`);
      assert.equal(response.status(),200);
      await page.getByRole('heading',{name:feature.label,level:1,exact:true}).waitFor();
      for(const theme of ['light','dark']) {
        await page.evaluate(mode=>document.documentElement.dataset.theme=mode,theme);
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
        assert.equal(overflow,false,`${feature.id} overflow at ${width} in ${theme}`);
      }
    }
    assert.deepEqual(errors,[]); await page.close();
  }
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:5175/#/countries');
  await page.getByRole('button',{name:'Help',exact:true}).click();
  await page.getByRole('heading',{name:'Countries',level:1,exact:true}).waitFor();
  await page.getByRole('link',{name:'Back to application',exact:true}).click();
  await page.getByRole('button',{name:'New record',exact:true}).waitFor();
  await page.goto('http://127.0.0.1:4175/');
  await page.getByText('Open ERP Base through Command Center. This page has no authenticated host connection.',{exact:true}).waitFor();
  console.log('PASS: all 12 built guide pages, mobile/desktop light/dark, local Help round-trip, production direct-open gate');
} finally {await browser.close();}
