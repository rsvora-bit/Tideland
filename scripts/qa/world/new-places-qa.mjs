/** Garage, boat shed, clinic and the sunken boats: pictures from outside and inside, and a dive for the loot with one breath. */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',g=await openGame({name:'new-places'}),{page,api}=g;
await g.world(seed);await api(()=>{window.__TIDELAND.setWeatherForTest('clear');window.__TIDELAND.setHourForTest(10.5);});
const sites=(await api(()=>window.__TIDELAND.sitesForTest())).filter(s=>s.kind>14);g.check([15,16,17,18].every(k=>sites.some(s=>s.kind===k)),'the island has the garage, the boat shed, the clinic and a sunken boat',sites.map(s=>s.id).join(', '));
const world=(s,x,z)=>({x:s.x+x*Math.cos(s.yaw)+z*Math.sin(s.yaw),z:s.z-x*Math.sin(s.yaw)+z*Math.cos(s.yaw)});
const look=async(s,from,to,name)=>{const a=world(s,...from),b=world(s,to[0],to[2]);await api(([a,b,y])=>{const t=window.__TIDELAND;t.teleport({x:a.x,y:Math.max(t.height(a.x,a.z),y-1)+.4,z:a.z});},[a,b,s.y]);await g.wait(700);await api(([b])=>window.__TIDELAND.lookAt(b),[{...b,y:s.y+to[1]}]);await g.wait(900);await g.shot(name);};
for(const kind of [15,16,17]){const s=sites.find(e=>e.kind===kind);await look(s,[-8,8],[0,1.6,-4],`${kind}-left`);await look(s,[9,7],[0,1.6,-4],`${kind}-right`);await look(s,kind===17?[2.2,-1.6]:[1.6,-2],kind===17?[2.6,1,-8]:[-1.5,1.2,-8],`${kind}-inside`);}
const dives=[];for(const s of sites.filter(e=>e.kind===18)){
  const bed=await api(s=>window.__TIDELAND.height(s.x,s.z),s);g.check(bed<-3&&bed>-7.4,`${s.id} lies on the sea bed`,`${bed.toFixed(2)} m`);
  const crate=await api(id=>window.__TIDELAND.snapshot().progression.stations.filter(x=>x.id===`loot-${id}`||x.id===`secure-cache-${id}`).map(x=>({id:x.id,...x.position,items:x.inventory.filter(Boolean).length})),s.id);g.check(crate.length===2&&crate.every(c=>c.items>0&&c.y<-2),'a crate and a sealed case lie beside it',JSON.stringify(crate.map(c=>[c.id,+c.y.toFixed(1),c.items])));
  // From the surface above it: look down and swim to the crate with the keys, as a player would.
  const c=crate.find(x=>x.id.startsWith('loot'));await api(c=>{const a=window.__TIDELAND,st=a.sim().state;st.player.oxygen=100;a.teleport({x:c.x+1.2,y:-1.2,z:c.z+1.2});},c);await g.wait(1200);const start=await api(()=>window.__TIDELAND.waterForTest());
  await api(c=>window.__TIDELAND.lookAt({x:c.x,y:c.y+.3,z:c.z}),c);await page.keyboard.down('KeyW');const t0=Date.now();let hit=null;while(Date.now()-t0<9000&&!hit){await g.wait(120);await api(c=>window.__TIDELAND.lookAt({x:c.x,y:c.y+.3,z:c.z}),c);const t=await api(()=>window.__TIDELAND.targetForTest());if(t===c.id)hit=t;}await page.keyboard.up('KeyW');const w=await api(()=>window.__TIDELAND.waterForTest());
  g.check(hit,`${s.id}: the crate is reached from the surface`,`${((Date.now()-t0)/1000).toFixed(1)} s, oxygen ${w.oxygen.toFixed(0)} %, depth ${w.depth?.toFixed(1)} m, start ${start.mode}`);g.check(w.oxygen>45,'half a breath is left for the way back');dives.push({id:s.id,seconds:(Date.now()-t0)/1000,oxygen:w.oxygen});await g.shot(`${s.id}-crate`);
  for(const [i,[dx,dz]] of [[7,5],[-6,6]].entries()){const p=world(s,dx,dz);await api(([p,s])=>{const a=window.__TIDELAND;a.teleport({x:p.x,y:Math.min(-1.9,s.y+1.6),z:p.z});a.lookAt({x:s.x,y:s.y+.9,z:s.z});},[p,s]);await g.wait(500);await api(s=>window.__TIDELAND.lookAt({x:s.x,y:s.y+.9,z:s.z}),s);await g.wait(300);await g.shot(`${s.id}-${i}`);}
}
await g.finish({sites,dives});await g.browser.close();
