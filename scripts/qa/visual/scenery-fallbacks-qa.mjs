// The last replaced surfaces and hand tools: which files a normal world loads, and what the game shows when one of them is missing.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import fs from 'node:fs';
const base=process.env.TIDELAND_QA_URL??'http://127.0.0.1:4173/',out=process.env.TIDELAND_QA_DIR??'test-results/scenery-fallbacks';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:[process.env.TIDELAND_QA_ANGLE==='metal'?'--use-angle=metal':'--use-angle=swiftshader']});
async function world(block){
  const context=await browser.newContext({viewport:{width:960,height:540}}),page=await context.newPage(),requests=[],warnings=[],errors=[];page.on('request',r=>requests.push(new URL(r.url()).pathname));page.on('console',m=>m.type()==='warning'&&warnings.push(m.text()));page.on('pageerror',e=>errors.push(e.message));
  if(block)await page.route(block,route=>route.abort());
  await page.goto(`${base}?viewmodel=production`);await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&document.querySelector('.loading-screen')?.hidden,null,{timeout:120000});
  await page.evaluate(()=>{document.querySelector('.menu-screen [data-action="new"]').click();document.querySelector('#world-seed').value='731942';document.querySelector('[data-save-action="new"][data-save-slot="1"]').click();});
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&document.querySelector('.loading-screen')?.hidden,null,{timeout:120000});
  const scene=()=>page.evaluate(()=>{const rows=window.__TIDELAND.sceneInventoryForTest(),pick=name=>rows.world.filter(r=>r.name===name).map(r=>({material:r.material,instances:r.instances}));return{outcrops:pick('Weathered granite outcrops'),pebbles:pick('Tide-washed pebbles'),kelp:pick('Tidal seaweed'),twigs:pick('Fallen twig litter'),pools:pick('Marsh pools'),branches:pick('Stranded branches'),trunks:rows.world.filter(r=>/ trunks$/.test(r.name)).map(r=>r.material),held:rows.held.map(r=>r.material)};});
  return{page,requests,warnings,errors,scene,close:()=>context.close()};
}
const hold=async(page,item)=>{await page.evaluate(id=>{const a=window.__TIDELAND;a.sim().state.inventory[1]={itemId:id,count:1};a.selectSlot(0);a.selectSlot(1);},item);await page.waitForTimeout(900);};
const placements=scene=>['outcrops','pebbles','kelp','twigs','pools','branches'].map(key=>scene[key].reduce((n,r)=>n+r.instances,0));
const report={};
async function normal(){
  const w=await world(),s=await w.scene();report.normal=s;
  assert(s.outcrops.every(r=>r.material==='overhaul nature rock'),'outcrops use the landform stone');assert(s.pebbles.every(r=>r.material==='overhaul nature rock'));assert.equal(s.pools[0].material,'marsh pool water');assert.equal(s.kelp[0].material,'nature plain');
  assert.deepEqual([...new Set(s.trunks)].sort(),['world-art trunk bark','world-art trunk birchbark','world-art trunk cbark']);
  assert(!w.requests.some(p=>/_proto|\/assets\/world\/(shipwreck|wreck_|driftwood|salvage_crate|coastal_drum)/.test(p)),'a new world loads no prototype tools and no old wreck');
  report.tools={};for(const item of ['hatchet','pickaxe','rock','torch','hammer','bow','spear','salvageRevolver']){await hold(w.page,item);const held=(await w.scene()).held.filter(Boolean);report.tools[item]=held.filter(m=>m.startsWith('V4_tool')||m.startsWith('world-art'));assert(held.some(m=>/world-art/.test(m))&&!held.some(m=>/^TL_/.test(m)),`${item} uses the new surfaces: ${held}`);}
  // The arrow in flight is the authored one.
  await w.page.evaluate(()=>{const a=window.__TIDELAND;a.sim().state.inventory[5]={itemId:'arrow',count:5};a.sim().state.inventory[1]={itemId:'bow',count:1};a.selectSlot(0);a.selectSlot(1);});await w.page.waitForTimeout(900);
  await w.page.mouse.move(480,150);await w.page.mouse.down();await w.page.waitForTimeout(1300);await w.page.mouse.up();await w.page.waitForTimeout(40);
  report.arrow=await w.page.evaluate(()=>window.__TIDELAND.sceneInventoryForTest().world.filter(r=>/^arrowShaft__/.test(r.name)).map(r=>r.name));assert(report.arrow.length>0,'the flying arrow is the authored model');report.normalPlacements=placements(s);assert.deepEqual(w.errors,[]);await w.close();
}
async function missing(name,block,warning,check){const w=await world(block),s=await w.scene();report[name]={warnings:w.warnings.filter(t=>warning.test(t)).map(t=>t.slice(0,120)),placements:placements(s)};assert(report[name].warnings.length,`${name}: the game reports the missing file`);assert.deepEqual(w.errors,[]);await check(w,s);await w.close();}
try{
  await Promise.all([normal(),missing('scenery','**/models-v4/deadwood.glb',/Authored scenery unavailable/,async(w,s)=>{assert(s.outcrops.length&&s.outcrops.every(r=>r.instances>0));assert.notEqual(s.pools[0].material,'marsh pool water');})]);
  await Promise.all([missing('bark','**/birch-bark-b/**',/V4 bark unavailable/,async(w,s)=>{assert(s.trunks.length&&!s.trunks.some(m=>/world-art trunk/.test(m)));}),missing('tools','**/held_tools_v4.glb',/first-person model unavailable/,async w=>{await hold(w.page,'hatchet');const held=(await w.scene()).held;assert(held.length>0,'the simple hands still hold a tool');report.tools.fallback=held.slice(0,4);})]);
  assert.deepEqual(report.scenery.placements,report.normalPlacements,'the same things stand in the same number either way');report.result='pass';
}finally{fs.writeFileSync(`${out}/results.json`,JSON.stringify(report,null,1));await browser.close();}
console.log(JSON.stringify(report));
