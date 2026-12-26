/**
 * v0.19 player-experience regressions in the real game: late shader links, pointer-lock
 * return, held keys, refused gathering, unsuitable tools and consumption feedback.
 * Needs a QA build (VITE_TIDELAND_QA=1) and TIDELAND_QA_URL. Functional only, not a benchmark.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';

const url=process.env.TIDELAND_QA_URL||'http://127.0.0.1:4173/',angle=process.env.TIDELAND_QA_ANGLE||'swiftshader';
const out=path.resolve(process.env.TIDELAND_QA_DIR||'test-results/player-experience-polish');fs.mkdirSync(out,{recursive:true});
const systemChrome=process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined;
const browser=await chromium.launch({headless:process.env.TIDELAND_QA_HEADED!=='1',executablePath:process.env.CHROME_BIN||(systemChrome&&fs.existsSync(systemChrome)?systemChrome:undefined),args:['--enable-webgl','--use-gl=angle',`--use-angle=${angle}`,...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:[])]});
const checks=[],errors=[],pass=(label,detail='')=>{checks.push({label,detail});console.log(`PASS ${label}${detail?` · ${detail}`:''}`);};
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});page.setDefaultTimeout(180000);
  page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.addInitScript(()=>{window.__links=0;window.__late=[];window.__linked=[];const link=WebGL2RenderingContext.prototype.linkProgram;WebGL2RenderingContext.prototype.linkProgram=function(program){window.__links++;const text=this.getAttachedShaders(program).map(shader=>this.getShaderSource(shader).slice(-700)).join('\n---\n');window.__linked.push(text);if(window.__TIDELAND?.getScreen?.()==='playing')window.__late.push(text);return link.call(this,program);};});
  await page.goto(url);
  await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&document.querySelector('.loading-screen')?.hidden,null,{polling:50});
  const frames=n=>page.evaluate(count=>new Promise(resolve=>{let i=0;const step=()=>++i>=count?resolve():requestAnimationFrame(step);requestAnimationFrame(step);}),n);
  const screen=()=>page.evaluate(()=>window.__TIDELAND.inputStateForTest());
  const links=()=>page.evaluate(()=>window.__links);
  // Trains, laboratories and boats are not in the menu, so their shaders are made while the game loads. From the moment it is played none may follow.
  const playedLinks=()=>page.evaluate(()=>window.__late.length),playedLate=async()=>(await page.evaluate(()=>window.__late)).join('\n=====\n');
  const late=async()=>(await page.evaluate(from=>window.__linked.slice(from),ready)).join('\n=====\n');
  // The last loading render and the first live frame can share a task, so count from the first menu frame on.
  const ready=await links();
  await frames(10);assert.equal(await links()-ready,0,`the menu must not link shaders after loading\n${await late()}`);
  await page.locator('[data-action="new"]').click();await page.locator('.save-browser:not([hidden])').waitFor({state:'visible'});await page.locator('#world-seed').fill('731942');await page.locator('[data-save-action="new"][data-save-slot="1"]').click();
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&document.querySelector('.loading-screen')?.hidden,null,{polling:50});await frames(120);
  assert.equal(await playedLinks(),0,`the first 120 gameplay frames must not link shaders\n${await playedLate()}`);
  const restore=await page.evaluate(()=>window.__TIDELAND.snapshot().inventory);
  for(const item of ['torch','hatchet','torch','pickaxe','hammer','spear','bow','salvageRevolver','fieldShotgun','docksideCleaver','quarryMaul','berries','bandage','canteen','plan']){await page.evaluate(id=>{const a=window.__TIDELAND;a.sim().state.inventory[1]={itemId:id,count:1};a.selectSlot(0);a.selectSlot(1);},item);await frames(35);assert.equal(await playedLinks(),0,`switching to ${item} must not link shaders\n${await playedLate()}`);}
  await page.evaluate(inventory=>{window.__TIDELAND.sim().state.inventory=inventory;window.__TIDELAND.selectSlot(1);},restore);await frames(40);
  assert.equal(await playedLinks(),0,`equipping the torch must not link shaders\n${await playedLate()}`);pass('No shader links after loading',`${ready} programs linked while loading`);

  if((await screen()).locked){
    for(const key of ['Tab','KeyM']){
      await page.keyboard.press(key);await page.waitForFunction(()=>window.__TIDELAND.getScreen()!=='playing');await page.waitForTimeout(150);
      await page.keyboard.press(key);await page.waitForFunction(()=>window.__TIDELAND.inputStateForTest().locked,null,{timeout:5000});
      assert.equal((await screen()).screen,'playing');
    }
    pass('Closing the inventory and map by key returns mouse look');
  }else console.log('SKIP pointer lock checks · browser refused the lock');

  const face=kind=>page.evaluate(k=>{const a=window.__TIDELAND,n=a.nodes().find(entry=>entry.kind===k&&entry.remaining>0);a.teleport({x:n.position.x+1.6,y:n.position.y+.6,z:n.position.z+.6});a.lookAt({x:n.position.x,y:n.position.y+(k==='tree'?1.4:.4),z:n.position.z});},kind);
  const aim=pattern=>page.waitForFunction(source=>new RegExp(source,'i').test(window.__TIDELAND.interaction()?.title??''),pattern);
  const hold=async ms=>{await page.mouse.down();await page.waitForTimeout(ms);await page.mouse.up();};
  if(!(await screen()).locked)await page.mouse.click(640,360);
  if((await screen()).locked){
    await page.evaluate(()=>window.__TIDELAND.selectSlot(1));await face('tree');await aim('tree');await page.waitForTimeout(400);await hold(120);
    await page.waitForFunction(()=>/Equip a rock, hatchet or pickaxe/.test(document.querySelector('.notifications')?.textContent??''),null,{timeout:3000});pass('A tree struck with the wrong item explains which tools work');
    const swing=await page.evaluate(async()=>{const a=window.__TIDELAND,s=a.sim().state;s.inventory[2]={itemId:'berries',count:3};s.player.stats.hunger=20;a.selectSlot(2);await new Promise(r=>setTimeout(r,700));return a.viewmodelDiagnosticsForTest().swing;});
    assert.equal(swing,0);await hold(60);const eaten=await page.evaluate(()=>({count:window.__TIDELAND.sim().state.inventory[2]?.count,swing:window.__TIDELAND.viewmodelDiagnosticsForTest().swing}));
    assert.equal(eaten.count,2,'food must be usable while a tree is under the crosshair');assert.ok(eaten.swing>0,'consuming must move the hand');pass('Eating works at a tree and moves the hand');
    await page.evaluate(()=>{const a=window.__TIDELAND,sim=a.sim();for(let i=1;i<30;i++)sim.state.inventory[i]={itemId:'torch',count:1};a.selectSlot(0);window.__full=0;const notify=sim.onNotify;sim.onNotify=message=>{if(message==='Inventory full')window.__full++;notify(message);};});
    await face('stone');await aim('stone');await page.waitForTimeout(400);await hold(2000);const refused=await page.evaluate(()=>window.__full);
    assert.ok(refused>=1&&refused<=4,`a full inventory must keep the normal swing cadence, got ${refused} refusals in 2 s`);pass('Full inventory keeps the swing cadence',`${refused} refusals in 2 s`);
  }
  assert.deepEqual(errors,[]);
  const device=await page.evaluate(()=>window.__TIDELAND.graphicsDeviceInfo());
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({angle,device,checks,errors,build:await page.evaluate(()=>window.__TIDELAND.startupProfileForTest().build)},null,2));
  console.log(`QA PASS ${checks.length}`);
}finally{await browser.close();}
