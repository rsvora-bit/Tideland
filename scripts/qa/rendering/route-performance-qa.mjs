/** Frame times on the move, not only standing still: a calm view, a ride by train and a flight across the island.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_HEADED=1 TIDELAND_QA_ANGLE=metal node scripts/qa/rendering/route-performance-qa.mjs [island|<seed>] [calm,terminal,train,flight]
 * The same places, times and speeds every run, so two builds can be compared. Run it alone. TIDELAND_QA_PROFILE=1 also lists where the time of the main thread goes.
 */
import fs from 'node:fs';
import {openGame} from '../lib/play.mjs';
const where=process.argv[2]||'island',scenes=(process.argv[3]||'calm,terminal,train,flight').split(','),seconds=Number(process.env.TIDELAND_QA_SECONDS||9),g=await openGame({name:`route-performance-${where}`,query:'?quiet-shaders=1',args:['--disable-frame-rate-limit','--disable-gpu-vsync']}),{api,page}=g;
await page.addInitScript(q=>{const k='tideland:settings:v1',s=JSON.parse(localStorage.getItem(k)||'{}');s.vsync=false;s.quality=q;localStorage.setItem(k,JSON.stringify(s));},process.env.TIDELAND_QA_PRESET||'high');
if(where==='island')await g.island();else await g.world(where);await api(()=>{const t=window.__TIDELAND;t.dev('god');t.sim().state.timeOfDay=10;t.command('weather clear');t.setGpuSamplingIntervalForTest?.(8);});await g.wait(2500);
const cdp=process.env.TIDELAND_QA_PROFILE?await page.context().newCDPSession(page):null,out={};
const flight=where==='island'?[[-20,-190,26],[-20,-60,34],[0,60,26],[-6,160,22],[120,186,22],[250,186,26],[355,120,26],[417,30,20],[440,-60,24],[340,-60,30],[262,20,32]]:null;
for(const scene of scenes){
  if(scene==='calm')await api(w=>{const t=window.__TIDELAND,p=w==='island'?{x:0,z:0}:t.world().spawn;t.teleport({x:p.x,y:t.height(p.x,p.z)+.1,z:p.z});t.lookAt({x:p.x+40,y:t.height(p.x,p.z)+4,z:p.z+80});},where);
  if(scene==='terminal')await api(()=>{const t=window.__TIDELAND,s=t.transportForTest().rail.stops.find(s=>!s.under),r=t.transportForTest().rail,p=r.points[Math.round(s.at/4)%r.points.length];t.teleport({x:p.x+s.side*-14,y:t.height(p.x+s.side*-14,p.z+20)+.2,z:p.z+20});t.lookAt({x:p.x,y:p.y+2,z:p.z-30});});
  if(scene==='train')await api(()=>{const t=window.__TIDELAND,s=t.sim().state.progression.train,r=s.rakes.find(r=>r.cars[0].kind==='open'),id=r.cars[0].id;s.rakes=[r];r.cars[0].fuel=10;t.trainDo('refit');s.points.forEach(p=>{p[0]=p[1]=false;});t.teleport(t.trainPlaceForTest(id,0,1.1,2.3));return id;}).then(async id=>{await g.wait(500);await api(id=>{const t=window.__TIDELAND;t.trainDo('drive',id);t.sim().state.progression.train.rakes[0].cars[0].notch=t.trainNextForTest?4:3;t.trainRunForTest(8);},id);});
  if(scene==='flight')await api(()=>{const t=window.__TIDELAND;t.trainDo?.('leave');t.dev('fly');});
  await g.wait(1800);await api(()=>window.__TIDELAND.resetGpuMeasurementWindowForTest?.());if(cdp){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:500});await cdp.send('Profiler.start');}
  const r=await api(async([seconds,path])=>{const t=window.__TIDELAND,gaps=[],calls=[],tris=[];let last=await new Promise(requestAnimationFrame);const start=last;while(last-start<seconds*1000){
      if(path){const u=Math.min(.9999,(last-start)/seconds/1000)*(path.length-1),i=Math.floor(u),f=u-i,a=path[i],b=path[i+1],q=[0,1,2].map(k=>a[k]+(b[k]-a[k])*f);t.teleport({x:q[0],y:q[2],z:q[1]});t.lookAt({x:q[0]+(b[0]-a[0]),y:q[2]-8,z:q[1]+(b[1]-a[1])});}
      const now=await new Promise(requestAnimationFrame);gaps.push(now-last);last=now;const s=t.stats();calls.push(s.drawCalls);tris.push(s.triangles);}
    const sorted=[...gaps].sort((a,b)=>a-b),q=p=>+sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))].toFixed(2),mean=a=>a.reduce((x,y)=>x+y,0)/a.length,slow=sorted.slice(-Math.max(1,Math.ceil(sorted.length*.01))),gpu=t.gpuDiagnosticsForTest?.().gpu;return{frames:gaps.length,fps:+(1000/mean(gaps)).toFixed(1),low1:+(1000/mean(slow)).toFixed(1),p50:q(.5),p95:q(.95),p99:q(.99),worst:q(1),over33:gaps.filter(v=>v>33).length,calls:Math.round(mean(calls)),callsMax:Math.max(...calls),triangles:Math.round(mean(tris)),gpu};},[seconds,scene==='flight'?flight:null]);
  const gpu=r.gpu;r.gpu=gpu?{p50:gpu.p50Ms??gpu.p50,p95:gpu.p95Ms??gpu.p95,samples:gpu.samples??gpu.sampleCount}:null;out[scene]=r;console.log(scene.padEnd(9),JSON.stringify(r));if(scene===scenes[0]&&gpu&&r.gpu.p50===undefined)console.log(JSON.stringify(gpu).slice(0,400));
  if(cdp){const {profile}=await cdp.send('Profiler.stop'),self=new Map(),byId=new Map(profile.nodes.map(n=>[n.id,n])),parent=new Map();profile.nodes.forEach(n=>n.children?.forEach(c=>parent.set(c,n.id)));const total=new Map();profile.samples.forEach((id,i)=>{const d=profile.timeDeltas[i]/1000,name=n=>`${n.callFrame.functionName||'(anonymous)'}:${n.callFrame.lineNumber+1}`,n=byId.get(id);self.set(name(n),(self.get(name(n))??0)+d);const seen=new Set();for(let k=id;k;k=parent.get(k)){const m=name(byId.get(k));if(!seen.has(m)){seen.add(m);total.set(m,(total.get(m)??0)+d);}}});
    const list=(m,k)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,k).map(([n,v])=>`${(v/r.frames).toFixed(2)} ${n}`).join(' | ');console.log('  self ms/frame:',list(self,22));console.log('  with calls:',list(total,46));}
  await g.shot(scene);if(scene==='flight')await api(()=>window.__TIDELAND.dev('fly'));
}
fs.writeFileSync(`${g.out}/routes.json`,JSON.stringify(out,null,2));await g.browser.close();
