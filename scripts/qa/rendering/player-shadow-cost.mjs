/** Cost of the shadow of a lamp: a lit room of the large rig at night, the same room with its switch off, twice in turn. Alone on the computer, headed, uncapped.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_HEADED=1 node scripts/qa/rendering/player-shadow-cost.mjs */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'player-shadow-cost',query:'?console=1',args:['--disable-frame-rate-limit','--disable-gpu-vsync']});await g.world('731942');const api=g.api,id='rig-1-generator',rows=[];
await api(id=>{const a=window.__TIDELAND;a.dev('god');a.setHourForTest(23.5);const s=a.switchesForTest().find(s=>s.id===id);a.teleport({x:s.at[0]+s.out[0]*2.2,y:s.at[1]-1.2,z:s.at[2]+s.out[2]*2.2});},id);await g.wait(4000);
await api(()=>{const a=window.__TIDELAND,s=a.shadowForTest(),p=a.sim().state.player.position,dx=p.x-s.from[0],dz=p.z-s.from[2],l=Math.hypot(dx,dz)||1;a.lookAt({x:p.x+dx/l*1.7,y:p.y,z:p.z+dz/l*1.7});a.setGpuSamplingIntervalForTest(4);});
for(const lit of [true,false,true,false]){if(((await api(()=>window.__TIDELAND.shadowForTest().lamp))!==null)!==lit)await api(id=>window.__TIDELAND.switchForTest(id),id);await g.wait(2500);await api(()=>window.__TIDELAND.resetGpuMeasurementWindowForTest());await g.wait(7000);
  const r=await api(()=>({...window.__TIDELAND.gpuDiagnosticsForTest(),shadow:window.__TIDELAND.shadowForTest()}));rows.push(r);console.log(lit?'lit ':'dark',JSON.stringify({lamp:r.shadow.lamp,gpu:r.gpu,calls:r.render.drawCalls}).slice(0,520));}
await g.finish({rows});await g.browser.close();
