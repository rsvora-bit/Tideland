import * as THREE from 'three';
import {TUNNEL} from '../../world/underground';
import type {RailLine} from '../../world/transport';
import type {UnderLamp} from './undergroundAir';
import {Kit,frame,within,type KitSlot} from './kit';

type Tint=readonly [number,number,number];
const LEAF:Tint=[.20,.27,.25],FRAME:Tint=[.34,.35,.35],RUSTY:Tint=[.36,.38,.40],YELLOW:Tint=[.60,.50,.14],PALE:Tint=[.80,.79,.74],GREY:Tint=[.44,.45,.45],WOOD:Tint=[.62,.52,.40],RED:Tint=[.52,.07,.05];
/** Opening of a door: half its width and its height. */
export const DOORWAY={half:.55,high:2.1,/** Thickness of the wall it goes through. */wall:.5} as const;
export type RoomKind='technical'|'store'|'niche'|'stairs';
/** A room behind a door below the ground. `m` stands on the sill, X along the wall, +Z out to the hall or the tunnel. */
export interface MetroRoom{id:string;kind:RoomKind;/** Number of the lit station it belongs to, 0 in a tunnel. */zone:number;m:THREE.Matrix4;/** From the door to both sides, metres. */left:number;right:number;deep:number;high:number;/** Hall it belongs to, in the order of the line, and the point it was cut at. */hall?:number;at?:number}
export interface MetroDoor{id:string;kind:RoomKind;/** Hinge: the leaf reaches along +X and opens towards −Z. */hinge:THREE.Matrix4;root:THREE.Group;/** Corners of the shut leaf. */solid:Float32Array;/** Middle of the way through. */x:number;y:number;z:number}
export interface MetroSwitch{id:string;zone:number;m:THREE.Matrix4}
/** Box of a room for everything that asks what lies below the ground. */
export interface RoomBox{x:number;y:number;z:number;yaw:number;x0:number;x1:number;z0:number;z1:number;high:number}

/** Upright frame on a wall from `a` to `b`, its front towards `inside`. */
export function wallFrame(a:THREE.Vector3,b:THREE.Vector3,inside:THREE.Vector3):THREE.Matrix4{
  const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,nx=dz/l,nz=-dx/l,mx=(a.x+b.x)/2,my=(a.y+b.y)/2,mz=(a.z+b.z)/2,o=(inside.x-mx)*nx+(inside.z-mz)*nz>0?1:-1;return frame(mx,my,mz,Math.atan2(nx*o,nz*o));
}
export const roomBox=(r:MetroRoom):RoomBox=>{const e=r.m.elements;return{x:e[12]!,y:e[13]!,z:e[14]!,yaw:Math.atan2(e[8]!,e[10]!),x0:-r.left,x1:r.right,z0:-DOORWAY.wall-r.deep,z1:.12,high:r.high};};
export function inRoom(r:RoomBox,x:number,y:number,z:number,more=0):boolean{
  const dx=x-r.x,dz=z-r.z;if(Math.abs(dx)>9||Math.abs(dz)>9||y<r.y-.3-more||y>r.y+r.high+.3+more)return false;const c=Math.cos(r.yaw),s=Math.sin(r.yaw),u=dx*c-dz*s,w=dx*s+dz*c;return u>r.x0-more&&u<r.x1+more&&w>r.z0-more&&w<r.z1;
}
/** Enough ground lies over a room, so that nothing of it comes out on a slope. */
export function covered(r:MetroRoom,heightAt:(x:number,z:number)=>number):boolean{
  for(const x of [-r.left-.5,0,r.right+.5])for(const z of [0,-DOORWAY.wall-r.deep/2,-DOORWAY.wall-r.deep-.5]){const p=new THREE.Vector3(x,0,z).applyMatrix4(r.m);if(heightAt(p.x,p.z)<p.y+r.high+1.2)return false;}return true;
}
/** The tubes of a room; they light nothing outside of it. */
export function roomLamps(r:MetroRoom):UnderLamp[]{
  const at=(x:number,z:number,kind:UnderLamp['kind'],flick=0):UnderLamp=>{const p=new THREE.Vector3(x,r.high-.16,z).applyMatrix4(r.m),e=r.m.elements;return{x:p.x,y:p.y,z:p.z,under:true,kind,flick,yaw:Math.atan2(e[8]!,e[10]!)+Math.PI/2,zone:r.zone,room:r.id};},mid=(r.right-r.left)/2,z=-DOORWAY.wall-r.deep/2;
  return r.kind==='niche'?[at(mid,z,'emergency')]:r.kind==='stairs'?[at(mid,-DOORWAY.wall-1.5,'tube',.43)]:[at(mid-1.2,z,'tube'),at(mid+1.2,z,'tube',r.kind==='store'?.31:0)];
}
/** Frame and leaf of a door. The leaf is a thing of its own, painted with the light that falls on it when shut. */
export function hangDoor(kit:Kit,r:MetroRoom,number:number):MetroDoor{
  const {half,high,wall}=DOORWAY,m=r.m,box=(slot:KitSlot,x:number,y:number,z:number,size:[number,number,number],tint:Tint)=>kit.box(slot,within(m,x,y,z),size,tint);
  for(const s of [-1,1]){box('steel',s*(half+.01),high/2,-wall/2+.02,[.07,high,wall+.08],FRAME);box('steel',s*(half+.07),high/2+.03,.02,[.10,high+.14,.07],FRAME);}
  box('steel',0,high+.01,-wall/2+.02,[half*2+.08,.07,wall+.08],FRAME);box('steel',0,high+.07,.02,[half*2+.24,.10,.07],FRAME);box('steel',0,.012,-wall/2,[half*2,.024,wall],[.40,.41,.40]);
  const own=new Kit();own.light=kit.light;own.marks=kit.marks;const leaf=(slot:KitSlot,x:number,y:number,z:number,size:[number,number,number],tint:Tint)=>own.box(slot,within(m,x,y,-.10+z),size,tint),w=half*2-.10,h=high-.06;
  leaf('enamel',0,h/2+.02,0,[w,h,.05],LEAF);for(const f of [-1,1]){const z=f*.03;leaf('enamel',0,1.62,z,[.34,.17,.014],YELLOW);for(let j=0;j<5;j++)leaf('steel',0,.24+j*.07,z,[.5,.03,.02],[.12,.15,.14]);leaf('steel',0,.10,z,[w-.04,.13,.012],GREY);
    leaf('steel',half-.16,1.04,z,[.07,.24,.016],GREY);leaf('steel',half-.20,1.06,z*2.2,[.15,.024,.024],[.62,.62,.60]);leaf('steel',half-.14,1.06,z*1.6,[.024,.024,.05],[.62,.62,.60]);for(let j=0;j<=number%4;j++)leaf('enamel',-.10+j*.065,1.62,z+f*.008,[.026,.10,.006],[.09,.09,.08]);}
  for(const y of [.35,1.05,1.80])leaf('steel',-half+.035,y,.028,[.05,.12,.03],[.5,.5,.48]);
  const hinge=within(m,-half+.03,0,-.10),group=new THREE.Group(),shape=own.build('metro');group.name=`Door ${r.id}`;hinge.decompose(group.position,group.quaternion,group.scale);shape.matrixAutoUpdate=false;shape.matrix.copy(hinge).invert();group.add(shape);
  const corners=[-1,1].flatMap(x=>[0,high].flatMap(y=>[-.05,.05].map(z=>new THREE.Vector3(x*half,y,-.10+z).applyMatrix4(m)))),mid=new THREE.Vector3(0,1.05,-wall/2).applyMatrix4(m);
  return{id:r.id,kind:r.kind,hinge,root:group,solid:new Float32Array(corners.flatMap(p=>[p.x,p.y,p.z])),x:mid.x,y:mid.y,z:mid.z};
}
/** Lever with a coloured lamp in a grey box; the same thing in stations, rooms and on the rigs. */
export function switchBox(kit:Kit,m:THREE.Matrix4):void{
  kit.box('steel',within(m,0,0,.05),[.24,.34,.10],[.36,.38,.37]);kit.box('steel',within(m,0,0,.104),[.20,.30,.012],[.50,.51,.49]);kit.box('enamel',within(m,0,.21,.03),[.30,.06,.012],YELLOW);kit.tube('steel',within(m,0,.17,.05),.018,.018,1.0,7,GREY);kit.box('steel',within(m,0,-.02,.112),[.07,.15,.012],[.10,.10,.10]);
}
/** Floor, ceiling, walls and everything that stands in a room. Returns places for loot. */
export function buildRoom(kit:Kit,r:MetroRoom,wallTint:Tint,lowTint:Tint,shell=true):{suffix:string;m:THREE.Matrix4}[]{
  const {half,high:door,wall}=DOORWAY,{m,left,right,deep,high}=r,z0=-wall,z1=-wall-deep,box=(slot:KitSlot,x:number,y:number,z:number,size:[number,number,number],tint:Tint,yaw=0,pitch=0,roll=0)=>kit.box(slot,within(m,x,y,z,yaw,pitch,roll),size,tint),solid=(x:number,y:number,z:number,size:[number,number,number],yaw=0)=>kit.solid(within(m,x,y,z,yaw),size),p=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z).applyMatrix4(m),wide=left+right,mid=(right-left)/2;
  const loot:{suffix:string;m:THREE.Matrix4}[]=[];
  if(shell){
    kit.quad('concrete',[p(-left,0,z0),p(right,0,z0),p(right,0,z1),p(-left,0,z1)],[.46,.45,.42]);kit.quad('concrete',[p(-left,high,z1),p(right,high,z1),p(right,high,z0),p(-left,high,z0)],PALE);
    for(const [y0,y1,tint] of [[0,1.1,lowTint],[1.1,high,wallTint]] as const){kit.quad('concrete',[p(-left,y0,z1),p(right,y0,z1),p(right,y1,z1),p(-left,y1,z1)],tint);kit.quad('concrete',[p(-left,y0,z0),p(-left,y0,z1),p(-left,y1,z1),p(-left,y1,z0)],tint);kit.quad('concrete',[p(right,y0,z1),p(right,y0,z0),p(right,y1,z0),p(right,y1,z1)],tint);
      for(const [a,b] of [[-left,-half],[half,right]] as const)kit.quad('concrete',[p(b,y0,z0),p(a,y0,z0),p(a,y1,z0),p(b,y1,z0)],tint);}
    kit.quad('concrete',[p(half,door,z0-.002),p(-half,door,z0-.002),p(-half,high,z0-.002),p(half,high,z0-.002)],wallTint);
    solid(mid,-.2,(z0+z1)/2-.02,[wide+.8,.4,deep+.5]);solid(mid,high+.2,(z0+z1)/2,[wide+.8,.4,deep+.6]);solid(mid,high/2,z1-.2,[wide+.8,high,.4]);solid(-left-.2,high/2,(z0+z1)/2,[.4,high,deep]);solid(right+.2,high/2,(z0+z1)/2,[.4,high,deep]);}
  const conduit=(x:number,y0:number,y1:number,z:number,tint:Tint=GREY)=>kit.tube('steel',within(m,x,y0,z),.022,.022,y1-y0,6,tint);
  const shelves=(x:number,z:number,w:number,yaw=0)=>{const s=within(m,x,0,z,yaw),b=(slot:KitSlot,u:number,y:number,q:number,size:[number,number,number],tint:Tint,turn=0)=>kit.box(slot,within(s,u,y,q,turn),size,tint);for(const u of [-1,1])for(const q of [-.21,.21])b('steel',u*(w/2-.02),1,q,[.04,2,.04],GREY);for(const u of [-1,1])b('steel',u*(w/2-.02),1.5,0,[.02,.02,.42],GREY);
    for(let k=0;k<4;k++){const y=.16+k*.58;b('sheet',0,y,0,[w,.03,.46],[.62,.62,.58]);b('steel',0,y-.02,.23,[w,.05,.02],GREY);for(let j=0;j<Math.floor(w/.42);j++){const h=(j*37+k*53+Math.round(w*10))%7,u=-w/2+.26+j*.42;if(h===0||k===3&&h>4)continue;if(h<3)b('wood',u,y+.14,.0,[.33,.25,.34],[.55+h*.06,.47+h*.05,.36],(h-1)*.08);else if(h<5)b('enamel',u,y+.12,.02,[.30,.21,.28],h===3?[.16,.24,.20]:[.42,.12,.07],.05*(h-4));else if(h===5){for(const q of [-.08,.08])kit.tube('enamel',within(s,u+q,y+.015,.05),.06,.06,.19,10,q>0?[.55,.42,.08]:[.14,.22,.34]);}else b('canvas',u,y+.09,0,[.34,.16,.30],[.56,.50,.38],.2);}}
    kit.solid(within(s,0,1,0),[w,2,.46]);};
  const barrel=(x:number,z:number,tint:Tint,lying=false)=>{const s=lying?within(m,x,.29,z,.7,0,Math.PI/2):within(m,x,0,z);kit.tube('rust',s,.285,.285,.86,16,tint);for(const y of [.02,.28,.57,.83])kit.tube('steel',within(s,0,y,0),.297,.297,.025,16,GREY,false);kit.solid(within(s,0,.43,0),[.5,.86,.5]);};
  const cabinet=(x:number,z:number,yaw:number,w:number,h:number)=>{const s=within(m,x,0,z,yaw),b=(slot:KitSlot,u:number,y:number,q:number,size:[number,number,number],tint:Tint)=>kit.box(slot,within(s,u,y,q),size,tint);b('concrete',0,.05,0,[w+.04,.10,.42],[.4,.39,.37]);b('enamel',0,.10+h/2,0,[w,h,.38],[.32,.37,.35]);b('enamel',0,.10+h/2,.195,[w-.06,h-.06,.02],[.38,.43,.41]);b('steel',w/2-.09,.10+h*.52,.215,[.03,.16,.03],[.6,.6,.58]);for(let j=0;j<4;j++)b('steel',0,.26+j*.05,.21,[w-.22,.018,.012],[.10,.12,.12]);b('enamel',0,h-.24,.21,[.15,.13,.01],YELLOW);kit.solid(within(s,0,h/2,0),[w,h+.1,.40]);};
  if(r.kind==='technical'){
    // Fuses: three open rows behind a frame, their conduits, and the main switch of the station.
    const f=within(m,mid,1.42,z1+.10);kit.box('steel',f,[1.7,1.15,.16],[.30,.32,.32]);kit.box('steel',within(f,0,0,.085),[1.56,1.01,.012],[.12,.13,.13]);
    for(let row=0;row<3;row++){kit.box('plastic',within(f,0,.32-row*.33,.10),[1.44,.05,.03],[.42,.42,.38]);for(let k=0;k<13;k++){const on=(row*5+k*7)%11>1;kit.box('plastic',within(f,-.66+k*.11,.32-row*.33,.115),[.085,.17,.05],[.56,.55,.49]);kit.box('plastic',within(f,-.66+k*.11,.32-row*.33+(on?.025:-.025),.148),[.03,.05,.03],on?[.05,.05,.05]:[.55,.08,.05]);}kit.box('enamel',within(f,0,.20-row*.33,.095),[1.44,.035,.006],PALE);}
    for(let k=0;k<6;k++)conduit(mid-.7+k*.28,2.0,high,z1+.09,k%3?GREY:RUSTY);kit.box('enamel',within(f,0,.70,.02),[.62,.15,.02],YELLOW);
    cabinet(-left+.30,z1+1.2,Math.PI/2,.9,1.9);cabinet(-left+.30,z1+2.15,Math.PI/2,.9,1.9);
    // Transformer with cooling ribs behind a low rail.
    box('enamel',right-.62,.72,z1+.75,[.84,1.1,.8],[.24,.31,.29]);for(let k=0;k<7;k++)box('steel',right-.62,.70,z1+.38+k*.125,[1.02,.86,.03],[.28,.34,.32]);for(const u of [-.24,0,.24]){kit.tube('plastic',within(m,right-.62+u,1.27,z1+.7),.045,.03,.24,9,[.40,.14,.08]);conduit(right-.62+u,1.5,high,z1+.7,[.16,.17,.18]);}box('concrete',right-.62,.08,z1+.75,[1.16,.16,1.1],[.42,.41,.39]);solid(right-.62,.7,z1+.75,[1.1,1.4,1.0]);
    // Bench with a vice, a stool, tools on a board, a drum of cable.
    box('planks',right-.32,.88,-wall-1.35,[.62,.06,1.6],WOOD);for(const q of [-.72,.72])for(const u of [-.24,.24])box('steel',right-.32+u,.43,-wall-1.35+q,[.05,.86,.05],GREY);box('sheet',right-.32,.24,-wall-1.35,[.56,.03,1.46],GREY);box('steel',right-.30,.99,-wall-.86,[.16,.14,.22],[.20,.27,.31]);kit.tube('steel',within(m,right-.52,.98,-wall-.86,0,0,Math.PI/2),.012,.012,.26,6,[.6,.6,.6]);solid(right-.32,.45,-wall-1.35,[.62,.9,1.6]);
    box('wood',right-.03,1.55,-wall-1.35,[.03,.62,1.3],[.46,.38,.29]);for(let k=0;k<6;k++){box('steel',right-.06,1.56-(k%3)*.05,-wall-.88-k*.19,[.02,.26+(k%2)*.12,.035],[.5,.5,.49]);box('wood',right-.06,1.40-(k%3)*.05,-wall-.88-k*.19,[.026,.14,.045],k%2?RED:[.5,.38,.2]);}
    {const s=within(m,-left+.75,.0,-wall-.55);kit.tube('wood',s,.36,.36,.05,18,WOOD);kit.tube('plastic',within(s,0,.05,0),.24,.24,.32,16,[.09,.09,.10]);kit.tube('wood',within(s,0,.37,0),.36,.36,.05,18,WOOD);kit.solid(within(s,0,.21,0),[.6,.42,.6]);}
    loot.push({suffix:'fuses-crate',m:within(m,mid-.2,0,-wall-deep+1.25,.25)});
  }else if(r.kind==='store'){
    shelves(mid-.7,z1+.27,1.75);shelves(mid+1.15,z1+.27,1.75);shelves(-left+.27,z1+1.9,1.55,Math.PI/2);
    barrel(right-.36,z1+1.05,[.13,.24,.34]);barrel(right-.38,z1+1.70,[.44,.15,.07]);barrel(right-.94,z1+1.28,[.16,.26,.20]);barrel(right-.7,-wall-.62,[.40,.30,.10],true);
    box('wood',mid-.25,.07,z1+1.75,[1.2,.14,1.0],[.5,.42,.31]);for(const [u,y,q,t] of [[-.28,.40,-.1,.05],[.30,.36,.12,-.12],[-.18,.92,-.05,.3]] as const){box('planks',mid-.25+u,y,z1+1.75+q,[.54,y>.5?.44:.50-(u>0?.08:0),.54],WOOD,t);box('steel',mid-.25+u,y,z1+1.75+q,[.555,.035,.555],GREY,t);}solid(mid-.25,.55,z1+1.75,[1.2,1.1,1.0]);
    for(let k=0;k<4;k++)box('canvas',-left+.42+(k%2)*.05,.11+Math.floor(k/2)*.17,-wall-.45-(k%2)*.42,[.62,.18,.40],[.55+.03*k,.49+.03*k,.37],.1*(k-1));solid(-left+.45,.2,-wall-.66,[.7,.4,.9]);
    loot.push({suffix:'store-crate',m:within(m,mid+1.0,0,-wall-1.15,-.3)},{suffix:'store-barrel',m:within(m,-left+.5,0,z1+.5)});
  }else if(r.kind==='stairs'){
    // The dead room under the upper flight: what the cleaners left.
    shelves(mid-.05,-wall-2.9,1.7);barrel(-left+.42,-wall-.7,[.16,.26,.20]);barrel(-left+.44,-wall-1.36,[.13,.24,.34]);
    for(const [u,t] of [[.0,.10],[.14,-.06]] as const){kit.tube('wood',within(m,right-.22,.05,-wall-.55-u,0,0,t),.014,.014,1.45,6,WOOD);kit.box('canvas',within(m,right-.22,.06,-wall-.55-u),[.30,.09,.08],[.5,.47,.40]);}
    kit.tube('sheet',within(m,right-.32,0,-wall-1.1),.13,.16,.28,14,GREY);kit.solid(within(m,right-.32,.14,-wall-1.1),[.3,.28,.3]);loot.push({suffix:'stairs-crate',m:within(m,right-.55,0,-wall-1.75,.2)});
  }else{
    // Niche in the wall of a tunnel: relay box, valve of the water main, a shelf.
    box('steel',mid-.45,1.35,z1+.12,[.62,.82,.22],[.32,.35,.34]);box('steel',mid-.45,1.35,z1+.235,[.54,.74,.014],[.42,.45,.44]);box('glow',mid-.62,1.80,z1+.18,[.05,.05,.05],[1,.22,.05]);for(const u of [-.16,0,.16])conduit(mid-.45+u,1.76,high,z1+.10);
    const v=within(m,mid+.52,0,z1+.24);kit.tube('steel',v,.07,.07,high,10,RUSTY);kit.tube('steel',within(v,0,.95,0),.12,.12,.16,10,GREY);const wheel=within(v,0,1.03,.22,0,Math.PI/2);kit.tube('steel',within(v,0,1.03,.05,0,Math.PI/2),.022,.022,.17,6,GREY);const rim=Array.from({length:15},(_,k)=>{const a=k/14*Math.PI*2;return Array.from({length:6},(_,q)=>{const b=q/6*Math.PI*2,d=.15+Math.cos(b)*.016;return new THREE.Vector3(Math.cos(a)*d,Math.sin(b)*.016,Math.sin(a)*d).applyMatrix4(wheel);});});kit.loft('steel',rim.reverse(),true,RED);for(const a of [0,1.05,2.1])kit.box('steel',within(wheel,0,0,0,a),[.29,.014,.022],RED);
    kit.solid(within(v,0,high/2,.05),[.3,high,.4]);box('sheet',-left+.18,1.25,-wall-.75,[.32,.03,.8],GREY);kit.tube('enamel',within(m,-left+.18,1.265,-wall-.55),.06,.06,.17,10,[.55,.42,.08]);box('wood',-left+.18,1.35,-wall-.88,[.24,.17,.32],WOOD);box('plastic',-left+.24,.13,-wall-.6,[.3,.26,.4],[.13,.16,.17]);
  }
  return loot;
}
/** What lies in the rooms of a deep station: tools beside the fuses, food in the store. The places are those `buildRoom` keeps free; they are known before the room is built. */
export function deepLoot(rooms:readonly MetroRoom[]):{id:string;x:number;y:number;z:number;yaw:number}[]{
  return rooms.flatMap(r=>{const mid=(r.right-r.left)/2,W=DOORWAY.wall,m=r.kind==='technical'?within(r.m,mid-.2,0,-W-r.deep+1.25,.25):r.kind==='store'?within(r.m,mid+1,0,-W-1.15,-.3):null;if(!m)return[];const e=m.elements;return[{id:`${r.id}-${r.kind==='technical'?'chest':'crate'}`,x:e[12]!,y:e[13]!,z:e[14]!,yaw:Math.atan2(e[8]!,e[10]!)}];});
}
/** Flat wall from `a` to `b` (its floor) with a doorway in the middle. The rows of a pattern go on from the walls beside it: `along` are the metres of the way at both ends. */
export function doorWall(kit:Kit,slot:(tint:Tint)=>KitSlot,a:THREE.Vector3,b:THREE.Vector3,inside:THREE.Vector3,bands:readonly {from:number;to:number;tint:Tint;/** Metres it stands out. */out?:number;slot?:KitSlot}[],along:readonly [number,number]=[0,a.distanceTo(b)],solid:readonly [number,number]|null=null,thick:number=DOORWAY.wall):void{
  const D=DOORWAY,long=Math.hypot(b.x-a.x,b.z-a.z),t0=.5-D.half/long,t1=.5+D.half/long,n=new THREE.Vector3(b.z-a.z,0,a.x-b.x).normalize();if(n.dot(inside.clone().sub(a))<0)n.negate();
  const p=(t:number,y:number,out:number)=>a.clone().lerp(b,t).addScaledVector(n,out).setY(a.y+(b.y-a.y)*t+y),front=b.clone().sub(a).setY(0).cross(new THREE.Vector3(0,1,0)).dot(n)>0;
  const cut=(from:number,to:number,make:(u0:number,u1:number,y0:number,y1:number)=>void)=>{for(const [u0,u1,y0,y1] of [[0,t0,from,to],[t1,1,from,to],[t0,t1,Math.max(from,D.high),to]] as const)if(y1-y0>.004)make(u0,u1,y0,y1);};
  for(const {from,to,tint,out=0,slot:own} of bands)cut(from,to,(u0,u1,y0,y1)=>{const c:[number,number][]=[[u0,y0],[u1,y0],[u1,y1],[u0,y1]];if(!front)c.reverse();kit.quad(own??slot(tint),c.map(([t,y])=>p(t,y,out)),tint,c.map(([t,y])=>[along[0]+(along[1]-along[0])*t,to-y] as const));});
  if(solid)cut(solid[0],solid[1],(u0,u1,y0,y1)=>kit.hull([u0,u1].flatMap(t=>[y0,y1].flatMap(y=>[p(t,y,0),p(t,y,-thick)]))));
}
/** Points of the tunnels at which a service door leads into a niche. */
export const nicheAt=(line:RailLine,i:number):boolean=>i%19===7&&line.bed[i]==='tunnel';
export const NICHE={left:1.05,right:1.05,deep:1.55,high:2.35,foot:TUNNEL.floor} as const;

/** A bench as on any old station: cast feet, a bent frame and thin boards with gaps. Faces +Z. */
export function bench(kit:Kit,m:THREE.Matrix4,long:number,iron:Tint=[.20,.22,.22],board:Tint=[.60,.52,.42]):void{
  const feet=long>2.2?[-long/2+.25,0,long/2-.25]:[-long/2+.25,long/2-.25],bar=(u:number,a:readonly [number,number],b:readonly [number,number],w=.045,t=.028)=>{const dy=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dy,dz);kit.box('steel',within(m,u,(a[0]+b[0])/2,(a[1]+b[1])/2,0,Math.atan2(dz,dy)),[w,l+t*.6,t],iron);};
  for(const u of feet){bar(u,[.015,-.30],[.015,.22]);bar(u,[.02,.19],[.42,.21]);bar(u,[.02,-.27],[.40,-.17]);bar(u,[.405,.24],[.395,-.20]);bar(u,[.38,-.18],[.90,-.33]);if(u!==0){bar(u,[.42,.21],[.63,.19]);bar(u,[.635,.22],[.645,-.24],.05,.024);}for(const z of [-.24,.17])kit.box('steel',within(m,u,.008,z),[.12,.016,.07],iron);}
  for(let k=0;k<5;k++)kit.box('planks',within(m,0,.428+(k===4?-.006:0)-(k===0?.004:0),-.15+k*.086,0,k===4?.16:-.02),[long,.022,.070],[board[0]+.03*(k%2),board[1]+.03*(k%2),board[2]+.02*(k%2)]);
  for(let k=0;k<4;k++){const y=.54+k*.092;kit.box('planks',within(m,0,y,-.205-(y-.42)*.29,0,-.28),[long,.070,.020],[board[0]+.03*((k+1)%2),board[1]+.03*((k+1)%2),board[2]+.02*((k+1)%2)]);}
  kit.solid(within(m,0,.22,0),[long,.44,.46]);kit.solid(within(m,0,.66,-.28),[long,.48,.10]);
}
