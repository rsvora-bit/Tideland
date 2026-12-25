/** The station switch in the crafting list: names what stands near, opens it with a click, keeps distant stations shut. */
import assert from 'node:assert/strict';
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'station-switch'}),{page,api}=g,pass=t=>console.log(`PASS ${t}`),bag=async()=>{await page.keyboard.press('Tab');await g.wait(500);};
await g.world('731942');
await bag();assert.equal(await page.locator('.station-switch').isVisible(),false);pass('nothing is shown while no station stands');await bag();
await api(()=>{const a=window.__TIDELAND,p=a.snapshot().player.position,put=(kind,x,z)=>a.stationPlace(kind,{x:p.x+x,y:a.height(p.x+x,p.z+z),z:p.z+z});put('workbench1',2.2,0);put('furnace',-2.4,0);put('dryingRack',14,0);put('campfire',30,0);});
await bag();
const shown=await page.locator('.station-switch button').evaluateAll(all=>all.map(b=>({text:b.innerText.trim(),off:b.disabled,label:b.getAttribute('aria-label')})));
assert.equal(shown.length,4,JSON.stringify(shown));assert.deepEqual(shown.map(x=>x.off),[false,false,true,true]);for(const x of shown.slice(2))assert.match(x.text,/^\d+ m$/);pass(`near stations open, distant ones show metres · ${shown.map(x=>x.label).join(' | ')}`);
const box=await page.locator('.station-switch').boundingBox(),panel=await page.locator('.p-cr').boundingBox();assert.ok(box.x>=panel.x-1&&box.x+box.width<=panel.x+panel.width+1);assert.ok((await page.locator('.recipe-grid').boundingBox()).height>120);pass('it fits the panel and leaves room for the recipes');
await page.screenshot({path:`${g.out}/station-switch.png`});
await page.locator('.station-switch button',{hasText:/furnace|processor|smelter/i}).first().click();await g.wait(500);assert.equal(await api(()=>window.__TIDELAND.getScreen()),'station');assert.ok(await page.locator('.station-ui').isVisible());pass('a click opens the station');
await page.keyboard.press('Escape');await g.wait(400);assert.equal(await api(()=>window.__TIDELAND.getScreen()),'playing');pass('Escape leads back to the game');
console.log('QA PASS');process.exit(0);
