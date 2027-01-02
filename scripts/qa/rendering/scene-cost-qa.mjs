/**
 * The cost of named places of the fixed world on real hardware. It measures; it has no limit of its own and never fails a build for being slow.
 *
 *   TIDELAND_QA_URL=http://127.0.0.1:4183/ CHROME_BIN="C:/Program Files/Google/Chrome/Application/chrome.exe" TIDELAND_QA_ANGLE=d3d11 TIDELAND_QA_HEADED=1 \
 *     node scripts/qa/rendering/scene-cost-qa.mjs
 *
 * Seed 731942, High, 1280 x 720, VSync off in the game and in the browser. Two different things are written down and must not be mixed: `frame` is the time between two
 * animation frames, `cpuMs` is the time the game itself worked in one of them, `gpu` is the hardware timer (null when the browser does not offer it). TIDELAND_QA_SCENES=spawn,metro picks places.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {openGame} from '../lib/play.mjs';

const seconds=Number(process.env.TIDELAND_QA_SECONDS||4),picked=process.env.TIDELAND_QA_SCENES?.split(',');
const game=await openGame({name:'scene-cost',args:['--disable-frame-rate-limit','--disable-gpu-vsync']}),{page,out}=game;
await page.addInitScript(()=>{const ask=window.requestAnimationFrame.bind(window),spent=window.__SPENT={ms:0};window.requestAnimationFrame=call=>ask(now=>{const from=performance.now();try{call(now);}finally{spent.ms+=performance.now()-from;}});const key='tideland:settings:v1';localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||'{}'),quality:'high',vsync:false}));});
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
    // Mineral surfaces in the fixed world, chosen deterministically near the spawn.
    const nodes=a.nodes();
    for(const kind of ['stone','metal','sulfur','hqmetal']){
      const node=nodes.filter(n=>n.kind===kind&&n.remaining>0)
        .sort((u,v)=>Math.hypot(u.position.x-s.x,u.position.z-s.z)-Math.hypot(v.position.x-s.x,v.position.z-s.z)||u.id.localeCompare(v.id))[0];
      if(!node)continue;
      const p=node.position,dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz)||1;
      const x=p.x-dx/d*5,z=p.z-dz/d*5;
      list.push({id:'ore-'+kind,x,y:a.height(x,z)+.1,z,look:[p.x,p.y+.6,p.z]});
    }
    if(quay){const p=quay.at(0,-20,.1),q=quay.at(6,30,3);list.push({id:'harbor-night',...p,look:[q.x,q.y,q.z],hour:23});}
    // Beside and inside the largest wreck on the bed.
    const wreck=a.placesForTest?.().find(p=>p.kind===25);if(wreck){const c=Math.cos(wreck.yaw),n=Math.sin(wreck.yaw),at=(x,y,z)=>[wreck.x+x*c+z*n,wreck.y+y,wreck.z-x*n+z*c],p=at(11,1,4),l=at(0,2,4);list.push({id:'wreck',x:p[0],y:p[1],z:p[2],look:l});}
    const wrecks=(a.placesForTest?.()??[]).filter(p=>p.kind===25).sort((u,v)=>u.x-v.x||u.z-v.z);
    wrecks.forEach((w,i)=>{
      const c=Math.cos(w.yaw),n=Math.sin(w.yaw),at=(x,y,z)=>[w.x+x*c+z*n,w.y+y,w.z-x*n+z*c];
      const p=at(11,1,4),look=at(0,2,4);
      list.push({id:'wreck-site-'+(i+1),underwater:true,x:p[0],y:p[1],z:p[2],look});
    });
    // Half a turn in a quarter of a second, again and again, on the beach and in the wood.
    list.push({...list[0],id:'spawn-turn',turn:true});if(best)list.push({...list[1],id:'forest-turn',turn:true});
    if(post)list.push({...list.find(p=>p.id==='outpost'),id:'outpost-night',hour:23});
    // A crowd of animals in front of the player, and a storm over a burning wood.
    list.push({...list[0],id:'animals',animals:true});
    if(a.wildfireForTest){let wood=null;for(let x=-500;x<=500;x+=40)for(let z=0;z<=500;z+=40){const w=a.wildfireForTest({x,z,reach:16}).trees;if(w.length<4||w[0].y<4)continue;if(!wood||w.length>wood.n)wood={n:w.length,t:w[0],all:w};}if(wood){const q=wood.t;list.push({id:'storm-fire',storm:true,x:q.x+17,y:a.height(q.x+17,q.z)+.1,z:q.z,look:[q.x,q.y+4,q.z],trees:wood.all.slice(0,5)});}}
    // The whole island from the basket of a balloon, towards its middle.
    if(a.balloonForTest?.())for(const h of [60,150])list.push({id:`balloon-${h}`,balloon:h,x:s.x,y:s.y+h,z:s.z,look:[0,20,0]});
    // New in the hotfix of v0.22: rooms and containers, a tree at arm's length, the entrance of the metro from afar, and the deep metro where the world has one.
    const site=k=>a.placesForTest?.().find(p=>p.kind===k),from=(s,id,x,z,tx,tz,more)=>{if(!s)return;const n=Math.sin(s.yaw),c=Math.cos(s.yaw),at=(x,z)=>[s.x+x*c+z*n,s.z-x*n+z*c],p=at(x,z),l=at(tx,tz);list.push({id,x:p[0],y:s.y+.35,z:p[1],look:[l[0],s.y+1.6,l[1]],...more});};
    from(site(24),'harbor-containers',-5,-8,-6,5);from(site(22),'outpost-inside',13.2,-13.5,17,-18);from(site(22),'outpost-inside-night',13.2,-13.5,17,-18,{hour:23});
    if(best)list.push({id:'near-tree',x:best.x+1.6,y:a.height(best.x+1.6,best.z)+.1,z:best.z,look:[best.x,best.y+3,best.z+.6]});
    const plan=a.transportForTest?.(),before=(e,d,up)=>({x:e.x-Math.sin(e.yaw)*d,y:Math.max(0,a.height(e.x-Math.sin(e.yaw)*d,e.z-Math.cos(e.yaw)*d))+up,z:e.z-Math.cos(e.yaw)*d,look:[e.x,e.y+1.5,e.z]});
    const door=plan?.rail?.stops.filter(q=>q.under&&q.entrance).at(-1)?.entrance;if(door)list.push({id:'metro-entrance-far',...before(door,120,.1)});
    for(const q of plan?.deep?.stops??[]){if(q.link)continue;const i=Math.round(q.at/4)%plan.deep.points.length,m=plan.deep.points[i],o=plan.deep.points[(i+4)%plan.deep.points.length],d=Math.hypot(o.x-m.x,o.z-m.z),u=(o.x-m.x)/d,v=(o.z-m.z)/d;list.push({id:q.id,x:m.x-v*q.side*4.4,y:m.y+1.2,z:m.z+u*q.side*4.4,look:[m.x+u*30-v*q.side*3,m.y+2.6,m.z+v*30+u*q.side*3]});if(q.character)list.push({id:q.id.replace('deep-','arrive-'),...before(q.entrance,34,.1)});}
    // Each underground station, seen from its light switch along the platform.
    (a.metroForTest?.()?.switches??[]).forEach((w,i)=>{const [x,y,z]=[w.m[12]+w.m[8]*1.3,w.m[13]-1.2,w.m[14]+w.m[10]*1.3];list.push({id:`metro-${i+1}`,x,y,z,look:[x+w.m[0]*20+w.m[8]*4,y+1.5,z+w.m[2]*20+w.m[10]*4]});});
    return{list};
  });console.log('PLACES',places.list.map(p=>p.id).join(' '));
  if(picked){const missing=picked.filter(id=>id!=='toolbox'&&!places.list.some(p=>p.id===id));assert.deepEqual(missing,[],'Requested scenes unavailable: '+missing.join(', '));}
  const rows=[];
  for(const place of places.list.filter(p=>!picked||picked.includes(p.id))){
    if(place.ship){await page.evaluate(p=>{const a=window.__TIDELAND;a.shipTimeForTest(119);/* beside the hull: the ship waits for whoever is in its way */const b=a.shipForTest().berth;a.teleport({x:b.x+60*Math.cos(b.yaw),y:2,z:b.z-60*Math.sin(b.yaw)});},place);await game.until(()=>window.__TIDELAND.shipForTest().report().solid);}
    if(place.balloon)await page.evaluate(p=>{const a=window.__TIDELAND,b=a.balloonForTest();b.leave(true);b.flyForTest({x:p.x,y:p.y,z:p.z});},place);
    await page.evaluate(p=>{const a=window.__TIDELAND;if(!p.balloon){a.balloonForTest?.()?.leave(true);a.teleport({x:p.x,y:p.y,z:p.z});}a.lookAt({x:p.look[0],y:p.look[1],z:p.look[2]});},place);
    await page.evaluate(p=>{const a=window.__TIDELAND;a.setHourForTest(p.hour??10.5);if(p.animals){const list=a.wildlife().filter(w=>w.species!=='islandScavenger'&&w.species!=='shark').slice(0,16);list.forEach((w,i)=>{const s=(i-7.5)*.09-Math.PI/4,d=14+(i%4)*7,x=p.x+Math.cos(s)*d,z=p.z+Math.sin(s)*d;a.configureWildlifeForTest(w.id,{position:{x,y:a.height(x,z),z}});});}if(p.storm){a.setWeatherForTest('storm');for(const q of p.trees)a.wildfireForTest({x:q.x,z:q.z,reach:4,id:q.id,heat:1});}},place);await page.waitForTimeout(place.animals?6000:2500);
    await page.evaluate(p=>{const a=window.__TIDELAND;if(p.id==='wreck'||p.underwater)a.teleport({x:p.x,y:p.y,z:p.z});a.lookAt({x:p.look[0],y:p.look[1],z:p.look[2]});a.setGpuSamplingIntervalForTest?.(8);a.resetGpuMeasurementWindowForTest?.();window.__SPENT.ms=0;},place);
    const row=await page.evaluate(async([ms,place])=>{const a=window.__TIDELAND,base=Math.atan2(place.look[2]-place.z,place.look[0]-place.x),aim=t=>{const k=t/1200,n=Math.floor(k),f=Math.min(1,(k-n)*1200/250),b=base+(n+f)*Math.PI;a.lookAt({x:place.x+Math.cos(b)*80,y:place.look[1],z:place.z+Math.sin(b)*80});},times=[],calls=[],tris=[],start=performance.now();let last=start;while(last-start<ms){const now=await new Promise(requestAnimationFrame);times.push(now-last);last=now;if(place.turn)aim(now-start);const s=a.stats();calls.push(s.drawCalls);tris.push(s.triangles);}const at=a.snapshot().player.position;return{times:times.slice(2),calls,tris,hour:a.sim().state.timeOfDay,gpu:a.gpuDiagnosticsForTest?.()??null,cpu:window.__SPENT.ms/times.length,flames:place.storm?a.wildfireForTest().flames:undefined,at,wildlife:a.wildlife().filter(w=>Math.hypot(w.position.x-at.x,w.position.z-at.z)<100).length};},[seconds*1000,place]);
    const t=[...row.times].sort((x,y)=>x-y),slow=t.slice(Math.floor(t.length*.99)),mean=t.reduce((n,v)=>n+v,0)/t.length,slowMean=slow.reduce((n,v)=>n+v,0)/slow.length,g=row.gpu?.gpu;
    rows.push({id:place.id,frames:t.length,frame:{averageMs:+mean.toFixed(3),p50Ms:+quantile(t,.5).toFixed(2),p95Ms:+quantile(t,.95).toFixed(2),p99Ms:+quantile(t,.99).toFixed(2),averageFps:+(1000/mean).toFixed(1),onePercentLowFps:+(1000/slowMean).toFixed(1),longestMs:+t.at(-1).toFixed(1)},gpu:g?.supported?g:null,cpuMs:row.cpu===null?null:+row.cpu.toFixed(2),...(row.flames===undefined?{}:{flames:row.flames}),drawCalls:Math.round(row.calls.reduce((n,v)=>n+v,0)/row.calls.length),triangles:Math.round(row.tris.reduce((n,v)=>n+v,0)/row.tris.length),memory:row.gpu?.memory??null,wildlifeNear:row.wildlife,at:row.at});
    console.log(JSON.stringify({...rows.at(-1),memory:undefined}));if(process.env.TIDELAND_QA_SCREENSHOTS==='1')await game.shot(place.id);if(place.storm)await page.evaluate(()=>window.__TIDELAND.setWeatherForTest('clear'));
  }
  if(!picked||picked.includes('toolbox')){
    // The Toolbox: the first opening of the session, then warm ones. The longest frames within 1.6 s of the key.
    const s=places.list[0];await page.evaluate(p=>{const a=window.__TIDELAND;a.teleport(p);a.setHourForTest(10.5);},s);await game.lock();await page.waitForTimeout(4000);const open=[];
    for(let i=0;i<5;i++){await page.evaluate(()=>{const w=window;w.__gaps=[];let last=performance.now();const f=()=>{const n=performance.now();w.__gaps.push(n-last);last=n;if(w.__gaps)w.__run=requestAnimationFrame(f);};w.__run=requestAnimationFrame(f);});await page.keyboard.press('Tab');await page.waitForTimeout(1600);open.push(await page.evaluate(()=>{cancelAnimationFrame(window.__run);return window.__gaps.slice(1).sort((x,y)=>y-x).slice(0,4).map(v=>+v.toFixed(1));}));await page.keyboard.press('Tab');await page.waitForTimeout(900);}
    rows.push({id:'toolbox',cold:open[0],warm:open.slice(1)});console.log(JSON.stringify(rows.at(-1)));
  }
  const device=await page.evaluate(()=>window.__TIDELAND.graphicsDeviceInfo()),build=await page.evaluate(()=>window.__TIDELAND.startupProfileForTest().build);assert.ok(rows.length,'at least one place was measured');
  fs.writeFileSync(path.join(out,'scene-cost.json'),JSON.stringify({seed:731942,quality:'high',viewport:'1280x720',vsync:false,headed:process.env.TIDELAND_QA_HEADED==='1',browser:game.browser.version(),device,build,rows},null,2));console.log('DEVICE',JSON.stringify(device),JSON.stringify(build));
}finally{await game.browser.close();}
