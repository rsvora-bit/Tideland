/**
 * Every model and material that a new world draws must come from the current art set.
 * Places each station kind, then lists the scene. Writes `inventory.json`, the source of docs/VISUAL-CATALOGUE.md.
 *   TIDELAND_QA_URL=http://127.0.0.1:5071/ node scripts/qa/visual/scene-inventory-qa.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';
const base=process.env.TIDELAND_QA_URL??'http://127.0.0.1:5071/',out=process.env.TIDELAND_QA_DIR??'test-results/scene-inventory',angle=process.env.TIDELAND_QA_ANGLE??'metal';fs.mkdirSync(out,{recursive:true});
/** Material families of the current art set. */
const CURRENT=/^(world-art|V4 understory|nature |overhaul|landscape |landmark |Ore |marsh pool water|Berries|Rain collector|v4)/;
/** Unnamed effects and small coloured lights, reviewed one by one. Anything new must be added here on purpose. */
const REVIEWED=[/canopy( LOD[12])?$/,/ground decals$/,/Rain puddles$/,/^Ambient birds$/,/^Gathering impact particles$/,/^Rain streaks$/,/^Distant rain$/,/^Pooled rain splashes$/,/^Batched station smoke$/,/(^|\/ )flame/,/glow__\w+$/,/beacon-light$/,/-light$/,/bulb$/];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:[`--use-angle=${angle}`]}),page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
const report={base};
try{
  await page.goto(base);await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&document.querySelector('.loading-screen')?.hidden,null,{timeout:120000});
  await page.evaluate(()=>{document.querySelector('.menu-screen [data-action="new"]').click();document.querySelector('#world-seed').value='731942';document.querySelector('[data-save-action="new"][data-save-slot="1"]').click();});
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='playing'&&document.querySelector('.loading-screen')?.hidden,null,{timeout:120000});await page.waitForTimeout(2500);
  report.stations=await page.evaluate(()=>{const a=window.__TIDELAND,s=a.world().spawn;a.dev('testing');a.dev('god');const list=a.sim().state.progression.stations;
    // The dropped pack first: placing a station refreshes the scene.
    const model=list.find(s=>s.kind==='loot'),x=s.x+3,z=s.z+3;if(model)list.push({...structuredClone(model),id:'deathbag-99990',kind:'deathbag',position:{x,y:a.height(x,z),z}});
    for(const [i,kind] of ['campfire','storage','furnace','workbench1','workbench2','workbench3','bedroll','generator','powerSwitch','lamp','homesteadCore'].entries()){const x=s.x+Math.cos(i)*(5+i%3*2),z=s.z+Math.sin(i)*(5+i%3*2);a.stationPlace(kind,{x,y:a.height(x,z),z});}
    return[...new Set(list.map(s=>s.kind))].sort();});
  await page.waitForTimeout(3500);
  const rows=await page.evaluate(()=>window.__TIDELAND.sceneInventoryForTest().world);report.rows=rows;
  const drawn=rows.filter(r=>r.visible),old=drawn.filter(r=>!CURRENT.test(r.material)&&!REVIEWED.some(rule=>rule.test(r.path))&&!(r.type==='ShaderMaterial'&&!r.path));
  report.drawn=drawn.length;report.old=old.map(r=>[r.path,r.material,r.type,r.maps.join()].join(' | '));report.models=[...new Set(drawn.flatMap(r=>/(\w+?)__lod\d/.exec(r.path)?.[1]??[]))].sort();
  assert.deepEqual(report.old,[],'every drawn surface belongs to the current art set');assert.equal(report.stations.length,15,'all station kinds are in the scene');
  for(const kind of report.stations)assert(report.models.includes(kind),`${kind} is drawn with its authored model`);assert.deepEqual(errors,[]);
  report.result='pass';console.log(`PASS ${drawn.length} drawn surfaces, ${report.stations.length} station kinds, no first-generation surface`);
}catch(error){report.result='fail';console.log('FAIL',error.message.slice(0,600),JSON.stringify(report.old?.slice(0,20)),report.stations,report.models);process.exitCode=1;}
finally{fs.writeFileSync(path.join(out,'inventory.json'),JSON.stringify(report,null,1));await browser.close();}
