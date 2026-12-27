import type {Vec3} from '../core/types';
import type {GroundHole} from './underground';
import {randomSource,smoothstep} from './noise';

/**
 * Small caves and old mines of world revision 12. The plan is a pure function of the land and the seed. It is made after the roads and the
 * railway and keeps clear of them, of every abandoned place, of rivers, lakes and the sea, so none of them can cut into another.
 */
export type CaveKind='mine'|'cave';
export type OreKind='stone'|'metal'|'sulfur'|'hqmetal';
/** One point of a passage: middle of its floor, half width, height and the metres walked from the open air. */
export interface CavePoint{x:number;y:number;z:number;half:number;top:number;reach:number}
export interface CaveSpot extends Vec3{yaw:number}
export interface Cave{id:string;kind:CaveKind;/** Foot of the entrance and the heading out of the hill. */mouth:{x:number;y:number;z:number;out:number};/** Rock over the entrance reaches this far into the hill. */collar:number;/** The first passage starts outside, the others leave an earlier one. */runs:CavePoint[][];ores:(CaveSpot&{kind:OreKind;size:number})[];loot:(CaveSpot&{kind:'chest'|'crate'|'case'})[];lamps:Vec3[];/** Where a blind passage ends. */ends:CaveSpot[]}
export interface CaveLand{readonly halfSize:number;readonly spawn:{x:number;z:number};heightAt(x:number,z:number):number;wet(x:number,z:number,margin:number):boolean}
/** Circles that caves keep out of. `mouth` counts for entrances only. */
export interface CaveKeep{x:number;z:number;r:number;mouth?:boolean}
export const CAVE_STEP=2,CAVE_COVER=2,CAVE_LOW=2,CAVE_APART=130,CAVE_MOST=4;
const TAU=Math.PI*2,hypot=Math.hypot;

export function planCaves(land:CaveLand,keep:readonly CaveKeep[],seed:number):Cave[]{
  const near=new Map<string,CaveKeep[]>(),far=48;for(const k of keep){const r=k.r+far;for(let i=Math.floor((k.x-r)/64);i<=Math.floor((k.x+r)/64);i++)for(let j=Math.floor((k.z-r)/64);j<=Math.floor((k.z+r)/64);j++){const key=`${i},${j}`,list=near.get(key);if(list)list.push(k);else near.set(key,[k]);}}
  const free=(x:number,z:number,margin:number,mouth:boolean)=>!(near.get(`${Math.floor(x/64)},${Math.floor(z/64)}`)??[]).some(k=>(mouth||!k.mouth)&&hypot(k.x-x,k.z-z)<k.r+margin);
  const spots:{x:number;y:number;z:number;out:number;v:number}[]=[],edge=land.halfSize-30;
  for(let x=-edge;x<edge;x+=9)for(let z=-edge;z<edge;z+=9){const y=land.heightAt(x,z);if(y<4||y>48||hypot(x-land.spawn.x,z-land.spawn.z)<60||!free(x,z,7,true)||land.wet(x,z,10))continue;let best=0,v=0;
    for(let a=0;a<16;a++){const t=a/16*TAU,s=Math.sin(t),c=Math.cos(t),h=(d:number,w=0)=>land.heightAt(x+s*d+c*w,z+c*d-s*w)-y;const h5=h(5),h9=h(9),h16=h(16),f=h(-5);if(h5<1.6||h9<4||h16<6.5||Math.abs(f)>2||Math.abs(h(-2,3))>1.6||Math.abs(h(-2,-3))>1.6||h(9,4)<2.6||h(9,-4)<2.6)continue;const score=Math.min(h9,9)+Math.min(h16,14)*.5-Math.abs(f)-Math.abs(h(1,3)-h(1,-3));if(score>v){v=score;best=t;}}
    if(v>0)spots.push({x,y,z,out:best+Math.PI,v:v+Math.abs(Math.sin(x*12.9898+z*78.233+seed))*4});}
  spots.sort((a,b)=>b.v-a.v);const caves:Cave[]=[];
  for(const s of spots.slice(0,400)){if(caves.length>=CAVE_MOST)break;if(caves.some(c=>hypot(c.mouth.x-s.x,c.mouth.z-s.z)<CAVE_APART))continue;const cave=dig(land,free,s,caves.length%2?'cave':'mine',`cave-${caves.length}`,seed+Math.round(s.x)*31+Math.round(s.z)*17);if(cave)caves.push(cave);}
  return caves;
}
function dig(land:CaveLand,free:(x:number,z:number,margin:number,mouth:boolean)=>boolean,s:{x:number;y:number;z:number;out:number},kind:CaveKind,id:string,seed:number):Cave|null{
  const rand=randomSource(seed),mine=kind==='mine',half=mine?1.7:1.6,top=mine?2.75:2.9;
  const fits=(p:CavePoint)=>{if(p.y<CAVE_LOW||!free(p.x,p.z,p.half+2,false)||land.wet(p.x,p.z,p.half+6))return false;if(p.reach<13)return true;let low=Infinity;for(let a=0;a<8;a++)low=Math.min(low,land.heightAt(p.x+Math.cos(a*TAU/8)*(p.half+1.2),p.z+Math.sin(a*TAU/8)*(p.half+1.2)));return low-p.y-p.top>=CAVE_COVER;};
  /** Walks on from a point; a chamber opens at the end. */
  const walk=(from:{x:number;y:number;z:number;reach:number},yaw:number,metres:number,room:number,down:number):{points:CavePoint[];yaw:number}|null=>{for(let round=0;round<14;round++){const points:CavePoint[]=[];let {x,y,z,reach}=from,t=yaw,bend=(rand()-.5)*(mine?.10:.3),ok=true;const n=Math.round(metres/CAVE_STEP);
      for(let i=0;i<=n;i++){const open=smoothstep(n-3.4,n-1.2,i)*(1-.35*smoothstep(n-1,n,i)),wave=mine?0:Math.sin(i*1.7+seed)*.28;const p={x,y,z,half:half+wave+(room-half)*open,top:top+wave*.8+(room*.36+.3)*open,reach};if(!fits(p)){ok=false;break;}points.push(p);
        if(rand()<(mine?.12:.3))bend=(rand()-.5)*(mine?.22:.62);if(reach>8)t+=bend;x+=Math.sin(t)*CAVE_STEP;z+=Math.cos(t)*CAVE_STEP;y-=CAVE_STEP*(reach<4?.02:down*(1-open));reach+=CAVE_STEP;}
      if(ok)return{points,yaw:t};}return null;};
  const inward=s.out+Math.PI,first=walk({x:s.x-Math.sin(inward)*4,y:s.y,z:s.z-Math.cos(inward)*4,reach:-4},inward,mine?46:40,mine?4.2:5,mine?.07:.1)??walk({x:s.x-Math.sin(inward)*4,y:s.y,z:s.z-Math.cos(inward)*4,reach:-4},inward,30,4,.05);if(!first)return null;
  const runs=[first.points],main=first.points;
  for(const [share,side] of [[.5,rand()<.5?1:-1],[.68,0]] as const){const turn=side||(runs.length>1?-1:1),at=Math.round((main.length-1)*share),p=main[at]!,q=main[at+1]!,yaw=Math.atan2(q.x-p.x,q.z-p.z)+turn*(mine?1.35:1.05)*(share>.6&&runs.length>1?-Math.sign(turnOf(runs[1]!,main)):1),branch=walk(p,yaw,mine?16:14,mine?2.6:3.4,mine?.02:.07);
    if(branch&&branch.points.slice(4).every(b=>main.every(m=>hypot(m.x-b.x,m.z-b.z)>m.half+b.half+1)&&runs.slice(1).every(r=>r.every(m=>hypot(m.x-b.x,m.z-b.z)>m.half+b.half+1))))runs.push(branch.points);}
  if(runs.length<2)return null;
  // The rock over the entrance ends where the hill itself is thick enough.
  let collar=6;for(const p of main)if(p.reach>=0&&p.reach<15&&land.heightAt(p.x,p.z)-p.y<p.top+1.2)collar=Math.max(collar,p.reach+2.5);if(collar>14)return null;
  const cave:Cave={id,kind,mouth:{x:s.x,y:s.y,z:s.z,out:s.out},collar,runs,ores:[],loot:[],lamps:[],ends:[]},beside=(r:readonly CavePoint[],i:number,side:number,off:number):CaveSpot=>{const p=r[i]!,a=r[Math.max(0,i-1)]!,b=r[Math.min(r.length-1,i+1)]!,l=hypot(b.x-a.x,b.z-a.z)||1,sx=-(b.z-a.z)/l,sz=(b.x-a.x)/l;return{x:p.x+sx*side*off,y:p.y,z:p.z+sz*side*off,yaw:Math.atan2(-sx*side,-sz*side)};};
  runs.forEach((r,k)=>{const n=r.length-1,room=r[n-1]!,rich:OreKind=mine?(k?'metal':'hqmetal'):(k===1?'sulfur':'metal');
    for(const side of [1,-1])cave.ores.push({...beside(r,n-1,side,room.half-1.05),kind:side>0?rich:k?'stone':'metal',size:k?.85:.95});
    if(k===0||k===1)cave.loot.push({...beside(r,n,1,0),kind:k?'crate':'chest'});
    const p=r[n]!,q=r[n-1]!,l=hypot(p.x-q.x,p.z-q.z)||1,d=p.half-.5;cave.ends.push({x:p.x+(p.x-q.x)/l*d,y:p.y,z:p.z+(p.z-q.z)/l*d,yaw:Math.atan2(q.x-p.x,q.z-p.z)});});
  const hall=main[main.length-2]!;cave.lamps.push({x:hall.x,y:hall.y+hall.top-.75,z:hall.z});
  return cave;
}
function turnOf(branch:readonly CavePoint[],main:readonly CavePoint[]):number{const p=branch[0]!,i=main.findIndex(m=>m.x===p.x&&m.z===p.z),q=main[i+1]??p,b=branch[2]!;return Math.sign((q.z-p.z)*(b.x-p.x)-(q.x-p.x)*(b.z-p.z))||1;}

interface CaveCut{off:number;half:number;floor:number;top:number;reach:number}
/** What the passages offer above and below one place on the map; `spaceIn` then answers for any height. */
export function caveColumn(cave:Cave,x:number,z:number,out:CaveCut[]=[]):CaveCut[]{
  out.length=0;for(const r of cave.runs)for(let i=1;i<r.length;i++){const a=r[i-1]!,b=r[i]!,dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz))),half=a.half+(b.half-a.half)*t,px=x-a.x-dx*t,pz=z-a.z-dz*t;if(Math.abs(px)-half>5||Math.abs(pz)-half>5)continue;const off=hypot(px,pz);if(off-half>5)continue;
    out.push({off,half,floor:a.y+(b.y-a.y)*t,top:a.top+(b.top-a.top)*t,reach:a.reach+(b.reach-a.reach)*t});}
  return out;
}
export function spaceIn(cuts:readonly CaveCut[],y:number):{gap:number;floor:number;reach:number}{
  let gap=Infinity,floor=0,reach=0;for(const {off,half,floor:f,top,reach:far} of cuts){const spring=top*.42,up=Math.max(0,y-f-spring)/(top-spring),across=off/half,span=Math.min(half,top-spring);/* the wall is never nearer than this */if((Math.max(across,up)-1)*span>gap+1e-6||f-y>gap)continue;const wall=(Math.pow(Math.pow(across,2.6)+Math.pow(up,2.6),1/2.6)-1)*span,d=Math.max(wall,f-y);if(d<gap){gap=d;floor=f;reach=far;}}
  return{gap,floor,reach};
}
/** Nearest place on the passages: signed metres to the rock (negative in the open space), level of the floor and the way to the open air. */
export const caveSpace=(cave:Cave,x:number,y:number,z:number):{gap:number;floor:number;reach:number}=>spaceIn(caveColumn(cave,x,z),y);
export const caveHole=(c:Cave):GroundHole=>{const long=c.collar-1.2;return{x:c.mouth.x-Math.sin(c.mouth.out)*long/2,z:c.mouth.z-Math.cos(c.mouth.out)*long/2,yaw:c.mouth.out,hx:2,hz:long/2};};
/** Level ground before the entrances: index of the height grid and its new height. */
export function caveAprons(caves:readonly Cave[],land:{halfSize:number;step:number;resolution:number;heights:ArrayLike<number>}):Map<number,number>{
  const out=new Map<number,number>(),row=land.resolution+1;for(const c of caves){const s=Math.sin(c.mouth.out),k=Math.cos(c.mouth.out),reach=12;for(let j=Math.floor((c.mouth.z-reach+land.halfSize)/land.step);j<=(c.mouth.z+reach+land.halfSize)/land.step;j++)for(let i=Math.floor((c.mouth.x-reach+land.halfSize)/land.step);i<=(c.mouth.x+reach+land.halfSize)/land.step;i++){
      const x=i*land.step-land.halfSize-c.mouth.x,z=j*land.step-land.halfSize-c.mouth.z,ahead=x*s+z*k,side=Math.abs(x*k-z*s);if(ahead<-1.5||ahead>11)continue;const w=(1-smoothstep(2.6,6.5,side))*(1-smoothstep(4.5,11,ahead)),at=j*row+i,h=land.heights[at]!;if(w>0)out.set(at,h+(c.mouth.y-.06-h)*w);}}
  return out;
}
/** Knows which places lie inside a cave. */
export function caveDepth(caves:readonly Cave[],p:Vec3):number{
  for(const c of caves){if(hypot(p.x-c.mouth.x,p.z-c.mouth.z)>70)continue;const s=caveSpace(c,p.x,Math.max(p.y,p.y+.9),p.z);if(s.gap<.55&&s.reach>1.2&&p.y>s.floor-.8)return s.reach;}
  return -1;
}
