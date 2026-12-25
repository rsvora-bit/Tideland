// Lighthouse, petrol station and substation of a revision 12 island in the real game: way in on foot, stairs, repair, pump, light, save.
// TIDELAND_QA_URL=… TIDELAND_QA_ANGLE=metal node scripts/qa/world/power-places-qa.mjs [seed]
import {openGame} from '../lib/play.mjs';
const seed=process.argv[2]||'731942',g=await openGame({name:'power-places',query:'?world=12'});
try{
  await g.world(seed);await g.lock();await g.api(()=>{const t=window.__TIDELAND;t.settingsForTest({language:'cs'});t.sim().state.timeOfDay=11;return t.command('weather clear');});
  const sites=Object.fromEntries((await g.api(()=>window.__TIDELAND.sitesForTest())).filter(s=>s.kind>=19).map(s=>[s.kind,s]));g.check([19,20,21].every(k=>sites[k]),'All three places stand on the island');
  const at=(k,x,z,y=0)=>{const s=sites[k],c=Math.cos(s.yaw),n=Math.sin(s.yaw);return{x:s.x+x*c+z*n,y:s.y+y,z:s.z-x*n+z*c};};
  const see=async(k,eye,look,name)=>{const p=at(k,...eye),q=at(k,...look);await g.api(([p,q])=>{const t=window.__TIDELAND;t.teleport({x:p.x,y:Math.max(p.y,t.height(p.x,p.z)+.05),z:p.z});t.lookAt(q);},[p,q]);await g.wait(name?2200:350);if(name)await g.shot(name);};
  await see(19,[9,15],[0,-3,6],'majak');await see(20,[-7,13],[0,-2,2],'benzinka');await see(21,[5,14],[-1,-5,2.6],'rozvodna');
  const walk=(k,points)=>g.api(p=>window.__TIDELAND.walkPathForTest(p),points.map(p=>at(k,...p)));
  // Winding stairs: a turn and a bit more than two others, then through the gap to the balcony.
  const up=[[0,3.5],[0,.6],[0,-1.2]];for(let u=-62;u<=1048;u+=15)up.push([Math.cos(u*Math.PI/180)*1.3,-3.6-Math.sin(u*Math.PI/180)*1.3,.12+8.98*Math.max(0,u+50)/1098]);const climb=await walk(19,[...up,[Math.cos(.5)*1.6,-3.6-Math.sin(.5)*1.6,9.1],[Math.cos(.5)*2.9,-3.6-Math.sin(.5)*2.9,9.1]]);
  const top=await g.api(()=>window.__TIDELAND.sim().state.player.position);g.check(climb.ok,'A player walks from the door up the winding stairs to the balcony',JSON.stringify(climb));await g.api(q=>window.__TIDELAND.lookAt(q),at(19,30,-60,2));await g.wait(900);await g.shot('majak-ochoz');
  await see(19,[.3,-1.35,.15],[1.4,-4.2,2.2],'majak-schody');
  for(const [k,label,path] of [[19,'store of the lighthouse',[[-5.9,1],[-5.77,-2.2],[-5.77,-4.4]]],[20,'shop of the petrol station',[[-1.2,3.2],[-1.2,-3.4],[-1.2,-5.8]]],[21,'control house of the substation',[[.3,4],[.3,-1.2],[4.6,-3.2],[4.92,-5.0],[4.92,-6.8]]]]){const r=await walk(k,path);g.check(r.ok,`A player walks into the ${label}`,JSON.stringify(r));}
  const prompt=()=>g.api(()=>window.__TIDELAND.interaction()??null),use=async()=>{await g.lock();await g.page.keyboard.press('e');await g.wait(350);},power=()=>g.api(()=>window.__TIDELAND.airDropForTest().power),count=item=>g.api(i=>window.__TIDELAND.sim().count(i),item);
  await see(20,[-5.0,.55,.1],[-2.7,.55,1.3]);let p=await prompt();g.check(p?.title==='Výdejní stojan'&&p.action==='BEZ PROUDU','The pump is dead without the substation',JSON.stringify(p));
  await see(21,[4.9,-6.3,.12],[4.9,-8,1.3]);p=await prompt();g.check(p?.action==='CHYBÍ DÍLY','The board says what it needs',JSON.stringify(p));await g.shot('rozvadec');
  await g.api(()=>{const s=window.__TIDELAND.sim();s.state.inventory.fill(null);s.addItem('wiring',6);s.addItem('machineParts',3);s.addItem('fuel',1);});await use();const on=await power();g.check(on?.on===true&&await count('wiring')===2&&await count('machineParts')===1&&await count('fuel')===0,'The repair takes exactly its parts and brings the power back',JSON.stringify(on));
  await see(20,[-5.0,.55,.1],[-2.7,.55,1.3]);p=await prompt();g.check(p?.action==='NATOČIT PALIVO','The pump works now',JSON.stringify(p));for(let i=0;i<6;i++)await use();g.check(await count('fuel')===5,'The tank holds five cans, not more',String(await count('fuel')));
  await see(19,[-.9,-.75,.13],[-2.2,-2.25,1.45]);p=await prompt();g.check(p?.title==='Vypínač majáku','The switch of the lighthouse is within reach',JSON.stringify(p));await use();g.check((await power())?.lit===true,'The lighthouse shines');
  await g.api(()=>{window.__TIDELAND.sim().state.timeOfDay=22.6;});await see(19,[14,24],[0,-3.6,9],'majak-noc');await g.wait(2600);await g.shot('majak-noc-2');await see(20,[-9,15],[0,-2,2],'benzinka-noc');
  await g.api(()=>window.__TIDELAND.save());await g.page.reload();await g.ready('menu');await g.page.locator('[data-action="continue"]').click();await g.ready('playing');await g.lock();const kept=await power();g.check(kept?.on&&kept.lit&&Object.values(kept.tanks)[0]?.left===0,'Power, light and the empty tank survive a reload',JSON.stringify(kept));
  await g.finish({seed,sites,top});
}finally{await g.browser.close();}
