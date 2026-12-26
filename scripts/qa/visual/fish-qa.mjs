/** Schools of fish under water: they are there, they cost little, nothing is drawn above the surface. Pictures of each kind. */
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'fish',width:1280,height:720}),{api}=game;await game.world();await api(()=>{window.__TIDELAND.sim().state.timeOfDay=11;});
const above=await api(()=>window.__TIDELAND.fishForTest());game.check(above.count===0,'no fish are moved above the surface');
// Look along the coast for one place of each kind.
const places=await api(()=>{const a=window.__TIDELAND,s=a.world().spawn,out={};for(let r=40;r<460;r+=30)for(let k=0;k<20;k++){const x=s.x+Math.cos(k/20*6.283)*r,z=s.z+Math.sin(k/20*6.283)*r;if(a.height(x,z)>-2.5)continue;for(const f of a.fishNearForTest(x,z))out[f.kind]??=f;}return out;});console.log(JSON.stringify(places));
for(const [kind,s] of Object.entries(places)){const y=(s.low+s.high)/2;
  await api(([s,y])=>{const a=window.__TIDELAND;a.teleport({x:s.x+6.2,y:y-1.2,z:s.z+1});},[s,y]);let best=0;
  for(let i=0;i<14;i++){await api(([s,y])=>{const a=window.__TIDELAND;const all=a.fishForTest().fish.filter(f=>f.kind===s.kind),size={sprat:30,mackerel:14,cod:4}[s.kind];let m={x:s.x,y,z:s.z,yaw:0};
      // The school that is nearest to its known home, seen from the side.
      if(all.length>=size){let best=1e9;for(let q=0;q+size<=all.length;q+=size){const g=all.slice(q,q+size),c={x:0,y:0,z:0,yaw:g[0].yaw};for(const f of g){c.x+=f.x/size;c.y+=f.y/size;c.z+=f.z/size;}const d=Math.hypot(c.x-s.x,c.z-s.z);if(d<best){best=d;m=c;}}}
      const away=s.kind==='cod'?3.4:4.4;a.teleport({x:m.x+Math.cos(m.yaw)*away,y:m.y-1.5,z:m.z-Math.sin(m.yaw)*away});a.lookAt(m);},[s,y]);await game.wait(420);if(i===13)await game.shot(`fish-${kind}`);}
  const now=await api(()=>window.__TIDELAND.fishForTest());best=now.count;game.check(best>0,`${kind} swim here`,`${best} fish, ${now.ms.toFixed(3)} ms`);game.check(now.ms<.5,`${kind}: under half a millisecond of processor time`);}
await game.finish({places});
