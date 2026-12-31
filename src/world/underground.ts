import {ENTRANCE_SIDE,RAIL_STEP,sidingAt,type RailLine} from './transport';
import type {Vec3} from '../core/types';
import {caveDepth,type Cave} from './caves';
import {deepRooms} from './deepRail';

/** Rectangle of the ground that is taken away: middle, turn and half sizes. */
export interface GroundHole{x:number;z:number;yaw:number;hx:number;hz:number;/** Ground above this height stays: it runs into the roof of what stands in the hole. */roof?:number;/** Ground below this height stays: only what hangs into the way is cut off. */floor?:number}
/** Clear section of a tunnel, metres from the middle and above the rails. */
export const TUNNEL={half:2.55,wall:3,top:4.6,floor:-.5} as const;
export const PORTAL_DEPTH=5.4,HALL_POINTS=8,HALL_FAR=6.4,SHAFT={x:3,z:6} as const;
const facing=(line:RailLine,i:number)=>{const n=line.points.length,a=line.points[(i+n-1)%n]!,b=line.points[(i+1)%n]!;return Math.atan2(b.x-a.x,b.z-a.z);};
/** Mouth of a tunnel: the first point below and the way out of the hill. */
export function portalsOf(line:RailLine):{i:number;x:number;y:number;z:number;out:number}[]{
  const n=line.points.length;return line.portals.map(m=>{const k=Math.floor(m/RAIL_STEP)%n,i=line.bed[k]==='tunnel'?k:(k+1)%n,p=line.points[i]!,yaw=facing(line,i);return{i,x:p.x,y:p.y,z:p.z,out:line.bed[(i+1)%n]==='tunnel'?yaw+Math.PI:yaw};});
}
/** The bed in front of a mouth: from the block of the portal so many metres out, half its width, and how deep below the rails its slab lies. No ground is left there: it would come up through the ballast. */
export const APRON_BED={from:.85,to:4.55,half:TUNNEL.half+.2,low:-.6} as const;
export function groundHoles(line:RailLine):GroundHole[]{
  return[...portalsOf(line).map(p=>{const d=PORTAL_DEPTH/2-.9;return{x:p.x-Math.sin(p.out)*d,z:p.z-Math.cos(p.out)*d,yaw:p.out,hx:TUNNEL.half+.2,hz:PORTAL_DEPTH/2,roof:p.y+TUNNEL.top+.85};}),
    // The slope that covers the tunnel may start a little before the mouth. All of it goes between the two side walls; a slab of the portal lies there instead.
    ...portalsOf(line).map(p=>{const d=(APRON_BED.from+APRON_BED.to)/2;return{x:p.x+Math.sin(p.out)*d,z:p.z+Math.cos(p.out)*d,yaw:p.out,hx:APRON_BED.half,hz:(APRON_BED.to-APRON_BED.from)/2,roof:p.y+TUNNEL.top+.85};}),
    // A slope that has not yet risen over the lining behind the mouth must not cross the tunnel.
    ...portalsOf(line).flatMap(p=>{const n=line.points.length,step=line.bed[(p.i+1)%n]==='tunnel'?1:-1;return[0,1,2].flatMap(k=>{const a=line.points[(p.i+k*step+n)%n]!,b=line.points[(p.i+(k+1)*step+n)%n]!;return line.bed[(p.i+(k+1)*step+n)%n]!=='tunnel'?[]:[{x:(a.x+b.x)/2,z:(a.z+b.z)/2,yaw:Math.atan2(b.x-a.x,b.z-a.z),hx:TUNNEL.half+.1,hz:Math.hypot(b.x-a.x,b.z-a.z)/2+.05,roof:Math.min(a.y,b.y)+TUNNEL.top+.1}];});}),
    ...line.stops.flatMap(s=>s.entrance&&!s.link?[{x:s.entrance.x,z:s.entrance.z,yaw:s.entrance.yaw,hx:SHAFT.x+.1,hz:SHAFT.z+.1}]:[])];
}
/** Takes away the triangles of the ground grid that reach into a hole. The index keeps its length: tiles are cut from it by position. */
export function openGround(index:{getX(i:number):number;setX(i:number,v:number):unknown;count:number},positions:{getX(i:number):number;getZ(i:number):number},halfSize:number,step:number,resolution:number,holes:readonly GroundHole[],/** Gets the corners of every triangle that was taken away. */taken?:number[]):number{
  let gone=0;for(const hole of holes){const c=Math.cos(hole.yaw),s=Math.sin(hole.yaw),r=Math.hypot(hole.hx,hole.hz)+step*2,i0=Math.max(0,Math.floor((hole.x-r+halfSize)/step)),i1=Math.min(resolution-1,Math.floor((hole.x+r+halfSize)/step)),j0=Math.max(0,Math.floor((hole.z-r+halfSize)/step)),j1=Math.min(resolution-1,Math.floor((hole.z+r+halfSize)/step));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)for(const half of [0,3]){const at=(j*resolution+i)*6+half,v=[0,1,2].map(k=>index.getX(at+k));if(v[0]===v[1])continue;const p=v.map(k=>{const x=positions.getX(k)-hole.x,z=positions.getZ(k)-hole.z;return[x*c-z*s,x*s+z*c] as const;});
      if(touches(p,hole.hx,hole.hz)){taken?.push(v[0]!,v[1]!,v[2]!);index.setX(at+1,v[0]!);index.setX(at+2,v[0]!);gone++;}}}
  return gone;
}
/**
 * What is left of the taken triangles round the holes, cut exactly along their edges: corners as shares of the three old ones. Without it
 * the ground would end a whole square before the walls that are to close it, and one could look under the island.
 */
export function groundRim(taken:readonly number[],positions:{getX(i:number):number;getY(i:number):number;getZ(i:number):number},holes:readonly GroundHole[]):{corner:readonly [number,number,number];share:readonly [number,number,number]}[]{
  type P=readonly [number,number,number];const out:{corner:readonly [number,number,number];share:P}[]=[];
  for(let i=0;i<taken.length;i+=3){const v=[taken[i]!,taken[i+1]!,taken[i+2]!] as const,X=v.map(k=>positions.getX(k)),Z=v.map(k=>positions.getZ(k)),Y=v.map(k=>positions.getY(k));let pieces:P[][]=[[[1,0,0],[0,1,0],[0,0,1]]];
    for(const h of holes){if(Math.hypot(h.x-X[0]!,h.z-Z[0]!)>Math.hypot(h.hx,h.hz)+16)continue;const c=Math.cos(h.yaw),s=Math.sin(h.yaw),dist=(p:P,k:number)=>{const x=p[0]*X[0]!+p[1]*X[1]!+p[2]*X[2]!-h.x,z=p[0]*Z[0]!+p[1]*Z[1]!+p[2]*Z[2]!-h.z,u=x*c-z*s,w=x*s+z*c;return k>3?(p[0]*Y[0]!+p[1]*Y[1]!+p[2]*Y[2]!)*(k===4?1:-1)+(k===4?-h.roof!:h.floor!):k===0?u-h.hx:k===1?-u-h.hx:k===2?w-h.hz:-w-h.hz;};
      const next:P[][]=[];for(let piece of pieces){for(let k=0;k<(h.roof===undefined?4:h.floor===undefined?5:6)&&piece.length>2;k++){const outer:P[]=[],inner:P[]=[];piece.forEach((p,j)=>{const q=piece[(j+1)%piece.length]!,a=dist(p,k),b=dist(q,k);(a>=0?outer:inner).push(p);if(a>=0!==b>=0){const t=a/(a-b),m:P=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t];outer.push(m);inner.push(m);}});if(outer.length>2)next.push(outer);piece=inner;}}
      pieces=next;}
    for(const piece of pieces)for(let k=2;k<piece.length;k++)for(const p of [piece[0]!,piece[k-1]!,piece[k]!])out.push({corner:v,share:p});}
  return out;
}
/** Does a triangle overlap a rectangle round the origin? */
function touches(p:readonly (readonly [number,number])[],hx:number,hz:number):boolean{
  const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);if(Math.min(...xs)>=hx||Math.max(...xs)<=-hx||Math.min(...zs)>=hz||Math.max(...zs)<=-hz)return false;
  for(let k=0;k<3;k++){const a=p[k]!,b=p[(k+1)%3]!,c=p[(k+2)%3]!,nx=b[1]-a[1],nz=a[0]-b[0],d=nx*a[0]+nz*a[1],side=Math.sign(nx*c[0]+nz*c[1]-d),reach=Math.abs(nx)*hx+Math.abs(nz)*hz;if(side*-d+reach<=1e-9)return false;}
  return true;
}
/** The way from the shaft to the platform along the axis of the stairs, metres from their middle, with room for the bend of the hall. */
export const PASSAGE={from:-9.6,to:-2.6} as const;
/** A room behind a door: a turned box, `z1` on the side of the door. */
export interface RoomVolume{x:number;y:number;z:number;yaw:number;x0:number;x1:number;z0:number;z1:number;high:number}
export function insideRoom(r:RoomVolume,p:Vec3):boolean{
  const dx=p.x-r.x,dz=p.z-r.z;if(Math.abs(dx)>9||Math.abs(dz)>9||p.y<r.y-.6||p.y>r.y+r.high+.4)return false;const c=Math.cos(r.yaw),s=Math.sin(r.yaw),u=dx*c-dz*s,w=dx*s+dz*c;return u>r.x0-.3&&u<r.x1+.3&&w>r.z0-.3&&w<r.z1+.2;
}
/** Knows which places lie below the ground of the island. */
export class Underground{
  /** Rooms behind the doors of the metro; known once it is built. */rooms:readonly RoomVolume[]=[];
  private readonly cells=new Map<string,number[]>();private readonly yaw:number[];private readonly reach:number[];private readonly halls:{i:number;side:number}[];
  private readonly line:RailLine;
  /** The deep metro with its halls for tickets and its ways to older stations. */private readonly below:Underground|null;
  constructor(rail:RailLine|null,private readonly caves:readonly Cave[]=[],deep:RailLine|null=null){
    this.below=deep?new Underground(deep):null;if(this.below)this.below.rooms=deepRooms(deep!);
    const line=this.line=rail??{points:[],bed:[],length:0,stops:[],portals:[],crossings:[],sidings:[]};
    const n=line.points.length;this.yaw=line.points.map((_,i)=>facing(line,i));const mouths=portalsOf(line).map(p=>p.i);
    this.reach=line.points.map((_,i)=>line.bed[i]==='tunnel'?Math.min(...mouths.map(m=>{const d=Math.abs(m-i);return Math.min(d,n-d);}),1e3)*RAIL_STEP:-1);
    line.points.forEach((p,i)=>{if(this.reach[i]!<0&&this.reach[(i+1)%n]!<0)return;const key=`${Math.floor(p.x/16)},${Math.floor(p.z/16)}`,list=this.cells.get(key);if(list)list.push(i);else this.cells.set(key,[i]);});
    this.halls=line.stops.filter(s=>s.under).map(s=>({i:Math.round(s.at/RAIL_STEP)%n,side:s.side}));
  }
  /** The rooms and niches of the deep line join its halls for tickets. Without them a step into a niche counted as leaving the metro, and the tunnel round the player was taken down. */
  addDeepRooms(rooms:readonly RoomVolume[]):void{if(this.below)this.below.rooms=[...this.below.rooms,...rooms];}
  /** Is a place in the deep metro, its stairs and passages included? */
  inDeep(p:Vec3):boolean{return (this.below?.depthAt(p)??-1)>=0;}
  /** Metres from the open air along the way out; -1 above the ground. */
  depthAt(p:Vec3):number{const own=this.ownDepth(p);return own>=0||!this.below?own:this.below.ownDepth(p);}
  private ownDepth(p:Vec3):number{
    const cave=caveDepth(this.caves,p);if(cave>=0)return cave*1.6;
    for(const r of this.rooms)if(insideRoom(r,p))return 45;
    for(const s of this.line.stops){const e=s.entrance;if(!e)continue;const c=Math.cos(e.yaw),n=Math.sin(e.yaw),x=(p.x-e.x)*c-(p.z-e.z)*n,z=(p.x-e.x)*n+(p.z-e.z)*c,line=this.line.points[Math.round(s.at/RAIL_STEP)%this.line.points.length]!;
      // The whole shaft from the floor of the house down. A house may stand lower than the waves outside: no step of its stairs is ever the sea.
      if(Math.abs(x)<SHAFT.x+.45&&Math.abs(z)<SHAFT.z+.45&&p.y<e.y-.6&&p.y>line.y-1)return s.link?45:Math.max(1,(e.y-p.y)*3.2);if(!s.link&&Math.abs(x)<SHAFT.x+.45&&Math.abs(z)<SHAFT.z+.45&&p.y<Math.max(.9,e.y-.05)&&p.y>e.y-.7)return .4;
      // The passage between the shaft and the platform; it reaches past the end of the shaft, as the hall bends and the stairs do not.
      if(x*-s.side<0&&Math.abs(x)<ENTRANCE_SIDE-HALL_FAR+.7&&z>PASSAGE.from&&z<PASSAGE.to&&p.y>line.y-.6&&p.y<line.y+4.4)return 42;if(Math.abs(x)<ENTRANCE_SIDE-HALL_FAR+.5&&Math.abs(z)<SHAFT.z+.15&&p.y<e.y-5)return 42;}
    const n=this.line.points.length,cx=Math.floor(p.x/16),cz=Math.floor(p.z/16);let best=-1,near=Infinity;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const k of this.cells.get(`${cx+i},${cz+j}`)??[]){const q=this.line.points[k]!,d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<near){near=d;best=k;}}
    if(best<0)return -1;const q=this.line.points[best]!,yaw=this.yaw[best]!,x=-(p.x-q.x)*Math.cos(yaw)+(p.z-q.z)*Math.sin(yaw),along=(p.x-q.x)*Math.sin(yaw)+(p.z-q.z)*Math.cos(yaw),up=p.y-q.y;
    if(this.reach[best]!<0||Math.abs(along)>RAIL_STEP||up<TUNNEL.floor-.6)return -1;
    const hall=this.halls.find(h=>{const d=Math.abs(h.i-best);return Math.min(d,n-d)<=HALL_POINTS;});
    let l=0,r=0;this.line.sidings.forEach((_,k)=>{const d=sidingAt(this.line,best*RAIL_STEP,k);l=Math.max(l,-d);r=Math.max(r,d);});const out=x<0?-x-l:x-r;/* a second track widens the tunnel */if(hall)return up<5.8&&x*hall.side<HALL_FAR+.6&&(x*hall.side>0||out<TUNNEL.half+.6)?45:-1;
    return up<TUNNEL.top+.5&&out<TUNNEL.half+.5?Math.max(.5,this.reach[best]!+Math.min(0,-Math.abs(along))):-1;
  }
}
