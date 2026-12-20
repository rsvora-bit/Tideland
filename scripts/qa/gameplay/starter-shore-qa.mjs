import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';

const base=process.env.TIDELAND_QA_URL||'http://127.0.0.1:4188/';
const out=path.resolve(process.env.TIDELAND_QA_DIR||'test-results/cp06a-starter-shore');
const angle=process.env.TIDELAND_QA_ANGLE||'d3d11';
const headed=process.env.TIDELAND_QA_HEADED==='1';
const language=process.env.TIDELAND_QA_LANGUAGE==='cs'?'cs':'en';
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:!headed,executablePath:process.env.CHROME_BIN,args:['--enable-webgl','--use-gl=angle',`--use-angle=${angle}`]});
const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});
const page=await context.newPage(),errors=[],checks=[];
await page.addInitScript(lang=>localStorage.setItem('tideland:settings:v1',JSON.stringify({language:lang})),language);
page.on('pageerror',error=>errors.push(`pageerror: ${error.message}`));
page.on('console',message=>{if(message.type()==='error')errors.push(`console: ${message.text()}`);});
const pass=(label,detail)=>{checks.push({label,detail});console.log(`PASS ${label}${detail?` · ${detail}`:''}`);};
try{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.__TIDELAND&&document.querySelector('.loading-screen')?.hidden===true,null,{timeout:240000,polling:250});
  const device=await page.evaluate(()=>window.__TIDELAND.graphicsDeviceInfo());
  if(process.env.TIDELAND_QA_REQUIRE_RTX==='1')assert.match(device.renderer,/NVIDIA GeForce RTX 5060.*Direct3D11/i,'QA must use the real RTX 5060 D3D11 renderer');
  await page.locator('[data-action="new"]').click();
  await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',null,{timeout:240000,polling:250});
  const initial=await page.locator('.tutorial-copy').innerText();
  const woodLabel=language==='cs'?'dřevo':'wood',fiberLabel=language==='cs'?'divoký len':'wild flax';
  assert.match(initial,new RegExp(`${woodLabel}\\s+0/25`));
  assert.match(initial,new RegExp(`${fiberLabel}\\s+0/10`));
  await page.screenshot({path:path.join(out,'01-starter-shore.png'),animations:'disabled'});
  pass('Fresh survival world shows both starter resource goals',initial);

  await page.evaluate(()=>window.__TIDELAND.selectSlot(0));
  const findNode=kind=>page.evaluate(k=>{const node=window.__TIDELAND.nodes().find(entry=>entry.kind===k&&entry.remaining>0);if(!node)throw new Error(`Missing active ${k} resource node`);return{id:node.id,position:node.position};},kind);
  const trees=await page.evaluate(()=>window.__TIDELAND.nodes().filter(entry=>entry.kind==='tree'&&entry.remaining>0).slice(0,2).map(node=>node.id));
  assert.ok(trees.length>=2,'Two live tree nodes are required to reach the starter wood target');
  for(const id of trees){await page.evaluate(nodeId=>window.__TIDELAND.gather(nodeId),id);await page.waitForTimeout(500);}
  const afterWood=await page.waitForFunction(()=>{const text=document.querySelector('.tutorial-copy')?.textContent||'';return /wood\s+(?:2[5-9]|3\d|4\d|5\d)\/25/.test(text)||/dřevo\s+(?:2[5-9]|3\d|4\d|5\d)\/25/.test(text)?text:null;},null,{timeout:8000,polling:100});
  const woodText=await page.locator('.tutorial-copy').innerText();
  assert.ok(afterWood,'Gathered wood is reflected in the live hint');
  pass('Wood progress updates from survival inventory',woodText);

  const fiber=await findNode('fiber');
  await page.evaluate(nodeId=>window.__TIDELAND.selectSlot(2),fiber.id);
  await page.evaluate(nodeId=>window.__TIDELAND.gather(nodeId),fiber.id);
  await page.waitForFunction(lang=>{const text=document.querySelector('.tutorial-copy')?.textContent||'';return text.includes(lang==='cs'?'Máš základní suroviny':'Starter materials ready');},language,{timeout:8000,polling:100});
  const readyText=await page.locator('.tutorial-copy').innerText();
  const starterInventory=await page.evaluate(()=>{const inventory=window.__TIDELAND.snapshot().inventory;return{wood:inventory.filter(stack=>stack?.itemId==='wood').reduce((sum,stack)=>sum+stack.count,0),fiber:inventory.filter(stack=>stack?.itemId==='fiber').reduce((sum,stack)=>sum+stack.count,0)};});
  assert.ok(starterInventory.wood>=25&&starterInventory.fiber>=10,`Ready guidance must match live recipe inventory, received ${JSON.stringify(starterInventory)}`);
  await page.screenshot({path:path.join(out,'02-starter-materials-ready.png'),animations:'disabled'});
  pass('Completed starter requirements match inventory and hand off to crafting',`${readyText} · ${JSON.stringify(starterInventory)}`);
  assert.deepEqual(errors,[],'Starter shore QA must have no page or console errors');
  pass('Browser console remains clear',`${errors.length} errors`);
  const report={build:await page.evaluate(()=>window.__TIDELAND.startupProfileForTest().build),device,language,seed:await page.evaluate(()=>window.__TIDELAND.snapshot().seed),viewport:page.viewportSize(),checks,initial,woodText,readyText,starterInventory,errors};
  fs.writeFileSync(path.join(out,'starter-shore-qa.json'),JSON.stringify(report,null,2));
  console.log(`QA PASS ${checks.length}/${checks.length} · renderer ${device.renderer}`);
}finally{await browser.close();}
