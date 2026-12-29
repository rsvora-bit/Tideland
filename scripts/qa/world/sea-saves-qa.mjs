/** Saves made in every place of the sea open in a safe place again: laboratory, pool, water, rock, under the bed. One world, its save text changed between loads.
 * TIDELAND_QA_URL=<QA build> node scripts/qa/world/sea-saves-qa.mjs [0|1] for one half */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',g=await openGame({name:`sea-saves-${seed}-${process.argv[2]??"all"}`,query:`?world=${process.env.TIDELAND_QA_WORLD||14}`}),{api,page}=g;await g.world(seed);
const lab=await api(()=>window.__TIDELAND.labsForTest().map(l=>({id:l.id,x:l.x,z:l.z,yaw:l.yaw,floor:l.floor,rooms:l.rooms.map(r=>({kind:r.kind,gx:r.gx,gz:r.gz,level:r.level}))}))[0]);
const height=(x,z)=>api(([x,z])=>window.__TIDELAND.height(x,z),[x,z]),stones=await api(l=>window.__TIDELAND.seaStonesForTest(l.x+60,l.z+40,120),lab);console.log('stone',JSON.stringify(stones?.[0])?.slice(0,200));
await api(()=>window.__TIDELAND.save());const text=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage))),key=Object.keys(text).find(k=>/slot:\d$/.test(k)&&text[k]?.length>500);
const open={x:lab.x+90,z:lab.z+70};open.bed=await height(open.x,open.z);const wall={x:lab.x+Math.cos(lab.yaw)*3.9,z:lab.z-Math.sin(lab.yaw)*3.9},P=(x,y,z)=>({x,y,z});
const pool=lab.rooms.find(r=>r.kind==='pool'),turn=(x,z)=>({x:lab.x+Math.cos(lab.yaw)*x+Math.sin(lab.yaw)*z,z:lab.z-Math.sin(lab.yaw)*x+Math.cos(lab.yaw)*z}),pitch=8,mid=turn(pool.gx*pitch,pool.gz*pitch);
const cases=[['in the water of the pool',P(mid.x,lab.floor-1.2,mid.z),'lab'],['in a wall of the laboratory',P(wall.x,lab.floor+1,wall.z),'any'],['in open water',P(open.x,open.bed+5,open.z),'stay'],['under the bed',P(open.x,open.bed-6,open.z),'sea'],['far under everything',P(open.x,-55,open.z),'sea'],['at the surface',P(open.x,-1.3,open.z),'stay']];
if(stones?.length){const s=stones[0];cases.push(['inside a rock',P(s.x,(s.y??await height(s.x,s.z))+.4,s.z),'sea']);}
const half=process.argv[2];for(const [name,at,want] of cases.filter((_,i)=>!half||i%2===Number(half))){
  await g.menu();await page.evaluate(([entries,key,at])=>{localStorage.clear();for(const [k,v] of Object.entries(entries))localStorage.setItem(k,v);const d=JSON.parse(localStorage.getItem(key)),s=d.state??d;s.player.position=at;localStorage.setItem(key,JSON.stringify(d));},[text,key,at]);await g.menu();
  await page.locator('[data-action="continue"]:visible,.menu-screen [data-action="continue"]').first().click();await g.ready('playing');await g.wait(1800);
  const r=await api(()=>{const a=window.__TIDELAND,s=a.sim().state,p=s.player.position;return{p:{...p},bed:a.height(p.x,p.z),health:s.player.stats.health,inside:!!a.labsForTest().find(l=>Math.hypot(l.x-p.x,l.z-p.z)<30&&Math.abs(p.y-l.floor)<9),revision:s.worldRevision};});
  const moved=Math.hypot(r.p.x-at.x,r.p.z-at.z),ok=r.revision===Number(process.env.TIDELAND_QA_WORLD||14)&&r.health>40&&(r.inside||r.p.y>r.bed-.5)&&(want==='lab'?r.inside:want==='stay'?moved<4:want==='sea'?r.p.y>r.bed-.2&&moved<30:true);
  g.check(ok,name,JSON.stringify({at,...r,moved}));await g.shot(name.replaceAll(' ','-'));
}
await g.finish();await g.browser.close();
