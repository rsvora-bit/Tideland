import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';

const url=new URL(process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173/');url.searchParams.set('qa-benchmark','1');
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage(),errors=[];page.setDefaultTimeout(360000);page.on('close',()=>console.error('BROWSER PAGE CLOSED'));page.on('crash',()=>console.error('BROWSER PAGE CRASHED'));page.on('pageerror',error=>{errors.push(error.message);console.error('PAGE ERROR',error.message);});page.on('console',message=>{if(message.type()==='error'){errors.push(message.text());console.error('CONSOLE ERROR',message.text());}});
const pass=(label,condition)=>{assert.ok(condition,label);console.log('PASS',label);};
try{
  await page.addInitScript(()=>localStorage.setItem('tideland:qa-preservation-sentinel','keep-this-value'));
  console.log('OPEN',url.href);await page.goto(url.href);console.log('NAVIGATED');await page.waitForFunction(()=>window.__TIDELAND,undefined,{timeout:360000});console.log('APP READY');await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});console.log('LOADING HIDDEN');await page.waitForFunction(()=>window.__TIDELAND.stats().drawCalls>0,undefined,{timeout:90000});console.log('WORLD RENDERED');
  const before=await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())));
  await page.evaluate(()=>window.__TIDELAND.setBenchmarkQaModeForTest(false));
  await page.locator('[data-action="benchmark"]').click();await page.locator('.benchmark-overlay:not([hidden])').waitFor();
  const screenshotDir=process.env.TIDELAND_QA_SCREENSHOT_DIR;if(screenshotDir){await mkdir(screenshotDir,{recursive:true});await page.screenshot({path:join(screenshotDir,'benchmark-progress.png'),animations:'disabled',timeout:10000});}
  pass('Cinematic benchmark starts from the main menu',await page.locator('.benchmark-overlay h2').textContent().then(value=>!!value));
  await page.locator('.benchmark-overlay [data-action="cancelBenchmark"]').click();await page.locator('.benchmark-result-card').waitFor();
  pass('Cancellation produces an explicitly invalid result',await page.locator('.benchmark-result-card .eyebrow').textContent().then(value=>value?.includes('INVALID')??false));
  pass('Cancelled benchmark does not create stored history or modify saves/settings',await page.evaluate(()=>localStorage.getItem('tideland:benchmark-history:v1')===null)&&await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())))===before);
  await page.locator('[data-action="benchmarkClose"]').click();await page.evaluate(()=>window.__TIDELAND.setBenchmarkQaModeForTest(true));await page.locator('[data-action="benchmark"]').click();await page.waitForTimeout(500);console.log('BENCHMARK STATE',JSON.stringify(await page.evaluate(()=>window.__TIDELAND.benchmarkStateForTest())));await page.locator('.benchmark-overlay [data-benchmark-scene]').waitFor({timeout:10000});
  await page.locator('.benchmark-result-card').waitFor({state:'visible',timeout:180000});
  const valid=await page.evaluate(()=>({title:document.querySelector('.benchmark-result-card .eyebrow')?.textContent,rows:[...document.querySelectorAll('.benchmark-result-card tbody tr')].map(row=>row.querySelector('th')?.textContent),history:JSON.parse(localStorage.getItem('tideland:benchmark-history:v1')||'[]'),storage:JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))}));
  console.log('RESULT',JSON.stringify({title:valid.title,rows:valid.rows,frames:valid.history[0]?.results?.map(scene=>scene.metrics.frames)}));
  pass('All five fixed benchmark scenes completed',valid.rows.join('|')==='Coastal Morning|Forest Exploration|Settlement Sunset|Night Survival|Storm & Weather');
  pass('Scene and total metrics include FPS, 1% lows, p95, frame graphs, draw calls and triangles',valid.history.length===1&&valid.history[0].results.every(scene=>scene.metrics.frames>0&&scene.metrics.averageFps>0&&scene.metrics.minimumFps>0&&scene.metrics.maximumFps>=scene.metrics.minimumFps&&scene.metrics.onePercentLow>0&&scene.metrics.p95FrameMs>0&&scene.metrics.graph.length>0&&scene.drawCalls>0&&scene.triangles>0));
  pass('Valid run changes only the isolated benchmark-history localStorage key',await page.evaluate(()=>{const entries=Object.fromEntries(Object.entries(localStorage).sort());delete entries['tideland:benchmark-history:v1'];return JSON.stringify(entries);})===before);
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-action="benchmarkExport"]').click()]);const exported=JSON.parse(await (await import('node:fs/promises')).readFile(await download.path(),'utf8'));
  pass('JSON export contains the completed compatible result',Array.isArray(exported)&&exported.length===1&&exported[0].protocol==='tideland-cinematic'&&exported[0].results.length===5);
  await page.locator('[data-action="benchmarkImport"]').click();await page.locator('[data-benchmark-file]').setInputFiles({name:'benchmark.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
  await page.waitForFunction(()=>document.querySelector('.benchmark-result-card')?.textContent?.includes('Imported 1 compatible-format record'));
  pass('Compatible JSON import validates and deduplicates results',await page.evaluate(()=>JSON.parse(localStorage.getItem('tideland:benchmark-history:v1')||'[]').length===1));
  assert.deepEqual(errors,[],`Unexpected browser errors:\n${errors.join('\n')}`);console.log('PASS no unexpected browser console/page errors');
}finally{await context.close();await browser.close();}
