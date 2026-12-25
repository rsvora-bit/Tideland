/**
 * Railway of a new island (revision 12): climb aboard, drive with the keys, stop, throw the points, save on the way.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/world/train-qa.mjs [ride|walk|save]
 * `save` leaves the game on the moving train inside a tunnel, and on a platform of the metro, and comes back.
 * `ride` drives once round the island, `walk` goes down to every station and along the tunnels on foot.
 */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',part=process.argv[2]||'ride',g=await openGame({name:`train-qa-${part}-${seed}`,query:'?world=12'}),{page,api}=g,T=()=>api(()=>window.__TIDELAND.trainForTest()),me=()=>api(()=>({...window.__TIDELAND.sim().state.player.position}));
await g.world(seed);if(part!=='save')await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.sim().state.timeOfDay=11;});
if(part==='ride'){
  const start=await T();g.check(start&&start.speed===0&&start.aside[0],'a new island has its train on the passing track',JSON.stringify(start));
  // Up the ladder from the ballast, as a player does it.
  await api(()=>{const a=window.__TIDELAND,p=a.trainPlaceForTest(0,1.95,-.4,-1.85),q=a.trainPlaceForTest(0,0,1,-1.85);a.teleport({x:p.x,y:p.y+.2,z:p.z});a.lookAt({x:q.x,y:q.y+1.2,z:q.z});});await g.wait(500);await g.lock();
  await api(()=>{const a=window.__TIDELAND,q=a.trainPlaceForTest(0,0,1,-1.85);a.lookAt({x:q.x,y:q.y+1.2,z:q.z});});await page.keyboard.down('KeyW');await g.wait(1500);await page.keyboard.up('KeyW');const up=await T();await g.shot('aboard');g.check(up.aboard===0,'the ladder leads into the cab',JSON.stringify({aboard:up.aboard,at:await me()}));
  await api(()=>window.__TIDELAND.trainDo('drive'));await g.wait(200);await g.shot('desk');g.check((await T()).driving,'the player takes the regulator');
  await api(()=>{window.__TIDELAND.sim().state.progression.train.fuel=10;});await page.keyboard.down('KeyW');await g.wait(1900);await page.keyboard.up('KeyW');
  await g.wait(400);await g.shot('moving');const length=await api(()=>window.__TIDELAND.transportForTest().rail.length);let far=0,under=0,top=0,drift=0,lost=0,seconds=0,shots=0;
  while(far<length&&seconds<600&&!lost){const r=await api(()=>window.__TIDELAND.trainRunForTest(6));seconds+=6;far+=r.metres;under+=r.under;top=Math.max(top,r.top);drift=Math.max(drift,r.drift);lost+=r.lost;if(far>length*(.1+shots*.18)&&shots<5){await g.wait(250);await g.shot(`ride-${shots++}`);}}
  const left=(await T()).fuel;console.log(JSON.stringify({far:Math.round(far),length,top:+top.toFixed(1),under:Math.round(under),drift:+drift.toFixed(3),seconds,left:+left.toFixed(2)}));
  g.check(!lost&&far>=length,'one round of the island in the cab',`${Math.round(far)} m in ${seconds} s, top ${(top*3.6).toFixed(0)} km/h, ${(10-left).toFixed(1)} cans`);g.check(under>20,'the way leads through the metro',`${Math.round(under)} s`);g.check(drift<.35,'the driver stays at the desk',`${drift.toFixed(2)} m`);
  // Save on the way: the loaded train stands where it was, with the player aboard.
  await page.keyboard.down('Space');await g.wait(5200);await page.keyboard.up('Space');const stood=await T(),place=await me();g.check(stood.speed===0,'the brake stops the train');
  const again=await api(()=>{const a=window.__TIDELAND;return a.snapshot().progression.train;});g.check(Math.abs(again.at-stood.at)<1e-6&&again.speed===0,'the save holds the place of the train',JSON.stringify(again));
  await api(()=>window.__TIDELAND.trainDo('leave'));let after=place;for(const key of ['KeyA','KeyS','KeyD']){await page.keyboard.down(key);await g.wait(500);await page.keyboard.up(key);const now=await me();if(Math.hypot(now.x-place.x,now.z-place.z)>Math.hypot(after.x-place.x,after.z-place.z))after=now;}g.check(Math.hypot(after.x-place.x,after.z-place.z)>.4,'the player walks about the train');
  // On the open wagon while the train rolls: standing still means staying at the same boards.
  await api(()=>{const a=window.__TIDELAND;a.trainDo('drive');a.sim().state.progression.train.notch=5;});await g.wait(3500);
  const local=()=>api(()=>{const a=window.__TIDELAND,o=a.trainPlaceForTest(1,0,0,0),p=a.sim().state.player.position,x=p.x-o.x,z=p.z-o.z,c=Math.cos(o.yaw),n=Math.sin(o.yaw);return{x:x*c-z*n,y:p.y-o.y,z:x*n+z*c,...a.trainForTest()};});
  await api(()=>{const a=window.__TIDELAND;a.trainDo('leave');a.teleport(a.trainPlaceForTest(1,.4,1.1,.6));});await g.wait(400);const a0=await local();let slide=0;for(let i=0;i<8;i++){await g.wait(200);const b=await local();slide=Math.max(slide,Math.hypot(b.x-a0.x,b.z-a0.z));}const a1=await local();await g.shot('wagon');
  g.check(a0.speed>1&&a1.aboard===1&&slide<.2,'a player on the wagon rides along without sliding',`${slide.toFixed(3)} m at ${(a0.speed*3.6).toFixed(0)} km/h`);
}else if(part==='save'){
  const again=async()=>{await page.keyboard.press('Escape');await g.wait(900);const saved=await api(()=>Object.fromEntries(Object.entries(localStorage)));await g.menu();g.check(Object.keys(saved).some(k=>k.includes('save')),'the world is saved');await page.locator('[data-action="continue"]').click();await g.ready('playing');await g.wait(900);};
  const place=()=>api(()=>{const a=window.__TIDELAND,o=a.trainPlaceForTest(0,0,0,0),p=a.sim().state.player.position,x=p.x-o.x,z=p.z-o.z,c=Math.cos(o.yaw),n=Math.sin(o.yaw);return{car:{x:x*c-z*n,y:p.y-o.y,z:x*n+z*c},...a.trainForTest(),at:{...p}};});
  await api(()=>{const a=window.__TIDELAND;a.sim().state.progression.train.fuel=8;a.teleport(a.trainPlaceForTest(0,.3,1.1,-1));});await g.wait(400);
  await api(()=>{const a=window.__TIDELAND,r=a.transportForTest().rail;a.trainDo('drive');a.sim().state.progression.train.notch=5;const deep=i=>r.bed[i]==='tunnel'&&r.bed[(i+20)%r.bed.length]==='tunnel'&&r.bed[(i+r.bed.length-20)%r.bed.length]==='tunnel';for(let k=0;k<400;k++){a.trainRunForTest(1);if(deep(Math.floor(a.trainForTest().at/4)))break;}});
  const moving=await place();g.check(moving.below>20&&moving.speed>5,'the train runs in a tunnel',`${(moving.speed*3.6).toFixed(0)} km/h`);await api(()=>window.__TIDELAND.trainDo('points1'));const points=(await T()).points;
  await again();const back=await place();await g.shot('back-aboard');
  g.check(back.speed===0&&!back.driving&&back.notch===0,'the loaded train stands and waits for a driver');g.check(back.aboard===0&&back.below>20&&Math.hypot(back.car.x-moving.car.x,back.car.z-moving.car.z)<.8,'the player is still in the cab, in the tunnel',JSON.stringify(back.car));
  g.check(Math.abs(back.fuel-moving.fuel)<.05&&back.points.join()===points.join(),'fuel and points are as they were',`${back.fuel.toFixed(2)} cans, points ${back.points}`);
  const hall=await api(()=>{const a=window.__TIDELAND,r=a.transportForTest().rail,s=r.stops[2],n=r.points.length,i=Math.round(s.at/4),p=r.points[i],q=r.points[(i+1)%n],l=Math.hypot(q.x-p.x,q.z-p.z),at={x:p.x-(q.z-p.z)/l*s.side*4,y:p.y+1.1,z:p.z+(q.x-p.x)/l*s.side*4};a.teleport(at);return at;});await g.wait(700);const stood=await place();g.check(Math.hypot(stood.at.x-hall.x,stood.at.z-hall.z)<.6&&stood.below>20,'the player stands on the platform',JSON.stringify([hall,stood.at,stood.below]));await again();const there=await place();await g.shot('back-hall');
  g.check(Math.hypot(there.at.x-hall.x,there.at.z-hall.z)<.6&&Math.abs(there.at.y-hall.y)<.6&&there.below>20,'the player is back on the platform of the metro',JSON.stringify(there.at));
}else{
  const res=await api(()=>{const a=window.__TIDELAND,plan=a.transportForTest(),r=plan.rail,n=r.points.length,out=[],at=(i,side,along=0)=>{const p=r.points[((i%n)+n)%n],q=r.points[((i+1)%n+n)%n],l=Math.hypot(q.x-p.x,q.z-p.z);return{x:p.x-(q.z-p.z)/l*side+(q.x-p.x)/l*along,y:p.y,z:p.z+(q.x-p.x)/l*side+(q.z-p.z)/l*along};};
    for(const s of r.stops){const i=Math.round(s.at/4);if(!s.entrance){const g=k=>{const p=at(i+k,s.side*(Math.abs(k)<6?2.15:3));return Math.abs(k)>9?{...p,y:a.height(p.x,p.z)}:{...p,y:p.y+1};},t=a.walkPathForTest([-10,-8,-7,-5,-4,-3,-2,-1,0,1,2,3,4,5,7,8,10].map(g));out.push({id:s.id,ok:t.ok,at:t.at,left:t.left});continue;}
      const e=s.entrance,c=Math.cos(e.yaw),m=Math.sin(e.yaw),v=(x,y,z)=>{const X=-s.side*x;return{x:e.x+X*c+z*m,y,z:e.z-X*m+z*c};},rail=r.points[i%n].y,up=p=>({...p,y:p.y+1});
      const down=[v(1.5,e.y,-9.5),v(1.5,e.y,-5.4),v(1.5,e.y-(e.y-rail-1)/4,0),v(1.5,(e.y+rail+1)/2,4.9),v(-1.5,(e.y+rail+1)/2,4.9),v(-1.5,rail+1+(e.y-rail-1)*3/16,-1),v(-1.6,rail+1,-5),v(-3.6,rail+1,-5.1),v(-4.7,rail+1,-6),...[-1,0,1,2,3,4,5].map(k=>up(at(i+k,s.side*(k<0?3.8:3.4),k<0?-2:0)))],t=a.walkPathForTest(down);out.push({id:s.id,way:'down',solids:t.ok?undefined:a.solidsNearForTest(t.at[0],t.at[1]+.9,t.at[2]),ok:t.ok,at:t.at,left:t.left});
      const u=a.walkPathForTest([...down].reverse());out.push({id:s.id,way:'up',want:u.want,ok:u.ok,at:u.at,left:u.left});}
    // Every tunnel along the sleepers, every bridge too.
    const line=[];for(let i=0;i<=n;i+=2)line.push(at(i,0));const w=a.walkPathForTest(line,.3),k=line.length-0;void k;out.push({id:'line',bed:w.ok?undefined:r.bed.slice(w.left*2-3,w.left*2+3),rail:w.ok?undefined:line[w.left],solids:w.ok?undefined:a.solidsNearForTest(w.at[0],w.at[1]+.8,w.at[2]),ok:w.ok,at:w.at,left:w.left,metres:w.metres});return out;});
  for(const r of res)console.log(JSON.stringify(r));g.check(res.every(r=>r.ok),'every platform, staircase and tunnel can be walked',`${res.length} ways`);
}
await g.finish();await g.browser.close();
