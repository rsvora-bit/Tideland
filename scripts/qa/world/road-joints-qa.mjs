/**
 * Bridges and level crossings of the roads: a player walks over each without a step, both ways.
 *   TIDELAND_QA_URL=<QA build> [TIDELAND_QA_ISLAND=1 | TIDELAND_QA_SEED=731942] node scripts/qa/world/road-joints-qa.mjs
 */
import {openGame} from '../lib/play.mjs';
const isl=process.env.TIDELAND_QA_ISLAND,seed=process.env.TIDELAND_QA_SEED||'731942',g=await openGame({name:`road-joints-${isl?'island':seed}`});
try{
  if(isl)await g.island();else await g.world(seed);await g.lock();
  const ways=await g.api(()=>{const plan=window.__TIDELAND.transportForTest(),out=[],cut=(r,a,b)=>r.points.slice(Math.max(0,a),Math.min(r.points.length,b+1)).map(p=>({x:p.x,y:p.y+.1,z:p.z}));for(const r of plan.roads)if(r.kind!=='track')r.bridges.forEach((b,i)=>out.push([`bridge ${r.id}/${i}`,cut(r,b.from-3,b.to+3)]));for(const c of plan.rail?.crossings??[])out.push([`crossing ${c.road}`,cut(plan.roads.find(r=>r.id===c.road),c.point-3,c.point+4)]);return out.filter(w=>w[1].length>3);});
  g.check(ways.length>0,'the island has bridges or crossings',String(ways.length));
  for(const [name,way] of ways)for(const back of [false,true]){const r=await g.api(p=>{const t=window.__TIDELAND;t.teleport(p[0]);return t.walkPathForTest(p.slice(1));},back?[...way].reverse():way);g.check(r.ok,`${name} ${back?'back':'there'}`,JSON.stringify(r));}
  await g.finish({ways:ways.length});
}finally{await g.browser.close();}
