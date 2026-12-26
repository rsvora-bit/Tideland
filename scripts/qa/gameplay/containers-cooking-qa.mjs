/** Barrels, crates and the field kitchen in a real world with real keys: breaking, collision, loot, saving, renewal, cooking, eating. */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'containers-cooking'}),{page,api}=g;
const field=()=>api(()=>window.__TIDELAND.containersForTest()),state=()=>api(()=>window.__TIDELAND.snapshot()),total=s=>s.inventory.filter(Boolean).reduce((n,x)=>n+x.count,0);
/** Stands before a container on the side where there is room, and looks at it. */
const face=spot=>api(s=>{const a=window.__TIDELAND,low={foodBag:.25,foodCrate:.25,scrapPile:.35}[s.kind]??.5,off=s.kind==='scrapPile'?2.3:1.7;for(let i=0;i<16;i++){const t=i/16*Math.PI*2,x=s.x+Math.cos(t)*off,z=s.z+Math.sin(t)*off,y=a.height(x,z);if(Math.abs(y-s.y)<.5&&a.standAtForTest({x,y,z},{x:s.x,y:s.y+low,z:s.z}))return true;}return false;},spot);
const reach=async kinds=>{for(const spot of (await field()).spots.filter(s=>kinds.includes(s.kind))){if(!await face(spot))continue;await g.wait(350);if(await api(()=>window.__TIDELAND.targetForTest())===spot.id)return spot;}throw new Error(`no reachable ${kinds}`);};
await g.world();await api(()=>{const a=window.__TIDELAND;a.setWeatherForTest('clear');a.setHourForTest(11);});await g.lock();
await g.until(()=>window.__TIDELAND.containersForTest().authored);
const all=await field(),kinds=all.spots.reduce((n,s)=>({...n,[s.kind]:(n[s.kind]??0)+1}),{});g.check(Object.keys(kinds).length===10&&all.shown.length===all.spots.length,'every kind of container stands in the world',JSON.stringify(kinds));
{
  const barrel=await reach(['barrelBlue']);await g.shot('barrel');
  const from=(await state()).player.position;await page.keyboard.down('w');await g.wait(900);await page.keyboard.up('w');const at=(await state()).player.position,gap=Math.hypot(at.x-barrel.x,at.z-barrel.z);g.check(gap>.5&&gap<Math.hypot(from.x-barrel.x,from.z-barrel.z),'the barrel stops the player',`${gap.toFixed(2)} m from its middle`);
  await face(barrel);await g.wait(300);const before=await state();let blows=0;const hp=[],health=()=>api(()=>document.querySelector('.target-hp')?.textContent??null);hp.push(await health());for(;blows<12;blows++){await page.mouse.click(640,360);await g.wait(760);hp.push(await health());if(!(await field()).shown.includes(barrel.id)){blows++;break;}}
  const after=await state(),fresh=after.drops.filter(d=>!before.drops.some(o=>o.id===d.id));g.check(blows===7&&hp.slice(0,7).join()==='50 / 50 HP,42 / 50 HP,34 / 50 HP,26 / 50 HP,18 / 50 HP,10 / 50 HP,2 / 50 HP','the barrel shows its real hit points and breaks when they are gone',hp.join(' → '));g.check(fresh.length>=1&&fresh.some(d=>d.stack.itemId==='scrap'),'its contents lie on the ground',fresh.map(d=>`${d.stack.count} ${d.stack.itemId}`).join(', '));await g.shot('barrel-broken');
  await api(id=>window.__TIDELAND.strikeContainerForTest(id),barrel.id);g.check((await state()).drops.length===after.drops.length,'an empty place gives nothing more');
  const food=await reach(['foodCrate']);await g.shot('crate');const had=total(await state());await page.keyboard.press('e');await g.wait(500);const now=await state();g.check(total(now)>had&&!(await field()).shown.includes(food.id),'a food crate is searched by hand',`${total(now)-had} things into the pack`);
  await api(()=>window.__TIDELAND.save());await g.wait(300);const kept=await state();await page.goto(g.home);await g.ready('menu');await page.locator('.menu-screen [data-action="continue"]').first().click();if(await page.locator('[data-save-action="continue"][data-save-slot="1"]').isVisible().catch(()=>false))await page.locator('[data-save-action="continue"][data-save-slot="1"]').click();await g.ready('playing');
  const loaded=await state(),shown=(await field()).shown;g.check(!shown.includes(barrel.id)&&!shown.includes(food.id)&&total(loaded)===total(kept)&&loaded.drops.length===kept.drops.length,'loading brings neither the containers nor the loot back');
  await g.lock();await api(()=>{const a=window.__TIDELAND;a.sim().state.elapsed+=4000;});await face(barrel);await g.wait(300);await api(()=>window.__TIDELAND.renewContainersForTest());g.check(!(await field()).shown.includes(barrel.id),'nothing comes back next to the player');
  const far=(await field()).spots.find(s=>Math.hypot(s.x-barrel.x,s.z-barrel.z)>260&&Math.hypot(s.x-food.x,s.z-food.z)>260);await face(far);await g.wait(500);await api(()=>window.__TIDELAND.renewContainersForTest());const back=(await field()).shown;g.check(back.includes(barrel.id)&&back.includes(food.id),'both are back once the player is far away');
  for(const kind of ['barrelYellow','scrapPile','foodBag']){await reach([kind]);await g.shot(kind);}
}
{
  await api(()=>{const a=window.__TIDELAND,p=a.sim().state.player.position,s=a.sim();for(const [id,n] of [['wood',20],['berries',12],['waterBottle',2],['rawMeat',2]])s.addItem(id,n);a.setHourForTest(11);const x=p.x+1.6,z=p.z+1.6;a.stationPlace('cookingBench',{x,y:a.height(x,z),z});});
  const bench=(await state()).progression.stations.find(s=>s.kind==='cookingBench');await api(id=>window.__TIDELAND.stationOpen(id),bench.id);await g.wait(400);await page.locator('[data-action="cook"][data-recipe="berrySoup"]').click();await g.wait(400);await g.shot('kitchen');
  const cooking=(await state()).progression.stations.find(s=>s.id===bench.id);g.check(cooking.active&&cooking.job?.recipe==='berrySoup','one button lays out the recipe and the stove cooks',`${cooking.job?.remaining.toFixed(1)} s left`);
  await g.until(id=>window.__TIDELAND.snapshot().progression.stations.find(s=>s.id===id).inventory.some(x=>x?.itemId==='berrySoup'),bench.id,40000);await page.locator('[data-action="take"]').click();await g.wait(300);const pack=(await state()).inventory;g.check(pack.some(x=>x?.itemId==='berrySoup'),'the soup goes into the pack');
  const eaten=await api(()=>{const s=window.__TIDELAND.sim();s.state.player.stats.hunger=40;s.state.player.stats.thirst=40;s.consume(s.state.inventory.findIndex(x=>x?.itemId==='berrySoup'));return s.state.player.stats;});g.check(Math.round(eaten.hunger)===66&&Math.round(eaten.thirst)===64,'eating it restores food and water',`food ${eaten.hunger.toFixed(0)}, water ${eaten.thirst.toFixed(0)}`);
}
await g.finish({kinds});
await g.browser.close();
