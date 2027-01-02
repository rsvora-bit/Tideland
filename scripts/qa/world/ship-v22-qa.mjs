// The freighter in a normal new world: it comes, lies at anchor, is boarded from the water, robbed, saved on and leaves.   TIDELAND_QA_URL=… node scripts/qa/world/ship-v22-qa.mjs
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'ship-v22'}),{page}=game;
const ship=()=>game.api(()=>window.__TIDELAND.shipForTest()?.report()??null),snap=()=>game.api(()=>window.__TIDELAND.snapshot()),clock=o=>game.api(o=>window.__TIDELAND.shipTimeForTest(o),o);
const stage=async name=>{await game.until(n=>{const r=window.__TIDELAND.shipForTest().report();return r.event.stage===n&&(n!=='anchored'||r.solid);},name,20000);await game.wait(700);};
const at=(b,x,z)=>({x:b.x+x*Math.cos(b.yaw)+z*Math.sin(b.yaw),z:b.z-x*Math.sin(b.yaw)+z*Math.cos(b.yaw)});
const view=async(b,from,to,name,wait=900)=>{await game.api(([p,l])=>{const a=window.__TIDELAND;a.teleport(p);a.lookAt(l);},[{...at(b,from[0],from[2]),y:from[1]},{...at(b,to[0],to[2]),y:to[1]}]);await game.wait(wait);if(name)await game.shot(name);};
const cost=()=>game.api(()=>{const m=window.__TIDELAND.stats();return{calls:m.drawCalls??m.calls,tris:m.triangles};});
try{
  // A testing session is never saved, so the first part runs as a common game; the guards fall before they can end it.
  await game.world();await game.api(()=>window.__TIDELAND.setHourForTest(11));await game.wait(800);
  let s=await ship();game.check(!!s,'a new world has a berth');const b=s.berth;console.log('BERTH',JSON.stringify(b));game.check(s.way===null&&!s.solid,'no ship lies there before it is due');
  await game.api(()=>window.__TIDELAND.shipForTest().call());await game.wait(5000);s=await ship();game.check(s.event.stage==='coming'&&s.model,'the ship is on its way and its model is drawn',JSON.stringify(s.event));
  await clock(100);await view(b,[-60,7,-10],[0,5,-40],'01-coming',130);const w0=(await ship()).way;await game.wait(1500);s=await ship();game.check(s.way>w0,'it moves',`${w0.toFixed(1)} -> ${s.way.toFixed(1)}`);
  await clock(119);await stage('anchored');s=await ship();game.check(s.event.stage==='anchored'&&s.solid,'it lies at anchor and its decks are solid');game.check((await snap()).progression.stations.filter(x=>x.id.startsWith('event-cargo-')).length===7,'seven crates lie on board');game.check(s.crew.length===8,'eight guards are on watch',String(s.crew.length));
  await view(b,[40,9,44],[0,5,-6],'02-anchored',130);console.log('COST side',JSON.stringify(await cost()));
  await game.api(()=>{for(const a of window.__TIDELAND.shipForTest().crew)a.takeDamage({amount:9999,type:'melee',sourceId:'qa'});});
  // The chest on the bridge.
  await view(b,[3.2,10.05,-34.9],[3.2,10.6,-36.4]);await game.wait(300);await game.shot('08-safe');await page.keyboard.press('KeyE');await game.wait(500);s=await ship();game.check(s.event.lock>170,'the clock of the safe runs',String(s.event.lock));
  // A real save on the deck and a real load.
  const before=await snap();await game.menu();await page.locator('.menu-screen [data-action="continue"]').first().click();await game.ready('playing');await game.lock();await game.wait(1500);
  {s=await ship();const now=await snap();game.check(s.event.stage==='anchored'&&s.solid&&Math.abs(now.player.position.y-before.player.position.y)<.3,'a saved game goes on aboard',JSON.stringify([before.player.position,now.player.position]));game.check(now.progression.stations.filter(x=>x.id.startsWith('event-cargo-')).length===7,'the crates are still there');}
  await game.api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');});
  // Out of the water up the gangway, on foot.
  await game.api(([p,l])=>{const a=window.__TIDELAND;a.teleport(p);a.lookAt(l);},[{...at(b,-8.06,-18.5),y:-.6},{...at(b,-8.06,-5),y:3}]);await game.wait(500);await game.shot('03-gangway');await page.keyboard.down('KeyW');let top=-9;for(let i=0;i<45&&top<4.2;i++){await game.wait(200);top=(await snap()).player.position.y;}await page.keyboard.up('KeyW');game.check(top>4.2,'a swimmer walks up the gangway to the deck',top.toFixed(2));await game.shot('04-deck');
  await view(b,[5.8,4.45,-1],[5.4,6.4,-40],'05-aisle');await view(b,[0,10.05,-35.6],[0,11.4,-20],'06-bridge');console.log('COST bridge',JSON.stringify(await cost()));await view(b,[0,6.85,42],[0,8.5,0],'07-bow');console.log('COST bow',JSON.stringify(await cost()));
  s=await ship();const p=s.crew.filter(a=>a.state!=='dead');const moved=await game.api(()=>window.__TIDELAND.wildlifeForTest().filter(a=>/-ship\d+-/.test(a.id)).length);game.check(moved===8&&p.every(a=>a.y>4),'the guards stay on their decks',JSON.stringify(p.map(a=>+a.y.toFixed(1))));
  await clock({lock:1});await game.wait(1800);game.check((await snap()).progression.stations.some(x=>x.id==='event-cargo-1-safe'),'the safe opens');await view(b,[3.2,10.05,-34.3],[3.2,10.1,-35.5],'09-open');
  // It leaves with the player aboard.
  await clock(1499);await stage('leaving');s=await ship();const me=(await snap()).player.position;const harbor=await game.api(()=>!!window.__TIDELAND.harborForTest());/* at a Harbor the crew puts him on the pier, elsewhere into the water */game.check(s.event.stage==='leaving'&&!s.solid&&(harbor?me.y>2.5&&me.y<3:me.y<1),`it weighs anchor and puts the player ${harbor?'on the pier':'into the water'}`,JSON.stringify([s.event,me]));game.check(!(await snap()).progression.stations.some(x=>x.id.startsWith('event-cargo-')),'its crates leave with it');const left=await game.api(()=>window.__TIDELAND.wildlifeForTest().filter(a=>/-ship\d+-/.test(a.id)).length);game.check(s.crew.length===0&&left===0,'and so do its guards',String(left));await clock(45);await game.wait(900);await view(b,[-60,8,20],[0,5,150],'10-leaving',130);
  await clock(109);await stage('wait');s=await ship();game.check(s.event.stage==='wait'&&s.way===null&&!s.shown,'then the sea is empty and the next call is planned',JSON.stringify(s.event));
  await game.api(()=>{const a=window.__TIDELAND;a.setHourForTest(22.5);a.shipForTest().call();});await clock(119);await game.wait(200);await stage('anchored');await view(b,[34,8,34],[0,6,-10],'11-night',130);await view(b,[-5.8,4.45,2],[-5.4,6,-30],'12-night-deck');
  await game.finish({berth:b});
}catch(error){console.error('FAIL',error.message,game.errors.slice(0,4));await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
