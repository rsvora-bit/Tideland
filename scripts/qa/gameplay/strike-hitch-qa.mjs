/** Does a precise strike cost more time than a plain one? Times every frame callback around real strikes. TIDELAND_PROFILE=1 also lists the functions that take the time. */
import fs from 'node:fs';
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'strike-hitch'}),{page,api}=g,limit=Number(process.env.TIDELAND_HITCH_MS||8);
await page.addInitScript(()=>{const real=window.requestAnimationFrame.bind(window);window.__frames=[];window.requestAnimationFrame=call=>real(time=>{const from=performance.now();call(time);window.__frames.push([from,performance.now()-from]);if(window.__frames.length>4000)window.__frames.splice(0,2000);});});
await g.world();
const cdp=process.env.TIDELAND_PROFILE?await page.context().newCDPSession(page):null;if(cdp){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:200});}
const report={},median=list=>[...list].sort((a,b)=>a-b)[Math.floor(list.length/2)]??0;
for(const kind of ['stone','metal','sulfur','hqmetal','tree']){
  const rows={precise:[],plain:[]};report[kind]=rows;
  const nodes=await api(k=>window.__TIDELAND.nodes().filter(n=>n.kind===k&&n.remaining>0).slice(3,18).map(n=>n.id),kind);
  for(const id of nodes){if(rows.precise.length>=8&&rows.plain.length>=6)break;let ready=false;
    for(const side of [.4,2.5,4.6]){await api(({id,side})=>{const a=window.__TIDELAND,s=a.sim().state,n=a.nodes().find(x=>x.id===id),d=n.kind==='tree'?1.9:2.2,x=n.position.x+Math.cos(side)*d,z=n.position.z+Math.sin(side)*d;delete s.inventory[0].condition;for(let i=6;i<s.inventory.length;i++)s.inventory[i]=null;a.teleport({x,y:n.position.y+.3,z});a.lookAt({x:n.position.x,y:n.position.y+(n.kind==='tree'?1.35:.45*n.scale),z:n.position.z});},{id,side});await g.wait(450);if(await api(id=>window.__TIDELAND.gatherMarkForTest(id)?.visible===true,id)){ready=true;break;}}
    if(!ready)continue;await g.wait(400);
    for(const want of ['precise','precise','plain','precise','plain']){
      const aimed=await api(async({id,want})=>{const a=window.__TIDELAND,m=a.gatherMarkForTest(id);if(!m)return false;const [x,y,z]=m.position,k=m.normal,l=Math.hypot(k[0],k[2])||1,off=want==='precise'?[0]:[.42,-.42,.55,-.55];for(const o of off){a.lookAt(a.nodes().find(n=>n.id===id).kind==='tree'?{x,y:y+o,z}:{x:x+k[2]/l*o,y,z:z-k[0]/l*o});await new Promise(f=>setTimeout(f,120));if(a.targetForTest()===id)return true;}return false;},{id,want});
      if(!aimed)continue;const before=await api(id=>window.__TIDELAND.gatherMarkForTest(id)?.sequence??-1,id),from=await api(()=>performance.now());if(cdp)await cdp.send('Profiler.start');
      await page.mouse.down();await g.wait(50);await page.mouse.up();await g.wait(620);
      const profile=cdp?(await cdp.send('Profiler.stop')).profile:null,seen=await api(({from,id})=>({frames:window.__frames.filter(f=>f[0]>=from).map(f=>f[1]),calm:window.__frames.filter(f=>f[0]<from&&f[0]>from-400).map(f=>f[1]),sequence:window.__TIDELAND.gatherMarkForTest(id)?.sequence??-1}),{from,id});
      const worst=Math.max(...seen.frames),row={worst,calm:median(seen.calm),extra:worst-median(seen.calm),moved:seen.sequence!==before};rows[want].push(row);
      if(profile&&want==='precise'){const self=new Map(),byId=new Map(profile.nodes.map(n=>[n.id,n])),parent=new Map();for(const n of profile.nodes)for(const c of n.children??[])parent.set(c,n.id);profile.samples.forEach((s,i)=>{const seenNames=new Set();for(let n=s;n;n=parent.get(n)){const name=byId.get(n).callFrame.functionName;if(name&&!seenNames.has(name)){seenNames.add(name);self.set(name,(self.get(name)??0)+(profile.timeDeltas[i]??0)/1000);}}});(rows.functions??=[]).push(self);}
    }}
  for(const name of ['precise','plain'])console.log(`${kind} ${name}: ${rows[name].length} strikes, longest frame of each median ${median(rows[name].map(r=>r.worst)).toFixed(1)} worst ${Math.max(0,...rows[name].map(r=>r.worst)).toFixed(1)} ms, over a calm frame median ${median(rows[name].map(r=>r.extra)).toFixed(1)} worst ${Math.max(0,...rows[name].map(r=>r.extra)).toFixed(1)} ms`);
  if(rows.functions){const sum=new Map();for(const f of rows.functions)for(const [k,v] of f)sum.set(k,(sum.get(k)??0)+v/rows.functions.length);console.log([...sum].filter(([k])=>/gather|onHit|find|room|show|Mark|project|hitNode|sync|burst|shape|erode|carve|raycast|compile|getProgram|bufferData|emit|audio|save|JSON|texImage|updateBuffer|notify|resourceHit|removeNode|garbage|physics|capture|refresh|deform|Ore|Geometry|normals/i.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,26).map(([k,v])=>`${k} ${v.toFixed(1)}`).join(', '));delete rows.functions;}
}
fs.writeFileSync(`${g.out}/strikes.json`,JSON.stringify(report,null,1));
if(!process.env.TIDELAND_PROFILE)for(const [kind,rows] of Object.entries(report)){g.check(rows.precise.length>=4&&rows.plain.length>=3,`${kind}: enough strikes were measured`,`${rows.precise.length} and ${rows.plain.length}`);g.check(median(rows.precise.map(r=>r.extra))<=limit,`${kind}: a precise strike adds no hitch`,`${median(rows.precise.map(r=>r.extra)).toFixed(1)} ms over a calm frame, limit ${limit}`);}
await g.finish({report});await g.browser.close();
