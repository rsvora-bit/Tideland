import * as THREE from 'three';
import {RAIL_STEP,RAIL_TOP,SIDING_GAP,sidingAt,type RailLine,type RailStop} from '../../world/transport';
import {PORTAL_DEPTH,TUNNEL,portalsOf} from '../../world/underground';
import type {RoadSide} from './roadWorks';
import type {DripSpot,UnderLamp} from './undergroundAir';
import {Kit,beside,frame,stations,within,type Station} from './kit';

export const PLATFORM={near:1.62,far:6.4,height:1,points:8};
const HALL_TOP=5.3,LAMP_EVERY=6;
export interface RailBoard{stop:RailStop;m:THREE.Matrix4;width:number;metro:boolean}
export interface RailWorks{boards:RailBoard[];lamps:UnderLamp[];/** Where water comes through the ceiling. */drips:DripSpot[];/** Boards with the next stations; `m` faces the reader. */ways:{stop:RailStop;m:THREE.Matrix4;/** Direction of the line to the left of the reader. */left:1|-1}[];/** Places for chests and cases below. */loot:{id:string;x:number;y:number;z:number;yaw:number}[];levers:{m:THREE.Matrix4;at:'from'|'to';siding:number}[];signals:{at:number;m:THREE.Matrix4}[];barriers:{at:number;m:THREE.Matrix4;length:number}[]}
type Tint=readonly [number,number,number];
const CONCRETE:Tint=[.62,.61,.58],PALE:Tint=[.85,.84,.79],RUSTY:Tint=[.36,.38,.40],TILE:Tint=[.62,.61,.52],BLUE:Tint=[.075,.15,.19];

export function buildRailWorks(open:Kit,under:Kit,line:RailLine,land:RoadSide):RailWorks{
  const out:RailWorks={boards:[],lamps:[],drips:[],ways:[],loot:[],levers:[],signals:[],barriers:[]},way=stations(line.points,true),n=way.length,at=(i:number)=>way[(i%n+n)%n]!,index=(m:number)=>Math.round(m/RAIL_STEP);
  const halls=line.stops.filter(s=>s.under).map(s=>({stop:s,i:index(s.at)})),hallAt=(i:number)=>halls.find(h=>Math.abs(((i-h.i+n*1.5)%n)-n/2)<=PLATFORM.points);
  // ── The lamps come first: the walls below are painted with their light.
  for(let i=0;i<n;i++){if(line.bed[i]!=='tunnel')continue;const hall=hallAt(i);if(hall?(i-hall.i+n)%2===0:i%LAMP_EVERY===0&&(i*7919)%11<8){const s=at(i),p=beside(s,hall?hall.stop.side*2.2:TUNNEL.half-.45,hall?HALL_TOP-.35:3.55);/* A station keeps most of its tubes; in the tunnels long stretches stay dark. */const roll=(i*7919+13)%23,odd=((i-(hall?.i??0)+n*2)>>1)%5,kind=hall?(odd===3?'dead':'tube'):roll<7?'tube':roll<11?'emergency':'dead',flick=hall?(odd===1?.13+.07*(i%7):0):kind==='tube'&&roll<3?.21+.09*roll:0;out.lamps.push({x:p.x,y:p.y,z:p.z,under:true,kind,flick});}}
  for(const h of halls){const e=h.stop.entrance!;out.lamps.push({x:e.x,y:e.y+2.75,z:e.z,under:true,kind:'tube',flick:0},{x:e.x,y:(e.y+line.points[((h.i%n)+n)%n]!.y)/2+1.6,z:e.z,under:true,kind:'tube',flick:0});}
  const cells=new Map<string,typeof out.lamps>();for(const l of out.lamps)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const key=`${Math.floor(l.x/16)+i},${Math.floor(l.z/16)+j}`,list=cells.get(key);if(list)list.push(l);else cells.set(key,[l]);}
  const mouths=line.portals.map(m=>at(index(m)).p);
  const doors=halls.map(h=>{const e=h.stop.entrance!,v=new THREE.Vector3(-h.stop.side*1.5,0,-6.2).applyMatrix4(frame(e.x,e.y+1.3,e.z,e.yaw));return v;});
  under.light=(p,normal,slot)=>{
    // A lamp knows only whether it falters; nothing else lights its glass.
    if(slot==='glow'){let best:UnderLamp|null=null,d=1;for(const l of cells.get(`${Math.floor(p.x/16)},${Math.floor(p.z/16)}`)??[]){const far=Math.hypot(l.x-p.x,l.y-p.y,l.z-p.z);if(far<d){d=far;best=l;}}return[0,0,0,best?.flick?1:0,best?.flick??0,0];}
    let r=.013,g=.015,b=.017,flick=0,phase=0,top=0;for(const l of cells.get(`${Math.floor(p.x/16)},${Math.floor(p.z/16)}`)??[]){if(l.kind==='dead')continue;const x=l.x-p.x,y=l.y-p.y,z=l.z-p.z,d=Math.sqrt(x*x+y*y+z*z)+.01,face=Math.max(0,(x*normal.x+y*normal.y+z*normal.z)/d),v=(.30+.70*face)*2.5/(1+d*d*.24)*Math.max(0,1-d/17);
      if(l.kind==='emergency'){r+=v*.34;g+=v*.075;b+=v*.022;}else if(l.flick){flick+=v;if(v>top){top=v;phase=l.flick;}}else{r+=v*.92;g+=v;b+=v*.84;}}
    let day=0;for(const m of mouths)day=Math.max(day,.7*Math.exp(-Math.hypot(m.x-p.x,m.y-p.y,m.z-p.z)/9));for(const m of doors){const x=m.x-p.x,y=m.y-p.y,z=m.z-p.z,d=Math.sqrt(x*x+y*y+z*z)+.01;if(d<30)day=Math.max(day,.95*Math.exp(-d/4.6)*(.55+.45*Math.max(0,(x*normal.x+y*normal.y+z*normal.z)/d)));}
    return[r,g,b,flick,phase,day];};
  // ── Track.
  const track=(from:number,to:number,shift:(i:number)=>number,main:boolean)=>{for(let i=from;i<to;i++){const a=at(i),b=at(i+1),da=shift(i),db=shift(i+1),bed=line.bed[((i%n)+n)%n]==='tunnel'&&line.bed[(((i+1)%n)+n)%n]!=='tunnel'?'ground':line.bed[((i%n)+n)%n]!,kit=bed==='tunnel'?under:open;if(!main&&Math.abs(da)<.25&&Math.abs(db)<.25)continue;
      if(bed!=='tunnel'){const ring=(s:Station,d:number)=>[[-2.35,-RAIL_TOP-.12],[-1.5,-.17],[1.5,-.17],[2.35,-RAIL_TOP-.12]].map(([x,y])=>beside(s,d+x!,y!));open.loft('gravel',[ring(a,da),ring(b,db)],false,[.62,.60,.57],1);for(const [s,d,k] of [[a,da,i-1],[b,db,i+1]] as const)if(line.bed[((k%n)+n)%n]!==bed||!main){const r=ring(s,d);away(open,'gravel',r,beside(at(k===i-1?i+1:i),k===i-1?db:da,-.4),[.62,.60,.57]);}open.hull([...ring(a,da),...ring(b,db),beside(a,da-1.5,-1),beside(a,da+1.5,-1),beside(b,db-1.5,-1),beside(b,db+1.5,-1)]);}
      else if(main){const ring=(s:Station)=>[[-1.95,TUNNEL.floor-.02],[-1.5,-.17],[1.5,-.17],[1.95,TUNNEL.floor-.02]].map(([x,y])=>beside(s,x!,y!));under.loft('gravel',[ring(a),ring(b)],false,[.55,.53,.50]);}
      for(let k=0;k<6;k++){const t=(k+.5)/6,x=a.p.x+(b.p.x-a.p.x)*t,z=a.p.z+(b.p.z-a.p.z)*t,y=a.p.y+(b.p.y-a.p.y)*t,d=da+(db-da)*t,j=((i*6+k)*7919)%13,m=frame(x+a.sx*d,y-.185,z+a.sz*d,Math.atan2(b.p.x+b.sx*db-a.p.x-a.sx*da,b.p.z+b.sz*db-a.p.z-a.sz*da),-Math.atan2(b.p.y-a.p.y,RAIL_STEP));kit.box('wood',m,[2.45+(j%3)*.05,.14,.25],[.42+j*.012,.40+j*.012,.37+j*.011],[5]);}
      for(const g of [-.735,.735]){const ring=(s:Station,d:number)=>[[-.035,-.14],[-.035,0],[.035,0],[.035,-.14]].map(([x,y])=>beside(s,d+g+x!,y!));kit.loft('steel',[ring(a,da),ring(b,db)],false,(_,e)=>e===1?[.85,.87,.9]:[.34,.27,.22]);}}};
  track(0,n,()=>0,true);line.sidings.forEach((siding,k)=>{const from=index(siding.from),long=((index(siding.to)-from)%n+n)%n;track(from,from+long,i=>sidingAt(line,((i%n+n)%n)*RAIL_STEP,k),false);
    for(const end of ['from','to'] as const){const i=index(siding[end])+(end==='from'?2:-2),s=at(i),p=beside(s,-siding.side*2.5,-RAIL_TOP),m=frame(p.x,p.y,p.z,s.yaw);open.box('steel',within(m,0,.12,0),[.5,.24,.34],RUSTY);out.levers.push({m,at:end,siding:k});}});
  // ── Viaducts.
  for(let i=0;i<n;i++){if(line.bed[i]!=='bridge')continue;const a=at(i),b=at(i+1),ring=(s:Station)=>[[-2.7,-.32],[2.7,-.32],[2.7,-1.15],[-2.7,-1.15]].map(([x,y])=>beside(s,x!,y!));open.loft('concrete',[ring(a),ring(b)],true,CONCRETE);
    for(const side of [-1,1]){const w=(s:Station)=>[[2.45,-.34],[2.45,.18],[2.72,.18],[2.72,-.9]].map(([x,y])=>beside(s,side*x!,y!));open.loft('concrete',side>0?[w(a),w(b)]:[w(b),w(a)],false,PALE);for(const [s,o,k] of [[a,b,i-1],[b,a,i+1]] as const)if(line.bed[((k%n)+n)%n]!=='bridge')away(open,'concrete',w(s),beside(o,side*2.58,0),PALE);const p=beside(a,side*2.58,.18),q=beside(b,side*2.58,.18),l=p.distanceTo(q),m=frame((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,Math.atan2(q.x-p.x,q.z-p.z),-Math.asin((q.y-p.y)/l));open.box('rust',frame(p.x,p.y+.45,p.z,a.yaw),[.06,.9,.06],RUSTY);for(const h of [.45,.88])open.box('rust',within(m,0,h,0),[.045,.045,l],RUSTY);open.solid(within(m,0,.4,0),[.16,1.2,l+.05]);}
    open.hull([...ring(a),...ring(b)]);
    if(i%4===0){const low=Math.min(land.heightAt(a.p.x,a.p.z),land.heightAt(a.p.x+a.sx*1.6,a.p.z+a.sz*1.6),land.heightAt(a.p.x-a.sx*1.6,a.p.z-a.sz*1.6))-1.2,top=a.p.y-1.12,h=top-low;if(h>1.3){for(const x of [-1.35,1.35]){const p=beside(a,x,0);open.tube('concrete',frame(p.x,low,p.z),.5,.42,h,12,CONCRETE);}open.box('concrete',frame(a.p.x,top-.3,a.p.z,a.yaw),[4.6,.6,1.1],PALE);open.solid(frame(a.p.x,low+h/2,a.p.z,a.yaw),[3.8,h,1]);}}
    for(const [here,next] of [[i,i-1],[i+1,i+1]] as const)if(line.bed[((next%n)+n)%n]!=='bridge'){const s=at(here),low=land.heightAt(s.p.x,s.p.z)-1.5,h=Math.max(1,s.p.y-.4-low);open.box('concrete',frame(s.p.x,s.p.y-.42-h/2,s.p.z,s.yaw),[5.4,h,1.1],CONCRETE);open.solid(frame(s.p.x,s.p.y-.42-h/2,s.p.z,s.yaw),[5.4,h,1.1]);}}
  // ── Tunnel lining. Seen from inside, so the rings run the other way round.
  const T=TUNNEL,tube:[number,number][]=[[-T.half,T.floor],[-T.half,T.wall],[-1.55,T.top],[1.55,T.top],[T.half,T.wall],[T.half,T.floor]];
  const floorOf=(a:Station,b:Station,l:number,r:number,y:number)=>under.hull([beside(a,l,y),beside(a,r,y),beside(b,l,y),beside(b,r,y),beside(a,l,y-.8),beside(a,r,y-.8),beside(b,l,y-.8),beside(b,r,y-.8)]),wallOf=(a:Station,b:Station,x:number,x2:number,y0:number,y1:number)=>under.hull([a,b].flatMap(s=>[beside(s,x,y0),beside(s,x2,y0),beside(s,x,y1),beside(s,x2,y1)]));
  for(let i=0;i<n;i++){/* the lining ends at the last point below; what lies before it is the block of the mouth */if(line.bed[i]!=='tunnel'||line.bed[(i+1)%n]!=='tunnel')continue;const a=at(i),b=at(i+1),hall=hallAt(i)&&hallAt(i+1);if(hall)continue;const ring=(s:Station)=>tube.map(([x,y])=>beside(s,x,y)),soot=.75+((i*37)%7)*.04;
    under.loft('concrete',[ring(b),ring(a)],false,(_,e)=>e===0||e===4?[.60*soot,.58*soot,.54*soot]:[.5*soot,.49*soot,.46*soot]);under.quad('concrete',[beside(a,-T.half,T.floor),beside(a,T.half,T.floor),beside(b,T.half,T.floor),beside(b,-T.half,T.floor)],[.35,.34,.32]);
    if(i%3===0&&line.bed[(i-1+n)%n]==='tunnel'&&!hallAt(i))under.loft('concrete',[ring(a).map((p,k)=>p.lerp(beside(a,0,2),.03+k*0)),ring({...a,p:{x:a.p.x-a.dx*.35,y:a.p.y,z:a.p.z-a.dz*.35}}).map(p=>p.lerp(beside(a,0,2),.03))],false,[.45,.44,.41]);
    const pipe=(slot:'plastic'|'rust'|'steel',x:number,y:number,r:number,sides:number,tint:Tint)=>{const c=(s:Station)=>Array.from({length:sides},(_,k)=>beside(s,x+Math.cos(k/sides*6.283)*r,y+Math.sin(k/sides*6.283)*r));under.loft(slot,[c(b),c(a)],true,tint);};
    // Cables lie on a tray to the right, two mains run along the left wall on brackets.
    pipe('plastic',T.half-.10,2.36,.028,5,[.30,.29,.27]);pipe('plastic',T.half-.17,2.36,.035,5,[.16,.17,.18]);pipe('plastic',T.half-.24,2.35,.024,5,[.42,.20,.12]);const tray=(s:Station)=>[[T.half,2.27],[T.half,2.31],[T.half-.29,2.31],[T.half-.29,2.27]].map(([x,y])=>beside(s,x!,y!));under.loft('steel',[tray(b),tray(a)],true,[.46,.47,.46]);
    pipe('steel',-T.half+.19,2.62,.105,8,[.42,.33,.26]);pipe('steel',-T.half+.14,2.32,.055,7,[.44,.47,.47]);const pb=beside(a,-T.half+.15,2.2),cb=beside(a,T.half-.15,2.27);under.box('steel',frame(pb.x,pb.y,pb.z,a.yaw),[.3,.05,.07],RUSTY);under.box('steel',frame(cb.x,cb.y,cb.z,a.yaw),[.3,.06,.05],RUSTY);
    if(i%5===2){const v=((i*7919)%17)/17,p=beside(a,v*3-1.5,0);out.drips.push({x:p.x,z:p.z,top:a.p.y+T.top-.05,floor:a.p.y+(Math.abs(v*3-1.5)<1.4?-.17:T.floor)});}
    // Service doors with a number, always shut.
    if(i%19===7&&!mouths.some(m=>Math.hypot(m.x-a.p.x,m.z-a.p.z)<24)){const p=beside(a,T.half-.035,T.floor),m=frame(p.x,p.y,p.z,a.yaw-Math.PI/2);for(const [x,y,w,h] of [[-.56,1.05,.1,2.1],[.56,1.05,.1,2.1],[0,2.13,1.22,.1]] as const)under.box('steel',within(m,x,y,0),[w,h,.12],[.34,.35,.35]);under.box('enamel',within(m,0,1.04,-.01),[1.02,2.08,.05],[.20,.27,.25]);under.box('rust',within(m,.38,1.05,.05),[.12,.03,.06],RUSTY);under.box('enamel',within(m,0,1.62,.02),[.3,.16,.02],[.60,.50,.14]);under.box('concrete',within(m,0,.06,.28),[1.3,.12,.6],[.4,.39,.37]);}
    floorOf(a,b,-T.half-.3,T.half+.3,T.floor);floorOf(a,b,-1.4,1.4,-.17);wallOf(a,b,-T.half-.5,-T.half,T.floor-.2,T.wall+.4);wallOf(a,b,T.half,T.half+.5,T.floor-.2,T.wall+.4);wallOf(a,b,-T.half,T.half,T.top,T.top+.4);}
  // ── Lamps in the tunnels.
  for(const l of out.lamps){const i=((nearest(way,l.x,l.z)%n)+n)%n,s=at(i);if(l.kind==='emergency'){under.box('steel',frame(l.x,l.y+.02,l.z,s.yaw),[.16,.2,.3],RUSTY);under.box('glow',frame(l.x-s.sx*.07,l.y-.02,l.z-s.sz*.07,s.yaw),[.08,.12,.2],[1,.22,.05]);continue;}
    under.box('steel',frame(l.x,l.y+.10,l.z,s.yaw),[.24,.07,1.25],[.30,.31,.30]);for(const u of [-.05,.05])if(l.kind==='dead')under.box('plastic',frame(l.x+s.sx*u,l.y+.02,l.z+s.sz*u,s.yaw),[.045,.05,1.12],[.42,.43,.41]);else under.box('glow',frame(l.x+s.sx*u,l.y+.02,l.z+s.sz*u,s.yaw),[.045,.05,1.12],[.92,1,.84]);}
  for(const h of halls)hallAround(under,out,line,way,h.stop,h.i,open);
  // ── Mouths of the tunnels.
  for(const mouth of portalsOf(line)){const turn=mouth.out,f=frame(mouth.x,mouth.y,mouth.z,turn),deep=PORTAL_DEPTH;
    // Front of the block at +Z; the hill begins behind it. The line bends, the block does not: a last piece of lining joins the two.
    {const s=way[nearest(way,mouth.x,mouth.z)]!,mid=new THREE.Vector3(0,2,0).applyMatrix4(f),a=tube.map(([x,y])=>beside(s,x,y)),front=tube.map(([x,y])=>new THREE.Vector3(Math.sign(x)*T.half*.995,y,.7).applyMatrix4(f)),turned=a[0]!.distanceTo(front[0]!)>a[0]!.distanceTo(front[5]!);for(let k=0;k<5;k++){const b=(q:number)=>front[turned?5-q:q]!,pts=[a[k]!,a[k+1]!,b(k+1),b(k)],c=pts.reduce((v,p)=>v.add(p),new THREE.Vector3()).multiplyScalar(.25);away(under,'concrete',pts,c.multiplyScalar(2).sub(mid),[.5,.49,.46]);}}
    for(const side of [-1,1]){open.box('concrete',within(f,side*(T.half+2.14),2.6,-deep/2+.9),[4.2,7.4,deep],CONCRETE);open.solid(within(f,side*(T.half+2.1),2.6,-deep/2+.9),[4.2,7.4,deep]);
      const wing=within(f,side*(T.half+4.6),1.1,3.4,side*.42);open.box('concrete',wing,[.45,4.4,6.4],CONCRETE);open.solid(wing,[.45,4.4,6.4]);open.box('concrete',within(wing,0,2.25,0),[.6,.16,6.5],PALE);}
    open.box('concrete',within(f,0,(T.top+6.3)/2+.05,-deep/2+.9),[T.half*2+.02,6.3-T.top+.1,deep],CONCRETE);open.solid(within(f,0,5.5,-deep/2+.9),[T.half*2,1.7,deep]);open.box('concrete',within(f,0,6.42,.95),[T.half*2+8.8,.28,.5],PALE);
    open.box('concrete',within(f,0,T.floor-.2,.3),[T.half*2+.4,.4,1.7],[.42,.41,.39]);open.solid(within(f,0,T.floor-.2,.3),[T.half*2+.4,.4,1.7]);
    // Behind the front block the ground still climbs, so the same walls go on round the lining, turned with the line.
    {const i0=nearest(way,mouth.x,mouth.z),step=line.bed[((i0+1)%n+n)%n]==='tunnel'?1:-1;for(const [u,long] of [[1.55,4.4],[2.55,3.6]] as const){const k=i0+Math.floor(u)*step,a=at(k),b=at(k+step),t=u%1;if(line.bed[((k+step)%n+n)%n]!=='tunnel')break;const g=frame(a.p.x+(b.p.x-a.p.x)*t,a.p.y+(b.p.y-a.p.y)*t,a.p.z+(b.p.z-a.p.z)*t,Math.atan2(a.p.x-b.p.x,a.p.z-b.p.z));
      for(const side of [-1,1]){open.box('concrete',within(g,side*(T.half+2.24),2.45,0),[3.8,7.4,long],CONCRETE);open.solid(within(g,side*(T.half+2.24),2.45,0),[3.8,7.4,long]);}open.box('concrete',within(g,0,5.5,0),[T.half*2+.9,1.3,long],CONCRETE);open.solid(within(g,0,5.5,0),[T.half*2+.9,1.3,long]);}}
    // A worn hazard frame round the opening and a number plate of the line.
    for(let k=0;k<9;k++)for(const side of [-1,1])open.box('enamel',within(f,side*(T.half+.13),.25+k*.33,.93),[.24,.33,.03],k%2?[.55,.42,.06]:[.05,.05,.05],[0]);
    for(const side of [-1,1]){const p=new THREE.Vector3(side*(T.half+.7),3.6,1.05).applyMatrix4(f);open.box('steel',frame(p.x,p.y,p.z,turn),[.3,.22,.3],RUSTY);}}
  // ── Surface stops, crossings, signals.
  for(const stop of line.stops)if(!stop.under)surfaceStop(open,out,way,stop,index(stop.at));
  for(const c of line.crossings){const i=Math.floor(c.at/RAIL_STEP),t=c.at/RAIL_STEP-i,a=at(i),b=at(i+1),m=frame(a.p.x+(b.p.x-a.p.x)*t,a.p.y+(b.p.y-a.p.y)*t,a.p.z+(b.p.z-a.p.z)*t,a.yaw);
    for(let k=0;k<5;k++)open.box('planks',within(m,-.5+k*.25,-.065,0),[.235,.13,7.4],[.62,.60,.56]);for(const side of [-1,1]){for(let k=0;k<3;k++)open.box('planks',within(m,side*(.93+k*.25),-.065,0),[.235,.13,7.4],[.62,.60,.56]);/* ramps of the road up to the rails */away(open,'concrete',[[1.55,0,-3.7],[1.55,0,3.7],[4.6,-.56,3.7],[4.6,-.56,-3.7]].map(([x,y,z])=>new THREE.Vector3(side*x!,y!,z!).applyMatrix4(m)),new THREE.Vector3(side*2,-3,0).applyMatrix4(m),[.36,.36,.37]);for(const z of [-3.7,3.7])away(open,'concrete',[[1.55,0,z],[4.6,-.56,z],[1.55,-.75,z]].map(([x,y,w])=>new THREE.Vector3(side*x!,y!,w!).applyMatrix4(m)),new THREE.Vector3(side*2,-.4,0).applyMatrix4(m),[.36,.36,.37]);
      open.hull([[1.5,0],[4.7,-.56],[1.5,-.9],[4.7,-.9]].flatMap(([x,y])=>[-3.7,3.7].map(z=>new THREE.Vector3(side*x!,y!,z).applyMatrix4(m))));
      const post=within(m,side*3.3,-RAIL_TOP,side*4.6);open.tube('steel',post,.055,.055,2.9,8,PALE);for(const tilt of [-.6,.6])open.box('enamel',within(post,0,2.75,0,side>0?-Math.PI/2:Math.PI/2).multiply(frame(0,0,.07*Math.sign(tilt)*.3+.07,0,0,tilt)),[1.15,.15,.02],[.62,.60,.54]);open.solid(within(post,0,1.4,0),[.16,2.8,.16]);
      open.box('enamel',within(post,0,.55,0),[.4,1.1,.4],[.30,.32,.30]);out.barriers.push({at:c.at,m:within(post,side*.32,1.02,0,side>0?Math.PI:0),length:7.6});}}
  const signal=(metres:number,side:number)=>{const s=at(index(metres)),bed=line.bed[((index(metres)%n)+n)%n],kit=bed==='tunnel'?under:open,x=bed==='tunnel'?T.half-.35:3.1,p=beside(s,side*x,bed==='tunnel'?-.5:-RAIL_TOP),m=frame(p.x,p.y,p.z,s.yaw+Math.PI),h=bed==='tunnel'?2.4:3.3;kit.tube('rust',m,.05,.05,h,7,RUSTY);kit.box('plastic',within(m,0,h-.3,0),[.26,.72,.2],[.12,.12,.12]);out.signals.push({at:((metres%line.length)+line.length)%line.length,m:within(m,0,h-.3,.11)});};
  for(const s of line.stops)signal(s.at-12*RAIL_STEP,-s.side);for(const p of line.portals)if(line.bed[(Math.floor(p/RAIL_STEP)+2)%n]==='tunnel')signal(p-6*RAIL_STEP,1);
  return out;
}
/** A flat piece that shows its face away from `inside`; three corners make a triangle. */
function away(kit:Kit,slot:Parameters<Kit['quad']>[0],corners:readonly THREE.Vector3[],inside:THREE.Vector3,tint:Tint):void{
  const [p,q,r]=corners as [THREE.Vector3,THREE.Vector3,THREE.Vector3],face=q.clone().sub(p).cross(r.clone().sub(p)).dot(p.clone().sub(inside))>0,list=face?[...corners]:[corners[0]!,...corners.slice(1).reverse()];if(list.length===3)list.push(list[2]!.clone());kit.quad(slot,list,tint);
}
export function nearest(way:readonly Station[],x:number,z:number):number{let best=0,d=Infinity;way.forEach((s,i)=>{const v=(s.p.x-x)**2+(s.p.z-z)**2;if(v<d){d=v;best=i;}});return best;}

function hallAround(kit:Kit,out:RailWorks,line:RailLine,way:readonly Station[],stop:RailStop,i:number,open:Kit):void{
  const n=way.length,at=(k:number)=>way[((i+k)%n+n)%n]!,P=PLATFORM,side=stop.side,far=P.far,near=-side*TUNNEL.half,half=P.points,x=(v:number)=>side*v,flip=<T,>(list:T[])=>side>0?list.reverse():list;
  // The door to the stairs is cut into the platform wall between these points.
  const c=at(0),e=stop.entrance!,Y=c.p.y,frameHall=frame(c.p.x,Y,c.p.z,c.yaw),door=[-1.5,-.5];void door;
  for(let k=-half;k<half;k++){const a=at(k),b=at(k+1),q=(pts:[number,number][],slot:'concrete'|'stone'|'enamel',tint:Tint)=>{const ring=(s:Station)=>pts.map(([u,v])=>beside(s,u,v));kit.loft(slot,flip([ring(a),ring(b)]),false,tint,1,slot==='enamel');};
    q([[near,TUNNEL.floor],[near,1.1]],'enamel',BLUE);q([[near,1.1],[near,HALL_TOP-.6]],'enamel',TILE);q([[near,HALL_TOP-.6],[x(-1.7),HALL_TOP],[x(far-.9),HALL_TOP],[x(far),HALL_TOP-.6]],'concrete',PALE);
    const opening=k===-2;if(!opening){q([[x(far),HALL_TOP-.6],[x(far),P.height+1.1]],'enamel',TILE);q([[x(far),P.height+1.1],[x(far),P.height]],'enamel',BLUE);}else q([[x(far),HALL_TOP-.6],[x(far),P.height+2.6]],'enamel',TILE);
    q([[x(far),P.height],[x(P.near+.42),P.height]],'concrete',[.55,.54,.51]);q([[x(P.near+.42),P.height],[x(P.near),P.height]],'enamel',[.55,.44,.10]);q([[x(P.near),P.height],[x(P.near),TUNNEL.floor]],'concrete',[.42,.41,.39]);q([[x(P.near),TUNNEL.floor],[near,TUNNEL.floor]],'concrete',[.33,.32,.30]);
    const solid=(u0:number,u1:number,v0:number,v1:number)=>kit.hull([a,b].flatMap(s=>[beside(s,u0,v0),beside(s,u1,v0),beside(s,u0,v1),beside(s,u1,v1)]));
    solid(x(P.near),x(far+.5),-.6,P.height);solid(near,near-side*.5,-.7,HALL_TOP);solid(near,x(P.near),-1.3,TUNNEL.floor);solid(-1.4,1.4,-.6,-.17);solid(near,x(far),HALL_TOP,HALL_TOP+.4);if(opening)solid(x(far),x(far+.5),P.height+2.6,HALL_TOP);else solid(x(far),x(far+.5),P.height,HALL_TOP);
    if(k%4===0&&k>-half){const p=beside(a,x(4.9),0);kit.box('concrete',frame(p.x,Y+(P.height+HALL_TOP)/2,p.z,a.yaw),[.5,HALL_TOP-P.height,.5],PALE);kit.box('concrete',frame(p.x,Y+P.height+.5,p.z,a.yaw),[.53,1,.53],BLUE);kit.solid(frame(p.x,Y+(P.height+HALL_TOP)/2,p.z,a.yaw),[.5,HALL_TOP-P.height,.5]);}}
  // End walls close the hall round the tunnel.
  for(const end of [-half,half]){const s=at(end),turn=end<0?1:-1,wall=(u0:number,u1:number,v0:number,v1:number)=>{const pts=[beside(s,u0,v0),beside(s,u1,v0),beside(s,u1,v1),beside(s,u0,v1)];kit.quad('concrete',(u1-u0)*turn<0?pts:pts.reverse(),TILE);kit.solid(frame(s.p.x+s.sx*(u0+u1)/2-s.dx*turn*.2,s.p.y+(v0+v1)/2,s.p.z+s.sz*(u0+u1)/2-s.dz*turn*.2,s.yaw),[Math.abs(u1-u0),v1-v0,.4]);};
    away(kit,'concrete',[beside(s,x(P.near),TUNNEL.floor),beside(s,x(TUNNEL.half),TUNNEL.floor),beside(s,x(TUNNEL.half),P.height),beside(s,x(P.near),P.height)],beside(at(end+turn),x(2),0),[.42,.41,.39]);
    const r=TUNNEL.half;wall(side>0?r:-far,side>0?far:-r,TUNNEL.floor,HALL_TOP);wall(-r,r,TUNNEL.top,HALL_TOP);for(const u of [-1,1])away(kit,'concrete',[beside(s,u*r,TUNNEL.wall),beside(s,u*r,TUNNEL.top),beside(s,u*1.55,TUNNEL.top)],beside(at(end-turn),0,2),TILE);}
  /* Walls are flat between two points of the line, so boards hang there and never cut into a curve. */const mid=(k:number):Station=>{const a=at(k),b=at(k+1),dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,l=Math.hypot(dx,dz)||1;return{...a,p:{x:(a.p.x+b.p.x)/2,y:(a.p.y+b.p.y)/2,z:(a.p.z+b.p.z)/2},dx:dx/l,dz:dz/l,sx:-dz/l,sz:dx/l};},wallAt=(k:number,u:number,y:number)=>{const p=beside(at(k),u,y),q=beside(at(k+1),u,y);return p.add(q).multiplyScalar(.5);};
  // Benches, name boards, a bin and a fallen trolley.
  for(const k of [-6,4]){const s=at(k),p=beside(s,x(far-.45),P.height),m=frame(p.x,p.y,p.z,s.yaw+(side>0?-Math.PI/2:Math.PI/2)+Math.PI*0);for(let j=0;j<3;j++)kit.box('planks',within(m,0,.45,-.16+j*.16),[1.9,.05,.13]);kit.box('planks',within(m,0,.78,-.27),[1.9,.22,.04]);for(const u of [-.8,.8])kit.box('rust',within(m,u,.22,0),[.07,.44,.42],RUSTY);kit.solid(within(m,0,.25,0),[1.9,.5,.5]);}
  for(const k of [-5,2,6]){const s=mid(k),p=wallAt(k,x(far-.04),3.05),m=frame(p.x,p.y,p.z,s.yaw+(side>0?1:-1)*(-Math.PI/2)*-1*-1);out.boards.push({stop,m:frame(p.x,p.y,p.z,Math.atan2(-s.sx*side,-s.sz*side)),width:3.4,metro:true});void m;const q=wallAt(k,near+side*.04,2.6);out.boards.push({stop,m:frame(q.x,q.y,q.z,Math.atan2(s.sx*side,s.sz*side)),width:3.4,metro:true});}
  for(const k of [0,4]){const s=mid(k),p=wallAt(k,x(far-.04),3.05);out.ways.push({stop,m:frame(p.x,p.y,p.z,Math.atan2(-s.sx*side,-s.sz*side)),left:side>0?1:-1});}
  for(const [k,u] of [[-5,2.6],[3,4.1],[6,-1.9]] as const){const s=at(k),p=beside(s,x(u),0),floor=Y+(u>0?P.height:TUNNEL.floor);out.drips.push({x:p.x,z:p.z,top:Y+HALL_TOP-.4,floor});}
  // Service room at the end of the platform: shelves, a desk and what was left on them.
  {const s=at(5),p=beside(s,x(far-1),P.height);out.loot.push({id:`${stop.id}-chest`,x:p.x,y:p.y,z:p.z,yaw:Math.atan2(-s.sx*side,-s.sz*side)});const u=at(1),w=beside(u,x(far-.7),P.height);out.loot.push({id:`${stop.id}-crate`,x:w.x,y:w.y,z:w.z,yaw:Math.atan2(-u.sx*side,-u.sz*side)+.2});const q=at(-7),v=beside(q,x(far-.8),P.height);out.loot.push({id:`${stop.id}-case`,x:v.x,y:v.y,z:v.z,yaw:Math.atan2(-q.sx*side,-q.sz*side)});}
  for(const [k,u,tilt] of [[1,5.3,.4],[3,5.4,0],[-4,3.1,1.45]] as const){const s=at(k),p=beside(s,x(u),P.height),m=frame(p.x,p.y+(tilt>1?.3:.32),p.z,s.yaw+k,tilt>1?tilt:0);kit.box('rust',m,[.6,.62,.6],RUSTY);kit.box('sheet',within(m,0,.32,0,.2),[.66,.03,.66]);kit.solid(m,[.6,.62,.6]);}
  stairs(kit,open,out,stop,e,frameHall,Y,side,/* y: how much the platform lies above or below the middle of the station there */[-2,-1].map(k=>{const p=beside(at(k),x(far),0);return p.setY(p.y-Y);}));
}
/** Two flights beside the platform and the house above them. In the frame of the shaft X points away from the line and Z along it. */
function stairs(kit:Kit,open:Kit,out:RailWorks,stop:RailStop,e:NonNullable<RailStop['entrance']>,hall:THREE.Matrix4,Y:number,side:number,opening:readonly THREE.Vector3[]):void{
  const low=Y+PLATFORM.height,G=e.y,H=G-low,m=frame(e.x,0,e.z,e.yaw),mirror=-side,X=(v:number)=>mirror*v,box=(slot:Parameters<Kit['box']>[0],x:number,y:number,z:number,size:[number,number,number],tint:Tint,skip:number[]=[],k=kit)=>k.box(slot,within(m,X(x),y,z),size,tint,skip),solid=(x:number,y:number,z:number,size:[number,number,number])=>kit.solid(within(m,X(x),y,z),size);void hall;
  // Shaft: X −3…3, Z −6…6. The first flight (X −2.8…−.15) climbs to +Z, the second (X .15…2.8) back to −Z.
  const W=3,L=6,run=8,steps=Math.round(H/2/.19),flight=(x:number,y0:number,dir:1|-1)=>{for(let k=0;k<steps;k++){const z=dir*(-4+(k+.5)*run/steps),y=y0+(k+1)*H/2/steps;box('concrete',x,y-.35,z,[2.9,.7,run/steps+.01],k===0||k===steps-1?[.62,.52,.2]:[.56,.55,.52]);}
    kit.hull([[-4,y0],[-4,y0-.7],[4,y0+H/2],[4,y0+H/2-.9]].flatMap(([z,y])=>[-1.45,1.45].map(u=>new THREE.Vector3(X(x+u),y!,dir*z!).applyMatrix4(m))));};
  flight(-1.55,low,1);flight(1.55,low+H/2,-1);
  const slab=(x:number,y:number,z:number,w:number,d:number,tint:Tint=[.5,.49,.46])=>{box('concrete',x,y-.15,z,[w,.3,d],tint);solid(x,y-.15,z,[w,.3,d]);};slab(0,low,-5,W*2,2);slab(0,low+H/2,5,W*2,2);slab(1.5,G,-5,W,2);slab(1.5,low,0,W,8.1);
  // Walls of the shaft up to the ground; the door to the platform stays open.
  const top=G-.02,wall=(x:number,z:number,w:number,d:number,y0=low-.3,y1=top)=>{box('enamel',x,(y0+y1)/2,z,[w,y1-y0,d],TILE);solid(x,(y0+y1)/2,z,[w,y1-y0,d]);};
  wall(W+.2,0,.4,L*2+.8);wall(0,L+.2,W*2,.4);wall(0,-L-.2,W*2,.4);wall(-W-.2,1,.4,L*2-2);wall(-W-.2,-5,.4,2.8,low+2.6,top);
  // Middle wall between the flights with a rail on both sides.
  for(let k=0;k<8;k++){const z=-3.5+k,y=low+(k+.5)*H/16;box('concrete',0,(low+y)/2+.15,z,[.2,y-low+1.3,1.01],PALE);solid(0,(low+y)/2+.15,z,[.2,y-low+1.3,1]);const y2=low+H-(k+.5)*H/16;box('concrete',.06,y2+.35,z,[.14,1.5,1.01],PALE);solid(.06,y2+.35,z,[.14,1.5,1]);}
  // Passage from the platform: the house stands a little way from the hall wall.
  /* The hall may bend, the stairs do not: the passage is drawn from the real corners of the opening. */{const world=(x:number,z:number)=>new THREE.Vector3(X(x),0,z).applyMatrix4(m),near=[world(-W-.4,-8.2),world(-W-.4,-4)],far=opening,inside=[...near,...far].reduce((v,p)=>v.add(p),new THREE.Vector3()).multiplyScalar(.25),up=(p:THREE.Vector3,y:number)=>p.clone().setY(y+p.y),middle=inside.clone().setY(low+1.3);
    // Seen from inside: `away` gets a point behind each piece.
    const piece=(slot:'concrete'|'enamel',pts:THREE.Vector3[],tint:Tint)=>{const c=pts.reduce((v,p)=>v.add(p),new THREE.Vector3()).multiplyScalar(1/pts.length),behind=c.clone().multiplyScalar(2).sub(middle);away(kit,slot,pts,behind,tint);const n=pts[1]!.clone().sub(pts[0]!).cross(pts[2]!.clone().sub(pts[0]!)).normalize();if(n.dot(c.clone().sub(middle))<0)n.negate();kit.hull([...pts,...pts.map(p=>p.clone().addScaledVector(n,.35))]);};
    piece('concrete',[near[0]!,near[1]!,far[1]!,far[0]!].map(p=>up(p,low)),[.5,.49,.46]);piece('concrete',[near[0]!,near[1]!,far[1]!,far[0]!].map(p=>up(p,low+2.6)),PALE);
    for(const k of [0,1])for(const [y0,y1,tint] of [[low,low+1.1,BLUE],[low+1.1,low+2.6,TILE]] as const)piece('enamel',[up(near[k]!,y0),up(far[k]!,y0),up(far[k]!,y1),up(near[k]!,y1)],tint);
    box('enamel',-W-.2,low+1.3,-7.25,[.4,2.7,2.1],TILE);solid(-W-.2,low+1.3,-7.25,[.4,2.7,2.1]);box('concrete',-W-.2,low-.15,-5.1,[.42,.3,2.3],[.5,.49,.46]);solid(-W-.2,low-.15,-5.1,[.42,.3,2.3]);}
  // The room under the upper flight is a store behind a wall with a locked door.
  box('enamel',1.5,(low+G-.92)/2,-3.92,[3,G-.32-low,.3],TILE);solid(1.5,(low+G-.92)/2,-3.92,[3,G-.32-low,.3]);box('enamel',1.6,low+1.02,-4.08,[.98,2.04,.06],[.20,.27,.25]);for(const [u,y,w,h] of [[1.06,1.05,.09,2.1],[2.14,1.05,.09,2.1],[1.6,2.12,1.17,.09]] as const)box('steel',u,low+y,-4.09,[w,h,.1],[.34,.35,.35]);box('steel',1.24,low+1.02,-4.15,[.12,.03,.06],RUSTY);
  // Apron over the edge of the opening in the ground.
  const apron=(x:number,z:number,w:number,d:number)=>{open.box('concrete',within(m,X(x),G-.27,z),[w,.6,d],[.5,.49,.46]);open.solid(within(m,X(x),G-.27,z),[w,.6,d]);};apron(-W-2.2,0,4,L*2+8);apron(W+2.2,0,4,L*2+8);apron(0,L+2.2,W*2+.4,3.6);apron(0,-L-2.2,W*2+.4,3.6);
  // House: walls with a wide door towards −Z over the second flight, a flat roof with an overhang.
  const hw=W+.35,hl=L+.35,tall=3.1,piece=(x:number,y:number,z:number,size:[number,number,number],tint:Tint=PALE)=>{open.box('concrete',within(m,X(x),G+y,z),size,tint);open.solid(within(m,X(x),G+y,z),size);};
  piece(hw,tall/2,0,[.3,tall,hl*2]);piece(-hw,tall/2,0,[.3,tall,hl*2]);piece(0,tall/2,hl,[hw*2,tall,.3]);piece(-1.6,tall/2,-hl,[hw*2-3.2,tall,.3]);piece(3.1,tall/2,-hl,[.5,tall,.3]);piece(1.5,tall-.3,-hl,[3,.6,.3]);piece(0,tall+.14,-.3,[hw*2+1.2,.28,hl*2+1.9],[.6,.59,.56]);
  for(const [x,z,w,d] of [[hw+.16,0,.03,hl*2],[-hw-.16,0,.03,hl*2]] as const)open.box('enamel',within(m,X(x),G+.45,z),[w,.9,d],BLUE);
  // Inside, the house is lit like the stairs: by the sky at the door and by its own lamp. The lining hides the outer walls.
  const line=(x:number,y:number,z:number,size:[number,number,number],tint:Tint=TILE)=>box('enamel',x,G+y,z,size,tint);for(const [y,h,tint] of [[.45,.9,BLUE],[2,2.2,TILE]] as const){line(hw-.17,y,0,[.04,h,hl*2-.3],tint);line(-hw+.17,y,0,[.04,h,hl*2-.3],tint);line(0,y,hl-.17,[hw*2-.3,h,.04],tint);line(-1.6,y,-hl+.17,[hw*2-3.5,h,.04],tint);}
  box('concrete',0,G+tall-.02,0,[hw*2-.3,.04,hl*2-.3],PALE);open.box('rust',within(m,X(1.5),G+tall-.78,-hl-.24),[.9,.07,.2],RUSTY);open.box('glow',within(m,X(1.5),G+tall-.85,-hl-.24),[.74,.06,.09],[.92,1,.84]);
  // A low wall keeps people out of the first flight below.
  box('concrete',-1.5,G+.5,-3.95,[3,1,.18],PALE);solid(-1.5,G+.5,-3.95,[3,1,.18]);box('concrete',-1.5,G-.15,-5,[W,.3,2],[.5,.49,.46]);solid(-1.5,G-.15,-5,[W,.3,2]);
  out.boards.push({stop,m:within(m,X(1.2),G+tall-.28,-hl-.17,Math.PI),width:3.2,metro:true},{stop,m:within(m,X(hw+.18),G+2.2,0,X(1)>0?Math.PI/2:-Math.PI/2),width:3.6,metro:true});
}
function surfaceStop(kit:Kit,out:RailWorks,way:readonly Station[],stop:RailStop,i:number):void{
  const n=way.length,at=(k:number)=>way[((i+k)%n+n)%n]!,P=PLATFORM,side=stop.side,x=(v:number)=>side*v,H=P.points,far=4.8,flip=<T,>(l:T[])=>side>0?l.reverse():l;
  for(let k=-H;k<H;k++){const a=at(k),b=at(k+1),ring=(s:Station)=>[[x(far),-RAIL_TOP-.5],[x(far),P.height],[x(P.near+.4),P.height],[x(P.near),P.height],[x(P.near),-RAIL_TOP-.4]].map(([u,v])=>beside(s,u!,v!));kit.loft('concrete',flip([ring(a),ring(b)]),false,(_,e)=>(side>0?e:e)===2?[.62,.52,.2]:[.62,.61,.58]);kit.hull([...ring(a),...ring(b)]);}
  for(const end of [-H,H]){const s=at(end),o=end<0?-1:1,p=[[x(P.near),P.height],[x(far),P.height],[x(far),-1],[x(P.near),-1]].map(([u,v])=>beside(s,u!,v!));away(kit,'concrete',p,beside(at(end-o),x(3),0),[.55,.54,.51]);
    // Ramp down to the ground.
    const ramp=(z:number,y:number)=>[x(P.near+.5),x(far)].map(u=>{const q=beside(s,u,y);return q.add(new THREE.Vector3(s.dx*o*z,0,s.dz*o*z));}),r0=ramp(0,P.height),r1=ramp(4.6,-RAIL_TOP-.06),b0=ramp(0,-1.1),b1=ramp(4.6,-1.1),core=[...r0,...r1,...b0,...b1].reduce((v,q)=>v.add(q),new THREE.Vector3()).multiplyScalar(1/8);core.y=b0[0]!.y;away(kit,'concrete',[r0[0]!,r0[1]!,r1[1]!,r1[0]!],core,[.55,.54,.51]);kit.hull([...r0,...r1,...b0,...b1]);for(const u of [0,1])away(kit,'concrete',[r0[u]!,r1[u]!,b1[u]!,b0[u]!],core,[.5,.49,.46]);}
  // Shelter: posts, back wall of boards, tin roof, bench.
  const s=at(0),c=beside(s,x(far-1),P.height),m=frame(c.x,c.y,c.z,Math.atan2(-s.sx*side,-s.sz*side));for(const u of [-3.6,0,3.6])for(const z of [-.85,1.1])kit.box('wood',within(m,u,1.35,z),[.14,2.7,.14]);for(let k=0;k<11;k++)if(k!==7)kit.box('planks',within(m,0,.16+k*.235,-.93),[7.4,.22,.04],[.75+(k%3)*.08,.74+(k%3)*.08,.70]);kit.box('sheet',within(m,0,2.86,.15,0,.13),[8.3,.05,2.9]);kit.solid(within(m,0,1.35,-.93),[7.4,2.7,.14]);kit.solid(within(m,0,2.86,.15,0,.13),[8.3,.1,2.9]);for(const u of [-3.6,3.6])kit.solid(within(m,u,1.35,1.1),[.16,2.7,.16]);
  for(let j=0;j<3;j++)kit.box('planks',within(m,-1.8,.46,-.62+j*.16),[2.6,.05,.13]);for(const u of [-2.9,-.7])kit.box('wood',within(m,u,.22,-.46),[.1,.44,.42]);kit.solid(within(m,-1.8,.25,-.46),[2.6,.5,.5]);
  for(const k of [-5,5]){const t=at(k),p=beside(t,x(far-.35),P.height),f=frame(p.x,p.y,p.z,Math.atan2(-t.sx*side,-t.sz*side));for(const u of [-1.2,1.2])kit.tube('steel',within(f,u,0,0),.045,.045,2.5,7,PALE);out.boards.push({stop,m:within(f,0,2.15,.05),width:2.6,metro:false},{stop,m:within(f,0,2.15,-.05,Math.PI),width:2.6,metro:false});kit.box('enamel',within(f,0,2.15,0),[2.62,.51,.08],[.30,.32,.30]);kit.solid(within(f,0,1.2,0),[2.6,2.4,.12]);
    const l=beside(at(k*.4|0),x(far-.4),P.height);kit.tube('steel',frame(l.x,l.y,l.z),.07,.05,4.2,8,[.5,.5,.5]);kit.box('steel',frame(l.x-t.sx*side*.5,l.y+4.2,l.z-t.sz*side*.5,Math.atan2(-t.sx*side,-t.sz*side)),[.2,.1,1.1],[.5,.5,.5]);out.lamps.push({x:l.x-t.sx*side*.9,y:l.y+4.1,z:l.z-t.sz*side*.9,under:false});}
  void SIDING_GAP;
}
