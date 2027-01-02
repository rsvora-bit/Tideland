import type {RoomVolume} from './underground';
import {freshLevelAt} from './freshWater';
import {HARBOR} from './harborFrame';
import {ENTRANCE_SIDE,RAIL_GRADE,RAIL_STEP,type RailLine,type RailStop,type Siding,type TransportLand,type Way} from './transport';

/**
 * The deep metro: one closed line below the island and the sea bed. It joins the harbour, every small island and the two old stations.
 * Pure data like the older line; it never comes to the surface, so it has no mouths and no open track.
 */
export interface DeepIsland{x:number;z:number;radiusX:number;radiusZ:number}
/** Rock between the ground, or the sea bed, and the rails: the vault, seven metres of cover and a reserve for what is dug later. */
export const DEEP_COVER=13;
/** Stairs of a deep station climb at least so far. */
export const DEEP_STAIRS=12;
/** Way from the foot of an old station to the head of the deep stairs: its length, half its width and its height. */
export const LINK={long:14,half:1.3,high:2.6,/** Sideways between the axes of both stairs: the way passes beside the rooms of the old station. */aside:5.7,/** Depth of the lobby behind the doorway of the old station. */lobby:1.2} as const;
/** Entrance in the yard of the harbour, in its own frame; the door looks at the sea. */
export const HARBOR_METRO={x:10.5,z:-16.8,/** Half sizes of the opening in the slab of the yard. */wide:3.5,long:6.5} as const;
/** Hall for tickets beside the landing one turn below the door: half its width, length, height, half the way in. */
export const MEZZANINE={half:5,long:10,high:3.1,door:2.5} as const;
/** Turns of the deep stairs and how far each climbs. */
export const deepTurns=(climb:number):{turns:number;rise:number}=>{const turns=Math.max(1,Math.ceil(climb/11));return{turns,rise:climb/turns};};
/** Floor of the hall for tickets; stations that begin below an older one have none. */
export const mezzanineOf=(stop:RailStop,low:number):{y:number}|null=>{const e=stop.entrance;if(!e||stop.link)return null;const {turns,rise}=deepTurns(e.y-low);return turns>1?{y:e.y-rise}:null;};
/** Closed rooms of the deep stations beside their shafts, for everything that asks what lies below the ground. */
export function deepRooms(line:RailLine):RoomVolume[]{
  const n=line.points.length;return line.stops.flatMap(s=>{const e=s.entrance;if(!e)return[];const low=line.points[Math.round(s.at/RAIL_STEP)%n]!.y+1,put=(x:number,z:number,y:number,hx:number,hz:number,high:number):RoomVolume=>{const c=Math.cos(e.yaw),q=Math.sin(e.yaw),X=-s.side*x;return{x:e.x+X*c+z*q,y,z:e.z-X*q+z*c,yaw:e.yaw,x0:-hx,x1:hx,z0:-hz,z1:hz,high};},hall=mezzanineOf(s,low);
    return[...(hall?[put(0,-6.4-MEZZANINE.long/2,hall.y,MEZZANINE.half,MEZZANINE.long/2+.2,MEZZANINE.high)]:[]),...(s.link?[put(1.5,-6.4-LINK.long/2,e.y,LINK.half,LINK.long/2+.6,LINK.high),put((LINK.aside+.2)/2,-6.6-LINK.long+LINK.lobby/2,e.y,LINK.aside/2-.3,LINK.lobby/2+.2,LINK.high),put(0,0,e.y,3,6,2.7)]:[])];});
}
/** Points of the line on both sides of a deep station that run straight and level. */
export const DEEP_FLAT=11;
/** Points between the second tracks of two stations: here all trains share one track. */
const SHARED=8;
const NAMES=[['Racčí ostrov','Gull Island'],['Mlžný ostrov','Mist Island'],['Solný ostrov','Salt Island'],['Tichý ostrov','Quiet Island'],['Větrný ostrov','Wind Island'],['Pustý ostrov','Barren Island'],['Ztracený ostrov','Lost Island']] as const;

type Flat={x:number;z:number};
interface Node{x:number;z:number;yaw:number;side:1|-1;entrance:NonNullable<RailStop['entrance']>;v:number}
interface Goal{id:string;place:string;name?:{cs:string;en:string};kind:'harbor'|'island'|'link';link?:string;nodes:Node[]}
const hypot=Math.hypot,mod=(v:number,n:number)=>((v%n)+n)%n,right=(yaw:number)=>({x:-Math.cos(yaw),z:Math.sin(yaw)});
/** The track beside a shaft: its middle for a train that runs along `yaw`. */
const beside=(e:Node['entrance'],yaw:number,side:1|-1):Flat=>{const r=right(yaw);return{x:e.x-r.x*side*ENTRANCE_SIDE,z:e.z-r.z*side*ENTRANCE_SIDE};};

type HarborPlace={x:number;z:number;yaw:number};
/** The whole plan at once. */
export function planDeepRail(land:TransportLand,old:RailLine|null,islands:readonly DeepIsland[],harbor:HarborPlace|null):RailLine|null{const steps=deepRailSteps(land,old,islands,harbor);for(;;){const s=steps.next();if(s.done)return s.value;}}
/** The plan in small steps, so that the loading screen goes on moving. */
export function*deepRailSteps(land:TransportLand,old:RailLine|null,islands:readonly DeepIsland[],harbor:HarborPlace|null):Generator<undefined,RailLine|null>{
  const goals:Goal[]=[],h=(x:number,z:number)=>land.heightAt(x,z);
  if(harbor){const s=Math.sin(harbor.yaw),c=Math.cos(harbor.yaw),e={x:harbor.x+HARBOR_METRO.x*c+HARBOR_METRO.z*s,y:HARBOR.LEVEL+.12,z:harbor.z-HARBOR_METRO.x*s+HARBOR_METRO.z*c,yaw:harbor.yaw+Math.PI};goals.push({id:'deep-harbor',place:'harbor',name:{cs:'Přístav',en:'Harbor'},kind:'harbor',nodes:([1,-1] as const).map(side=>({...beside(e,e.yaw,side),yaw:e.yaw,side,entrance:e,v:0}))});}
  islands.forEach((island,k)=>{const nodes=islandNodes(land,island),name=NAMES[k%NAMES.length]!;if(nodes.length)goals.push({id:`deep-island-${k}`,place:`island-${k}`,name:{cs:name[0],en:name[1]},kind:'island',nodes});});
  for(const stop of old?.stops??[]){const e=stop.entrance;if(!stop.under||!e)continue;const n=old!.points.length,low=old!.points[mod(Math.round(stop.at/RAIL_STEP),n)]!.y+1,node=linkNode(e,stop.side,low,LINK.long);/* the way and the head of the stairs need ground above them */if(linkSpots(e,stop.side,LINK.long).every(p=>h(p.x,p.z)>low+LINK.high+2.2))goals.push({id:`deep-${stop.id}`,place:stop.place,kind:'link',link:stop.id,nodes:[node]});}
  // Both older stations if it can be; where that would bend the line too much or bring two halls together, one of them, or none.
  const links=goals.filter(g=>g.link);let spare:RailLine|null=null;for(const left of [[],...links.map(g=>[g]),...links.length>1?[links]:[]]){const line=yield*ringOf(land,old,goals.filter(g=>!left.includes(g)),harbor);if(line&&tightest(line.points,true)>=TIGHT)return line;spare??=line;}
  return spare;
}
/** Tightest bend the trains should meet. */
const TIGHT=45;
function*ringOf(land:TransportLand,old:RailLine|null,goals:readonly Goal[],harbor:HarborPlace|null):Generator<undefined,RailLine|null>{
  if(goals.length<3)return null;yield;
  const tour=yield*order(goals);if(!tour)return null;
  // Every leg between two stations gets a whole number of steps, so that a station always lies on a point.
  const flat:Flat[]=[],at:number[]=[];tour.forEach((t,k)=>{const next=tour[(k+1)%tour.length]!,leg=curve(t.node,next.node,t.bend),dense=polyline(leg);at.push(flat.length);flat.push(...dense);});
  yield;const n=flat.length,length=n*RAIL_STEP,depths=heights(land,old,flat,at,tour,harbor);if(!depths)return null;
  const stops:RailStop[]=tour.map((t,k)=>({id:t.goal.id,place:t.goal.place,at:at[k]!*RAIL_STEP,under:true,side:t.node.side,entrance:{...t.node.entrance},lot:null,terminal:false,...(t.goal.name?{name:t.goal.name}:{}),...(t.goal.link?{link:t.goal.link}:{})}));
  // The second track runs beside the first nearly all the way; only between two stations do both meet.
  const sidings:Siding[]=stops.map((s,k)=>{const here=at[k]!,before=mod(here-at[(k+stops.length-1)%stops.length]!,n)||n,after=mod(at[(k+1)%stops.length]!-here,n)||n;return{from:mod(here-Math.floor(before/2)+SHARED/2,n)*RAIL_STEP,to:mod(here+Math.floor(after/2)-SHARED/2,n)*RAIL_STEP,side:-s.side as 1|-1,stop:k};});
  // Half of the double track lies in two tubes: a wall of concrete between them, with a passage now and then.
  const walls=stops.flatMap((s,k)=>{const from=at[k]!+DEEP_FLAT+9,to=sidings[k]!.to/RAIL_STEP-9;return mod(to-from,n)>12&&mod(to-from,n)<n/2?[{from:mod(from,n),to:mod(to,n)}]:[];});
  return{points:flat.map((p,i)=>({x:p.x,y:depths[i]!,z:p.z})),bed:flat.map(()=>'tunnel' as const),length,stops,portals:[],crossings:[],sidings,walls,deep:true,stock:sidings.map(()=>[[['metro'] as const]])};
}
/** Where the deep stairs start when they begin at the foot of the stairs of an old station. */
function linkNode(e:NonNullable<RailStop['entrance']>,side:1|-1,low:number,long:number):Node{
  const r=right(e.yaw),back=-(12.8+long),x=e.x+Math.sin(e.yaw)*back+r.x*side*LINK.aside,z=e.z+Math.cos(e.yaw)*back+r.z*side*LINK.aside,entrance={x,y:low,z,yaw:e.yaw+Math.PI};return{...beside(entrance,entrance.yaw,side),yaw:entrance.yaw,side,entrance,v:0};
}
function linkSpots(e:NonNullable<RailStop['entrance']>,side:1|-1,long:number):Flat[]{const r=right(e.yaw),out:Flat[]=[];for(let d=6;d<=20+long;d+=3)for(const u of [-1,1.5,4,6.5,9])out.push({x:e.x-Math.sin(e.yaw)*d+r.x*side*u,z:e.z-Math.cos(e.yaw)*d+r.z*side*u});return out;}
/** Level, dry spots of a small island for the house over the stairs; the line may pass in either direction. */
function islandNodes(land:TransportLand,island:DeepIsland):Node[]{
  const out:Node[]=[],away=Math.atan2(island.x,island.z);
  for(const turn of [Math.PI/2,-Math.PI/2,Math.PI/4,-Math.PI/4,Math.PI*3/4,-Math.PI*3/4]){const yaw=away+turn;let best:Node|null=null;
    for(let r=0;r<Math.min(island.radiusX,island.radiusZ)*.55;r+=5)for(let a=0;a<(r?12:1);a++){const x=island.x+Math.cos(a*Math.PI/6)*r,z=island.z+Math.sin(a*Math.PI/6)*r;let low=Infinity,high=-Infinity,sum=0;for(let k=0;k<16;k++){const d=k<8?6:13,g=land.heightAt(x+Math.cos(k*Math.PI/4)*d,z+Math.sin(k*Math.PI/4)*d);low=Math.min(low,g);high=Math.max(high,g);sum+=g/16;}
      if(low<1.6)continue;const v=(high-low)*2+r*.15;if(!best||v<best.v){const e={x,y:Math.max(2.4,sum),z,yaw};best={...beside(e,yaw,1),yaw,side:1,entrance:e,v};}}
    if(best){out.push(best);const e=best.entrance;out.push({...beside(e,yaw,-1),yaw,side:-1,entrance:e,v:best.v});}}
  return out;
}
const STRAIGHT=(DEEP_FLAT+3)*RAIL_STEP,BENDS=[.3,.4,.52,.68] as const;
/** From the middle of one station to the next: straight along the platform, one smooth bend, straight again. */
function curve(a:Node,b:Node,bend:number):Flat[]{
  const p0={x:a.x+Math.sin(a.yaw)*STRAIGHT,z:a.z+Math.cos(a.yaw)*STRAIGHT},p3={x:b.x-Math.sin(b.yaw)*STRAIGHT,z:b.z-Math.cos(b.yaw)*STRAIGHT},l=hypot(p3.x-p0.x,p3.z-p0.z)*bend,p1={x:p0.x+Math.sin(a.yaw)*l,z:p0.z+Math.cos(a.yaw)*l},p2={x:p3.x-Math.sin(b.yaw)*l,z:p3.z-Math.cos(b.yaw)*l},out:Flat[]=[{x:a.x,z:a.z},p0];
  for(let k=1;k<64;k++){const t=k/64,u=1-t;out.push({x:p0.x*u*u*u+3*p1.x*u*u*t+3*p2.x*u*t*t+p3.x*t*t*t,z:p0.z*u*u*u+3*p1.z*u*u*t+3*p2.z*u*t*t+p3.z*t*t*t});}
  out.push(p3,{x:b.x,z:b.z});return out;
}
function polyline(p:readonly Flat[]):Flat[]{let total=0;for(let i=1;i<p.length;i++)total+=hypot(p[i]!.x-p[i-1]!.x,p[i]!.z-p[i-1]!.z);const count=Math.max(1,Math.round(total/RAIL_STEP)),gap=total/count,out:Flat[]=[];let i=1,done=0;for(let k=0;k<count;k++){const want=k*gap;for(;;){const l=hypot(p[i]!.x-p[i-1]!.x,p[i]!.z-p[i-1]!.z);if(done+l>=want||i===p.length-1)break;done+=l;i++;}const a=p[i-1]!,b=p[i]!,l=hypot(b.x-a.x,b.z-a.z)||1,t=(want-done)/l;out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}return out;}
/** Tightest bend of a way of dense points, as its radius. */
export function tightest(p:readonly Flat[],closed=false):number{
  // Way and heading from every point to the third one after it; each serves two bends, once as the way in and once as the way out.
  let r=Infinity;const n=p.length,last=closed?n:n-3,long=new Float64Array(Math.max(0,last)),turn=new Float64Array(Math.max(0,last));for(let i=0;i<last;i++){const b=p[i]!,c=p[i+3<n?i+3:mod(i+3,n)]!,x=c.x-b.x,z=c.z-b.z;long[i]=Math.sqrt(x*x+z*z);turn[i]=Math.atan2(x,z);}
  for(let i=closed?0:3;i<last;i++){const k=i<3?mod(i-3,n):i-3,e=turn[i]!-turn[k]!,d=Math.abs(e>Math.PI?e-Math.PI*2:e<-Math.PI?e+Math.PI*2:e);if(d>1e-4)r=Math.min(r,(long[k]!+long[i]!)/2/d);}return r;
}
interface Leg{cost:number;bend:number}
interface Halt{goal:Goal;node:Node;bend:number}
/** The cheapest ring through all goals; each is passed once in one of its directions. Rings that cross themselves are laid again. */
function*order(goals:readonly Goal[]):Generator<undefined,Halt[]|null>{
  const all=goals.flatMap((goal,g)=>goal.nodes.map(node=>({goal,node,g}))),m=all.length,G=goals.length,legs:(Leg|null)[]=new Array<Leg|null>(m*m).fill(null);
  for(let i=0;i<m;i++)for(let j=0;j<m;j++){if(all[i]!.g===all[j]!.g)continue;let best:Leg|null=null;for(const bend of BENDS){const p=polyline(curve(all[i]!.node,all[j]!.node,bend));/* a longer way cannot win, however wide its bends are */if(best&&p.length*RAIL_STEP+all[j]!.node.v*4>=best.cost)continue;const r=tightest(p),cost=p.length*RAIL_STEP+Math.max(0,75-r)*30+(r<46?4000:0)+all[j]!.node.v*4;if(!best||cost<best.cost)best={cost,bend};}legs[i*m+j]=best;if(j%8===7)yield;}
  let fallback:Halt[]|null=null,least=Infinity;
  for(let round=0;round<24;round++){yield;const ring=cheapest(all.map(a=>a.g),G,(i,j)=>legs[i*m+j]!.cost);if(!ring)return fallback;const halts=ring.map((i,k)=>({goal:all[i]!.goal,node:all[i]!.node,bend:legs[i*m+ring[(k+1)%ring.length]!]!.bend})),hits=crossings(halts);
    if(!hits.size)return halts;if(hits.size<least){least=hits.size;fallback=halts;}for(const k of hits)legs[ring[k]!*m+ring[(k+1)%ring.length]!]!.cost+=900;}
  // Where no ring avoids itself, one tunnel dives below the other: `heights` sees to that.
  return fallback;
}
/** Shortest ring by subsets: exact, and small because an island has at most ten goals. */
function cheapest(group:readonly number[],G:number,cost:(i:number,j:number)=>number):number[]|null{
  // Prices in a table: they are asked for millions of times.
  const m=group.length,full=1<<G,bits=Int32Array.from(group,g=>1<<g),price=new Float64Array(m*m);for(let i=0;i<m;i++)for(let j=0;j<m;j++)if(group[i]!==group[j])price[i*m+j]=cost(i,j);const first=group.map((g,i)=>g===0?i:-1).filter(i=>i>=0);let best=Infinity,out:number[]|null=null;
  for(const s of first){const score=new Float64Array(full*m).fill(Infinity),from=new Int16Array(full*m).fill(-1);score[1*m+s]=0;
    for(let set=1;set<full;set++)for(let i=0;i<m;i++){const v=score[set*m+i]!;if(v===Infinity)continue;for(let j=0;j<m;j++){const bit=bits[j]!;if(set&bit)continue;const w=v+price[i*m+j]!,to=(set|bit)*m+j;if(w<score[to]!){score[to]=w;from[to]=i;}}}
    for(let i=0;i<m;i++){if(group[i]===0)continue;const v=score[(full-1)*m+i]!+cost(i,s);if(v<best){best=v;const ring:number[]=[];let set=full-1,k=i;while(k>=0){ring.push(k);const b=from[set*m+k]!;set&=~(1<<group[k]!);k=b;}out=ring.reverse();}}}
  return out;
}
/** Legs that come nearer to another leg, or to a station that is not theirs, than two tunnels may lie side by side. */
function crossings(halts:readonly Halt[]):Set<number>{
  const APART=26,points:{x:number;z:number;leg:number;at:number}[]=[];halts.forEach((h,k)=>polyline(curve(h.node,halts[(k+1)%halts.length]!.node,h.bend)).forEach((p,i)=>{if(i%2===0)points.push({...p,leg:k,at:points.length});}));
  const n=points.length,cells=new Map<string,typeof points>(),bad=new Set<number>();for(const p of points){const key=`${Math.floor(p.x/APART)},${Math.floor(p.z/APART)}`,list=cells.get(key);if(list)list.push(p);else cells.set(key,[p]);}
  for(const p of points)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of cells.get(`${Math.floor(p.x/APART)+i},${Math.floor(p.z/APART)+j}`)??[]){const d=Math.abs(p.at-q.at);if(Math.min(d,n-d)>12&&hypot(p.x-q.x,p.z-q.z)<APART){bad.add(p.leg);bad.add(q.leg);}}
  return bad;
}
/** As high as the rock allows and no steeper than a train climbs; platforms are level. */
function heights(land:TransportLand,old:RailLine|null,flat:readonly Flat[],at:readonly number[],tour:readonly Halt[],harbor:{x:number;z:number}|null):number[]|null{
  const n=flat.length,cells=new Map<string,Way[]>();for(const p of old?.points??[]){const key=`${Math.floor(p.x/24)},${Math.floor(p.z/24)}`,list=cells.get(key);if(list)list.push(p);else cells.set(key,[p]);}
  const meets=meetings(flat,at);if(!meets)return null;
  const y=flat.map((p,i)=>{const a=flat[mod(i-1,n)]!,b=flat[mod(i+1,n)]!,l=hypot(b.x-a.x,b.z-a.z)||1,sx=-(b.z-a.z)/l,sz=(b.x-a.x)/l;let low=Infinity;for(const u of [-14,-10,-6,-3,0,3,6,10,14]){const x=p.x+sx*u,z=p.z+sz*u;let g=land.heightAt(x,z);if(land.fresh){const w=freshLevelAt(land.fresh,x,z);if(w!==null)g=Math.min(g,w-4);}low=Math.min(low,g-DEEP_COVER);}
    // Below the older line, its halls and the feet of its stairs.
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)for(const q of cells.get(`${Math.floor(p.x/24)+j},${Math.floor(p.z/24)+k}`)??[])if(hypot(q.x-p.x,q.z-p.z)<22)low=Math.min(low,q.y-10);
    // Below the piles of the pier.
    if(harbor&&hypot(harbor.x-p.x,harbor.z-p.z)<100)low=Math.min(low,-21);return low;});
  at.forEach((i,k)=>{const top=tour[k]!.node.entrance.y-1-DEEP_STAIRS;for(let q=-DEEP_FLAT-4;q<=DEEP_FLAT+4;q++)y[mod(i+q,n)]=Math.min(y[mod(i+q,n)]!,top);});
  // A little less than the steepest climb is kept for the rounding of the breaks.
  const g=RAIL_GRADE*.9*RAIL_STEP,sweep=()=>{for(let r=0;r<2;r++){for(let i=0;i<n;i++)y[i]=Math.min(y[i]!,y[mod(i-1,n)]!+g);for(let i=n-1;i>=0;i--)y[i]=Math.min(y[i]!,y[(i+1)%n]!+g);}},reach=DEEP_FLAT+5;
  const settle=()=>{for(let round=0;round<200;round++){sweep();let moved=false;for(const i of at){let low=Infinity;for(let q=-reach;q<=reach;q++)low=Math.min(low,y[mod(i+q,n)]!);for(let q=-reach;q<=reach;q++)if(y[mod(i+q,n)]!>low+1e-6){y[mod(i+q,n)]=low;moved=true;}}if(!moved)break;}};
  settle();for(let round=0;round<12;round++){let moved=false;for(const [over,under] of meets)if(y[under]!>y[over]!-DIVE){y[under]=y[over]!-DIVE-.5;moved=true;}if(!moved)break;settle();}
  const top=[...y],smooth=y.map((_,i)=>{let sum=0,w=0;for(let k=-4;k<=4;k++){const v=5-Math.abs(k);sum+=top[mod(i+k,n)]!*v;w+=v;}return sum/w;});return meets.every(([over,under])=>smooth[under]!<=smooth[over]!-DIVE+1)?smooth:null;
}
/** Metres between the rails of two tunnels that cross. */
const DIVE=11;
/** Pairs of points where the line comes near itself: which one keeps its height and which goes below. A station always stays above, for its stairs lead up; two stations never meet. */
function meetings(flat:readonly Flat[],at:readonly number[]):[over:number,under:number][]|null{
  const n=flat.length,APART=22,cells=new Map<string,number[]>(),out:[number,number][]=[],station=(i:number)=>Math.min(...at.map(a=>Math.min(mod(i-a,n),mod(a-i,n))));flat.forEach((p,i)=>{const key=`${Math.floor(p.x/APART)},${Math.floor(p.z/APART)}`,list=cells.get(key);if(list)list.push(i);else cells.set(key,[i]);});
  for(let i=0;i<n;i++){const p=flat[i]!;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const j of cells.get(`${Math.floor(p.x/APART)+a},${Math.floor(p.z/APART)+b}`)??[]){if(j<=i||Math.min(j-i,n-j+i)<=12)continue;const q=flat[j]!;if(hypot(p.x-q.x,p.z-q.z)>=APART)continue;const u=station(i),v=station(j);if(u<16&&v<16)return null;out.push(u<v?[i,j]:[j,i]);}}
  return out;
}
