/**
 * Edges of all water from the same cameras: a river bank, a river from above, the lake nearest to the sea at a low and a high sea, and a mouth.
 * TIDELAND_WATER_LOOK is day, night or storm.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/visual/water-edges.mjs [view,...]
 * The sea is moved to its lowest or highest moment at that place.
 */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',only=process.argv[2]?.split(','),g=await openGame({name:`water-edges-${seed}`}),{page,api}=g;
await g.world(seed);await page.addStyleTag({content:'.game-screen,.notifications,.test-badge{visibility:hidden!important}'});
await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');});
const look=process.env.TIDELAND_WATER_LOOK||'day';
await api(look=>{const s=window.__TIDELAND.sim().state;s.timeOfDay=look==='night'?22.5:11;Object.assign(s.progression.weather,look==='storm'?{kind:'storm',blend:1,rain:1,storm:1,mist:.2,remaining:9000}:{kind:'clear',blend:0,rain:0,storm:0,mist:0,remaining:9000});},look);
const views=await api(()=>{const a=window.__TIDELAND,{lakes,streams}=a.freshWaterForTest().plan,H=(x,z)=>a.height(x,z),out=[];
  const river=[...streams].filter(s=>s.at(-1).level<0).sort((p,q)=>q.length-p.length)[0],step=(s,i,d,up,ahead)=>{const p=s[i],q=s[Math.min(s.length-1,i+ahead)],l=Math.hypot(q.x-p.x,q.z-p.z)||1,side=p.half+d,x=p.x-(q.z-p.z)/l*side,z=p.z+(q.x-p.x)/l*side;return{x,z,y:Math.max(H(x,z),p.level)+up,to:[q.x,q.level,q.z]};};
  const mid=Math.floor(river.length*.45);out.push({id:'bank',...step(river,mid,1.5,1.7,Math.ceil(river.length*.06))},{id:'bank-top',...step(river,mid,6,22,Math.ceil(river.length*.09))});
  const low=[...lakes].sort((p,q)=>p.level-q.level)[0],r=low.rx*1.12;for(const id of ['lake-low','lake-high'])out.push({id,x:low.x+r,z:low.z,y:Math.max(H(low.x+r,low.z),low.level)+5,to:[low.x,low.level-1,low.z],tide:id==='lake-low'?-1:1,at:[low.x,low.z]});
  let sea=river.findIndex(p=>p.level<.35);if(sea<1)sea=river.length-1;const back=Math.max(0,sea-Math.ceil(river.length*.09)),p=river[sea];for(const id of ['mouth-low','mouth-high'])out.push({id,...step(river,back,3,5,1),to:[p.x,p.level,p.z],tide:id==='mouth-low'?-1:1,at:[p.x,p.z]});
  out.push({id:'mouth-top',...step(river,sea,14,34,1),to:[p.x,p.level,p.z]});return out;});
for(const v of views){if(only&&!only.includes(v.id))continue;
  await api(v=>{const a=window.__TIDELAND;a.setCapturePaused(false);a.teleport({x:v.x,y:v.y,z:v.z});const lift=a.cameraState().world.position[1]-v.y;a.teleport({x:v.x,y:v.y-lift,z:v.z});a.lookAt({x:v.to[0],y:v.to[1],z:v.to[2]});},v);
  const hold=()=>api(v=>{const a=window.__TIDELAND,c=a.cameraState().world.position;if(Math.abs(c[1]-v.y)>.02||Math.abs(c[0]-v.x)>.02){const s=a.sim().state.player.position;a.teleport({x:v.x,y:s.y+v.y-c[1],z:v.z});}a.lookAt({x:v.to[0],y:v.to[1],z:v.to[2]});},v);
  for(let i=0;i<6;i++){await hold();await g.wait(150);}
  const sea=await api(v=>{const a=window.__TIDELAND,at=v.at??[v.to[0],v.to[2]];let best=null;for(let c=100;c<500;c+=1){const s=a.seaClockForTest(c,...at).sea;if(!best||(v.tide===-1?s<best.sea:s>best.sea))best={sea:s,c};}a.seaClockForTest(best.c-.6,...at);return best.sea;},v);await g.wait(450);
  await api(()=>window.__TIDELAND.setCapturePaused(true));await hold();await g.wait(250);await g.shot(v.id);console.log(v.id,`sea ${sea?.toFixed?.(2)}`);}
await g.finish();await g.browser.close();
