/**
 * Loose stones, branches, ore chips and water mint of a new island (revision 12): where they lie, picked up with the key, and after a save.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/world/gather-qa.mjs
 */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',g=await openGame({name:`gather-qa-${seed}`}),{api,page}=g,KINDS={pebbles:'stone',sticks:'wood',orebits:'ore',mint:'herbs'};
await g.world(seed);await api(()=>{const a=window.__TIDELAND;a.dev('god');a.sim().state.timeOfDay=11;});
const found=await api(kinds=>{const a=window.__TIDELAND,t=a.transportForTest(),nodes=a.nodes().filter(n=>kinds.includes(n.kind)),count={},bad=[];const lines=[...(t?.roads??[]),...(t?.rails??[])].map(r=>r.points??r);for(const n of nodes){count[n.kind]=(count[n.kind]??0)+1;const p=n.position;if(Math.abs(p.y-a.height(p.x,p.z))>.02)bad.push([n.id,'off the ground']);if(p.y<1.2)bad.push([n.id,'in the sea']);for(const l of lines)if(Array.isArray(l))for(const q of l)if(Math.abs(q.x-p.x)<1.6&&Math.abs(q.z-p.z)<1.6){bad.push([n.id,'on a road']);break;}}return{count,bad:bad.slice(0,8),n:bad.length,lines:lines.filter(Array.isArray).length};},Object.keys(KINDS));
g.check(Object.keys(KINDS).every(k=>(found.count[k]??0)>15),'every kind lies about on the island',JSON.stringify(found.count));g.check(found.n===0&&found.lines>0,'none on a road, on the rails or in the sea',JSON.stringify(found));
await g.lock();const taken=[];
for(const [kind,item] of Object.entries(KINDS)){
  const node=await api(kind=>{const a=window.__TIDELAND,p=a.sim().state.player.position;return a.nodes().filter(n=>n.kind===kind).sort((m,n)=>Math.hypot(m.position.x-p.x,m.position.z-p.z)-Math.hypot(n.position.x-p.x,n.position.z-p.z))[1];},kind);
  const set=()=>api(p=>{const a=window.__TIDELAND,at=[0,1,2,3,4,5,6,7].map(i=>({x:p.x+Math.cos(i*.785)*1.5,z:p.z+Math.sin(i*.785)*1.5})).sort((m,n)=>Math.abs(a.height(m.x,m.z)-p.y)-Math.abs(a.height(n.x,n.z)-p.y))[0];a.teleport({x:at.x,y:a.height(at.x,at.z)+.1,z:at.z});a.lookAt({x:p.x,y:p.y+(p.up??.08),z:p.z});},{...node.position,up:kind==='mint'?.18:.07});
  await set();await g.wait(900);await set();await g.wait(300);await g.shot(kind);/* on a slope he slides while the picture is taken */await set();await g.wait(150);const before=await api(i=>window.__TIDELAND.sim().count(i),item);await page.keyboard.press('e');await g.wait(450);const after=await api(i=>window.__TIDELAND.sim().count(i),item),left=await api(id=>window.__TIDELAND.sim().state.nodeChanges[id],node.id);
  g.check(after>before,`${kind} picked up`,`${item} ${before} → ${after}, left ${left}`);if(left===0)taken.push(node.id);
}
await page.keyboard.press('Escape');await g.wait(900);await g.menu();await page.locator('[data-action="continue"]').click();await g.ready('playing');await g.wait(700);
const kept=await api(ids=>{const a=window.__TIDELAND;return{gone:ids.every(id=>a.nodes().find(n=>n.id===id)?.remaining===0),entries:Object.keys(a.sim().state.nodeChanges).length};},taken);g.check(kept.gone&&kept.entries<=taken.length+1,'picked things stay picked after loading and only they are saved',JSON.stringify(kept));
await g.finish();await g.browser.close();
