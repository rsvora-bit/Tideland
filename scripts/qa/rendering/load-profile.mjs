/**
 * Where the processor time goes until the menu is ready: self and total time by function, from Chrome's profiler. A tool, not a check.
 *   TIDELAND_QA_ANGLE=metal TIDELAND_QA_URL=http://127.0.0.1:5124/ node scripts/qa/rendering/load-profile.mjs
 * Build with `--minify false` to read the names.
 */
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'load-profile'}),{page}=game,cdp=await page.context().newCDPSession(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:500});await cdp.send('Profiler.start');
const start=Date.now();await game.menu();const ready=Date.now()-start,{profile}=await cdp.send('Profiler.stop'),nodes=new Map(profile.nodes.map(n=>[n.id,{...n,self:0}]));
profile.samples.forEach((id,i)=>{nodes.get(id).self+=(profile.timeDeltas[i]??0)/1000;});for(const n of nodes.values())for(const c of n.children??[])nodes.get(c).parent=n;
const name=n=>`${n.callFrame.functionName||'(anonymous)'} ${n.callFrame.url.split('/').pop()?.slice(0,22)??''}:${n.callFrame.lineNumber+1}`,self={},total={};
for(const n of nodes.values()){self[name(n)]=(self[name(n)]??0)+n.self;const seen=new Set();for(let p=n;p;p=p.parent){const k=name(p);if(!seen.has(k)){seen.add(k);total[k]=(total[k]??0)+n.self;}}}
const top=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>`${v.toFixed(0).padStart(6)} ms ${k}`).join('\n');
console.log(`menu ready ${ready} ms (slower than without the profiler)\n\nSELF\n${top(self,32)}\n\nTOTAL\n${top(total,70)}`);await game.browser.close();
