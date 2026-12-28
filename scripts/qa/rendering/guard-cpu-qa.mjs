/** Processor time of a frame a step away from a guard of the large rig, with his prompt in the middle, and some metres back. Alone on the computer.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/rendering/guard-cpu-qa.mjs */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'guard-cpu',query:'?console=1'});await g.world('731942');const api=g.api;
await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.setHourForTest(12);});
const id=await api(()=>window.__TIDELAND.wildlife().find(x=>x.id.includes('rig-1')&&x.archetype==='guard').id);
await api(id=>{const a=window.__TIDELAND,w=a.wildlife().find(x=>x.id===id);a.teleport({x:w.position.x+1.6,y:w.position.y+.1,z:w.position.z+.6});},id);await g.wait(3500);const rows={};
for(const [name,far] of [['near',1.5],['back',5.5],['near again',1.5]]){
  const r=await api(async([id,far])=>{const a=window.__TIDELAND,ms=[],s=[];let seen=0;const gl=requestAnimationFrame;let last=performance.now();
    for(let i=0;i<150;i++){const w=a.wildlife().find(x=>x.id===id),p=a.sim().state.player.position;if(i%10===0){const dx=p.x-w.position.x,dz=p.z-w.position.z,l=Math.hypot(dx,dz)||1;if(Math.abs(l-far)>.5)a.teleport({x:w.position.x+dx/l*far,y:w.position.y+.05,z:w.position.z+dz/l*far});}
      a.lookAt({x:w.position.x,y:w.position.y+1.2,z:w.position.z});await new Promise(gl);const now=performance.now();if(i>30){ms.push(now-last);if(/STRIKE/.test(document.querySelector('.interaction-prompt, [class*=prompt]')?.innerText??document.body.innerText))seen++;}last=now;}
    ms.sort((x,y)=>x-y);return{p50:+ms[ms.length>>1].toFixed(1),p95:+ms[Math.floor(ms.length*.95)].toFixed(1),seen,of:ms.length,aim:a.aimCostForTest()};},[id,far]);
  rows[name]=r;console.log(name,JSON.stringify(r).slice(0,420));if(name==='near')await g.shot('near');}
g.check(rows.near.seen>rows.near.of*.8,'the prompt of the guard is there',`${rows.near.seen} of ${rows.near.of} frames`);
g.check(rows.near.aim.on===id&&rows.near.aim.ms<.5,'the look for what the crosshair rests on is cheap',`${rows.near.aim.ms.toFixed(3)} ms a frame, ${rows.back.aim.ms.toFixed(3)} ms some metres back`);
await g.finish({rows});await g.browser.close();
