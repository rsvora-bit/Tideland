/**
 * Is the railway of a new island closed, and does its fresh water lie on the ground?
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/world/closed-qa.mjs
 * Looks in all directions from the track (walking and from the cab), platforms, stairs, houses and round every portal.
 */
import fs from 'node:fs';import path from 'node:path';
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',g=await openGame({name:`closed-qa-${seed}`,query:process.env.WORLD==='11'?'':'?world=12'}),{api}=g;await g.world(seed);await g.wait(300);
const water=await api(()=>window.__TIDELAND.hangingWaterForTest());console.log('WATER',seed,JSON.stringify(water));
const eyes=await api(()=>{const a=window.__TIDELAND,r=a.transportForTest()?.rail;if(!r)return[];const n=r.points.length,out=[],at=(i,side,up,along=0)=>{const p=r.points[((i%n)+n)%n],q=r.points[(((i+1)%n)+n)%n],l=Math.hypot(q.x-p.x,q.z-p.z),dx=(q.x-p.x)/l,dz=(q.z-p.z)/l;return{x:p.x-dz*side+dx*along,y:p.y+up,z:p.z+dx*side+dz*along};},put=(id,p,below)=>out.push({id,...p,below});
  const bed=i=>r.bed[((i%n)+n)%n];for(let i=0;i<n;i+=3){const below=bed(i)==='tunnel'&&bed(i-1)==='tunnel'&&bed(i+1)==='tunnel';if(!below&&bed(i)==='tunnel')continue;put(`track-${i}`,at(i,i%2?1.7:-1.7,1.55),below);put(`cab-${i}`,at(i,.6,2.9),below);}
  for(const s of r.stops){const i=Math.round(s.at/4);for(let k=-7;k<=7;k+=2)for(const u of [2.4,s.under?5.6:4.3])put(`${s.id}-platform${k}-${u}`,at(i+k,s.side*u,2.65),s.under);if(!s.entrance){for(let k=-9;k<=9;k+=3)for(const u of [7.5,-5]){const p=at(i+k,s.side*u,0);put(`${s.id}-behind${k}-${u}`,{...p,y:Math.max(a.height(p.x,p.z),p.y-.6)+1.65},false);}continue;}
    const e=s.entrance,c=Math.cos(e.yaw),m=Math.sin(e.yaw),low=r.points[i%n].y+1,H=e.y-low,v=(x,y,z)=>{const X=-s.side*x;return{x:e.x+X*c+z*m,y:y+1.65,z:e.z-X*m+z*c};};
    for(const [name,x,y,z] of [['top',1.5,e.y,-5],['down1',1.5,e.y-H/8,-2],['down2',1.5,e.y-H*3/8,2],['turn',1.5,low+H/2,5],['turn2',-1.5,low+H/2,5],['down3',-1.5,low+H*3/8,2],['down4',-1.5,low+H/8,-2],['foot',-1.5,low,-5],['passage',-3.6,low,-5.6]])put(`${s.id}-${name}`,v(x,y,z),true);
    for(let q=0;q<12;q++){const t=q*Math.PI/6,p=v(Math.cos(t)*7.6,0,Math.sin(t)*11);put(`${s.id}-round${q}`,{...p,y:a.height(p.x,p.z)+1.65},false);}put(`${s.id}-door`,v(1.5,e.y,-8),false);}
  for(const [k,m] of r.portals.entries()){const i0=Math.floor(m/4),i=bed(i0)==='tunnel'?i0:i0+1,o=bed(i+1)==='tunnel'?-1:1;for(const [name,along,side] of [['front',14,0],['near',5,1.4],['near2',5,-1.4],['left',7,-6.5],['right',7,6.5],['top',-3,0],['behind',-9,0],['sideL',-3,-8.5],['sideR',-3,8.5],['edgeL',1.5,-10],['edgeR',1.5,10]]){const p=at(i,side,0,along*o),h=a.height(p.x,p.z);put(`portal${k}-${name}`,{...p,y:Math.max(h,name==='top'?p.y+6.6:-9)+1.65},false);}}
  return out;});
const leaks=[];for(let i=0;i<eyes.length;i+=60){const part=await api(list=>window.__TIDELAND.leaksForTest(list),eyes.slice(i,i+60));leaks.push(...part.map(l=>({...l,...eyes[i+l.eye]})));}
leaks.sort((a,b)=>b.back+b.empty*3-a.back-a.empty*3);const groups={};for(const l of leaks){const kind=l.id.replace(/-?\d+(\.\d+)?/g,'#')+(l.below?'':'+');const q=groups[kind]??={count:0,back:0,empty:0};q.count++;q.back=Math.max(q.back,l.back);q.empty=Math.max(q.empty,l.empty);}
console.log('EYES',seed,eyes.length,'open',leaks.length,JSON.stringify(groups));for(const l of leaks.slice(0,Number(process.env.SHOW||14)))console.log(l.id,'back',l.back,l.at?.join(',')??'','empty',l.empty,l.to?.join(',')??'','from',[l.x,l.y,l.z].map(v=>v.toFixed(1)).join(','));
fs.writeFileSync(path.join(g.out,'leaks.json'),JSON.stringify({seed,water,leaks},null,1));
for(const f of fs.readdirSync(g.out))if(f.startsWith("leak-"))fs.rmSync(path.join(g.out,f));
if(process.env.PICTURES){await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.sim().state.timeOfDay=11;});const seen=[];for(const l of leaks){if(seen.length>=Number(process.env.PICTURES))break;const kind=l.id.replace(/\d+/g,'#');if(seen.filter(k=>k===kind).length>1)continue;seen.push(kind);const to=l.back>l.empty?l.at:[l.x+l.to[0]*4,l.y+l.to[1]*4,l.z+l.to[2]*4];const hold=()=>api(({l,to})=>{const a=window.__TIDELAND,c=a.cameraState().world.position;if(Math.hypot(c[0]-l.x,c[1]-l.y,c[2]-l.z)>.02){const s=a.sim().state.player.position;a.teleport({x:l.x,y:s.y+l.y-c[1],z:l.z});}a.lookAt({x:to[0],y:to[1],z:to[2]});},{l,to});
  await api(l=>{const a=window.__TIDELAND;a.setCapturePaused(false);a.teleport({x:l.x,y:l.y-1.6,z:l.z});},l);for(let i=0;i<6;i++){await hold();await g.wait(110);}await api(()=>window.__TIDELAND.setCapturePaused(true));await hold();await g.wait(200);await g.shot(`leak-${String(seen.length).padStart(2,'0')}-${l.id}`);}}
if(!process.env.LOOK){g.check(water.metres<.5,'no fresh water hangs over the ground',`${water.metres} m`);g.check(leaks.every(l=>l.back<.4&&l.empty<.15),'the railway is closed from every side',`${eyes.length} places`);}
await g.finish();await g.browser.close();
