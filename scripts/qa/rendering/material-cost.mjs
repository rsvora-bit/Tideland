/**
 * Graphics time of a whole frame in fixed views below ground, on a road and at a laboratory, for comparing two builds. A tool, not a check:
 * run it alone, on real hardware.
 *   TIDELAND_QA_ANGLE=metal node scripts/qa/rendering/material-cost.mjs http://127.0.0.1:5144/ http://127.0.0.1:5143/
 */
import {openGame} from '../lib/play.mjs';
const builds=process.argv.slice(2),rows={};
for(let round=0;round<2;round++)for(const [n,url] of (round?[...builds].reverse():builds).entries()){void n;process.env.TIDELAND_QA_URL=url;const g=await openGame({name:'material-cost',width:1600,height:900}),{api}=g;await g.world(process.env.TIDELAND_QA_SEED||'731942');
  await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.settingsForTest({quality:'high',vsync:false});a.setHourForTest(11);a.setWeatherForTest('clear');});
  const views=await api(()=>{const a=window.__TIDELAND,plan=a.transportForTest(),line=plan.rail,out=[],c=line.points.length,p=i=>line.points[((i%c)+c)%c];
    for(const [k,s] of line.stops.filter(s=>s.under).entries()){const i=Math.round(s.at/4),q=p(i),b=p(i+1),l=Math.hypot(b.x-q.x,b.z-q.z),dx=(b.x-q.x)/l,dz=(b.z-q.z)/l,on=(along,side,y)=>({x:q.x+dx*along-dz*side*s.side,y:q.y+y,z:q.z+dz*along+dx*side*s.side});out.push([`station ${k}`,on(-13,3.4,.95),on(14,1.2,1.7)]);}
    const r=plan.roads.filter(r=>r.kind==='main').sort((x,y)=>y.points.length-x.points.length)[0],i=Math.floor(r.points.length*.4),q=r.points[i],w=r.points[i+1];out.push(['road',{x:q.x,y:q.y+.1,z:q.z},{x:w.x,y:w.y-.1,z:w.z}]);
    const lab=a.labsForTest()[0];out.push(['laboratory',{x:lab.x+16,y:lab.floor+5,z:lab.z+16},{x:lab.x,y:lab.floor+1,z:lab.z},true]);return out;});
  for(const [name,eye,at,fly] of views){await api(([eye,at,fly])=>{const a=window.__TIDELAND;if(fly)a.dev('fly');a.teleport(eye);a.lookAt(at);},[eye,at,fly]);await g.wait(2500);await api(at=>{const a=window.__TIDELAND;a.lookAt(at);},at);await g.wait(300);await api(()=>window.__TIDELAND.setCapturePaused(true));
    const ms=await api(async()=>{const r=await window.__TIDELAND.renderCostForTest(90);return typeof r==='number'?r:r.medianMs??r.p50??r.median??r;});await api(()=>window.__TIDELAND.setCapturePaused(false));((rows[name]??={})[url]??=[]).push(ms);}
  await g.browser.close();}
console.log(JSON.stringify(rows,null,1));
