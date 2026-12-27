/** How far a new survivor walks for a drink: from the place of waking up to the nearest lake or river and to the nearest rain barrel. TIDELAND_QA_SEEDS picks the islands. */
import {openGame} from '../lib/play.mjs';
const seeds=(process.env.TIDELAND_QA_SEEDS||'731942,1,42,99,4021,88').split(','),rows=[];let g;
for(const seed of seeds){g=await openGame({name:'drinking-water'});await g.world(seed);
  rows.push({seed,...await g.api(()=>{const a=window.__TIDELAND,s=a.snapshot(),p=s.player.position,{lakes,streams}=a.freshWaterForTest().plan;let water=Infinity;for(const l of lakes)water=Math.min(water,Math.max(0,Math.hypot(l.x-p.x,l.z-p.z)-Math.min(l.rx,l.rz)));for(const r of streams)for(const q of r)if(q.level>.3)water=Math.min(water,Math.hypot(q.x-p.x,q.z-p.z));
    const barrel=Math.min(...a.rainBarrelsForTest().map(b=>Math.hypot((b.x??b.position.x)-p.x,(b.z??b.position.z)-p.z)));return{start:[Math.round(p.x),Math.round(p.z)],water:Math.round(water),barrel:Math.round(barrel),depth:+(a.waterForTest().depth??0).toFixed?.(1),lakes:lakes.length,rivers:streams.length};})});
  console.log(JSON.stringify(rows.at(-1)));if(seed!==seeds.at(-1))await g.browser.close();}
g.check(rows.every(r=>Math.min(r.water,r.barrel)<450),'every start has something to drink within 450 m',rows.map(r=>`${r.seed}: ${Math.min(r.water,r.barrel)} m`).join(', '));
await g.finish({rows});await g.browser.close();
