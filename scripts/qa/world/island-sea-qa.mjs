/** The sea of the Development Island in the running game: beach with all craft, gear, tank refill, laboratory, quick travel, marks, map, bicycle route with its bridge.
 * TIDELAND_QA_URL=<QA build> node scripts/qa/world/island-sea-qa.mjs [sea|road] */
import {openGame} from '../lib/play.mjs';
const part=process.argv[2]??'sea',g=await openGame({name:`island-sea-${part}`}),{api,page}=g;await g.island();
const wait=ms=>g.wait(ms),press=async k=>{await page.keyboard.press(k);await wait(400);},me=()=>api(()=>({...window.__TIDELAND.sim().state.player.position,health:window.__TIDELAND.sim().state.player.stats.health})),zone=async(id,ms=1800)=>{await api(id=>window.__TIDELAND.developmentTeleport(id),id);await wait(ms);};
const height=(x,z)=>api(([x,z])=>window.__TIDELAND.height(x,z),[x,z]),stand=(p,at)=>api(([p,at])=>window.__TIDELAND.standAtForTest(p,at),[p,at]);
await api(()=>{window.__TIDELAND.sim().state.timeOfDay=11;});
if(part==='road'){
  await zone('road');await g.shot('r1-zone');const bikes=await api(()=>window.__TIDELAND.bikeForTest().report());g.check(bikes.length===3,'three bicycles',JSON.stringify(bikes.map(b=>[b.x,b.z])));
  const b=bikes[0],x=b.x+Math.cos(b.yaw)*1.4,z=b.z-Math.sin(b.yaw)*1.4;await stand({x,y:await height(x,z)+.1,z},{x:b.x,y:b.y+.7,z:b.z});await wait(500);await press('Digit6');await press('KeyE');g.check(await api(()=>!!window.__TIDELAND.bikeForTest().rider),'gets on the bicycle');
  await page.keyboard.down('KeyW');await wait(2500);await g.shot('r2-ride');await page.keyboard.up('KeyW');
  const roads=await api(()=>window.__TIDELAND.roadsForTest()),list=roads.flatMap(r=>r.bridges.map(q=>({r,q}))).sort((a,b)=>(b.q.to-b.q.from)-(a.q.to-a.q.from));g.check(list.length>0,'the island has a road bridge',String(list.length));
  const {r,q}=list[0],from=Math.max(0,q.from-5),pts=r.points.slice(from,Math.min(r.points.length,q.to+6));
  await api(([s,n])=>{const u=window.__TIDELAND.bikeForTest().rider;Object.assign(u.bike,{x:s.x,y:s.y+.1,z:s.z,yaw:Math.atan2(-(n.x-s.x),-(n.z-s.z))});Object.assign(u.motion,{speed:0,vy:0,air:false,pitch:0,lean:0});},[pts[0],pts[1]]);await wait(500);await page.keyboard.down('KeyW');
  const ride=api(async pts=>{const s=window.__TIDELAND.bikeForTest(),log={i:1,low:9,high:-9,fall:''},t0=performance.now();while(log.i<pts.length&&performance.now()-t0<45000){await new Promise(r=>setTimeout(r,30));const u=s.rider;if(!u){log.fall='off';break;}const p=pts[log.i],b=u.bike;if(Math.hypot(p.x-b.x,p.z-b.z)<2.2){log.i++;continue;}b.yaw=Math.atan2(-(p.x-b.x),-(p.z-b.z));const a=pts[log.i-1],l=Math.hypot(p.x-a.x,p.z-a.z)||1,t=Math.max(0,Math.min(1,((b.x-a.x)*(p.x-a.x)+(b.z-a.z)*(p.z-a.z))/l/l)),d=b.y-(a.y+(p.y-a.y)*t);log.low=Math.min(log.low,d);log.high=Math.max(log.high,d);}return log;},pts);
  await wait(3500);await g.shot('r3-bridge');const log=await ride;await page.keyboard.up('KeyW');g.check(!log.fall&&log.i===pts.length&&log.low>-.6,'rides over the bridge without falling through',JSON.stringify({...log,points:pts.length}));
}else{
  await zone('sea',3000);await g.shot('s1-beach');const at=await me();g.check(at.y>0,'the beach is dry',JSON.stringify(at));
  const craft=await api(()=>window.__TIDELAND.craftForTest().report());g.check(craft.length===4&&new Set(craft.map(c=>c.kind)).size===4,'one of every craft',JSON.stringify(craft.map(c=>[c.kind,Math.round(c.x),Math.round(c.z),c.fuel])));
  for(const c of craft){const x=c.x+9,z=c.z+5;await stand({x,y:Math.max(.2,await height(x,z))+.1,z},{x:c.x,y:.6,z:c.z});await wait(500);await g.shot(`s2-${c.kind}`);const bed=await height(c.x,c.z);g.check(bed<-.6,`${c.kind} floats free of the bed`,String(bed));}
  // From the shore to the helm by the usual key.
  const boat=craft.find(c=>c.kind==='motorBoat');await stand({x:boat.x+Math.cos(boat.yaw)*1.6,y:.3,z:boat.z-Math.sin(boat.yaw)*1.6},{x:boat.x,y:.8,z:boat.z});
  // Laboratory: arrival on a dry floor.
  await zone('lab',3500);const lab=(await api(()=>window.__TIDELAND.labsForTest().map(l=>({x:l.x,z:l.z,floor:l.floor,yaw:l.yaw,rooms:l.rooms.map(r=>({kind:r.kind,level:r.level,doors:r.doors.length})),bed:l.bed,loot:l.loot.length}))))[0];let p=await me();
  g.check(!!lab&&lab.rooms.length>=6&&lab.loot>0,'a complete small laboratory',JSON.stringify(lab));g.check(Math.abs(p.y-lab.floor)<.6&&p.health>=at.health-1,'stands on its dry floor',JSON.stringify(p));await g.shot('s3-pool');const sea=await api(()=>{const s=window.__TIDELAND.sim().state.player;return{p:s.position,air:s.stats.oxygen??s.stats.air??null};});g.check(await api(()=>!document.querySelector('.drowning:not([hidden])')),'no drowning',JSON.stringify(sea));
  await zone('sea',1500);g.check((await me()).y>0,'the zone of the beach leads back');
  // Flight: J there and back, N marks.
  await api(()=>window.__TIDELAND.dev('fly'));await stand({x:lab.x+34,y:lab.floor+16,z:lab.z+30},{x:lab.x,y:lab.floor,z:lab.z});await wait(2500);await g.shot('s4-flight-under');const before=await me();await press('KeyJ');await wait(900);p=await me();g.check(Math.abs(p.y-lab.floor)<1,'J leads into the laboratory',JSON.stringify(p));await g.shot('s5-inside');await press('KeyJ');await wait(500);p=await me();g.check(Math.hypot(p.x-before.x,p.y-before.y,p.z-before.z)<1.5,'J leads back to the flight',JSON.stringify([before,p]));
  await press('KeyN');await stand({x:lab.x+22,y:lab.floor+11,z:lab.z+22},{x:lab.x,y:lab.floor+1,z:lab.z});await wait(1500);await g.shot('s6-marks');
  await stand({x:lab.x+60,y:46,z:lab.z+60},{x:lab.x,y:-6,z:lab.z});await wait(1500);await g.shot('s7-above');await press('KeyN');await api(()=>window.__TIDELAND.dev('fly'));await wait(1500);
  // Map: what it draws is where things really are.
  await zone('sea',1200);await press('KeyM');await wait(1200);await g.shot('s8-map');const map=await api(()=>window.__TIDELAND.mapForTest?.()??null);console.log('MAP',JSON.stringify(map)?.slice(0,300));await press('KeyM');
}
await g.finish();await g.browser.close();
