// Lightning, a burning tree, spreading, rain, ash and a save in the middle of a fire.   TIDELAND_QA_URL=… node scripts/qa/world/wildfire-v22-qa.mjs
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'wildfire-v22'}),{page}=game,fire=near=>game.api(n=>window.__TIDELAND.wildfireForTest(n),near);
const stand=async(t,d,angle,up=.5)=>{await game.api(([t,d,a,up])=>{const g=window.__TIDELAND,x=t.x+Math.cos(a)*d,z=t.z+Math.sin(a)*d;g.teleport({x,y:g.height(x,z)+.1,z});g.lookAt({x:t.x,y:t.y+t.top*up,z:t.z});},[t,d,angle,up]);await game.wait(900);};
try{
  await game.world();await game.api(()=>{const a=window.__TIDELAND;a.dev('god');a.setHourForTest(13);const w=a.sim().state.progression.weather;w.kind='clear';w.remaining=300;a.groundWaterForTest(0,0);});
  // A dense piece of forest on mild ground.
  const wood=await game.api(()=>{const a=window.__TIDELAND;let best=null;for(let x=-500;x<=500;x+=40)for(let z=0;z<=500;z+=40){const t=a.wildfireForTest({x,z,reach:16}).trees;if(t.length<4||t[0].y<4)continue;if(!best||t.length>best.n)best={x,z,n:t.length,tree:t.sort((p,q)=>Math.hypot(p.x-x,p.z-z)-Math.hypot(q.x-x,q.z-z))[0]};}return best;});
  game.check(!!wood,'there is a wood',JSON.stringify(wood));const t=wood.tree;await stand(t,17,1);await game.shot('0-before');
  let lit=false;for(let i=0;i<8&&!lit;i++){await game.api(t=>window.__TIDELAND.strikeForTest(t.x,t.z),t);lit=(await fire()).memory?.fires.length>0;}game.check(lit,'a bolt sets a dry tree on fire');await game.wait(9000);let r=await fire();game.check(r.flames>0&&r.smoke>0,'flames and smoke are drawn',JSON.stringify([r.flames,r.smoke,r.memory.fires[0]?.heat]));await game.shot('1-burning');
  await game.api(()=>window.__TIDELAND.setHourForTest(23));await game.wait(700);await game.shot('2-night');await game.api(()=>window.__TIDELAND.setHourForTest(13));
  // Saved and opened again in the middle of it.
  await page.keyboard.press('Escape');await game.wait(900);const before=(await fire()).memory;await page.locator('[data-action="save"]:visible').first().click({timeout:4000}).catch(()=>console.log('no save button'));await game.wait(400);await game.menu();await page.locator('.menu-screen [data-action="continue"]').first().click();await game.ready('playing');await game.wait(500);const back=(await fire()).memory;game.check(back.fires.length>=1&&Math.abs(back.fires[0].fuel-before.fires[0].fuel)<.1,'a save keeps the fire',JSON.stringify([before.fires[0].fuel,back.fires[0]?.fuel]));
  await game.api(()=>{const w=window.__TIDELAND.sim().state.progression.weather;w.kind='clear';w.remaining=300;});await stand(t,150,1,3);await game.shot('3-far');await stand(t,20,2.4);
  // Heavy rain.
  const hot=(await fire()).memory.fires[0]?.heat;await game.api(()=>{const w=window.__TIDELAND.sim().state.progression.weather;w.kind='storm';w.remaining=300;});await game.until(()=>window.__TIDELAND.weatherForTest().rain>.6,null,20000);await game.wait(2500);r=await fire();await game.shot('4-rain');game.check(!r.memory.fires.length||r.memory.fires[0].heat<hot,'rain lowers the flames',JSON.stringify([hot,r.memory.fires[0]?.heat]));
  await game.until(()=>window.__TIDELAND.wildfireForTest().memory.fires.length===0,null,40000);r=await fire();game.check(r.memory.scars.length>=1,'and puts them out');await game.api(()=>{const w=window.__TIDELAND.sim().state.progression.weather;w.kind='clear';w.remaining=300;});await game.wait(4000);await game.shot('5-ash');
  await stand(t,7,2.4,.1);await game.shot('6-ash-near');game.check(await game.api(id=>window.__TIDELAND.wildfireForTest().memory.scars.some(s=>s.id===id)&&(window.__TIDELAND.sim().state.nodeChanges[id]===undefined),t.id),'the charred tree keeps its wood');
  await game.finish();
}catch(error){console.error('FAIL',error.message,game.errors.slice(0,3));await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
