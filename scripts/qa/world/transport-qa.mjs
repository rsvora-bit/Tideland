/**
 * Roads of a new island (revision 12): the player walks them, over the bridges and off the wrecks, with the real physics.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/world/transport-qa.mjs
 */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',g=await openGame({name:`transport-qa-${seed}`}),{page,api,check}=g;await g.world(seed);
await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');});
const world=await api(()=>({revision:window.__TIDELAND.sim().state.worldRevision,works:window.__TIDELAND.transportWorksForTest().counts}));
g.check(world.revision>=12&&world.works.poles>20,'the island has roads and poles',JSON.stringify(world.works));
const walked=await api(()=>{const a=window.__TIDELAND,plan=a.transportForTest(),bad=[];let metres=0,bridges=0,bends=0;
  for(const road of plan.roads){const p=road.points,step=road.kind==='track'?1:3;for(let i=0;i+1<p.length;){let j=Math.min(p.length-1,i+step);const b=road.bridges.find(b=>j>=b.from-1&&i<=b.to+1);if(b){i=Math.max(0,Math.min(i,b.from-3));j=Math.min(p.length-1,b.to+3);}
      // A dirt track is narrow: the player steers every three metres. It ends in the yard, among its buildings.
      if(road.kind==='track'&&(p.length-1-j)*3<14)break;
      const trace=a.walkThroughForTest({x:p[i].x,y:0,z:p[i].z},{x:p[j].x,y:0,z:p[j].z},.05),end=trace.at(-1),off=Math.hypot(end[0]-p[j].x,end[2]-p[j].z);metres+=Math.hypot(p[j].x-p[i].x,p[j].z-p[i].z);if(b)bridges++;
      // Nine metres straight cut a sharp bend through what stands beside it: there the way is walked again from point to point, with the same limits.
      const missed=off>(b?1.9:1.2)||Math.abs(end[1]-p[j].y)>1.2;let held=missed;if(missed&&!b&&j-i>1){held=false;for(let k=i;k<j;k++){const q=a.walkThroughForTest({x:p[k].x,y:0,z:p[k].z},{x:p[k+1].x,y:0,z:p[k+1].z},.05).at(-1);if(Math.hypot(q[0]-p[k+1].x,q[2]-p[k+1].z)>1.2||Math.abs(q[1]-p[k+1].y)>1.2)held=true;}if(!held)bends++;}
      if(held)bad.push({road:road.id,kind:road.kind,i,j,bridge:!!b,off:+off.toFixed(2),dy:+(end[1]-p[j].y).toFixed(2),at:end.map(v=>+v.toFixed(1)),solid:a.solidsNearForTest?.(end[0],end[1]+.8,end[2])});i=j;}}
  return{metres:Math.round(metres),bridges,bends,bad};});
console.log(JSON.stringify(walked.bad.slice(0,12)));g.check(!walked.bad.length,'every road can be walked from end to end',`${walked.metres} m, ${walked.bridges} bridges, ${walked.bends} bends steered`);
await g.finish({world,walked});await g.browser.close();
