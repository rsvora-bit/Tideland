/**
 * The cost of named places of the fixed world on real hardware. It measures; it has no limit of its own and never fails a build for being slow.
 *
 *   TIDELAND_QA_URL=http://127.0.0.1:4183/ CHROME_BIN="C:/Program Files/Google/Chrome/Application/chrome.exe" TIDELAND_QA_ANGLE=d3d11 TIDELAND_QA_HEADED=1 \
 *     node scripts/qa/rendering/scene-cost-qa.mjs
 *
 * Seed 731942, High, 1280 x 720, VSync off in the game and in the browser. Two different things are written down and must not be mixed: `frame` is the time between two
 * animation frames, `gpu` is the hardware timer (null when the browser does not offer it). TIDELAND_QA_SCENES=spawn,metro picks places.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {openGame} from '../lib/play.mjs';

const seconds=Number(process.env.TIDELAND_QA_SECONDS||4),picked=process.env.TIDELAND_QA_SCENES?.split(',');
const game=await openGame({name:'scene-cost',args:['--disable-frame-rate-limit','--disable-gpu-vsync']}),{page,out}=game;
await page.addInitScript(()=>{const key='tideland:settings:v1';localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||'{}'),quality:'high',vsync:false}));});
const quantile=(list,q)=>list[Math.min(list.length-1,Math.floor(list.length*q))];
try{
  await game.world();await page.evaluate(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.dev('time',10.5);});
  const places=await page.evaluate(()=>{
    const a=window.__TIDELAND,s=a.world().spawn,list=[{id:'spawn',x:s.x,y:s.y+.1,z:s.z,look:[s.x+80,s.y+4,s.z-80]}],tree=a.nodes().filter(n=>n.kind==='tree');
    // The densest wood: the tree with the most neighbours within 40 m.
    let best=null,most=-1;for(let i=0;i<tree.length;i+=9){const p=tree[i].position;let n=0;for(const q of tree)if(Math.abs(q.position.x-p.x)<40&&Math.abs(q.position.z-p.z)<40)n++;if(n>most){most=n;best=p;}}
    if(best)list.push({id:'forest',x:best.x+2.5,y:a.height(best.x+2.5,best.z)+.1,z:best.z,look:[best.x+60,best.y+3,best.z+40]});
    const rig=a.rigForTest?.(true)??a.rigForTest?.(false);if(rig)list.push({id:'large-rig',x:rig.landing?.x??rig.x,y:rig.landing?.y??30,z:rig.landing?.z??rig.z,look:[rig.x,(rig.landing?.y??20)+4,rig.z],rig:true});
    // New in v0.22: the yard of the Outpost and the freighter at anchor, from its side and from its deck.
    const post=a.snapshot().progression.stations.find(q=>q.id==='outpost-campfire')?.position;if(post)list.push({id:'outpost',x:post.x+2,y:post.y+.1,z:post.z+2,look:[post.x+30,post.y+3,post.z+20]});
    const ship=a.shipForTest?.();if(ship){ship.call();const b=ship.berth,at=(x,z)=>[b.x+x*Math.cos(b.yaw)+z*Math.sin(b.yaw),b.z-x*Math.sin(b.yaw)+z*Math.cos(b.yaw)],p=at(5.8,-1),l=at(5,-40);list.push({id:'ship',ship:true,x:p[0],y:4.45,z:p[1],look:[l[0],7,l[1]]});}
    const quay=a.harborForTest?.()?.report();if(quay)for(const [id,x,z,tx,tz] of [['harbor',0,-20,6,30],['harbor-pier',0,58,-20,-6]]){const p=quay.at(x,z,.1),q=quay.at(tx,tz,3);list.push({id,...p,look:[q.x,q.y,q.z]});}
    // The whole island from the basket of a balloon, towards its middle.
    if(a.balloonForTest?.())for(const h of [60,150])list.push({id:`balloon-${h}`,balloon:h,x:s.x,y:s.y+h,z:s.z,look:[0,20,0]});
    // Each underground station, seen from its light switch along the platform.
    (a.metroForTest?.()?.switches??[]).forEach((w,i)=>{const [x,y,z]=[w.m[12]+w.m[8]*1.3,w.m[13]-1.2,w.m[14]+w.m[10]*1.3];list.push({id:`metro-${i+1}`,x,y,z,look:[x+w.m[0]*20+w.m[8]*4,y+1.5,z+w.m[2]*20+w.m[10]*4]});});
    return{list};
  });console.log('PLACES',places.list.map(p=>p.id).join(' '));
  const rows=[];
  for(const place of places.list.filter(p=>!picked||picked.includes(p.id))){
    if(place.ship){await page.evaluate(p=>{const a=window.__TIDELAND;a.shipTimeForTest(119);/* beside the hull: the ship waits for whoever is in its way */const b=a.shipForTest().berth;a.teleport({x:b.x+60*Math.cos(b.yaw),y:2,z:b.z-60*Math.sin(b.yaw)});},place);await game.until(()=>window.__TIDELAND.shipForTest().report().solid);}
    if(place.balloon)await page.evaluate(p=>{const a=window.__TIDELAND,b=a.balloonForTest();b.leave(true);b.flyForTest({x:p.x,y:p.y,z:p.z});},place);
    await page.evaluate(p=>{const a=window.__TIDELAND;if(!p.balloon){a.balloonForTest?.()?.leave(true);a.teleport({x:p.x,y:p.y,z:p.z});}a.lookAt({x:p.look[0],y:p.look[1],z:p.look[2]});},place);await page.waitForTimeout(2500);
    await page.evaluate(p=>{const a=window.__TIDELAND;a.lookAt({x:p.look[0],y:p.look[1],z:p.look[2]});a.setGpuSamplingIntervalForTest?.(8);a.resetGpuMeasurementWindowForTest?.();},place);
    const row=await page.evaluate(async ms=>{const a=window.__TIDELAND,times=[],calls=[],tris=[],start=performance.now();let last=start;while(last-start<ms){const now=await new Promise(requestAnimationFrame);times.push(now-last);last=now;const s=a.stats();calls.push(s.drawCalls);tris.push(s.triangles);}const at=a.snapshot().player.position;return{times:times.slice(2),calls,tris,gpu:a.gpuDiagnosticsForTest?.()??null,at,wildlife:a.wildlife().filter(w=>Math.hypot(w.position.x-at.x,w.position.z-at.z)<100).length};},seconds*1000);
    const t=[...row.times].sort((x,y)=>x-y),slow=t.slice(Math.floor(t.length*.99)),mean=t.reduce((n,v)=>n+v,0)/t.length,slowMean=slow.reduce((n,v)=>n+v,0)/slow.length,g=row.gpu?.gpu;
    rows.push({id:place.id,frames:t.length,frame:{averageMs:+mean.toFixed(3),p50Ms:+quantile(t,.5).toFixed(2),p95Ms:+quantile(t,.95).toFixed(2),averageFps:+(1000/mean).toFixed(1),onePercentLowFps:+(1000/slowMean).toFixed(1),longestMs:+t.at(-1).toFixed(1)},gpu:g?.supported?g:null,drawCalls:Math.round(row.calls.reduce((n,v)=>n+v,0)/row.calls.length),triangles:Math.round(row.tris.reduce((n,v)=>n+v,0)/row.tris.length),memory:row.gpu?.memory??null,wildlifeNear:row.wildlife,at:row.at});
    console.log(JSON.stringify({...rows.at(-1),memory:undefined}));if(process.env.TIDELAND_QA_SCREENSHOTS==='1')await game.shot(place.id);
  }
  const device=await page.evaluate(()=>window.__TIDELAND.graphicsDeviceInfo()),build=await page.evaluate(()=>window.__TIDELAND.startupProfileForTest().build);assert.ok(rows.length,'at least one place was measured');
  fs.writeFileSync(path.join(out,'scene-cost.json'),JSON.stringify({seed:731942,quality:'high',viewport:'1280x720',vsync:false,headed:process.env.TIDELAND_QA_HEADED==='1',browser:game.browser.version(),device,build,rows},null,2));console.log('DEVICE',JSON.stringify(device),JSON.stringify(build));
}finally{await game.browser.close();}
