/**
 * Sea, river and lake as the player meets them in a storm: the lake keeps its level through every wave, the river rises with the sea only at
 * its mouth, and what counts for swimming and for the view under water is the same surface.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/world/water-levels-qa.mjs
 */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'water-levels'}),{api}=g;await g.world(process.env.TIDELAND_QA_SEED||'731942');
await api(()=>{const a=window.__TIDELAND,s=a.sim().state;a.dev('testing');a.dev('god');s.timeOfDay=11;Object.assign(s.progression.weather,{kind:'storm',blend:1,rain:1,storm:1,mist:.2,remaining:9000});});
/** Level of the water at a place over the whole range of the sea. */
const through=(x,z)=>api(async({x,z})=>{const a=window.__TIDELAND,out=[];a.teleport({x,y:Math.max(a.height(x,z),2)+.2,z});await new Promise(r=>setTimeout(r,250));a.setCapturePaused(true);for(let c=100;c<400;c+=5){const sea=a.seaClockForTest(c,x,z).sea,w=a.waterForTest();out.push([sea,w.sea]);}a.setCapturePaused(false);return out;},{x,z});
const {lakes,streams}=await api(()=>window.__TIDELAND.freshWaterForTest().plan),span=list=>[Math.min(...list),Math.max(...list)].map(v=>v.toFixed(2)).join(' to ');
for(const [i,l] of lakes.entries()){const rows=await through(l.x,l.z),own=rows.map(r=>r[1]);g.check(Math.max(...own)-Math.min(...own)<1e-6&&Math.abs(own[0]-l.level)<1e-6,`lake ${i+1} keeps its level`,`${own[0].toFixed(2)} m while the sea goes ${span(rows.map(r=>r[0]))}`);}
const river=[...streams].filter(s=>s.at(-1).level<0).sort((p,q)=>q.length-p.length)[0],end=river.at(-1),high=[...river].reverse().find(p=>p.level>1.6);
const out=await through(end.x,end.z);g.check(out.every(([sea,own])=>Math.abs(sea-own)<1e-6),'the end of the river stands level with the sea',span(out.map(r=>r[1])));
const up=await through(high.x,high.z);g.check(up.every(([,own])=>Math.abs(own-up[0][1])<1e-6),'the river above its mouth does not feel the waves',`${up[0][1].toFixed(2)} m`);
let last=null,step=0;for(const p of river.slice(river.indexOf(high))){const rows=await through(p.x,p.z),top=Math.max(...rows.map(r=>r[1]));if(last!==null)step=Math.max(step,Math.abs(top-last));last=top;}
g.check(step<1.2,'no step in the level on the way to the sea',`largest change between two points of the river ${step.toFixed(2)} m`);
// Swimming in the lake: the head goes under at the level of the lake.
const l=lakes[0];await api(l=>window.__TIDELAND.teleport({x:l.x,y:l.level-.6,z:l.z}),l);await g.wait(1800);const swim=await api(()=>window.__TIDELAND.waterForTest());g.check(swim.mode==='swim'&&swim.eye>swim.sea-.1&&swim.eye<swim.sea+.6,'the swimmer floats on the lake with the eyes above it',`eyes ${(swim.eye-swim.sea).toFixed(2)} m over the water`);
await g.finish();await g.browser.close();
