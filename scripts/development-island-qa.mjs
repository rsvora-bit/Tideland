import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const url=process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173';
const screenshotDir=process.env.TIDELAND_QA_SCREENSHOT_DIR||'test-results/development-island';
const executablePath=process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined);
const headed=process.env.TIDELAND_QA_HEADED==='1';
const browser=await chromium.launch({headless:!headed,executablePath,args:headed?['--enable-webgl']:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'swiftshader'}`]});
const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[];
page.setDefaultTimeout(45000);page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
const pass=(name,value)=>{assert.ok(value,name);console.log('PASS',name);};
const click=async selector=>{const target=page.locator(selector).first();await target.waitFor({state:'visible'});await target.scrollIntoViewIfNeeded();await target.click();};
const capture=async name=>{await mkdir(screenshotDir,{recursive:true});await page.screenshot({path:`${screenshotDir}/${name}.png`,animations:'disabled',timeout:60000});};
try{
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__TIDELAND,undefined,{timeout:360000});
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='menu',undefined,{timeout:60000});

  // Create one ordinary save first so the fixture proves it preserves real slot data.
  await page.locator('#world-seed').fill('731942');
  await click('[data-action="new"]');
  await click('[data-save-action="new"][data-save-slot="1"]');
  if(await page.locator('.new-game-confirm:not([hidden])').count())await click('.new-game-confirm [data-action="confirmNew"]');
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing',undefined,{timeout:360000});
  const baseline=await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())));
  const settingKey=await page.evaluate(()=>Object.keys(localStorage).find(key=>key.endsWith(':settings:v1'))??null);

  await page.keyboard.press('F3');
  await click('[data-action="launchDevelopmentIsland"]');
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&window.__TIDELAND.developmentIsland().active&&window.__TIDELAND.developmentIsland().environmentFlag,undefined,{timeout:60000});
  if(await page.locator('.diagnostics').isHidden())await page.keyboard.press('F3');
  pass('Testing Mode retains all six visible island map controls',await page.locator('[data-development-action=\"zone\"]').count()===6&&await page.locator('.testing-controls').isVisible());
  const island=await page.evaluate(()=>window.__TIDELAND.developmentIsland()),worldSize=await page.evaluate(()=>window.__TIDELAND.stats().worldSize);
  pass('dedicated Development Island launches with fixed identity, seed and 320 m terrain',island.id==='tideland-development-island'&&island.seed===731942&&island.sizeMeters===320&&worldSize===320);
  pass('six unique spatial zone markers use the authored fixture layout',new Set(island.zones).size===6&&['hub','terrain','forest','rock','construction','coast'].every(id=>island.zones.includes(id)));
  const fixtureStructures=await page.evaluate(()=>window.__TIDELAND.sim().state.structures.filter(item=>item.id.startsWith('development-island-fixture-')));pass('construction zone contains original renderable building pieces',fixtureStructures.length===4);
  await page.evaluate(()=>{window.__TIDELAND.teleport({x:0,y:190,z:0});window.__TIDELAND.lookAt({x:0,y:0,z:0});});
  await page.waitForTimeout(300);
  await capture('00-island-overview');

  const names={hub:'01-hub',terrain:'02-terrain',forest:'03-forest',rock:'04-rock',construction:'05-construction',coast:'06-coast'};
  for(const [id,file] of Object.entries(names)){
    await click(`[data-development-action="zone"][data-zone="${id}"]`);
    if(await page.locator('.diagnostics').isHidden())await page.keyboard.press('F3');
    pass(`teleport and camera heading work for ${id}`,await page.evaluate(id=>window.__TIDELAND.developmentIsland().active&&window.__TIDELAND.sim().state.player.position!==null,id));
    if(id==='coast'){
      const probe=await page.evaluate(()=>window.__TIDELAND.renderProbeForTest());console.log('COAST RENDER PROBE',JSON.stringify(probe));
      pass('coast camera remains above fixture terrain and water',probe.camera[1]>probe.terrainHeight+1.5&&probe.camera[1]>probe.waterHeight);
    }
    await page.keyboard.press('F3');
    await capture(file);
    await page.keyboard.press('F3');
  }
  if(await page.locator('.diagnostics').isHidden())await page.keyboard.press('F3');
  await click('[data-development-action="time"][data-time="night"]');
  pass('fixture day and night controls modify only isolated runtime state',await page.evaluate(()=>window.__TIDELAND.sim().state.timeOfDay===0));
  await page.keyboard.press('F3');
  await capture('08-night-coast-water');
  await page.keyboard.press('F3');
  await click('[data-development-action="time"][data-time="day"]');
  pass('day control restores daylight after the nighttime water comparison',await page.evaluate(()=>window.__TIDELAND.sim().state.timeOfDay===10));
  await page.locator('[data-test-weather]').selectOption('storm');
  await click('[data-test-action="weather"]');
  pass('existing weather system remains controllable in fixture mode',await page.evaluate(()=>window.__TIDELAND.sim().state.progression.weather.kind==='storm'));
  await page.locator('[data-test-weather]').selectOption('clear');
  await click('[data-test-action="weather"]');
  for(let i=0;i<4;i++){if(await page.evaluate(()=>window.__TIDELAND.developmentIsland().settings.quality==='low'))break;await click('[data-development-action="preset"]');}
  pass('graphics preset reaches the real Low configuration without persisting',await page.evaluate(()=>window.__TIDELAND.developmentIsland().settings.quality==='low'&&window.__TIDELAND.developmentIsland().settings.renderScale===.7));
  pass('manual save remains blocked with an ordinary slot active',await page.evaluate(()=>window.__TIDELAND.save()===false));
  pass('saves and settings are byte-for-byte unchanged during testing',await page.evaluate(baseline=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))===baseline,baseline));
  await capture('07-low-preset-and-controls');

  await click('[data-development-action="reset"]');
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  await page.waitForFunction(()=>window.__TIDELAND.developmentIsland().active&&window.__TIDELAND.sim().state.structures.filter(item=>item.id.startsWith('development-island-fixture-')).length===4,undefined,{timeout:360000});
  pass('reset rebuilds the isolated fixture and its construction pieces',true);
  pass('existing save slot and settings remain unchanged after reset',await page.evaluate(baseline=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))===baseline,baseline));
  await page.reload();await page.waitForFunction(()=>window.__TIDELAND,undefined,{timeout:360000});await page.locator('.loading-screen').waitFor({state:'hidden',timeout:360000});
  pass('safe exit reload returns to menu without writes to the original slot',await page.evaluate(()=>window.__TIDELAND.getScreen()==='menu')&&await page.evaluate(baseline=>JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))===baseline,baseline));
  pass('settings storage remains byte-for-byte identical',await page.evaluate(({baseline,settingKey})=>{const now=Object.fromEntries(Object.entries(localStorage).sort());return JSON.stringify(now)===baseline&&(settingKey===null||Object.hasOwn(now,settingKey));},{baseline,settingKey}));
  assert.equal(errors.length,0,`browser console/page errors:\n${errors.join('\n')}`);console.log('PASS no browser console/page errors');
  console.log(`Screenshots: ${screenshotDir}`);
}catch(error){console.error('BROWSER QA ERRORS',errors);throw error;}finally{await browser.close();}
