/** Pictures of the same places under growing snow: road, railway station, roofs, a burning fire. For judging by eye.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/world/winter-look.mjs */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'winter-look'}),{api}=g;await g.world(process.env.TIDELAND_QA_SEED||'731942');
await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.setHourForTest(11);a.setWeatherForTest('clear');});
const views=await api(()=>{const a=window.__TIDELAND,plan=a.transportForTest(),r=plan.roads.filter(r=>r.kind==='main').sort((x,y)=>y.points.length-x.points.length)[0],i=Math.floor(r.points.length*.4),p=r.points[i],q=r.points[i+3],out=[['road',{x:p.x,y:p.y+.1,z:p.z},{x:q.x,y:q.y+.2,z:q.z}]];
  const line=plan.rail,s=line.stops.find(s=>!s.under);if(s){const n=line.points.length,k=Math.round(s.at/4),b=line.points[(k+n-6)%n],c=line.points[(k+3)%n];out.push(['station',{x:b.x,y:b.y+.3,z:b.z},{x:c.x,y:c.y+1.4,z:c.z}]);}
  const w=a.world().spawn,f={x:w.x+3,z:w.z+3};f.y=a.height(f.x,f.z);const list=a.sim().state.progression.stations;list.push({...structuredClone(list[0]),id:'qa-fire',kind:'campfire',position:f,rotation:0,inventory:[{itemId:'wood',quantity:200},null,null],active:true,progress:0,ownerId:'player'});out.push(['fire',{x:f.x+4.5,y:a.height(f.x+4.5,f.z+3)+.1,z:f.z+3},f]);return out;});
for(const [n,v] of [['a',0],['b',.4],['c',.75],['d',1]]){await api(v=>{const a=window.__TIDELAND;a.winterForTest(v?'frozen':'normal');const w=a.sim().state.progression.weather;if(v)w.cover=w.cover.map(c=>Math.max(c,v));},v);for(const [name,eye,at] of views){await api(([eye,at])=>{const a=window.__TIDELAND;a.teleport(eye);a.lookAt(at);},[eye,at]);await g.wait(1300);await api(at=>window.__TIDELAND.lookAt(at),at);await g.wait(200);await g.shot(`${name}-${n}`);}}
await g.finish();await g.browser.close();
