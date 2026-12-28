/** Compares what is drawn with what the player can bump into, over the whole island, then runs into logs and boughs with real keys. TIDELAND_QA_ISLAND=development tests the test island. */
import {openGame} from '../lib/play.mjs';
const dev=process.env.TIDELAND_QA_ISLAND==='development',g=await openGame({name:`solid-audit${dev?'-development':''}`}),{page,api}=g;
// Things a body pushes aside: herbs, needles, berry twigs and the thin boughs between the needles of conifers, which are part of the trunk mesh (the trunk itself is walked into by solid-world-qa).
// The hammer, spear and other small tools on show in the test yard are not obstacles either. The hit mesh of a tree is never drawn, and a stone below step height is walked over.
const SOFT=/yarrow|needle|bough|berr|Pine trunks|spear|hatchet|hammer|MeshBasicMaterial|Held|held|viewmodel|pebble|cobble|shingle/i;
if(dev){await g.menu();await page.keyboard.press('Shift+F3');await page.locator('[data-action="launchDevelopmentIsland"]').first().click();await g.ready('playing');}else await g.world();
const places=await api(dev=>{const a=window.__TIDELAND,out=[];if(dev){for(let x=-160;x<=160;x+=40)for(let z=-160;z<=160;z+=40)if(a.height(x,z)>.3)out.push([x,z]);return out;}
  for(const s of a.sitesForTest())out.push([s.x??s.position.x,s.z??s.position.z]);const forms=a.landformsForTest();for(let i=0;i<forms.length;i+=Math.ceil(forms.length/12))out.push([forms[i].x,forms[i].z]);
  for(let i=0,n=0;i<400&&n<22;i++){const t=i*2.39996,r=60+i*1.7,x=Math.cos(t)*r,z=Math.sin(t)*r,y=a.height(x,z);if(y>1&&y<60){out.push([x,z]);n++;i+=14;}}return out;},dev);
const total=new Map();
for(const [x,z] of places){await api(([x,z])=>window.__TIDELAND.standForTest(x,z,0,0),[x,z]);await g.wait(330);for(const e of await api(()=>window.__TIDELAND.solidAuditForTest(28))){const t=total.get(e.name)??{samples:0,open:0,places:[]};t.samples+=e.samples;t.open+=e.open;t.places.push(...e.places.slice(0,2));total.set(e.name,t);}}
const rows=[...total].map(([name,t])=>({name,...t,share:t.open/t.samples})).sort((a,b)=>b.open-a.open),hard=rows.filter(r=>!SOFT.test(r.name));for(const r of hard.filter(r=>r.open).slice(0,25))console.log(`${r.name}: ${r.open}/${r.samples}`,JSON.stringify(r.places[0]));
const bad=hard.filter(r=>r.open>=12&&r.share>.12&&!/granite outcrops/.test(r.name));g.check(!bad.length,'what is drawn between knee and head is solid',`${places.length} places, ${rows.reduce((n,r)=>n+r.samples,0)} points; ${bad.map(r=>`${r.name} ${r.open}/${r.samples}`).join('; ')}`);
if(!dev){
  await g.lock();const logs=await api(()=>window.__TIDELAND.landformsForTest().filter(f=>/^(log|windthrow)/.test(f.asset??f.kind??f.name??'')).slice(0,60).map(f=>({x:f.x,z:f.z,n:f.asset??f.kind??f.name})));let ran=0,inside=0;
  for(const log of logs.filter((_,i)=>i%Math.ceil(logs.length/8)===0))for(const side of [.6,3.7]){const from=[log.x+Math.cos(side)*5,log.z+Math.sin(side)*5];await api(([x,z,t])=>window.__TIDELAND.standForTest(x,z,Math.atan2(Math.cos(t),Math.sin(t)),0),[...from,side]);await g.wait(200);
    await page.keyboard.down('Shift');await page.keyboard.down('w');for(let i=0;i<10;i++){await g.wait(120);if(await api(()=>{const p=window.__TIDELAND.snapshot().player.position;return window.__TIDELAND.insideSolidForTest({x:p.x,y:p.y+.12,z:p.z});}))inside++;}await page.keyboard.up('w');await page.keyboard.up('Shift');ran++;}
  g.check(ran>0&&!inside,'sprinting into fallen trees never ends inside the wood',`${ran} runs at ${logs.length} logs`);
}
await g.finish({rows:rows.filter(r=>r.open).slice(0,60)});
await g.browser.close();
