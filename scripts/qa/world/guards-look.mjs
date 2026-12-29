/** Pictures of the people of the island by day, each role from the front and from the side.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/world/guards-look.mjs */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'guards',query:'?console=1'});await g.world('731942');const api=g.api;await api(()=>{const a=window.__TIDELAND;a.dev('god');a.setHourForTest(11);});
const list=await api(()=>window.__TIDELAND.wildlife().filter(x=>x.species==='islandScavenger').map(x=>({id:x.id,role:x.archetype??'scavenger',p:{...x.position}})));console.log(list.length,JSON.stringify(list.map(x=>[x.id,x.role])));
const seen={};for(const a of list){if((seen[a.role]=(seen[a.role]??0)+1)>2)continue;await api(()=>window.__TIDELAND.setCapturePaused(false));await api(p=>window.__TIDELAND.teleport({x:p.x+2.6,y:p.y+.4,z:p.z+1}),a.p);await g.wait(1500);
  const now=await api(id=>{const w=window.__TIDELAND.wildlife().find(x=>x.id===id);return{...w.position};},a.id);await api(p=>{const t=window.__TIDELAND;t.teleport({x:p.x+1.7,y:p.y+.3,z:p.z+1.4});t.lookAt({x:p.x,y:p.y+1.15,z:p.z});},now);await g.wait(220);
  const at=await api(id=>{const w=window.__TIDELAND.wildlife().find(x=>x.id===id);const p={...w.position};window.__TIDELAND.lookAt({x:p.x,y:p.y+1.05,z:p.z});return p;},a.id);await g.wait(120);await g.shot(`${a.role}-${seen[a.role]}`);}
g.check(list.length>0,'people were found',String(list.length));await g.finish();await g.browser.close();
