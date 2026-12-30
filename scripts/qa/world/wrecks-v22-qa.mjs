// The large wrecks: pictures from outside and inside, the chest, and a way in and out by swimming.   TIDELAND_QA_URL=… [TIDELAND_QA_WRECK=25] node scripts/qa/world/wrecks-v22-qa.mjs
import {openGame} from '../lib/play.mjs';
const game=await openGame({name:'wrecks-v22'}),{page}=game;
const VIEWS={25:[['above',12,8,-12,0,2,0],['side',11,2.6,4,0,2,4],['gap',5.2,1.6,-.4,-2,1.6,3],['hold',0,2.2,1.2,0,1.4,-8],['chest',.5,1.7,-5.6,1.4,.7,-7.9],['up',0,1.6,-7.4,0,6,-7.8],['bow',1.2,2,.8,2.4,1.6,8],['bridge',4.6,5.2,-6.8,0,5,-7]],
26:[['above',10,6,12,0,1.5,0],['side',7,2,1.6,0,1.6,0],['cabin',0,1.8,-5.2,0,1.6,6],['chest',.3,1.7,-1.4,-.6,.8,-3.4],['cockpit',0,1.7,2,0,1.5,7],['tail',-6,1.6,-7,-1.9,1.2,-10]],
27:[['above',-9,8,12,2,2,0],['side',11,2,-2,4,1.5,-6],['deck',-2,5,-1,3,3,-8],['tank',1.4,3.4,4,1.2,1.4,8],['inside',1.6,1.9,4.6,-3,2,8],['chest',-.2,2.2,-5.2,-2.4,1.7,-7.4],['open',4.6,1.2,-5.4,8,1.4,-11]]};
const to=(kind,v)=>game.api(([kind,v])=>{const a=window.__TIDELAND,s=a.placesForTest().find(p=>p.kind===kind),c=Math.cos(s.yaw),n=Math.sin(s.yaw),w=(x,y,z)=>({x:s.x+x*c+z*n,y:s.y+y,z:s.z-x*n+z*c});const p=w(v[0],v[1],v[2]);p.y-=1.6;a.teleport(p);a.lookAt(w(v[3],v[4],v[5]));return s;},[kind,v]);
try{
  await game.world();await game.api(()=>{const a=window.__TIDELAND;a.dev('god');a.setHourForTest(12);const w=a.sim().state.progression.weather;w.kind='clear';w.remaining=1800;const s=a.sim();s.addItem('divingMask',1);s.addItem('divingTank',1);});
  const places=await game.api(()=>window.__TIDELAND.placesForTest().filter(p=>p.kind>=25));game.check(places.length===3,'three wrecks',JSON.stringify(places.map(p=>[p.kind,Math.round(p.y*10)/10])));
  for(const kind of (process.env.TIDELAND_QA_WRECK?.split(',').map(Number)??[25,26,27])){let first=true;for(const [n,...v] of VIEWS[kind]){await to(kind,v);await game.wait(first?1400:80);await to(kind,v);await game.wait(260);await game.shot(`${kind}-${n}`);first=false;}
    const chest=await game.api(k=>{const a=window.__TIDELAND;return a.containersForTest().spots.find(c=>c.id===`wreck-${k}-chest`)??null;},kind);game.check(!!chest,`chest of wreck ${kind}`);}
  await game.finish();
}catch(error){console.error('FAIL',error.message,game.errors.slice(0,3));await game.shot('failure').catch(()=>{});process.exitCode=1;}finally{await game.browser.close();}
