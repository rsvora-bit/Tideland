/** Graphics time of a whole frame with and without winter in the same views. A tool, not a check: run it alone, on real hardware.
 *   TIDELAND_QA_ANGLE=metal TIDELAND_QA_URL=<QA build> node scripts/qa/rendering/winter-cost.mjs */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'winter-cost',width:1600,height:900}),{api}=g,rows={};await g.world('731942');
await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.settingsForTest({quality:'high',vsync:false});a.setHourForTest(11);a.setWeatherForTest('clear');});
const views=await api(()=>{const a=window.__TIDELAND,l=[...a.freshForTest().lakes].sort((p,q)=>q.rx*q.rz-p.rx*p.rz)[0],s=a.world().spawn,x=l.x+l.rx*1.25;return{lake:[{x,y:a.height(x,l.z)+.2,z:l.z},{x:l.x,y:l.level-1,z:l.z}],spawn:[{x:s.x,y:s.y+.1,z:s.z},{x:s.x+80,y:s.y+4,z:s.z-80}]};});
for(let round=0;round<3;round++)for(const stage of round%2?['frozen','heavy','normal']:['normal','heavy','frozen'])for(const [name,[eye,at]] of Object.entries(views)){
  await api(([stage,eye,at])=>{const a=window.__TIDELAND;a.winterForTest(stage);a.teleport(eye);a.lookAt(at);},[stage,eye,at]);await g.wait(2200);await api(()=>window.__TIDELAND.setCapturePaused(true));
  const ms=await api(async()=>{const r=await window.__TIDELAND.renderCostForTest(90);return typeof r==='number'?r:r.medianMs??r.p50??r.median??r;});await api(()=>window.__TIDELAND.setCapturePaused(false));((rows[name]??={})[stage]??=[]).push(+ms.toFixed(1));}
console.log(JSON.stringify(rows));await g.browser.close();
