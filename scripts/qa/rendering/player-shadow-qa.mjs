/** The player's own shadow: from the sun, from a fire at night and from a lamp of the metro.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/rendering/player-shadow-qa.mjs */
import sharp from 'sharp';
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'player-shadow',query:'?console=1'});await g.world('731942');const api=g.api;await api(()=>window.__TIDELAND.dev('testing'));const state=()=>api(()=>window.__TIDELAND.shadowForTest());
await api(()=>window.__TIDELAND.dev('god'));await g.until(()=>window.__TIDELAND.shadowForTest()?.ready);
const feet=()=>api(()=>({...window.__TIDELAND.sim().state.player.position}));
const bright=[];
/** Share of the ground that is darker with the shadow than without it: everything else stays as it is. */
const darkest=async(file,other)=>{await api(()=>window.__TIDELAND.hidePlayerShadowForTest(true));await g.wait(250);await g.shot(other);await api(()=>window.__TIDELAND.hidePlayerShadowForTest(false));
  const read=async f=>(await sharp(`${g.out}/${f}.png`).extract({left:250,top:110,width:480,height:290}).greyscale().blur(1.2).raw().toBuffer());const a=await read(file),b=await read(other);let n=0;for(let i=0;i<a.length;i++)if(b[i]-a[i]>5)n++;return n/a.length*100;};
/** Looks at the floor a little beyond the feet, away from a light. */
const away=async(from,far=1.7)=>{const p=await feet(),dx=p.x-from[0],dz=p.z-from[2],l=Math.hypot(dx,dz)||1;await api(a=>window.__TIDELAND.lookAt(a),{x:p.x+dx/l*far,y:p.y,z:p.z+dz/l*far});};
await api(()=>{const a=window.__TIDELAND,home=a.sim().state.player.position;window.__home={...home};a.setHourForTest(10);const s=a.switchesForTest().find(s=>s.id==='rig-1-deck6');a.teleport({x:s.at[0]+s.out[0]*3,y:s.at[1]-1.2,z:s.at[2]+s.out[2]*3});});await g.wait(3000);let s=await state();g.check(s.sun&&!s.lamp,'the sun throws the shadow by day',JSON.stringify(s));
for(const hour of [8.5,16]){await api(h=>window.__TIDELAND.setHourForTest(h),hour);await g.wait(900);const p=await feet();for(const [i,d] of [[1,-1],[-1,-1]].entries()){await api(t=>window.__TIDELAND.lookAt(t),{x:p.x+d[0]*.9,y:p.y,z:p.z+d[1]*.9});await g.wait(300);await g.shot(`sun-${hour}-${i}`);if(hour===8.5&&i===0||hour===16&&i===1)bright.push(await darkest(`sun-${hour}-${i}`,`sun-${hour}-${i}-without`));}}
g.check(bright.every(b=>b>.6),'the shadow can be seen in the picture',bright.map(b=>`${b.toFixed(1)} % of the ground darker`).join(', '));
await api(()=>{window.__TIDELAND.teleport(window.__home);window.__TIDELAND.setHourForTest(23.5);});await g.wait(1500);await g.wait(800);const p=await feet();
const fire=await api(at=>{const a=window.__TIDELAND,st=a.stationPlace('campfire',{x:at.x+1.9,y:at.y,z:at.z});const list=a.sim().state.progression.stations,f=list[list.length-1];f.active=true;f.job={recipe:'cookedMeat',remaining:900,duration:900};return JSON.stringify({id:f.id});},p);
await g.wait(1800);s=await state();g.check(s.lamp===JSON.parse(fire).id&&s.dark>.3,'a fire throws it at night',`dark ${s.dark.toFixed(2)}`);{await away(s.from);await g.wait(400);await g.shot('fire-stand');await g.page.keyboard.down('ControlLeft');await g.wait(700);await g.shot('fire-crouch');g.check((await state()).gait==='crouch','it crouches with the player');await g.page.keyboard.up('ControlLeft');}
const spots=await api(()=>window.__TIDELAND.switchesForTest().map(s=>({id:s.id,at:s.at,out:s.out})));
for(const key of ['metro','under','station','rig-1','rig-large']){const s0=spots.find(s=>s.id.includes(key));if(!s0)continue;
  await api(([s])=>{const a=window.__TIDELAND;a.teleport({x:s.at[0]+s.out[0]*2.2,y:s.at[1]-1.2,z:s.at[2]+s.out[2]*2.2});},[s0]);await g.wait(2200);const n=await state();g.check(!!n.lamp&&n.dark>.2,`a lamp throws it at ${s0.id}`,`dark ${n.dark.toFixed(2)}`);if(n.from){await away(n.from);await g.wait(500);}await g.shot(`lamp-${s0.id}`);}
await api(()=>window.__TIDELAND.dev('fly'));await g.wait(500);const up=await state();g.check(!up.sun&&!up.lamp,'nobody who flies has a shadow');await api(()=>window.__TIDELAND.dev('fly'));await g.wait(900);g.check(!!(await state()).lamp,'it is back after the flight');
await g.finish();await g.browser.close();
