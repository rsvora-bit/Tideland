import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const base=process.env.TIDELAND_PROJECT_URL||'http://127.0.0.1:4175/project/';
const out=process.env.TIDELAND_CP25_SCREENSHOT_DIR||'docs/screenshots/cp25';await fs.mkdir(out,{recursive:true});
const fixture=await fs.readFile('tests/fixtures/website-performance.json','utf8'),browser=await chromium.launch({headless:true,args:['--enable-webgl']}),errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 await page.goto(base,{waitUntil:'networkidle'});await page.locator('#performance').scrollIntoViewIfNeeded();assert.match(await page.locator('#benchmark-summary').innerText(),/NO PUBLISHED RESULTS/);await page.locator('#performance').screenshot({path:path.join(out,'website-performance-empty.png'),animations:'disabled'});
 await page.route('**/data/benchmarks.json',route=>route.fulfill({status:200,contentType:'application/json',body:fixture}));await page.reload({waitUntil:'networkidle'});
 const section=page.locator('#performance');await assert.doesNotReject(()=>section.getByText('QA FIXTURE DATA · NOT A PERFORMANCE RESULT').waitFor());
 assert.equal(await page.locator('.performance-chart').count(),3,'three performance metric charts');assert.equal(await page.locator('.chart-point').count(),9,'three version points on each chart');
 await page.locator('.performance-compare-controls select').nth(1).selectOption({index:1});assert.equal(await page.locator('.performance-compare tbody tr').count(),6,'six comparable scene rows');
 await page.locator('[data-filter="hardware"]').selectOption({label:'QA fixture hardware'});assert.equal(await page.locator('.chart-point').count(),6,'hardware filter keeps only the two matching version points');
 await section.screenshot({path:path.join(out,'website-performance-fixture-qa.png'),animations:'disabled'});
 assert.deepEqual(errors,[],`unexpected page or console errors: ${errors.join('\n')}`);
 console.log(JSON.stringify({status:'PASS',charts:3,fixturePoints:6,sceneRows:6,productionState:'NO PUBLISHED RESULTS',fixtureWatermark:true,screenshots:[path.join(out,'website-performance-empty.png'),path.join(out,'website-performance-fixture-qa.png')],errors},null,2));
}finally{await browser.close();}
