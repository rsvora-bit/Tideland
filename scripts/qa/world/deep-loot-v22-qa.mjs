// Food and tools in the deep stations and camps, and the wounds of a burning tree.   TIDELAND_QA_URL=… node scripts/qa/world/deep-loot-v22-qa.mjs
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'deep-loot-v22'}),{api,page}=game,health=()=>api(()=>window.__TIDELAND.sim().state.player.stats.health);
try{
  await game.world();await api(()=>{const a=window.__TIDELAND;a.setHourForTest(13);const w=a.sim().state.progression.weather;w.kind='clear';w.remaining=600;a.groundWaterForTest(0,0);});await game.lock();
  const spots=await api(()=>window.__TIDELAND.containersForTest().spots),deep=spots.filter(s=>s.deep),camps=spots.filter(s=>/^camp-.*-crate$/.test(s.id)),stops=await api(()=>window.__TIDELAND.deepMetroForTest().line.stops.length);
  game.check(deep.length===stops*2&&deep.filter(s=>s.kind==='toolChest').length===stops,'every deep station has one chest of tools and one crate of food',`${stops} stations`);game.check(camps.length===6,'every camp has one crate of food',camps.map(s=>s.id).join(' '));game.check(spots.length<=600,'the save can remember every container',String(spots.length));
  const look=async s=>{for(const [dx,dz] of [[0,1.4],[1.4,0],[0,-1.4],[-1.4,0],[1,1],[-1,1],[1,-1],[-1,-1]]){await api(([s,dx,dz])=>{const a=window.__TIDELAND;a.teleport({x:s.x+dx,y:s.y+.12,z:s.z+dz});a.lookAt({x:s.x,y:s.y+.3,z:s.z});},[s,dx,dz]);await game.wait(700);await api(s=>window.__TIDELAND.lookAt({x:s.x,y:s.y+.3,z:s.z}),s);await game.wait(250);const on=await api(()=>window.__TIDELAND.interaction());if(/SEARCH|PROHLEDAT/.test(on?.action??''))return on;}return null;};
  for(const [name,s] of [['chest',deep.find(s=>s.kind==='toolChest')],['food',deep.find(s=>s.kind==='foodCrate')],...['hut','shelter','depot'].map((k,i)=>[`camp-${i}`,camps[i]])]){
    const on=await look(s);await game.shot(`1-${name}`);game.check(!!on,`${s.id} is within reach`,on?.title??'');await page.keyboard.press('KeyE');await game.wait(400);game.check(await api(id=>window.__TIDELAND.sim().state.progression.containers?.[id]?.emptied!==undefined,s.id),`${s.id} opens once`);}
  // A burning tree.
  const wood=await api(()=>{const a=window.__TIDELAND;for(let x=-500;x<=500;x+=40)for(let z=0;z<=500;z+=40){const t=a.wildfireForTest({x,z,reach:16}).trees.find(t=>t.y>4);if(t)return t;}return null;});
  const at=async d=>{await api(([t,d])=>{const a=window.__TIDELAND,x=t.x+d,z=t.z;a.teleport({x,y:a.height(x,z)+.1,z});a.lookAt({x:t.x,y:t.y+2,z:t.z});},[wood,d]);await game.wait(900);};
  await at(5);await api(t=>window.__TIDELAND.wildfireForTest({x:t.x,z:t.z,reach:3,id:t.id,heat:.9}),wood);let h=await health();await game.wait(3000);game.check(await health()>=h-.2,'five metres away the fire only warms',`${h} → ${await health()}`);
  await at(1.2);h=await health();const e=await api(()=>window.__TIDELAND.sim().state.elapsed);await game.wait(4000);const now=await health(),took=await api(e=>window.__TIDELAND.sim().state.elapsed-e,e),rate=(h-now)/took;await game.shot('2-fire');game.check(rate>1.8&&rate<3.6,'beside the trunk it hurts',`${rate.toFixed(2)} health a second`);
  await game.finish();
}catch(error){console.error('FAIL',error.message,game.errors.slice(0,3));await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
