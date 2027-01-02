/** A fast ride through the deep metro in real time: no part of the tunnel may be missing, and building it ahead may not stop the picture.
 *   TIDELAND_QA_ANGLE=d3d11 TIDELAND_QA_URL=<QA build> [SECONDS_=45] node scripts/qa/world/deep-ride-v22-qa.mjs */
import {openGame} from '../lib/play.mjs';
const long=Number(process.env.SECONDS_??45),g=await openGame({name:'deep-ride-v22'}),{api}=g;
try{
  await g.world(process.env.TIDELAND_QA_SEED??'731942');await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');});
  const id=await api(()=>{const a=window.__TIDELAND,t=a.sim().state.progression.deepTrain,mine=t.rakes.find(r=>r.cars[0].kind==='metro')??t.rakes[0],l=a.deepMetroForTest().line,p=l.points[Math.round(mine.at/4)%l.points.length];t.rakes=[mine];for(const c of mine.cars)if('fuel' in c)c.fuel=10;a.teleport({x:p.x,y:p.y+2,z:p.z});return mine.cars[0].id;});
  await g.wait(2500);await api(id=>{const a=window.__TIDELAND;a.trainDo('refit');a.teleport(a.trainPlaceForTest(id,.4,1.1,1.2));},id);await g.wait(800);await api(id=>window.__TIDELAND.trainDo('drive',id),id);await g.wait(500);await g.lock();
  g.check(await api(id=>window.__TIDELAND.trainForTest().engine===id,id),'the player drives a train of the deep metro');
  for(let k=0;k<3;k++){await g.page.keyboard.press('KeyW',{delay:60});await g.wait(200);}await g.wait(9000);
  const out=await api(seconds=>new Promise(done=>{const a=window.__TIDELAND,at=()=>({...a.sim().state.player.position}),first=a.deepMetroForTest().report,frames=[],speeds=[];let last=performance.now(),spot=at(),way=0,hole=0,next=last+500;const end=last+seconds*1000;
    const step=now=>{frames.push(now-last);last=now;const p=at();way+=Math.hypot(p.x-spot.x,p.z-spot.z);spot=p;if(now>next){next=now+500;const d=a.deepMetroForTest();if(!d.inside)hole++;speeds.push(a.trainForTest().rakes.find(r=>r.cars.length)?.speed??0);}if(now<end)requestAnimationFrame(step);else{const s=[...frames].sort((x,y)=>x-y),q=f=>+s[Math.floor((s.length-1)*f)].toFixed(1),last=a.deepMetroForTest().report;done({metres:Math.round(way),top:+(Math.max(...speeds)*3.6).toFixed(0),outside:hole,fps:+(1000*frames.length/frames.reduce((x,y)=>x+y,0)).toFixed(1),median:q(.5),p95:q(.95),p99:q(.99),worst:s.slice(-5).map(v=>+v.toFixed(1)),rushed:last.rushed,rushedBefore:first.rushed,built:last.built,parts:last.parts});}};requestAnimationFrame(step);}),long);
  console.log('RIDE',JSON.stringify(out));await g.shot('ride');
  g.check(out.metres>long*8,'the train runs fast',`${out.metres} m in ${long} s, top ${out.top} km/h`);g.check(out.outside===0,'the driver never leaves the tunnel');g.check(out.rushed.count===out.rushedBefore.count,'every part was ready in time',JSON.stringify(out.rushed));
  await g.finish({ride:out});
}catch(error){console.error('FAIL',error.message);await g.shot('failure').catch(()=>{});process.exitCode=1;}finally{await g.browser.close();}
