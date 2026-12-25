// One loading screen per entry, an exact Continue, and both benchmarks after a played game.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import fs from 'node:fs';
const dir=process.env.TIDELAND_QA_DIR||'test-results/startup-flow';fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:process.env.TIDELAND_QA_HEADED!=='1',executablePath:process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'metal'}`]});
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
const pass=(label,value)=>{assert.ok(value,label);console.log('PASS',label);};
// The player's own menu island is opt-in in QA builds, which otherwise keep the fixed measurement island.
const url=new URL(process.env.TIDELAND_QA_URL||'http://127.0.0.1:4173/');url.searchParams.set('menu-island','player');
await page.addInitScript(()=>{window.__shown=[];let was=false;const watch=()=>{const e=document.querySelector('.loading-screen'),now=!!e?.checkVisibility();if(now&&!was)window.__shown.push(e.classList.contains('v9'));if(now&&e.querySelector('.loading-shell')?.checkVisibility({visibilityProperty:true})&&!e.classList.contains('v9'))window.__oldLook=true;was=now;requestAnimationFrame(watch);};requestAnimationFrame(watch);});
const shown=()=>page.evaluate(()=>window.__shown.splice(0).length),ready=async()=>{await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu');await page.locator('.loading-screen').waitFor({state:'hidden'});},playing=()=>page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',null,{timeout:60000});
const state=()=>page.evaluate(()=>{const s=window.__TIDELAND.snapshot();return JSON.stringify({seed:s.seed,inventory:s.inventory,structures:s.structures,nodes:s.nodeChanges,position:s.player.position,stations:s.progression.stations});});
const toMenu=async()=>{for(let i=0;i<4&&await page.evaluate(()=>window.__TIDELAND.getScreen())!=='pause';i++){await page.keyboard.press('Escape');await page.waitForTimeout(300);}await page.locator('[data-v9="leave"]:visible').click();await page.locator('.confirm-card [data-action="menu"]:visible').click();await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='menu');};
try{
  await page.goto(url.href);await ready();pass('Page load shows one loading screen in one look',await shown()===1&&!await page.evaluate(()=>window.__oldLook));
  await page.locator('.menu-screen [data-action="new"]').click();await page.locator('[data-save-action="new"][data-save-slot="1"]').click();await playing();await page.waitForTimeout(400);
  pass('First new game enters the prepared random island without another loading screen',await shown()===0);
  const seed=await page.evaluate(()=>window.__TIDELAND.snapshot().seed);
  await page.evaluate(()=>{const a=window.__TIDELAND,g=a.sim(),p=g.state.player.position;for(const i of ['wood','stone'])g.addItem(i,700);const at={x:p.x+5,y:a.height(p.x+5,p.z),z:p.z};a.placeAt('foundation',at);a.teleport({x:p.x+2,y:a.height(p.x+2,p.z+2)+.2,z:p.z+2});});await page.waitForTimeout(800);
  await toMenu();const saved=await state();await shown();
  await page.locator('.menu-screen [data-action="continue"]').click();await playing();await page.waitForTimeout(300);pass('Continue from the menu returns to the running world without loading',await shown()===0&&JSON.parse(await state()).structures.length===JSON.parse(saved).structures.length);
  await toMenu();const before=await state();await page.reload();await ready();await shown();
  pass('Reload prepares the saved island behind the menu',await page.evaluate(()=>window.__TIDELAND.snapshot().seed)===seed);
  await page.locator('.menu-screen [data-action="continue"]').click();await playing();pass('Continue after a reload does not load twice',await shown()===0);
  const after=await state();for(const key of ['seed','inventory','structures','nodes','stations'])assert.deepEqual(JSON.parse(after)[key],JSON.parse(before)[key],key);
  const [a,b]=[JSON.parse(after).position,JSON.parse(before).position];pass('Continue restores seed, inventory, buildings, resources, stations and position',Math.hypot(a.x-b.x,a.z-b.z)<.1);
  pass('Restored buildings have colliders',await page.evaluate(()=>window.__TIDELAND.sim().state.structures.every(s=>window.__TIDELAND.hasStructureCollider(s.id))));
  await toMenu();const save=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>!k.includes('benchmark')).map(([k,v])=>[k,v.replace(/"savedAt":\d+/,'')]).sort()));
  for(const mode of ['quick','cinematic']){await page.locator('.menu-screen [data-action="benchmark"]').click();await page.locator(`[data-action="benchmarkMode"][data-mode="${mode}"]`).click();await page.locator('[data-action="cancelBenchmark"]:visible').waitFor({timeout:20000});pass(`${mode} benchmark starts on the fixed island after a played game`,await page.evaluate(()=>window.__TIDELAND.benchmarkStateForTest().seed)===731942);await page.waitForTimeout(1500);await page.locator('[data-action="cancelBenchmark"]:visible').click();await page.locator('[data-action="benchmarkClose"]:visible').click();}
  pass('Benchmarks leave saves and settings untouched',await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>!k.includes('benchmark')).map(([k,v])=>[k,v.replace(/"savedAt":\d+/,'')]).sort()))===save);
  await page.locator('.menu-screen [data-action="continue"]').click();await playing();const again=JSON.parse(await state());pass('The saved world continues after a benchmark',again.seed===seed&&again.structures.length===JSON.parse(before).structures.length);
  assert.deepEqual(errors,[]);pass('No page or console errors',true);
}finally{await browser.close();}
