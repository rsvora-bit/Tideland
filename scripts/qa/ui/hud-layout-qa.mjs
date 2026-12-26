/** No part of the HUD may cover another one: driving panels, compass, biome, hints, FPS, prompts, belt and vitals at many window sizes and HUD scales.
 * TIDELAND_QA_URL=<QA build> node scripts/qa/ui/hud-layout-qa.mjs [part …] (train bike motorBoat submarine kayak fishing foot) */
import {openGame} from '../lib/play.mjs';
const parts=process.argv.slice(2),g=await openGame({name:'hud-layout'}),{page,api}=g,wants=n=>!parts.length||parts.includes(n);
const SIZES=[[1024,640],[1280,720],[1600,900],[1920,1080],[2560,1305],[3440,1440],[3840,2160]],SCALES=[.8,1,1.2,1.45];
const NAMES={compass:'.v9-compass',heading:'.v9-heading',fps:'.fps-counter',hint:'.onboarding',drive:'.train-panel:not([hidden])',fishing:'.fishing-panel',prompt:'.interaction-prompt',belt:'.hotbar',item:'.active-item-name',build:'.build-panel',vitals:'.vitals',queue:'.hud-craft-queue',goal:'.pinned-goal',notes:'.notifications .notification'};
await g.island();
await api(()=>{const s=window.__TIDELAND.sim().state;s.timeOfDay=11;s.player.stats.oxygen=60;});
const bad=[];let measured=0;
/** Longest texts in both languages are what the layout has to hold, so the real panel of each vehicle is measured in both. */
async function sweep(name){
  for(const language of ['cs','en'])for(const [w,h] of SIZES)for(const hud of SCALES){
    await page.setViewportSize({width:w,height:h});await api(([language,hud])=>{const t=window.__TIDELAND;t.settingsForTest({language,hudScale:hud,showFps:true,showCompass:true,showTutorialHints:true});},[language,hud]);await g.wait(130);
    const found=await api(NAMES=>{const box={},W=innerWidth,H=innerHeight,hits=[];for(const [k,q] of Object.entries(NAMES)){let i=0;for(const e of document.querySelectorAll(q)){const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(r.width<2||r.height<2||c.visibility==='hidden'||c.display==='none'||!e.checkVisibility())continue;box[k+(i++||'')]=[r.left,r.top,r.right,r.bottom].map(Math.round);}}
      const list=Object.entries(box);for(const [k,r] of list)if(r[0]<-1||r[1]<-1||r[2]>W+1||r[3]>H+1)hits.push([k,'window',r]);for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const [a,p]=list[i],[b,q]=list[j],x=Math.min(p[2],q[2])-Math.max(p[0],q[0]),y=Math.min(p[3],q[3])-Math.max(p[1],q[1]);if(x>1&&y>1&&!(a.startsWith('notes')&&b.startsWith('notes')))hits.push([a,b,`${p} | ${q}`]);}return{box,hits};},NAMES);
    measured++;for(const hit of found.hits)bad.push({name,language,size:`${w}x${h}`,hud,hit});
    if(hud===1&&language==='cs'&&(w===2560||w===1280)||hud===1.45&&w===1280&&language==='cs')await g.shot(`${name}-${w}-${hud}`);
    if(['train','bike','motorBoat','submarine','kayak'].includes(name)&&!found.box.drive)bad.push({name,language,size:`${w}x${h}`,hud,hit:['no driving panel']});
  }
  const mine=bad.filter(b=>b.name===name);console.log(`${mine.length?'FAIL':'PASS'} ${name}: ${mine.length} overlaps`);const kinds={};for(const b of mine)(kinds[b.hit.slice(0,2).join('+')]??=[]).push(`${b.size}@${b.hud}${b.language}`);for(const [k,v] of Object.entries(kinds))console.log('   ',k,v.length,v.slice(0,6).join(' '),mine.find(b=>b.hit.slice(0,2).join('+')===k).hit[2]);
}
if(wants('foot'))await sweep('foot');
if(wants('train')){const id=await api(()=>{const t=window.__TIDELAND,s=t.trainForTest();for(const r of s.rakes)for(const c of r.cars)if(/loco|engine|cart|diesel|electric|steam|tram|metro/i.test(c.kind)){t.teleport(t.trainPlaceForTest(c.id,0,1.6,1.2));return c.id;}return null;});await g.wait(700);await api(id=>window.__TIDELAND.trainDo('drive',id),id);await g.wait(600);
  // The switch ahead belongs to the longest state of the panel.
  await page.keyboard.down('KeyW');for(let i=0;i<60&&!await api(()=>!!document.querySelector('.train-panel .points'));i++)await g.wait(400);await page.keyboard.up('KeyW');await page.keyboard.down('Space');await g.wait(1200);await page.keyboard.up('Space');console.log('switch shown',await api(()=>!!document.querySelector('.train-panel .points')));await sweep('train');await api(()=>window.__TIDELAND.trainDo('leave'));await g.wait(300);}
for(const kind of ['motorBoat','submarine','kayak'])if(wants(kind)){const on=await api(async kind=>{const t=window.__TIDELAND,s=t.craftForTest(),c=s.report().find(c=>c.kind===kind);if(!c)return null;t.teleport({x:c.x+Math.cos(c.yaw)*2.2,y:c.y,z:c.z-Math.sin(c.yaw)*2.2});await new Promise(r=>setTimeout(r,700));s.boardById(c.id);return c.id;},kind);const at=await api(id=>{const t=window.__TIDELAND,c=t.craftForTest().report().find(c=>c.id===id);t.lookAt({x:c.x,y:c.y+.4,z:c.z});return c;},typeof on==='string'?on:await api(k=>window.__TIDELAND.craftForTest().report().find(c=>c.kind===k)?.id,kind));await g.wait(400);if(!at.mine)await page.keyboard.press('KeyE');await g.wait(600);await sweep(kind);await page.keyboard.press('KeyE');await g.wait(1200);}
if(wants('bike')){await api(()=>{const t=window.__TIDELAND,b=t.bikeForTest().report()[0];t.teleport({x:b.x+Math.cos(b.yaw)*1.4,y:b.y+.1,z:b.z-Math.sin(b.yaw)*1.4});});await g.wait(600);await api(()=>{const t=window.__TIDELAND,b=t.bikeForTest().report()[0];t.lookAt({x:b.x,y:b.y+.7,z:b.z});});await g.wait(400);await page.keyboard.press('KeyE');await g.wait(500);await sweep('bike');}
await page.setViewportSize({width:1280,height:720});
g.check(!bad.length,'nothing of the HUD covers anything else',`${bad.length} overlaps in ${measured} layouts`);
await g.finish({measured});await g.browser.close();
