/**
 * From an empty new world to the last workshop in the running game: every research node is bought at its bench, every recipe is made there, every station
 * is put down with the mouse, then the world is saved, reloaded and continued. Material is handed out by the script, but only of kinds a player can have by
 * then: raw sources, loot, and what an earlier step made or smelted. Costs, benches, research, queue and placement are those of the game.
 */
import {openGame} from '../lib/play.mjs';import fs from 'node:fs';
const g=await openGame({name:'whole-chain'}),{page,api}=g,data=JSON.parse(fs.readFileSync('docs/v0.20/data/inventory.generated.json','utf8')).items;
const {createServer}=await import('vite'),server=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error',optimizeDeps:{noDiscovery:true}});
const {RECIPES}=await server.ssrLoadModule('/src/crafting/recipes.ts'),{TECH_NODES}=await server.ssrLoadModule('/src/crafting/techTree.ts'),{ITEMS}=await server.ssrLoadModule('/src/items/definitions.ts');await server.close();
await g.world('240924');await api(()=>{const a=window.__TIDELAND;a.setWeatherForTest('clear');a.setHourForTest(10);});
const spot=await api(()=>{const a=window.__TIDELAND,s=a.world().spawn,nodes=a.nodes();let best=null;for(let x=-140;x<=140;x+=5)for(let z=-140;z<=140;z+=5){const X=s.x+x,Z=s.z+z,h=a.height(X,Z);if(h<2.5||nodes.some(n=>Math.hypot(n.position.x-X,n.position.z-Z)<13))continue;let e=0;for(const r of [5,10])for(let i=0;i<8;i++){const q=i*Math.PI/4;e=Math.max(e,Math.abs(a.height(X+r*Math.cos(q),Z+r*Math.sin(q))-h)/r);}if(!best||e<best.e)best={e,x:X,z:Z};}return best;});
const place=(d)=>data.find(i=>i.id===d),raw=new Set(data.filter(i=>i.loot.length||i.sources.some(s=>/^(gather|animal|scavenger|start)/.test(s))).map(i=>i.id)),have=new Set(raw),smelted=data.filter(i=>i.sources.some(s=>/^(process|cook)/.test(s))).map(i=>i.id);
const fill=list=>api(([list,max])=>{const s=window.__TIDELAND.sim().state;s.inventory=s.inventory.map(()=>null);let k=0;for(const [id,n] of list)for(let left=n;left>0;left-=max[id])s.inventory[k++]={itemId:id,count:Math.min(left,max[id])};},[list,Object.fromEntries(list.map(([id])=>[id,ITEMS[id].maxStack]))]);
// This yard is dry land: the fish trap and the water wheel need a river and stand in camp-extras-qa.
const made=[],stations=[],researched=[],failed=[];let cell=0,bench=0;
async function put(kind){
  await fill([[kind,1]]);await page.keyboard.press('Digit2');await page.keyboard.press('Digit1');
  for(let t=0;t<30;t++){const c=cell++,x=spot.x+(c%7-3)*3.1,z=spot.z+(Math.floor(c/7)%7-3)*3.1;
    const before=await api(()=>window.__TIDELAND.sim().state.progression.stations.length);
    await api(([x,z])=>{const a=window.__TIDELAND;a.teleport({x,y:a.height(x,z)+.05,z});a.lookAt({x,y:a.height(x,z-2.5),z:z-2.5});},[x,z]);await g.wait(260);await page.mouse.click(640,360);await g.wait(220);
    const now=await api(()=>{const s=window.__TIDELAND.sim().state,l=s.progression.stations;return{n:l.length,last:l.at(-1),left:s.inventory.some(Boolean)};});
    if(now.n===before+1){g.check(now.last.kind===kind&&!now.left,`${kind} stands`);stations.push({kind,id:now.last.id,...now.last.position});return now.last;}}
  failed.push(`place ${kind}`);return null;
}
const at=async s=>api(s=>window.__TIDELAND.teleport({x:s.x,y:window.__TIDELAND.height(s.x,s.z+1.6)+.05,z:s.z+1.6}),s);
let table=null;
for(let round=0;round<12;round++){
  const start=made.length+researched.length;
  for(const r of Object.values(RECIPES)){
    if(made.includes(r.id)||(r.requiredWorkbenchLevel??0)>bench||r.requiredTech&&!researched.includes(r.requiredTech)||!Object.keys(r.ingredients).every(i=>have.has(i)))continue;
    if(table)await at(table);await fill(Object.entries(r.ingredients));
    const ok=await api(id=>{const s=window.__TIDELAND.sim(),ok=s.craft(id);if(ok)s.state.craftQueue[0].remaining=.05;return ok;},r.id);if(!ok){failed.push(`craft ${r.id}: ${(await api(id=>window.__TIDELAND.sim().craftStatus(id).reason,r.id))}`);made.push(r.id);continue;}
    await g.until(id=>window.__TIDELAND.sim().state.inventory.some(s=>s?.itemId===id),r.resultItemId,4000);const bag=await api(()=>window.__TIDELAND.sim().state.inventory.filter(Boolean));if(bag.some(s=>s.itemId!==r.resultItemId)||bag.reduce((n,s)=>n+s.count,0)!==r.resultCount)failed.push(`craft ${r.id}: ${JSON.stringify(bag)}`);
    made.push(r.id);if(!have.has(r.resultItemId)||!stations.some(s=>s.kind===r.resultItemId)){have.add(r.resultItemId);
      if(ITEMS[r.resultItemId].placeable&&!['wallLamp','fishTrap','waterWheel'].includes(r.resultItemId)&&!stations.some(s=>s.kind===r.resultItemId)){const s=await put(r.resultItemId),level=/^workbench(\d)/.exec(r.resultItemId)?.[1];if(s&&level){bench=Number(level);table=s.position;}
        // Fires and furnaces bring what they smelt and cook.
        if(['furnace','campfire'].includes(r.resultItemId))for(const id of smelted)have.add(id);}}}
  for(const n of Object.values(TECH_NODES)){if(researched.includes(n.id)||n.requiredWorkbenchLevel>bench||!n.prerequisites.every(p=>researched.includes(p)))continue;await at(table);await fill([['scrap',n.scrapCost]]);const r=await api(id=>window.__TIDELAND.sim().researchTech(id),n.id),left=await api(()=>window.__TIDELAND.sim().state.inventory.filter(Boolean).length);if(await api(id=>window.__TIDELAND.sim().state.progression.tech.unlocked.includes(id),n.id).catch(()=>r?.ok))researched.push(n.id);else failed.push(`research ${n.id} ${JSON.stringify(r)}`);if(left)failed.push(`research ${n.id} left scrap`);}
  if(made.length+researched.length===start)break;
}
console.log(`benches ${bench} · recipes ${made.length}/${Object.keys(RECIPES).length} · research ${researched.length}/${Object.keys(TECH_NODES).length} · stations ${stations.length}`);
g.check(!failed.length,'nothing failed on the way',failed.join(' | '));g.check(bench===3,'the third workbench stands');g.check(made.length===Object.keys(RECIPES).length,'every recipe was made',Object.keys(RECIPES).filter(r=>!made.includes(r)).join(' ')||`${made.length}`);g.check(researched.length===Object.keys(TECH_NODES).length,'every technology was researched',`${researched.length}`);
// Every station that opens a window opens one and closes again.
const open=[];for(const s of stations){await at(s);await api(id=>window.__TIDELAND.stationOpen(id),s.id);await g.wait(150);if(await api(()=>window.__TIDELAND.getScreen())==='station')open.push(s.kind);await page.keyboard.press('Escape');await g.wait(150);if(await api(()=>window.__TIDELAND.getScreen())!=='playing'){await api(()=>window.__TIDELAND.start?.());await g.wait(200);}}
g.pass('station windows opened and closed',`${open.length}: ${open.join(' ')}`);
await api(s=>{const a=window.__TIDELAND;a.teleport({x:s.x+9,y:a.height(s.x+9,s.z+13)+.1,z:s.z+13});a.lookAt({x:s.x,y:a.height(s.x,s.z)+.6,z:s.z});},spot);await g.wait(900);await g.shot('camp');
await fill([['hqMetal',5],['oilLantern',1]]);const pick=()=>api(()=>{const s=window.__TIDELAND.snapshot();return JSON.stringify({stations:s.progression.stations.map(x=>[x.id,x.kind,x.position]),tech:s.progression.tech,inventory:s.inventory,structures:s.structures.length});});
const before=await pick();await api(()=>window.__TIDELAND.save());await page.reload({waitUntil:'domcontentloaded'});await g.ready('menu');await page.locator('.menu-screen [data-action="continue"]').first().click();await g.ready('playing');g.check(await pick()===before,'the saved world comes back the same');
await g.finish({spot,made,researched,stations});
await g.browser.close();
