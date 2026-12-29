import * as THREE from 'three';
import {LOT,RAIL_TOP,type Lot,type RailStop} from '../../world/transport';
import {randomSource} from '../../world/noise';
import {car,pallets,tyres} from './junk';
import {beside,frame,within,type Kit,type Station} from './kit';
import type {RailWorks} from './railWorks';

/** What makes a stop a station: car park, steps, freight shed and the furniture of the halls below. */
type Tint=readonly [number,number,number];
const ASPHALT:Tint=[.25,.25,.26],PAVING:Tint=[.62,.61,.58],PALE:Tint=[.85,.84,.79],PAINT:Tint=[.72,.71,.65],RUSTY:Tint=[.36,.38,.40],BLUE:Tint=[.075,.15,.19],GREY:Tint=[.44,.46,.46],YELLOW:Tint=[.62,.47,.08],RED:Tint=[.42,.07,.05];
/** Frame at a point of the line with +Z away from the rails on the side of the platform. */
const outward=(s:Station,side:number,off:number,up:number):THREE.Matrix4=>{const p=beside(s,side*off,up);return frame(p.x,p.y,p.z,Math.atan2(s.sx*side,s.sz*side));};

export function carPark(kit:Kit,out:RailWorks,stop:RailStop,lot:Lot,/** Foot of the steps; nothing stands before them. */steps:THREE.Vector3|null):void{
  const L=frame(lot.x,lot.y+.03,lot.z,lot.yaw),W=LOT.x,D=LOT.z,rand=randomSource(Math.round(lot.x*13+lot.z*7)),metro=stop.under,clear=steps?steps.clone().applyMatrix4(L.clone().invert()).x:99,open=(x:number,room:number)=>Math.abs(x-clear)>room,q=clear<99&&clear>0?-1:1,box=(slot:Parameters<Kit['box']>[0],x:number,y:number,z:number,size:[number,number,number],tint:Tint)=>kit.box(slot,within(L,x,y,z),size,tint);
  box('concrete',0,-.21,0,[W*2,.5,D*2],ASPHALT);kit.solid(within(L,0,-.21,0),[W*2,.5,D*2]);
  // Pavement towards the station; the metro has the apron of its house there.
  const edge=metro?-D+1.5:-D;if(!metro){box('concrete',0,-.13,-D-1.05,[W*2,.58,2.1],PAVING);kit.solid(within(L,0,-.13,-D-1.05),[W*2,.58,2.1]);}
  for(const s of [-1,1]){box('concrete',s*(W+.09),.02,-D/2,[.18,.32,D],PAVING);kit.solid(within(L,s*(W+.09),.02,-D/2),[.18,.32,D]);}
  // Bays on both sides of a crossing for walkers.
  for(const s of [-1,1]){for(let k=0;k<4;k++)box('enamel',s*(2.1+k*2.8),.046,edge+2.55,[.11,.014,4.7],PAINT);for(let k=0;k<3;k++){const x=s*(3.5+k*2.8);if(!open(x,2.3))continue;box('concrete',x,.11,edge+.5,[1.7,.15,.2],PALE);kit.solid(within(L,x,.11,edge+.5),[1.7,.15,.2]);}}
  for(let k=0;k<5;k++)box('enamel',-1.3+k*.65,.046,edge+2.5,[.34,.014,4.4],PAINT);
  // A board with P on a post, a lamp, a bin.
  const back=metro?edge+.2:-D-1.5,post=(x:number,h:number)=>{kit.tube('steel',within(L,x,-.2,back),.05,.05,h,8,[.6,.6,.58]);kit.solid(within(L,x,h/2,back),[.14,h,.14]);};
  post(W-.6,3);for(const face of [1,-1]){const m=within(L,W-.6,2.45,back+face*.07,face>0?0:Math.PI);kit.box('enamel',m,[.7,.7,.03],[.05,.13,.27]);for(const [x,y,w,h] of [[-.13,0,.1,.5],[0,.2,.3,.1],[0,-.01,.3,.1],[.13,.095,.1,.28]] as const)kit.box('enamel',within(m,x,y,.022),[w,h,.012],[.82,.81,.76]);}
  post(-W+.6,5);box('steel',-W+.6,4.78,back+.5,[.2,.1,1.1],[.5,.5,.5]);{const p=new THREE.Vector3(-W+.6,4.68,back+.95).applyMatrix4(L);out.lamps.push({x:p.x,y:p.y,z:p.z,under:false,stop:stop.id});}
  kit.tube('rust',within(L,1.9,metro?.04:.16,back+.1),.24,.27,.78,12,RUSTY);kit.solid(within(L,1.9,.5,back+.1),[.5,.8,.5]);
  if(metro){// A tall sign that is seen from the road.
    for(const x of [-7.6,-4.6]){kit.tube('steel',within(L,x,-.3,back),.09,.08,5.6,10,GREY);kit.solid(within(L,x,2.6,back),[.2,5.2,.2]);}box('enamel',-6.1,4.62,back,[3.5,.78,.12],BLUE);box('steel',-6.1,5.06,back,[3.7,.1,.2],GREY);box('steel',-6.1,4.18,back,[3.7,.1,.2],GREY);
    out.boards.push({stop,m:within(L,-6.1,4.62,back+.075),width:3.4,metro:true},{stop,m:within(L,-6.1,4.62,back-.075,Math.PI),width:3.4,metro:true});}
  // Somebody never came back for the car.
  const bays=[-9.1,-3.5,6.3];for(const x of bays)if(rand()<.55&&open(x,2.7)){const k=rand();car(kit,within(L,x+(rand()-.5)*.3,.03,edge+3.1,(rand()<.5?0:Math.PI)+(rand()-.5)*.1),rand,k<.5?'saloon':k<.8?'pickup':'van');}
  if(rand()<.7)(rand()<.5?tyres:pallets)(kit,within(L,q*(W-1.3),.04,edge+1.6,rand()*3),rand);
  for(let k=0;k<1+(rand()<.5?1:0);k++){const p=new THREE.Vector3(q*(W-1.2-k*.95),.04,edge+3.3+k*.5).applyMatrix4(L);out.loot.push({id:`${stop.id}-lot${k}-barrel`,x:p.x,y:p.y,z:p.z,yaw:rand()*6});}
}
/** From the pavement up to the platform. */
export function platformSteps(kit:Kit,s:Station,side:number,far:number,high:number):void{
  const m=outward(s,side,far,-RAIL_TOP),rise=high+RAIL_TOP,n=8,deep=.3,w=2.6;for(let k=0;k<n;k++){const h=rise*(n-k)/n-.004;kit.box('concrete',within(m,0,h/2-.15,(k+.5)*deep),[w,h+.3,deep],k===0?[.62,.52,.2]:PAVING);}
  kit.box('concrete',within(m,0,rise/2-.16,-.5),[w,rise+.3,1],PAVING);kit.hull([[0,rise],[0,-.4],[n*deep+.2,0],[n*deep+.2,-.4]].flatMap(([z,y])=>[-w/2,w/2].map(x=>new THREE.Vector3(x,y!,z!).applyMatrix4(m))));
  for(const x of [-w/2-.06,w/2+.06]){for(const k of [0,n]){const z=k*deep,y=rise*(1-k/n);kit.tube('steel',within(m,x,y-.3,z),.028,.028,1.28,7,GREY);}const l=Math.hypot(n*deep,rise);kit.box('steel',within(m,x,rise/2+.95,n*deep/2,0,Math.atan2(rise,n*deep)),[.05,.05,l],GREY);kit.box('steel',within(m,x,rise/2+.5,n*deep/2,0,Math.atan2(rise,n*deep)),[.035,.035,l],GREY);}
}
/** Goods shed behind the platform with a ramp for carts, a crane over the track and a store. */
export function freightShed(kit:Kit,out:RailWorks,stop:RailStop,at:(k:number)=>Station,near:number,high:number):void{
  const side=stop.side,far=near+3.7,from=-6,to=-3,x=(v:number)=>side*v,flip=<T,>(l:T[])=>side>0?l.reverse():l;
  for(let k=from;k<to;k++){const a=at(k),b=at(k+1),ring=(s:Station)=>[[x(far),-RAIL_TOP-.5],[x(far),high-.006],[x(near-.05),high-.006]].map(([u,v])=>beside(s,u!,v!));kit.loft('concrete',flip([ring(a),ring(b)]),false,PAVING);kit.hull([a,b].flatMap(s=>[near-.05,far].flatMap(u=>[-RAIL_TOP-.5,high-.006].map(v=>beside(s,x(u),v)))));}
  const mid=at(from+1),m=outward(mid,side,near+1.85,high),end=(k:number,o:number)=>{const s=at(k);const p=[[near,high-.006],[far,high-.006],[far,-1],[near,-1]].map(([u,v])=>beside(s,x(u!),v!)),inner=beside(at(k-o),x(near+2),0),n=p[1]!.clone().sub(p[0]!).cross(p[3]!.clone().sub(p[0]!));kit.quad('concrete',n.dot(p[0]!.clone().sub(inner))>0?p:[p[0]!,p[3]!,p[2]!,p[1]!],[.55,.54,.51]);};end(from,-1);end(to,1);
  // Ramp along the platform down to the car park.
  {const s=at(to),r=(z:number,y:number)=>[near+.25,far-.35].map(u=>beside(s,x(u),y).add(new THREE.Vector3(s.dx*z,0,s.dz*z))),r0=r(0,high-.006),r1=r(7,-RAIL_TOP+.17),b0=r(0,-1.1),b1=r(7,-1.1),up=(q:THREE.Vector3[],sign:number)=>{const n=q[1]!.clone().sub(q[0]!).cross(q[3]!.clone().sub(q[0]!));kit.quad('concrete',Math.sign(n.y||1)===sign?q:[q[0]!,q[3]!,q[2]!,q[1]!],[.55,.54,.51]);};up([r0[0]!,r0[1]!,r1[1]!,r1[0]!],1);
    const c=[...r0,...r1].reduce((v,q)=>v.add(q),new THREE.Vector3()).multiplyScalar(.25);for(const u of [0,1]){const q=[r0[u]!,r1[u]!,b1[u]!,b0[u]!],n=q[1]!.clone().sub(q[0]!).cross(q[3]!.clone().sub(q[0]!));kit.quad('concrete',n.dot(q[0]!.clone().sub(c))>0?q:[q[0]!,q[3]!,q[2]!,q[1]!],[.5,.49,.46]);}kit.hull([...r0,...r1,...b0,...b1]);}
  // Posts, back wall and roof; the front towards the train stays open.
  const box=(slot:Parameters<Kit['box']>[0],X:number,y:number,z:number,size:[number,number,number],tint:Tint)=>kit.box(slot,within(m,X,y,z),size,tint);
  for(const X of [-3.7,0,3.7])for(const z of [-1.55,1.6]){box('rust',X,1.6,z,[.16,3.2,.16],RUSTY);kit.solid(within(m,X,1.6,z),[.18,3.2,.18]);}
  for(let k=0;k<9;k++)box('sheet',-3.3+k*.83,1.45,1.68,[.82,2.7,.04],k%4===2?[.6,.55,.5]:[.85,.82,.78]);kit.solid(within(m,0,1.45,1.68),[7.5,2.9,.12]);
  kit.box('sheet',within(m,0,3.32,.05,0,.10),[8.4,.05,4.2],[.8,.78,.74]);kit.solid(within(m,0,3.32,.05,0,.10),[8.4,.1,4.2]);for(const z of [-1.55,1.6])box('rust',0,3.12,z,[7.6,.14,.12],RUSTY);
  box('steel',0,3.02,-.2,[1.2,.07,.16],GREY);{const p=new THREE.Vector3(0,2.95,-.2).applyMatrix4(m);out.lamps.push({x:p.x,y:p.y,z:p.z,under:false,stop:stop.id});}
  // The store: racks with crates along the back wall. A scale and a hand cart stand before them.
  for(const X of [-2.3,.2]){for(const y of [.12,.95,1.78])box('planks',X,y,1.15,[2.2,.06,.8],[.8,.78,.72]);for(const u of [-1.08,1.08])for(const z of [.78,1.52])box('steel',X+u,1.1,z,[.06,2.2,.06],[.2,.29,.31]);}
  for(const [X,y,w,h,tint] of [[-2.9,.15,.8,.6,[.42,.40,.30]],[-1.9,.15,.7,.5,[.30,.33,.24]],[-2.6,.98,.9,.55,[.38,.34,.26]],[-.4,.15,.75,.62,[.36,.33,.25]],[.7,.98,.7,.5,[.42,.40,.30]],[-.3,1.81,.8,.42,[.30,.33,.24]]] as const)box('wood',X,y+h/2,1.14,[w,h,.62],tint);kit.solid(within(m,-1.05,1.1,1.15),[4.8,2.2,.84]);
  box('steel',2.7,.05,.6,[1.2,.1,1],GREY);box('steel',2.7,.6,1.15,[.08,1.1,.08],GREY);box('enamel',2.7,1.2,1.12,[.42,.36,.14],[.52,.52,.47]);
  out.store={stop:stop.id,m:within(m,-1.05,1.1,.95),x:mid.p.x,z:mid.p.z};
  // Crane beside the platform edge, its arm over the track.
  const c=outward(at(from-1),side,near-.35,high),arm=near+.2;kit.tube('steel',within(c,0,-.2,0),.17,.14,5.1,12,YELLOW);kit.solid(within(c,0,2.4,0),[.36,5,.36]);kit.box('steel',within(c,0,4.72,-arm/2+.3),[.2,.3,arm],YELLOW);kit.box('rust',within(c,0,4.0,-.75,0,.80),[.1,.1,1.9],RUSTY);kit.box('steel',within(c,0,4.44,-arm+1.2),[.34,.28,.42],RUSTY);kit.tube('steel',within(c,0,3.75,-arm+1.2),.012,.012,.6,5,GREY);kit.box('rust',within(c,0,3.68,-arm+1.2),[.12,.2,.16],RUSTY);
}
/** Beams, mains, cables, a service door and signs in a hall. `near` and `far` are signed distances of its walls. */
export function hallFittings(kit:Kit,at:(k:number)=>Station,near:(k:number)=>number,far:number,side:number,points:number,high:number,top:number,/** Pieces of the platform wall that keep a shut door. */shut:readonly number[]=[-4,3]):void{
  const line=(u:(k:number)=>number,y:number,r:number,slot:'steel'|'plastic'|'rust',tint:Tint)=>{for(let k=-points;k<points;k++){const ring=(q:number)=>Array.from({length:7},(_,j)=>beside(at(q),u(q)+Math.cos(j/7*6.283)*r,y+Math.sin(j/7*6.283)*r));kit.loft(slot,[ring(k+1),ring(k)],true,tint);}};
  line(()=>far-side*.24,top-.95,.11,'steel',[.42,.33,.26]);line(()=>far-side*.2,top-1.2,.05,'steel',GREY);
  for(const [d,r,tint] of [[.09,.03,[.30,.29,.27]],[.16,.036,[.16,.17,.18]],[.23,.026,[.42,.20,.12]]] as const)line(k=>near(k)+side*d,3.44,r,'plastic',tint);
  for(let k=-points;k<points;k++){const tray=(q:number)=>[[0,3.36],[0,3.40],[.3,3.40],[.3,3.36]].map(([d,y])=>beside(at(q),near(q)+side*d!,y!)),rings=[tray(k+1),tray(k)];kit.loft('steel',side>0?rings:rings.reverse(),true,[.46,.47,.46]);const s=at(k),p=beside(s,near(k)+side*.15,3.32);kit.box('steel',frame(p.x,p.y,p.z,s.yaw),[.3,.06,.05],RUSTY);
    if(k%2){// Steel beams between the lamps.
      const a=near(k)+side*.05,b=far-side*.55,c=beside(s,(a+b)/2,top-.11);kit.box('steel',frame(c.x,c.y,c.z,s.yaw),[Math.abs(b-a),.05,.22],[.33,.34,.34]);const w=beside(s,(a+b)/2,top-.24);kit.box('steel',frame(w.x,w.y,w.z,s.yaw),[Math.abs(b-a),.24,.05],[.30,.31,.31]);kit.box('steel',frame(w.x,w.y-.13,w.z,s.yaw),[Math.abs(b-a),.04,.2],[.33,.34,.34]);}}
  // Flat pieces of the platform wall between two points of the line.
  const wall=(k:number,y:number)=>{const p=beside(at(k),far,high+y),q=beside(at(k+1),far,high+y),dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz)||1,nx=dz/l,nz=-dx/l,s=at(k),o=(nx*s.sx+nz*s.sz)*side>0?-1:1;return frame((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,Math.atan2(nx*o,nz*o));};
  for(const k of shut){const m=wall(k,0);for(const [x,y,w,h] of [[-.62,1.05,.1,2.1],[.62,1.05,.1,2.1],[0,2.13,1.34,.1]] as const)kit.box('steel',within(m,x,y,.03),[w,h,.12],[.34,.35,.35]);kit.box('enamel',within(m,0,1.04,.03),[1.14,2.08,.06],[.20,.27,.25]);kit.box('rust',within(m,.42,1.05,.09),[.12,.03,.06],RUSTY);kit.box('enamel',within(m,0,1.62,.07),[.34,.17,.02],[.60,.50,.14]);for(let j=0;j<5;j++)kit.box('steel',within(m,0,.22+j*.07,.07),[.5,.03,.02],[.12,.15,.14]);}
  {const m=wall(1,1.3);kit.box('enamel',within(m,.9,0,.09),[.44,.62,.18],RED);kit.box('steel',within(m,.9,.02,.19),[.3,.36,.02],GREY);kit.box('plastic',within(m,-.9,-.05,.08),[.6,.8,.14],[.24,.27,.27]);for(let j=0;j<3;j++)kit.box('steel',within(m,-1.08+j*.18,.12,.16),[.09,.14,.03],GREY);kit.tube('steel',within(m,-.9,.33,.08),.03,.03,1.3,7,GREY);}
  // Where the trains stop, and the distance painted on the wall behind the track.
  for(const k of [-points+1,points-1]){const s=at(k),p=beside(s,side*1.95,high),m=frame(p.x,p.y,p.z,s.yaw+(k>0?Math.PI:0));kit.tube('steel',m,.03,.03,1.5,7,GREY);kit.box('enamel',within(m,0,1.62,0),[.42,.42,.04],PAINT);kit.box('enamel',within(m,0,1.62,.025),[.3,.3,.01],BLUE);kit.box('enamel',within(m,0,1.62,-.025),[.3,.3,.01],BLUE);kit.solid(within(m,0,.8,0),[.1,1.6,.1]);}
  for(let k=-points+1;k<points;k+=2){const s=at(k),p=beside(s,near(k)+side*.02,1.55);kit.box('enamel',frame(p.x,p.y,p.z,s.yaw),[.02,.16,.5],k%4?[.5,.42,.12]:PAINT);}
}
