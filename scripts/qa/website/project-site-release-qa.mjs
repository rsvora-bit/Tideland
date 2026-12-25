import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const base=process.env.TIDELAND_PROJECT_URL||'http://127.0.0.1:4175/project/';
const out=process.env.TIDELAND_SITE_QA_DIR||'test-results/project-site-release';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
 for(const [name,viewport] of Object.entries({desktop:{width:1440,height:1000},mobile:{width:390,height:844}})){
  const page=await browser.newPage({viewport,deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(new URL(base).origin+'/'))errors.push(r.status()+' '+r.url());});
  page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText));
  try{
   await page.goto(base,{waitUntil:'networkidle'});
   const data=await page.evaluate(async()=>await (await fetch('data/versions.json')).json());
   assert.ok(data.publicRelease,'public release required');
   await page.locator('.history-row').first().waitFor();
   assert.equal(await page.locator('#public-version').innerText(),data.publicRelease.version+' · '+data.publicRelease.name);
   assert.ok(!data.publicRelease.name.startsWith(data.publicRelease.version),'no duplicate public version');
   assert.equal(await page.locator('.history-row').count(),data.versions.length);
   assert.equal(new Set(data.versions.map(v=>v.version)).size,data.versions.length);
   const favicon=await page.locator('link[rel="icon"]').getAttribute('href');
   assert.equal(favicon,'favicon.svg');
   assert.ok((await page.request.get(new URL(favicon,base).href)).ok(),'favicon responds');
   assert.equal(await page.locator('a[href*="/commits/main"]').count(),1);
   assert.equal(await page.locator('a[href*="/blob/main/docs/ROADMAP-WEB.md"]').count(),1);
   assert.equal(await page.locator('a[href*="dev/v0.16.0-interface"]').count(),0);
   assert.equal(await page.locator('.history-row').first().locator('a[href*="/versions/"]').getAttribute('href'),data.versions[0].play);
   await page.locator('#roadmap-list .roadmap-card').first().waitFor();
   await page.locator('#roadmap-filter').selectOption('COMPLETED');
   assert.ok(await page.locator('#roadmap-list [data-status="COMPLETED"]').count()>0);
   assert.equal(await page.locator('#roadmap-list [data-status]:not([data-status="COMPLETED"])').count(),0);
   await page.locator('#roadmap-filter').selectOption('ALL');
   const shotVersion=data.versions.find(v=>v.screenshots.length);
   assert.ok(shotVersion,'historical screenshots remain available');
   await page.locator('#gallery-filter').selectOption(shotVersion.version);
   assert.equal(await page.locator('.gallery-card').count(),shotVersion.screenshots.length);
   await page.locator('.gallery-card').first().click();
   await page.locator('#image-dialog[open]').waitFor();
   await page.keyboard.press('Escape');
   await page.locator('#image-dialog').waitFor({state:'hidden'});
   if(name==='mobile'){
    await page.locator('.nav-toggle').click();
    assert.equal(await page.locator('.nav-toggle').getAttribute('aria-expanded'),'true');
    await page.locator('.nav-toggle').click();
   }
   await page.locator('#home').scrollIntoViewIfNeeded();
   await page.screenshot({path:path.join(out,name+'.png'),fullPage:true,animations:'disabled'});
   assert.deepEqual(errors,[],'no browser errors or failed local asset requests');
   console.log('PASS',name,data.publicRelease.version,data.versions.length,'versions, favicon, roadmap, gallery and links');
  }finally{await page.close();}
 }
}finally{await browser.close();}
