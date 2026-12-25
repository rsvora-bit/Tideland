/**
 * Roads, bridges, railway and metro of a new island (revision 12) from fixed cameras.
 *   TIDELAND_QA_URL=<QA build or dev server> TIDELAND_QA_SEED=731942 node scripts/qa/visual/transport.mjs [view,...]
 */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',only=process.argv[2]?.split(','),g=await openGame({name:`transport-${seed}`,query:'?world=12'}),{page,api}=g;
await g.world(seed);await page.addStyleTag({content:'.game-screen,.notifications,.test-badge{visibility:hidden!important}'});
await api(look=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');const s=a.sim().state;s.timeOfDay=look==='night'?22.5:11;Object.assign(s.progression.weather,look==='rain'?{kind:'rain',blend:1,rain:1,storm:0,mist:.1,remaining:9000}:{kind:'clear',blend:0,rain:0,storm:0,mist:0,remaining:9000});},process.env.TIDELAND_LOOK||'day');
const views=await api(()=>{const a=window.__TIDELAND,plan=a.transportForTest(),out=[],H=(x,z)=>a.height(x,z);if(!plan)return out;
  const see=(id,points,i,ahead,side,up,low=false)=>{const n=points.length,p=points[i],q=points[Math.max(0,Math.min(n-1,i+ahead))],l=Math.hypot(q.x-p.x,q.z-p.z)||1,x=p.x-(q.z-p.z)/l*side,z=p.z+(q.x-p.x)/l*side;out.push({id,x,z,y:(low?p.y:Math.max(H(x,z),p.y))+up,to:[q.x,q.y+.4,q.z]});};
  const long=kind=>plan.roads.filter(r=>r.kind===kind).sort((p,q)=>q.points.length-p.points.length)[0],main=long('main').points,side=long('side')?.points;
  see('main',main,Math.floor(main.length*.45),14,.8,1.7);see('main-top',main,Math.floor(main.length*.4),22,16,20);if(side)see('side',side,Math.floor(side.length*.5),12,.6,1.7);
  const j=[...plan.junctions].sort((p,q)=>q.roads-p.roads)[0];if(j)out.push({id:'junction',x:j.x+16,z:j.z+16,y:Math.max(H(j.x+16,j.z+16),j.y)+11,to:[j.x,j.y,j.z]});
  const wet=plan.roads.find(r=>r.bridges.length);if(wet){const b=wet.bridges[0],m=Math.round((b.from+b.to)/2);see('bridge',wet.points,Math.max(0,b.from-7),12,5,3.2);see('bridge-side',wet.points,m,1,17,3);out.at(-1).to=[wet.points[m].x,wet.points[m].y-.5,wet.points[m].z];}
  const samples=a.transportWorksForTest().samples,close=(id,p,d,up,turn=.6)=>{if(p){const x=p.x+Math.sin(turn)*d,z=p.z+Math.cos(turn)*d;out.push({id,x,z,y:Math.max(H(x,z)+1,H(p.x,p.z)+up),to:[p.x,H(p.x,p.z)+up*.35,p.z]});}};
  for(let i=0;i<3;i++){close(`wreck-${i}`,samples.wrecks?.[i],5.2,2.1,.6+i*2);close(`litter-${i}`,samples.litter?.[i],3.6,1.8,1+i);}close('heap',samples.heaps?.[0],4,1.9);close('guard',samples.guards?.[1],7,2.2);close('culvert',samples.culverts?.[0],6,1.5);
  for(const i of [0,3]){const s=samples.signs?.[i],j=plan.junctions.reduce((m,j)=>s&&Math.hypot(j.x-s.x,j.z-s.z)<Math.hypot(m.x-s.x,m.z-s.z)?j:m);if(s){const l=Math.hypot(j.x-s.x,j.z-s.z);out.push({id:`sign-${i}`,x:s.x+(j.x-s.x)/l*3.4,z:s.z+(j.z-s.z)/l*3.4,y:s.y+.3,to:[s.x,s.y+.65,s.z]});}}
  const r=plan.rail;if(r){const at=(m)=>((Math.floor(m/4)%r.points.length)+r.points.length)%r.points.length,ring=(id,i,ahead,side,up)=>{const pts=Array.from({length:40},(_,k)=>r.points[(i+k)%r.points.length]);see(id,pts,0,ahead,side,up,r.bed[i%r.bed.length]==='tunnel');};
    const ground=r.bed.findIndex((_,i)=>[0,8,16,24].every(k=>r.bed[(i+k)%r.bed.length]==='ground'));ring('rail',ground,12,3,2.2);ring('rail-top',ground,20,18,16);
    if(r.crossings[0])ring('crossing',at(r.crossings[0].at-22),6,7,3.5);const via=r.bed.findIndex((b,i)=>b==='bridge'&&r.bed[(i+6)%r.bed.length]==='bridge');if(via>=0)ring('viaduct',via,8,20,4);
    for(const [k,p] of r.portals.slice(0,2).entries()){const i=at(p),out1=r.bed[i]==='tunnel'?1:-1,q=r.points[(i+out1*9+r.points.length)%r.points.length],m=r.points[i];out.push({id:`portal-${k}`,x:q.x,z:q.z,y:q.y+2.6,to:[m.x,m.y+2,m.z]});}
    for(const s of r.stops){const i=at(s.at),n=r.points.length,p=r.points[i],q=r.points[(i+1)%n],l=Math.hypot(q.x-p.x,q.z-p.z),dx=(q.x-p.x)/l,dz=(q.z-p.z)/l,on=(along,side,up,k=0)=>{const b=r.points[(i+k+n)%n];return[b.x+dx*along-dz*s.side*side,b.y+up,b.z+dz*along+dx*s.side*side];},put=(id,a,b)=>out.push({id,x:a[0],y:a[1],z:a[2],to:b});
      if(s.lot){const L=s.lot,v=(x,y,z)=>{const c=Math.cos(L.yaw),m=Math.sin(L.yaw);return[L.x+x*c+z*m,L.y+y,L.z-x*m+z*c];};put(`${s.id}-lot`,v(6,4.5,17),v(-2,1,-6));put(`${s.id}-lot2`,v(-10,1.7,3),v(6,1.2,-8));}
      if(s.terminal){put('shed',on(-16,-4.5,3.4,2),on(-20,6,2));put('shed-in',on(-13,3.2,2.65),on(-21,8,2));put('shed-road',on(-2,14,3),on(-18,6,1.6));}
      if(s.under)put(`${s.id}-double`,on(0,2.2,2.7,-4),on(16,-3.6,1.4,-4));
      if(!s.under){put(s.id,on(-14,13,4.4),on(4,2,1));put(`${s.id}-deck`,on(-24,3,2.7),on(10,3.4,2));continue;}
      put(`${s.id}-hall`,on(-14,4,2.65),on(20,1,1.4));put(`${s.id}-door`,on(-9,-1.4,2.2),on(-5,6,2));put(`${s.id}-track`,on(6,-1.1,1.5,-8),on(16,1,1.9,-8));put(`${s.id}-floor`,on(1,3.2,2.5,4),on(-11,4.6,1,4));put(`${s.id}-ways`,on(0,2.4,2.7),on(0,6.4,2.8));put(`${s.id}-mouth`,on(0,2.6,2.6,5),on(20,-.6,1.4,7));
      const e=s.entrance,v=(x,y,z)=>{const c=Math.cos(e.yaw),m=Math.sin(e.yaw),X=-s.side*x;return[e.x+X*c+z*m,y,e.z-X*m+z*c];};put(`${s.id}-house`,v(7,e.y+2.6,-15),v(0,e.y+1.4,-3));put(`${s.id}-down`,v(1.5,e.y+1.7,-5.6),v(1.5,e.y-2.4,3));put(`${s.id}-stairs`,v(-1.5,p.y+2.7,-5.3),v(-1.5,p.y+4.6,2));}
    const twin=r.sidings.find(s=>s.stop<0);if(twin){ring('twin',at(twin.from+20),12,3.5,2.6);ring('twin-top',at(twin.from),18,14,12);}const wide=r.sidings.find(s=>r.stops[s.stop]?.under);if(wide){ring('widening',at(wide.from+4),8,.3,1.8);ring('wide',at(wide.from+30),6,-wide.side*0+.3,1.8);}
    const mid=r.bed.findIndex((_,i)=>[0,6,12,18].every(k=>r.bed[(i+k)%r.bed.length]==='tunnel')&&r.stops.every(s=>Math.abs(s.at/4-i-9)>22));if(mid>=0)ring('tunnel',mid,8,.4,1.7);const tube=a.underForTest?.().lamps.filter(l=>l.kind==='tube'&&l.under).map(l=>({l,i:r.points.reduce((b,p,i)=>Math.hypot(p.x-l.x,p.z-l.z)<Math.hypot(r.points[b].x-l.x,r.points[b].z-l.z)?i:b,0)})).find(({i})=>r.stops.every(s=>Math.abs(s.at/4-i)>18));if(tube)ring('tube',(tube.i-4+r.points.length)%r.points.length,5,-.8,1.7);const red=a.underForTest?.().lamps.filter(l=>l.kind==='emergency').map(l=>r.points.reduce((b,p,i)=>Math.hypot(p.x-l.x,p.z-l.z)<Math.hypot(r.points[b].x-l.x,r.points[b].z-l.z)?i:b,0))[0];if(red!==undefined)ring('emergency',(red-3+r.points.length)%r.points.length,4,-.8,1.7);
  }
  return out;});
const works=await api(()=>window.__TIDELAND.transportWorksForTest());console.log(JSON.stringify({...works,samples:undefined}));
for(const v of views){if(only&&!only.includes(v.id))continue;
  const hold=()=>api(v=>{const a=window.__TIDELAND,c=a.cameraState().world.position;if(Math.hypot(c[0]-v.x,c[1]-v.y,c[2]-v.z)>.02){const s=a.sim().state.player.position;a.teleport({x:v.x,y:s.y+v.y-c[1],z:v.z});}a.lookAt({x:v.to[0],y:v.to[1],z:v.to[2]});},v);
  await api(v=>{const a=window.__TIDELAND;a.setCapturePaused(false);a.teleport({x:v.x,y:v.y-1.6,z:v.z});},v);for(let i=0;i<8;i++){await hold();await g.wait(130);}
  await api(()=>window.__TIDELAND.setCapturePaused(true));await hold();await g.wait(250);await g.shot(v.id);console.log(v.id,[v.x,v.y,v.z].map(n=>n.toFixed(0)).join(' '));}
await g.finish();await g.browser.close();
