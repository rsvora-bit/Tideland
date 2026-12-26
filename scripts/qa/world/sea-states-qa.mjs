/**
 * The open sea in calm and storm, by day and by night: under water, up through the surface, back down and out on land. Then the quickest
 * start there is: Continue pressed the moment the menu answers, while the laboratories and boats are still being made.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/world/sea-states-qa.mjs
 */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'sea-states'}),{api,page}=g;await g.world(process.env.TIDELAND_QA_SEED||'731942');
const revision=await api(()=>window.__TIDELAND.world().revision);g.check(revision===13,'a new game has the deep sea',`revision ${revision}`);
await api(()=>window.__TIDELAND.save());const saved=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');});
const water=()=>api(()=>window.__TIDELAND.waterForTest()),lab=await api(()=>{const l=window.__TIDELAND.labsForTest()[0];return{x:l.x+60,z:l.z+60};}),home=await api(()=>({...window.__TIDELAND.sim().state.player.position}));
for(const [name,time,kind] of [['calm day',12,'clear'],['calm night',0.5,'clear'],['stormy day',12,'storm'],['stormy night',0.5,'storm']]){
  await api(([time,kind])=>{const s=window.__TIDELAND.sim().state,w=kind==='storm';s.timeOfDay=time;Object.assign(s.progression.weather,{kind,remaining:9000,blend:w?1:0,rain:w?1:0,storm:w?1:0,mist:0});},[time,kind]);
  const put=async y=>{await api(([p,y])=>window.__TIDELAND.teleport({x:p.x,y,z:p.z}),[lab,y]);await g.wait(700);};
  await put(-6);const deep=await water();await page.keyboard.down('Space');await g.wait(5000);await page.keyboard.up('Space');await g.wait(400);const top=await water();await g.shot(name.replace(' ','-'));
  await page.keyboard.down('KeyC');await page.keyboard.down('ControlLeft');await g.wait(2500);await page.keyboard.up('KeyC');await page.keyboard.up('ControlLeft');const again=await water();
  await api(p=>window.__TIDELAND.teleport(p),home);await g.wait(900);const land=await water();
  g.check(deep.mode==='dive'&&top.mode==='swim'&&top.eye>top.sea-.3&&again.eye<again.sea-.3&&!['dive','swim'].includes(land.mode),`${name}: under, up, under again and out`,JSON.stringify([deep,top,again,land].map(w=>[w.mode,+(w.eye-w.sea).toFixed(2)])));
}
await page.goto('about:blank');await page.goto(g.home);await page.evaluate(e=>{localStorage.clear();for(const [k,v] of Object.entries(e))localStorage.setItem(k,v);},saved);await page.reload();
await page.waitForFunction(()=>{if(window.__TIDELAND?.getScreen?.()!=='menu'||!document.querySelector('.loading-screen')?.hidden)return false;const b=document.querySelector('.menu-screen [data-action="continue"]');if(!b||b.disabled)return false;b.click();return true;},null,{timeout:90000,polling:'raf'});
await g.ready('playing');const quick=await api(()=>({labs:window.__TIDELAND.labsForTest()?.length,craft:window.__TIDELAND.craftForTest()?.report().length,ready:!!window.__TIDELAND.seaForTest()}));
g.check(quick.labs===3&&quick.craft>0&&quick.ready,'Continue at the first moment waits for laboratories and boats',JSON.stringify(quick));
await g.finish();await g.browser.close();
