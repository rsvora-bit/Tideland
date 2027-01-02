import * as THREE from 'three';
import {LINK,MEZZANINE,deepTurns,mezzanineOf} from '../../world/deepRail';
import type {RailStop} from '../../world/transport';
import type {UnderLamp} from './undergroundAir';
import {away,type Motif,type RailWorks} from './railWorks';
import {entranceHouse,type HouseStyle} from './metroEntrance';
import type {IslandCharacter} from '../../world/islandCamps';
import {bench,switchBox} from './metroRooms';
import {frame,within,type Kit,type KitSlot} from './kit';

/** The parts of a station that lies far below the ground: stairs with several turns, a hall for tickets on the way, the passage to an older station, the house above. */
type Tint=readonly [number,number,number];
type P3=THREE.Vector3;
const PALE:Tint=[.85,.84,.79],FLOOR:Tint=[.5,.49,.46],GREY:Tint=[.44,.46,.46],RUSTY:Tint=[.36,.38,.40],WOOD:Tint=[.62,.52,.40],GLOW:Tint=[.92,1,.84];
const W=3,L=6,/** Level part of the shaft at both ends of a flight. */END=4;
/** Light is kept in the corners of a surface, so no piece of a wall may be larger than this. */
const PIECE=2.7;
const placeOf=(stop:RailStop)=>{const e=stop.entrance!,m=frame(e.x,0,e.z,e.yaw),X=(v:number)=>-stop.side*v;return{e,m,X,at:(x:number,y:number,z:number)=>new THREE.Vector3(X(x),y,z).applyMatrix4(m)};};
const wallSlot=(look:Motif)=>(slot:KitSlot,tint:Tint):KitSlot=>look.pattern===2&&slot==='enamel'&&(tint===look.tile||tint===look.low)?'concrete':slot;

/** Tubes of the stairs and the hall for tickets; the hall of the platform hangs its own. */
export function deepLamps(stop:RailStop,low:number,zone:number):UnderLamp[]{
  const {e,at}=placeOf(stop),{turns,rise}=deepTurns(e.y-low),out:UnderLamp[]=[],put=(x:number,y:number,z:number,flick=0,turn=Math.PI/2,kind:UnderLamp['kind']='tube')=>{const p=at(x,y,z);out.push({x:p.x,y:p.y,z:p.z,under:true,kind,flick,yaw:e.yaw+turn,zone});};
  for(let t=0;t<turns;t++){const y=low+t*rise;put(t?0:-1.5,y+2.78,-L+.14,t%3===2?.17:0);put(0,y+rise/2+2.45,L-.14,t%4===1?.29:0);/* one on each side wall, half way up a flight */put(-W+.12,y+rise*.25+2.5,0,0,0);put(W-.12,y+rise*.75+2.5,0,0,0);}
  if(stop.link){put(0,e.y+2.5,2.5);put(1.5,e.y+2.4,-4.6);for(const z of [-9.4,-13.2,-17])put(1.5,e.y+LINK.high-.12,z,z<-16?.23:0);put(4,e.y+LINK.high-.12,-6-LINK.long+.2);}else out.push({x:e.x,y:e.y+2.75,z:e.z,under:true,kind:'tube',flick:0,zone});
  const hall=mezzanineOf(stop,low);if(hall)for(const [x,z] of [[-2.6,-8.6],[2.6,-8.6],[-2.6,-13.6],[2.6,-13.6]] as const)put(x,hall.y+MEZZANINE.high-.16,z,x>0&&z< -10?.37:0);
  return out;
}
interface Gap{from:number;to:number;y0:number;y1:number}
/** Upright wall from `a` to `b` in small pieces, with openings; `inside` lies before its face. */
function wall(kit:Kit,slot:(tint:Tint)=>KitSlot,a:P3,b:P3,y0:number,y1:number,inside:P3,tint:(y:number)=>Tint,cuts:readonly number[]=[],gaps:readonly Gap[]=[],thick=.4):void{
  const long=Math.hypot(b.x-a.x,b.z-a.z),n=new THREE.Vector3(b.z-a.z,0,a.x-b.x).normalize();if(n.dot(inside.clone().sub(a).setY(0))<0)n.negate();const face=b.clone().sub(a).setY(0).cross(new THREE.Vector3(0,1,0)).dot(n)>0,p=(u:number,y:number,out=0)=>new THREE.Vector3(a.x+(b.x-a.x)*u/long+n.x*out,y,a.z+(b.z-a.z)*u/long+n.z*out);
  const marks=(from:number,to:number,more:readonly number[])=>[...new Set([from,to,...more.filter(v=>v>from+.01&&v<to-.01)])].sort((q,r)=>q-r),us=marks(0,long,gaps.flatMap(g=>[g.from,g.to])),ys=marks(y0,y1,[...cuts,...gaps.flatMap(g=>[g.y0,g.y1])]);
  for(let i=1;i<us.length;i++)for(let j=1;j<ys.length;j++){const u0=us[i-1]!,u1=us[i]!,v0=ys[j-1]!,v1=ys[j]!;if(gaps.some(g=>u0>=g.from-.01&&u1<=g.to+.01&&v0>=g.y0-.01&&v1<=g.y1+.01))continue;
    const cols=Math.max(1,Math.ceil((u1-u0)/PIECE)),rows=Math.max(1,Math.ceil((v1-v0)/PIECE)),c=tint((v0+v1)/2);for(let q=0;q<cols;q++)for(let r=0;r<rows;r++){const a0=u0+(u1-u0)*q/cols,a1=u0+(u1-u0)*(q+1)/cols,b0=v0+(v1-v0)*r/rows,b1=v0+(v1-v0)*(r+1)/rows,s=[[a0,b0],[a1,b0],[a1,b1],[a0,b1]] as [number,number][];if(!face)s.reverse();kit.quad(slot(c),s.map(([u,y])=>p(u,y)),c,s);}
    if(thick)kit.hull([u0,u1].flatMap(u=>[v0,v1].flatMap(y=>[p(u,y),p(u,y,-thick)])));}
}
/** A level surface in small pieces, seen from above or from below, and its solid. */
function level(kit:Kit,slot:KitSlot,at:(x:number,y:number,z:number)=>P3,x0:number,x1:number,z0:number,z1:number,y:number,up:boolean,tint:Tint,solid=true):void{
  const cols=Math.max(1,Math.ceil((x1-x0)/PIECE)),rows=Math.max(1,Math.ceil((z1-z0)/PIECE));for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const a=x0+(x1-x0)*i/cols,b=x0+(x1-x0)*(i+1)/cols,c=z0+(z1-z0)*j/rows,d=z0+(z1-z0)*(j+1)/rows;away(kit,slot,[at(a,y,c),at(b,y,c),at(b,y,d),at(a,y,d)],at((a+b)/2,y+(up?-1:1),(c+d)/2),tint);}
  if(solid)kit.hull([x0,x1].flatMap(x=>[z0,z1].flatMap(z=>[at(x,y,z),at(x,y+(up?-.3:.3),z)])));
}
/** From the platform up to the floor of the house, or to the passage of an older station. In the frame of the shaft X points away from the line and Z along it. */
export function deepStairs(kit:Kit,out:RailWorks,stop:RailStop,low:number,opening:readonly P3[],look:Motif,zone:number):void{
  const {e,m,X,at}=placeOf(stop),slots=wallSlot(look),G=e.y,{turns,rise:H}=deepTurns(G-low),hall=mezzanineOf(stop,low),linked=!!stop.link,box=(slot:KitSlot,x:number,y:number,z:number,size:[number,number,number],tint:Tint,skip:number[]=[])=>kit.box(slots(slot,tint),within(m,X(x),y,z),size,tint,skip),solid=(x:number,y:number,z:number,size:[number,number,number])=>kit.solid(within(m,X(x),y,z),size);
  for(const t of [look.tile,look.low,look.floor])kit.looks.set(t,look.pattern);
  const run=END*2,steps=Math.round(H/2/.19),flight=(x:number,y0:number,dir:1|-1)=>{for(let k=0;k<steps;k++)box('concrete',x,y0+(k+1)*H/2/steps-.35,dir*(-END+(k+.5)*run/steps),[2.8,.7,run/steps+.01],k===0||k===steps-1?[.62,.52,.2]:[.56,.55,.52],[2,3]);
    kit.hull([[-END,y0],[-END,y0-.7],[END,y0+H/2],[END,y0+H/2-.9]].flatMap(([z,y])=>[-1.45,1.45].map(u=>at(x+u,y!,dir*z!))));
    // A rail on the middle wall and one on the wall of the shaft, on short brackets.
    const slope=Math.atan2(H/2,run),long=Math.hypot(H/2,run);for(const u of [Math.sign(x)*.17,Math.sign(x)*(W-.08)]){kit.box('steel',within(m,X(u),y0+H/4+.98,0,0,-dir*slope),[.05,.05,long],GREY);for(let k=0;k<4;k++){const z=-3+k*2;box('steel',u,y0+H/4+.93+dir*z*H/2/run,z,[.10,.05,.05],RUSTY);}}};
  const slab=(y:number,z0:number,z1:number,x0=-W,x1=W)=>{const mid=(z0+z1)/2;box('concrete',(x0+x1)/2,y-.15,mid,[x1-x0,.3,z1-z0],FLOOR);solid((x0+x1)/2,y-.15,mid,[x1-x0,.3,z1-z0]);};
  level(kit,'concrete',at,-W,W,-L,L,low,true,look.floor);
  for(let t=0;t<turns;t++){const y=low+t*H;flight(-1.5,y,1);flight(1.5,y+H/2,-1);slab(y+H/2,END,L);if(t+1<turns)slab(y+H,-L,-END);
    // Stripes on the wall count the turns up to the open air.
    for(let k=0;k<turns-t;k++)box('enamel',-1.1+k*.24,y+H/2+1.55,L-.012,[.12,.46,.02],look.line);}
  slab(G,-L,-END,linked?-W:0,W);
  // Walls of the shaft. Below a house they end under its floor, below the ground they carry a ceiling.
  const top=linked?G+2.72:G-.02,tint=(y:number):Tint=>y<low+1.1?look.low:look.tile,mid=at(0,low,0),cuts=[low+1.1],s=(t:Tint)=>slots('enamel',t);
  wall(kit,s,at(W,0,-L),at(W,0,L),low-.02,top,mid,tint,cuts);wall(kit,s,at(-W,0,L),at(W,0,L),low-.02,top,mid,tint,cuts);wall(kit,s,at(-W,0,-L),at(-W,0,L),low-.02,top,mid,tint,cuts,[{from:0,to:L-END,y0:low-.02,y1:low+2.6}]);
  wall(kit,s,at(-W,0,-L),at(W,0,-L),low-.02,top,mid,tint,cuts,[...(hall?[{from:W-MEZZANINE.door,to:W+MEZZANINE.door,y0:hall.y,y1:hall.y+2.55}]:[]),...(linked?[{from:W+1.5-LINK.half,to:W+1.5+LINK.half,y0:G,y1:G+2.4}]:[])]);
  for(let t=0;t<turns;t++)for(const y of [low+t*H+H/2,low+(t+1)*H])if(y<top-1.4)for(const x of [-W+.008,W-.008])box('enamel',x,y+1.1,0,[.016,.12,L*2],look.line);
  // One wall between the flights, all the way up.
  for(let k=0;k<8;k++){const z=-3.5+k,high=G-(k+.5)*H/16+1.05;for(const f of [-1,1])wall(kit,s,at(f*.1,0,z-.5),at(f*.1,0,z+.5),low-.02,high,at(f*2,0,z),tint,cuts,[],0);box('concrete',0,high+.03,z,[.28,.08,1.01],PALE);for(let y=low;y<high;y+=6)solid(0,(y+Math.min(high,y+6))/2,z,[.2,Math.min(high,y+6)-y,1]);}
  for(const [z,high] of [[-END,G-H/32+1.05],[END,G-H*15/32+1.05]] as const)wall(kit,s,at(-.1,0,z),at(.1,0,z),low-.02,high,at(0,0,z*2),tint,cuts,[],0);
  if(linked){level(kit,'concrete',at,-W,W,-L,L,top,false,PALE);/* a wall with a rail before the open first flight */box('concrete',-1.55,G+.5,-END+.05,[2.9,1,.16],PALE);solid(-1.55,.5+G,-END+.05,[2.9,1,.16]);linkWay(kit,out,stop,look,zone);}
  if(hall)mezzanine(kit,out,stop,hall.y,look,zone);
  passage(kit,m,X,low,opening,look);
  // What lies at the foot, beside the way: nobody has cleaned here for years.
  bench(kit,within(m,X(1.5),low,4.9,Math.PI),2.1);kit.box('rust',within(m,X(2.5),low+.32,3.1,.3),[.6,.62,.6],RUSTY);solid(2.5,low+.31,3.1,[.6,.62,.6]);
}
/** The hall may bend, the stairs do not: this short way is drawn from the real corners of the opening. */
function passage(kit:Kit,m:THREE.Matrix4,X:(v:number)=>number,low:number,far:readonly P3[],look:Motif):void{
  const slots=wallSlot(look),{tile:TILE,low:BLUE}=look,world=(x:number,z:number)=>new THREE.Vector3(X(x),0,z).applyMatrix4(m),near=[world(-W,-L),world(-W,-END)],inside=[...near,...far].reduce((v,p)=>v.add(p),new THREE.Vector3()).multiplyScalar(.25),up=(p:P3,y:number)=>p.clone().setY(y+p.y),middle=inside.clone().setY(low+1.3);
  const piece=(slot:'concrete'|'enamel',pts:P3[],tint:Tint)=>{const c=pts.reduce((v,p)=>v.add(p),new THREE.Vector3()).multiplyScalar(1/pts.length),behind=c.clone().multiplyScalar(2).sub(middle);away(kit,slots(slot,tint) as 'concrete'|'enamel',pts,behind,tint);const n=pts[1]!.clone().sub(pts[0]!).cross(pts[2]!.clone().sub(pts[0]!)).normalize();if(n.dot(c.clone().sub(middle))<0)n.negate();kit.hull([...pts,...pts.map(p=>p.clone().addScaledVector(n,.35))]);};
  piece('concrete',[near[0]!,near[1]!,far[1]!,far[0]!].map(p=>up(p,low)),look.floor);piece('concrete',[near[0]!,near[1]!,far[1]!,far[0]!].map(p=>up(p,low+2.6)),PALE);
  for(const k of [0,1])for(const [y0,y1,tint] of [[low,low+1.1,BLUE],[low+1.1,low+2.6,TILE]] as const)piece('enamel',[up(near[k]!,y0),up(far[k]!,y0),up(far[k]!,y1),up(near[k]!,y1)],tint);
}
/** From the head of the deep stairs to the foot of the stairs of the older station. */
function linkWay(kit:Kit,out:RailWorks,stop:RailStop,look:Motif,zone:number):void{
  const {e,m,X,at}=placeOf(stop),slots=wallSlot(look),G=e.y,x0=1.5-LINK.half,x1=1.5+LINK.half,z0=-L,z1=-L-LINK.long-.4,z2=z1+LINK.lobby,x2=LINK.aside-.2,mid=at(1.5,0,(z0+z1)/2),lobby=at((x1+x2)/2,0,(z1+z2)/2),tint=(y:number):Tint=>y<G+1.1?look.low:look.tile;
  const side=(ax:number,az:number,bx:number,bz:number,inside:P3,thick=.4)=>wall(kit,t=>slots('enamel',t),at(ax,0,az),at(bx,0,bz),G,G+LINK.high,inside,tint,[G+1.1],[],thick);
  side(x0,z0,x0,z1,mid);side(x1,z0,x1,z2,mid);side(x0,z1,x1,z1,mid);/* a lobby leads round the rooms of the old station to its doorway */side(x1,z2,x2,z2,lobby,.16);side(x2,z2,x2,z1-.4,lobby);side(x1+.1,z1,x1+.1,z1-.4,lobby);
  for(const [a,b,c,d] of [[x0,x1,z1,z0],[x1,x2,z1-.4,z2]] as const){level(kit,'concrete',at,a,b,c,d,G,true,look.floor);level(kit,'concrete',at,a,b,c,d,G+LINK.high,false,PALE);}
  // Frames of steel every few metres, a cable along the ceiling, a sign over each end.
  for(let z=z0-2.6;z>z2+.6;z-=2.8){for(const x of [x0+.04,x1-.04])kit.box('steel',within(m,X(x),G+LINK.high/2,z),[.08,LINK.high,.16],RUSTY);kit.box('steel',within(m,X(1.5),G+LINK.high-.05,z),[LINK.half*2,.10,.16],RUSTY);}
  kit.box('plastic',within(m,X(x0+.18),G+LINK.high-.1,(z0+z1)/2),[.05,.05,z0-z1],[.16,.17,.18]);kit.box('plastic',within(m,X(x0+.26),G+LINK.high-.1,(z0+z1)/2),[.04,.04,z0-z1],[.42,.20,.12]);
  out.boards.push({stop,m:within(m,X(1.5),G+2.56,-L+.03),width:2,metro:true});{const f=within(m,X(-.25),G+1.35,-L+.012);switchBox(kit,f);out.switches.push({id:`${stop.id}-head-switch`,zone,m:f});}
}
/** Hall for tickets beside a landing: a booth, gates, benches and the plan of the line. What stands in it differs from station to station. */
function mezzanine(kit:Kit,out:RailWorks,stop:RailStop,y:number,look:Motif,zone:number):void{
  const {m,X,at}=placeOf(stop),slots=wallSlot(look),Z=MEZZANINE,z0=-L-.4,z1=z0-Z.long,x=Z.half,top=y+Z.high,mid=at(0,0,(z0+z1)/2),tint=(v:number):Tint=>v<y+1.1?look.low:look.tile,s=(t:Tint)=>slots('enamel',t),box=(slot:KitSlot,a:number,b:number,c:number,size:[number,number,number],t:Tint,yaw=0)=>kit.box(slots(slot,t),within(m,X(a),y+b,c,yaw),size,t),solid=(a:number,b:number,c:number,size:[number,number,number])=>kit.solid(within(m,X(a),y+b,c),size),busy=stop.place==='harbor'?0:[...stop.id].reduce((v,c)=>v+c.charCodeAt(0),0)%3;
  for(const q of [-x,x])wall(kit,s,at(q,0,z0),at(q,0,z1),y,top,mid,tint,[y+1.1]);wall(kit,s,at(-x,0,z1),at(x,0,z1),y,top,mid,tint,[y+1.1]);wall(kit,s,at(-x,0,z0),at(x,0,z0),y,top,mid,tint,[y+1.1],[{from:x-Z.door,to:x+Z.door,y0:y,y1:y+2.55}]);
  level(kit,'concrete',at,-x,x,z1,z0,y,true,look.floor);level(kit,'concrete',at,-x,x,z1,z0,top,false,PALE);
  // The way through the wall of the shaft.
  level(kit,'concrete',at,-Z.door,Z.door,z0,-L,y,true,FLOOR,false);level(kit,'concrete',at,-Z.door,Z.door,z0,-L,y+2.55,false,PALE,false);solid(0,-.15,-L-.2,[Z.door*2,.3,.42]);for(const q of [-1,1])wall(kit,()=>'concrete',at(q*Z.door,0,-L),at(q*Z.door,0,z0),y,y+2.55,at(0,0,-L-.2),()=>PALE,[],[],0);
  for(const c of [-9.3,-13.4])for(const q of [-2.9,2.9]){box('concrete',q,Z.high/2,c,[.46,Z.high,.46],PALE);box('enamel',q,.55,c,[.49,1.1,.49],look.low);solid(q,Z.high/2,c,[.46,Z.high,.46]);}
  for(const c of [-7.6,-11.3,-15])box('concrete',0,Z.high-.14,c,[x*2,.28,.34],[.62,.61,.57]);
  // Booth with a counter and a window of dirty glass.
  {const c=z1+1.5,q=busy===1?x-1.8:-x+1.8;box('enamel',q,.55,c+.9,[3,1.1,.12],look.low);box('planks',q,1.12,c+1.02,[3.1,.06,.42],WOOD);box('glass',q,1.72,c+.9,[2.9,1.1,.02],[.7,.8,.8]);for(const u of [-1.5,0,1.5])box('steel',q+u,1.68,c+.9,[.07,1.16,.09],GREY);box('steel',q,2.29,c+.9,[3.08,.09,.10],GREY);box('enamel',q,2.55,c+.92,[3.0,.40,.06],look.low);solid(q,1.2,c+.9,[3,2.4,.2]);box('steel',q-.8,1.2,c+1,[.3,.16,.24],RUSTY);}
  // Gates: posts with a bar, most of them forced open.
  if(busy!==2)for(let k=0;k<4;k++){const q=-1.8+k*1.2;box('steel',q,.5,-9.3,[.20,1,.9],GREY);box('enamel',q,1.02,-9.3,[.22,.05,.92],look.line);solid(q,.52,-9.3,[.2,1.04,.9]);if(k<3&&k!==1)box('steel',q+(k?.36:.30),.84,-9.3,[k?.52:.40,.05,.05],RUSTY,k?0:.7);}
  bench(kit,within(m,X(x-.4),y,-11.4,stop.side*Math.PI/2),2.1);bench(kit,within(m,X(-x+.4),y,-9.2,-stop.side*Math.PI/2),2.1);
  {const f=within(m,X(busy===1?-1.6:1.7),y+1.7,z1+.03);kit.box('steel',f,[2.5,1.5,.06],RUSTY);kit.box('enamel',within(f,0,0,.032),[2.38,1.38,.01],[.62,.60,.52]);/* the ring with its stations */for(let k=0;k<12;k++){const a=k*Math.PI/6;kit.box('enamel',within(f,Math.cos(a)*.75,Math.sin(a)*.45,.04,0,0,Math.atan2(Math.cos(a)*.45,-Math.sin(a)*.75)),[.36,.035,.006],look.low);if(k%2===0)kit.box('enamel',within(f,Math.cos(a+.26)*.75,Math.sin(a+.26)*.45,.043),[.09,.09,.008],look.line);}}
  if(busy===2){for(const [q,c,w] of [[1.1,-9.6,.8],[1.7,-9.2,.6],[.6,-9.1,.5]] as const){kit.box('wood',within(m,X(q),y+w/2,c,q),[w,w,w],WOOD);solid(q,w/2,c,[w,w,w]);}}kit.tube('rust',within(m,X(-1.2),y,-7),.2,.23,.74,12,RUSTY);solid(-1.2,.37,-7,[.42,.74,.42]);
  out.boards.push({stop,m:within(m,X(0),y+2.78,z0-.03,Math.PI),width:1.9,metro:true},{stop,m:within(m,X(0),y+2.76,-L+.03),width:1.9,metro:true});out.drips.push({x:at(2,0,-12.4).x,z:at(2,0,-12.4).z,top:top-.1,floor:y});{const f=within(m,X(-Z.door-.55),y+1.35,z0-.012,Math.PI);switchBox(kit,f);out.switches.push({id:`${stop.id}-hall-switch-2`,zone,m:f});}
}
/** The house over the shaft. On the small islands nobody has been for years: boards before the panes, rubble, a leaning post. */
export function deepHead(open:Kit,porch:Kit,out:RailWorks,stop:RailStop,look:Motif,zone:number,number:number):void{
  if(stop.link)return;const {e,m,X}=placeOf(stop),G=e.y;for(const t of [look.tile,look.low])porch.looks.set(t,look.pattern);
  if(stop.place!=='harbor'){const apron=(x:number,z:number,w:number,d:number)=>{open.box('concrete',within(m,X(x),G-.27,z),[w,.6,d],FLOOR);open.solid(within(m,X(x),G-.27,z),[w,.6,d]);};apron(-W-2.2,0,4,L*2+8);apron(W+2.2,0,4,L*2+8);apron(0,L+2.2,W*2+.4,3.6);apron(0,-L-2.2,W*2+.4,3.6);}
  open.within(900,()=>entranceHouse(open,porch,out,stop,m,X,G,W,L,look,wallSlot(look),zone,stop.character&&houseStyle(stop.character,number)));if(stop.place==='harbor')return;
  const hw=W+.35,roll=(k:number)=>((number*7919+k*104729)%1000)/1000;
  for(const s of [-1,1])for(let bay=0;bay<3;bay++){if(roll(bay+s*3+5)<.3)continue;for(let k=0;k<4;k++)open.box('planks',within(m,X(s*(hw+.20)),G+1.18+k*.38,-4.2+bay*4.2,Math.PI/2,0,(roll(k+bay*4+s*20+30)-.5)*.22),[3.2,.21,.035],[.60+roll(k)*.2,.56+roll(k)*.18,.50]);}
  for(let k=0;k<14;k++){const a=roll(k+50)*6.28,r=4.6+roll(k+70)*2.6,x=Math.cos(a)*r,z=Math.sin(a)*(r+3),size=.18+roll(k+90)*.4;if(z<-4&&x>-1.5)continue;open.box('concrete',within(m,X(x),G+.02+size*.3,z,a,roll(k)*.8,roll(k+9)*.8),[size*1.5,size,size],[.55,.54,.50]);}
  // A barrier somebody dragged aside, and a lamp on a post that still burns over the door.
  open.box('enamel',within(m,X(-2.2),G+.55,-L-4.4,.7),[1.9,.22,.05],[.60,.12,.05]);open.box('enamel',within(m,X(-2.2),G+.93,-L-4.4,.7),[1.9,.22,.05],[.70,.68,.60]);for(const u of [-.8,.8])open.box('steel',within(m,X(-2.2)+u*Math.cos(.7),G+.5,-L-4.4-u*Math.sin(.7),.7),[.06,1.05,.4],RUSTY);
  open.box('steel',within(m,X(3.55),G+2.7,-L-1.1),[.14,.2,.2],RUSTY);open.box('glow',within(m,X(3.55),G+2.58,-L-1.1),[.10,.05,.14],GLOW);
}
/** Walls by the ground of the island, roof by the number of the station: two neighbours never look alike. */
const BODY:Record<IslandCharacter,Pick<HouseStyle,'wall'|'body'|'trim'|'frame'|'sign'|'roofing'>>={
  arid:{wall:'stone',body:[.80,.62,.42],trim:[.88,.76,.58],frame:[.36,.22,.13],sign:[.42,.14,.04],roofing:[.70,.44,.26]},coast:{wall:'planks',body:[.72,.76,.74],trim:[.86,.86,.80],frame:[.10,.20,.25],sign:[.03,.17,.23],roofing:[.30,.44,.50]},
  forest:{wall:'wood',body:[.50,.42,.32],trim:[.62,.55,.42],frame:[.13,.18,.13],sign:[.05,.16,.08],roofing:[.24,.33,.24]},grass:{wall:'concrete',body:[.70,.64,.52],trim:[.86,.82,.70],frame:[.20,.12,.09],sign:[.28,.05,.03],roofing:[.52,.24,.16]},
  snow:{wall:'sheet',body:[.62,.40,.24],trim:[.74,.74,.72],frame:[.14,.16,.19],sign:[.46,.20,.02],roofing:[.38,.42,.48]},marsh:{wall:'planks',body:[.48,.50,.38],trim:[.64,.64,.52],frame:[.16,.17,.10],sign:[.14,.16,.04],roofing:[.34,.38,.26]}};
export const houseStyle=(character:IslandCharacter,number:number):HouseStyle=>({...BODY[character],roof:(['gable','tank','vault','awning'] as const)[number%4]!});
