// Hand torch in the real game: unlit by default, right-click lights and puts out, light and sound follow, state survives save and load.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import fs from 'node:fs';
const out=process.env.TIDELAND_QA_DIR||'test-results/torch',base=process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173/';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'swiftshader'}`,'--autoplay-policy=no-user-gesture-required']}),errors=[],results=[];
const pass=(name,ok,detail='')=>{assert.ok(ok,`${name} ${detail}`);results.push(name);console.log('PASS',name,detail);};
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});page.setDefaultTimeout(180000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const menu=()=>page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&document.querySelector('.loading-screen')?.hidden),playing=()=>page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing');
  const torch=()=>page.evaluate(()=>window.__TIDELAND.torchForTest()),click=()=>page.mouse.click(640,360,{button:'right'});
  await page.goto(base);await menu();await page.evaluate(()=>localStorage.clear());await page.reload();await menu();await page.locator('.menu-screen [data-action="new"]').click();await page.locator('#world-seed').fill('731942');await page.locator('[data-save-action="new"][data-save-slot="1"]').click();await playing();
  await page.evaluate(()=>{const a=window.__TIDELAND;a.dev('night');a.sim().state.timeOfDay=0;});await page.mouse.click(640,360);await page.waitForFunction(()=>document.pointerLockElement);await page.keyboard.press('Digit2');await page.waitForTimeout(700);
  let now=await torch();pass('A new player holds an unlit torch',now.held==='torch'&&!now.saved&&now.level===0&&!now.light&&!now.loop,JSON.stringify(now));await page.screenshot({path:`${out}/unlit.png`});
  await click();const seen=[];for(let i=0;i<14;i++){seen.push((await torch()).level);await page.waitForTimeout(45);}await page.screenshot({path:`${out}/lit.png`});await page.waitForTimeout(900);now=await torch();
  pass('Right click lights it with a short animation',now.saved&&now.level===1&&now.light&&now.intensity>10&&seen.some(v=>v>0&&v<.98||v>1.02),seen.map(v=>v.toFixed(2)).join(' '));pass('A lit torch crackles',now.loop);
  await page.keyboard.press('Digit1');await page.waitForTimeout(500);now=await torch();pass('Another tool in hand gives no torch light',!now.light);
  await click();now=await torch();pass('Right click with another tool leaves the torch alone',now.saved);
  await page.keyboard.press('Digit2');await page.waitForTimeout(500);pass('Taking the torch out again keeps it burning',(await torch()).light);
  await page.evaluate(()=>window.__TIDELAND.save());await page.reload();await menu();await page.locator('[data-action="continue"]').click();await playing();await page.waitForTimeout(600);now=await torch();pass('A loaded world keeps the torch burning',now.saved&&now.level===1&&now.light);
  await page.mouse.click(640,360);await page.waitForFunction(()=>document.pointerLockElement);await click();await page.waitForTimeout(900);now=await torch();pass('Right click puts it out',!now.saved&&now.level===0&&!now.light&&!now.loop);
  await page.evaluate(()=>{const raw=window.__TIDELAND.sim().state.player;raw.torchLit=undefined;window.__TIDELAND.save();});await page.reload();await menu();await page.locator('[data-action="continue"]').click();await playing();pass('A save without the torch field loads unlit',!(await torch()).light);
  assert.deepEqual(errors,[]);
}finally{fs.writeFileSync(`${out}/report.json`,JSON.stringify({results,errors},null,2));await browser.close();}
