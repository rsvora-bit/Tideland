import type {IslandCamp,IslandCharacter} from './islandCamps';
import {runAll,type Steps} from '../core/steps';
import type {VehicleKind} from './rollingStock';
import type {Cargo} from './train';
import type {MapRailway} from '../ui/v19/mapRailway';
import {poiName} from '../crafting/craftingGuidance';
import {freshLevelAt,freshWaterDistance,lakeEdge,type FreshWaterPlan} from './freshWater';
import {TRADING_POST} from './landmarkSites';
import {POST} from './outpostPlan';
const POST_GATE=POST.GATE;

/**
 * Roads and the railway of an island, planned together from its land and its places. Pure data: ground, models, map and trains all follow from it.
 * The railway is one closed line, half of it on the surface and half under ground. Roads form a network with a ring as far as the coast allows.
 */
export interface TransportLand{readonly halfSize:number;readonly spawn:{x:number;z:number};readonly fresh:FreshWaterPlan|null;heightAt(x:number,z:number):number}
export interface TransportPlace{id:string;kind:number;x:number;z:number;/** Only for a harbour: `x`, `z` is the gate in its back wall, the yard lies this way from it, on this height. */yard?:{yaw:number;y:number}}
/** Is a point in the yard of a harbour, or before its quay? */
const inYard=(p:TransportPlace,x:number,z:number,room=0):boolean=>{if(!p.yard)return false;const dx=x-p.x,dz=z-p.z,s=Math.sin(p.yard.yaw),c=Math.cos(p.yard.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c;return Math.abs(lx)<44+room&&lz>-3-room&&lz<112;};
export interface Way{x:number;y:number;z:number}
export type RoadClass='main'|'side'|'track';
export interface Span{from:number;to:number}
export interface Road{id:string;kind:RoadClass;points:Way[];/** Stretches of points carried by a bridge. */bridges:Span[];ends:[string,string]}
export interface Junction{id:string;x:number;y:number;z:number;roads:number}
export type RailBed='ground'|'bridge'|'tunnel';
export interface RailStop{/** Ground round a station on a small island; it decides how the house over its stairs looks. */character?:IslandCharacter;id:string;place:string;/** Metres along the line. */at:number;under:boolean;/** Side of the platform: 1 right of the way the line runs, -1 left. */side:1|-1;/** House over the stairs of an underground stop: its middle, the turn of its long axis and the level of its floor. */entrance:{x:number;y:number;z:number;yaw:number}|null;/** Small car park: its middle, and its +Z away from the station. */lot:Lot|null;/** Goods are handled here. */terminal:boolean;/** Own name, where it serves no place of the island. */name?:{cs:string;en:string};/** Older station at whose foot its stairs begin; the entrance then lies below the ground. */link?:string;/** A way to the deep metro begins at the foot of its stairs. */joined?:boolean}
export interface Lot{x:number;y:number;z:number;yaw:number}
export interface Crossing{at:number;road:string;point:number}
export interface RailLine{/** Closed: the last point is followed by the first. Points lie `RAIL_STEP` apart. */points:Way[];bed:RailBed[];length:number;stops:RailStop[];portals:number[];crossings:Crossing[];/** Second tracks beside the line, each between two sets of points. */sidings:Siding[];/** Trains that wait on each second track, where the line itself says so. */stock?:readonly (readonly (readonly (readonly [VehicleKind,Cargo?])[])[])[];/** Points between which a wall stands between both tracks. */walls?:Span[];/** The deep metro, built in sections near the player. */deep?:true}
export interface Siding{from:number;to:number;side:1|-1;/** Index of the stop it belongs to, -1 for the long stretch of double track. */stop:number}
export interface TransportPlan{roads:Road[];junctions:Junction[];rail:RailLine|null;/** The deep metro of worlds since revision 16. */deep?:RailLine|null;/** What lies beside the stations of the small islands. */camps?:IslandCamp[]}

export const ROAD_HALF:Readonly<Record<RoadClass,number>>={main:3.3,side:2.7,track:1.7};
export const RAIL_STEP=4,RAIL_GRADE=.045,RAIL_RADIUS=42,ROAD_GRADE=.15;
/** From the rail to the ground above a tunnel: the vault and at least three metres of cover. */
export const TUNNEL_COVER=8.5;
/** Points of the line on both sides of a surface stop that lie on level, widened ground, and half the length of the passing track, in points. */
export const STOP_FLAT=13,SIDING=12,SIDING_GAP=4.6;
/** Half sizes of a car park along the line and away from it. */
export const LOT={x:11,z:5.5} as const;
/** The long stretch of double track, in points. */
export const DOUBLE_MIN=22,DOUBLE_MAX=46;
/** From the rails of an underground stop to the middle of the house over its stairs. */
export const ENTRANCE_SIDE=11.6;
/** Underground stops lie this far below the ground beside their entrance. */
export const STOP_DEPTH=11.5;
const CELL=12,smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
const hypot=Math.hypot;

/** Cheapest way over a grid from one cell to any cell that counts as the goal. Ties keep the order of insertion, so a seed always gives the same way. */
class Router{
  readonly n:number;readonly h:Float32Array;
  constructor(readonly land:TransportLand,readonly cell:number){this.n=Math.floor(land.halfSize*2/cell);this.h=new Float32Array(this.n*this.n);for(let i=0;i<this.h.length;i++){const p=this.at(i);this.h[i]=land.heightAt(p.x,p.z);}}
  at(i:number){return{x:(i%this.n+.5)*this.cell-this.land.halfSize,z:(Math.floor(i/this.n)+.5)*this.cell-this.land.halfSize};}
  id(x:number,z:number){const k=(v:number)=>Math.max(0,Math.min(this.n-1,Math.floor((v+this.land.halfSize)/this.cell)));return k(z)*this.n+k(x);}
  way(from:number,goal:(i:number)=>boolean,cost:(a:number,b:number,length:number)=>number,towards?:{x:number;z:number},least=1):number[]|null{
    const {n}=this,score=new Float64Array(n*n).fill(Infinity),before=new Int32Array(n*n).fill(-1),closed=new Uint8Array(n*n);/* a heap on plain arrays: place, its value and the turn it came in, which decides between equals */const ids:number[]=[],fs:number[]=[],turns:number[]=[];let serial=0,size=0;
    const push=(id:number,f:number)=>{const s=serial++;let i=size++;while(i){const p=(i-1)>>1;if(!(f<fs[p]!||f===fs[p]&&s<turns[p]!))break;ids[i]=ids[p]!;fs[i]=fs[p]!;turns[i]=turns[p]!;i=p;}ids[i]=id;fs[i]=f;turns[i]=s;};
    const pop=()=>{const first=ids[0]!;size--;if(size){const id=ids[size]!,f=fs[size]!,s=turns[size]!;let i=0;while(i*2+1<size){let c=i*2+1;if(c+1<size&&(fs[c+1]!<fs[c]!||fs[c+1]===fs[c]&&turns[c+1]!<turns[c]!))c++;if(!(fs[c]!<f||fs[c]===f&&turns[c]!<s))break;ids[i]=ids[c]!;fs[i]=fs[c]!;turns[i]=turns[c]!;i=c;}ids[i]=id;fs[i]=f;turns[i]=s;}return first;};
    score[from]=0;push(from,0);
    while(size){const id=pop();if(closed[id])continue;closed[id]=1;if(id!==from&&goal(id)){const out=[id];for(let i=before[id]!;i>=0;i=before[i]!)out.push(i);return out.reverse();}
      const cx=id%n,cz=Math.floor(id/n);for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const x=cx+dx,z=cz+dz;if(x<1||z<1||x>=n-1||z>=n-1)continue;const next=z*n+x;if(closed[next])continue;const add=cost(id,next,this.cell*hypot(dx,dz)),v=score[id]!+add;if(v>=score[next]!)continue;score[next]=v;before[next]=id;let rest=0;if(towards){const p=this.at(next);rest=hypot(p.x-towards.x,p.z-towards.z)*least;}push(next,v+rest);}
    }
    return null;
  }
}
type Flat={x:number;z:number};
/** Rounds corners; the ends stay (or the whole ring turns when it is closed). A point never moves to a place `bad` refuses. */
function round(points:readonly Flat[],passes:number,closed:boolean,bad:(x:number,z:number)=>boolean):Flat[]{
  let list=points.map(p=>({...p}));for(let k=0;k<passes;k++)list=list.map((p,i)=>{if(!closed&&(i===0||i===list.length-1))return p;const a=list[(i+list.length-1)%list.length]!,b=list[(i+1)%list.length]!,q={x:(a.x+2*p.x+b.x)/4,z:(a.z+2*p.z+b.z)/4};return bad(q.x,q.z)?p:q;});
  return list;
}
function resample(points:readonly Flat[],step:number,closed:boolean):Flat[]{
  const ring=closed?[...points,points[0]!]:points;let total=0;for(let i=1;i<ring.length;i++)total+=hypot(ring[i]!.x-ring[i-1]!.x,ring[i]!.z-ring[i-1]!.z);
  const count=Math.max(1,Math.round(total/step)),gap=total/count,out:Flat[]=[];let i=1,done=0;for(let k=0;k<(closed?count:count+1);k++){const want=k*gap;while(i<ring.length-1&&done+hypot(ring[i]!.x-ring[i-1]!.x,ring[i]!.z-ring[i-1]!.z)<want){done+=hypot(ring[i]!.x-ring[i-1]!.x,ring[i]!.z-ring[i-1]!.z);i++;}const a=ring[i-1]!,b=ring[i]!,l=hypot(b.x-a.x,b.z-a.z)||1,t=Math.min(1,(want-done)/l);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
  return out;
}
/** Heights that climb at most `grade`, as near as possible between the lowest and the highest line that do. */
function profile(wish:readonly number[],step:number,grade:number,closed:boolean,floor?:readonly number[],roof?:readonly number[]):number[]{
  const n=wish.length,g=grade*step,sweep=(list:number[],pick:(a:number,b:number)=>number,sign:number)=>{const rounds=closed?2:1;for(let r=0;r<rounds;r++){for(let i=closed?0:1;i<n;i++)list[i]=pick(list[i]!,list[(i+n-1)%n]!+sign*g);for(let i=closed?n-1:n-2;i>=0;i--)list[i]=pick(list[i]!,list[(i+1)%n]!+sign*g);}return list;};
  const low=sweep([...wish],Math.min,1),high=sweep([...wish],Math.max,-1);let y=low.map((v,i)=>(v+high[i]!)/2);
  if(roof)y=sweep(y.map((v,i)=>Math.min(v,roof[i]!)),Math.min,1);if(floor)y=sweep(y.map((v,i)=>Math.max(v,floor[i]!)),Math.max,-1);return y;
}

/** The railway: four stops round the island, two under ground. */
/** The open line passes no closer to the middle of a place, in metres. */
export const PLACE_CLEAR=24;
/** Lowest rail in the open, metres above the sea. */
export const OPEN_LOW=2.2;
function*planRail(land:TransportLand,places:readonly TransportPlace[]):Steps<RailLine|null>{
  const router=new Router(land,16),{h}=router,fresh=land.fresh,middle={x:0,z:0};
  const lake=(x:number,z:number)=>fresh?Math.min(...fresh.lakes.map(l=>lakeEdge(l,x,z))):Infinity,near=(x:number,z:number,skip?:string)=>places.some(p=>p.id!==skip&&(hypot(p.x-x,p.z-z)<(p.kind===TRADING_POST?62:34)||inYard(p,x,z,14)));
  // Every place that has level ground some way off is a possible stop.
  yield;const spots=places.filter(p=>p.kind<18&&p.kind!==5&&p.kind!==6&&p.kind!==11&&p.kind!==16).flatMap(place=>{let best:{x:number;z:number;h:number;rough:number}|null=null;for(let a=0;a<24;a++)for(const d of [44,54]){const x=place.x+Math.cos(a*Math.PI/12)*d,z=place.z+Math.sin(a*Math.PI/12)*d;if(hypot(x-land.spawn.x,z-land.spawn.z)<60||near(x,z)||fresh&&freshWaterDistance(fresh,x,z)<24)continue;let low=Infinity,high=-Infinity;for(let i=0;i<8;i++)for(const r of [8,18]){const g=land.heightAt(x+Math.cos(i*Math.PI/4)*r,z+Math.sin(i*Math.PI/4)*r);low=Math.min(low,g);high=Math.max(high,g);}if(low<4||high>48)continue;const rough=high-low;if(!best||rough<best.rough)best={x,z,h:(low+high)/2,rough};}return best&&best.rough<9?[{...best,place:place.id,angle:Math.atan2(best.z-middle.z,best.x-middle.x)}]:[];});
  if(spots.length<4)return null;
  const blocked=(i:number)=>{const p=router.at(i);return h[i]!<2.6||lake(p.x,p.z)<14||hypot(p.x-land.spawn.x,p.z-land.spawn.z)<46||near(p.x,p.z);},open=new Uint8Array(h.length);for(let i=0;i<open.length;i++)open[i]=blocked(i)?0:1;
  const deep=new Uint8Array(h.length);for(let i=0;i<deep.length;i++){const p=router.at(i);deep[i]=h[i]!>=3.2&&lake(p.x,p.z)>10?1:0;}
  const over=(a:number,b:number,length:number)=>{if(!open[b])return Infinity;const grade=Math.abs(h[b]!-h[a]!)/length,p=router.at(b);return length*(1+Math.min(40,grade*grade*900)+(fresh&&freshWaterDistance(fresh,p.x,p.z)<12?2:0));},crowded=Uint8Array.from(open,(_,i)=>{const p=router.at(i);return near(p.x,p.z)?1:0;}),under=(_:number,b:number,length:number)=>deep[b]?length*(crowded[b]?3:1):Infinity;
  // Four stops in the order of their direction from the middle; the best set is level, far apart and fits together.
  const sets:{set:typeof spots;v:number}[]=[],ring=[...spots].sort((a,b)=>a.angle-b.angle);
  for(let a=0;a<ring.length;a++)for(let b=a+1;b<ring.length;b++)for(let c=b+1;c<ring.length;c++)for(let d=c+1;d<ring.length;d++)for(let turn=0;turn<4;turn++){const four=[ring[a]!,ring[b]!,ring[c]!,ring[d]!],set=[0,1,2,3].map(i=>four[(i+turn)%4]!);let v=0,total=0;for(let i=0;i<4;i++){const p=set[i]!,q=set[(i+1)%4]!,l=hypot(p.x-q.x,p.z-q.z);if(l<230)v-=60;total+=l;v-=p.rough*(i<2?2.2:.8);const o=set[(i+3)%4]!,turn=Math.acos(Math.max(-1,Math.min(1,((p.x-o.x)*(q.x-p.x)+(p.z-o.z)*(q.z-p.z))/((hypot(p.x-o.x,p.z-o.z)*l)||1))));v-=Math.max(0,turn-1.7)*70;}v-=Math.abs(total-2100)*.03+Math.abs(set[0]!.h-set[1]!.h)*.6+Math.max(0,set[0]!.h-30)*.8+Math.max(0,set[1]!.h-30)*.8;sets.push({set,v});}
  yield;sets.sort((a,b)=>b.v-a.v);
  // The best looking sets are laid out for real; the one with the fewest faults stays.
  let best:RailLine|null=null,least=Infinity;const tried=new Set<string>();let laid=0;
  for(const {set} of sets){if(laid>=(least<40?22:60)||tried.size>=240)break;const name=set.map(s=>s.place).join();if(tried.has(name))continue;tried.add(name);yield;const made=lay(set);if(made)laid++;if(made&&made.faults<least){least=made.faults;best=made.line;}if(least<6)break;}
  return best;
  function lay(choice:typeof spots):{line:RailLine;faults:number}|null{
  const cells=choice.map(s=>router.id(s.x,s.z)),legs:number[][]=[];
  const used=new Uint8Array(h.length);
  for(let i=0;i<4;i++){const a=cells[i]!,b=cells[(i+1)%4]!,to=router.at(b);open[a]=open[b]=deep[a]=deep[b]=1;const cost=i===0?over:under,way=router.way(a,id=>id===b,(p,q,l)=>cost(p,q,l)+(used[q]&&q!==b?400:0),to);if(!way)return null;legs.push(way);for(const id of way){const p=router.at(id);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)used[router.id(p.x+dx*16,p.z+dz*16)]=1;}}
  const flat:Flat[]=[],stopAt:number[]=[];legs.forEach((leg,i)=>{stopAt.push(flat.length);leg.slice(0,-1).forEach((id,k)=>flat.push(k===0?{x:choice[i]!.x,z:choice[i]!.z}:router.at(id)));});
  /** Opens every curve that is tighter than a train can take. */
  const wide=(start:Flat[]):Flat[]=>{let list=start,/* only places moved in the last round can have changed */ask:Uint8Array|null=null;const most=Math.cos(3*RAIL_STEP/RAIL_RADIUS);for(let k=0;k<2400;k++){const n=list.length,sharp=new Uint8Array(n);let any=false;for(let i=0;i<n;i++){if(ask&&!ask[i])continue;const a=list[(i+n-3)%n]!,p=list[i]!,b=list[(i+3)%n]!,ux=p.x-a.x,uz=p.z-a.z,vx=b.x-p.x,vz=b.z-p.z;if(ux*vx+uz*vz<most*Math.sqrt((ux*ux+uz*uz)*(vx*vx+vz*vz))){any=true;for(let q=-12;q<=12;q++)sharp[(i+q+n)%n]=1;}}if(!any)break;list=list.map((p,i)=>{if(!sharp[i])return p;const a=list[(i+n-1)%n]!,b=list[(i+1)%n]!;return{x:(a.x+b.x)/2,z:(a.z+b.z)/2};});if(k%30===29){list=resample(list,RAIL_STEP,true);ask=null;}else{const next=new Uint8Array(n);for(let i=0;i<n;i++)if(sharp[i])for(let q=-3;q<=3;q++)next[(i+q+n)%n]=1;ask=next;}}return resample(list,RAIL_STEP,true);};
  const wet=(x:number,z:number)=>land.heightAt(x,z)<2.4||lake(x,z)<8;
  const line=wide(resample(round(flat,20,true,wet),RAIL_STEP,true)),n=line.length,length=n*RAIL_STEP,ground=line.map(p=>land.heightAt(p.x,p.z));
  const nearest=(s:{x:number;z:number})=>{let best=0,d=Infinity;line.forEach((p,i)=>{const v=hypot(p.x-s.x,p.z-s.z);if(v<d){d=v;best=i;}});return best;},stops=choice.map(nearest);
  // The first leg runs over ground; the other three are the metro. The line dives behind stop 1 and rises before stop 0.
  const over1=(i:number)=>(i-stops[0]!+n)%n,surfaceEnd=over1(stops[1]!),inMetro=(i:number)=>over1(i)>surfaceEnd+14&&over1(i)<n-14,wish=ground.map((g,i)=>inMetro(i)?g-TUNNEL_COVER-3:g+.35);
  const soft=wish.map((_,i)=>{let sum=0,w=0;for(let k=-9;k<=9;k++){const q=(i+k+n)%n,v=1-Math.abs(k)/10;sum+=wish[q]!*v;w+=v;}return sum/w;});
  const roof=ground.map((g,i)=>{if(!inMetro(i))return Infinity;const far=Math.min(over1(i)-surfaceEnd-14,n-14-over1(i));if(far<46)return Infinity;const p=line[i]!,bed=fresh?freshLevelAt(fresh,p.x,p.z):null;return Math.min(g,bed===null?Infinity:bed-3)-TUNNEL_COVER;});
  for(const i of [stops[2]!,stops[3]!])for(let k=-9;k<=9;k++){const q=(i+k+n)%n;roof[q]=Math.min(roof[q]!,ground[i]!-STOP_DEPTH);}
  // Platforms are level.
  const levelled=(list:number[])=>{for(const i of stops){let sum=0;for(let k=-9;k<=9;k++)sum+=list[(i+k+n)%n]!/19;for(let k=-9;k<=9;k++)list[(i+k+n)%n]=sum;}return list;};
  const floor=line.map((p,i)=>{const v=fresh?freshLevelAt(fresh,p.x,p.z):null;return v===null||roof[i]!<Infinity?-Infinity:v+2.4;});const dry=floor.map((v,i)=>roof[i]!<Infinity?-Infinity:Math.max(v,OPEN_LOW+.1));let y=profile(levelled(soft),RAIL_STEP,RAIL_GRADE,true,dry,roof);y=profile(levelled(y),RAIL_STEP,RAIL_GRADE,true,dry);  // Between two tunnels the line does not come up for a few metres only: it stays under, where the ground lets it.
  for(let round=0;round<3;round++){const low=y.map((v,i)=>ground[i]!-v>TUNNEL_COVER-1.6);let again=false;for(let i=0;i<n;i++){if(!low[i]||low[(i+1)%n])continue;let k=1;while(k<26&&!low[(i+k)%n])k++;if(k<26&&k>1&&inMetro((i+k)%n)&&inMetro(i))for(let q=1;q<k;q++){const t=(i+q)%n;if(roof[t]===Infinity){roof[t]=ground[t]!-TUNNEL_COVER;again=true;}}}if(!again)break;y=profile(levelled(profile(levelled(y),RAIL_STEP,RAIL_GRADE,true,dry,roof)),RAIL_STEP,RAIL_GRADE,true,dry);}
  const bed=y.map((v,i):RailBed=>ground[i]!-v>TUNNEL_COVER-1.6?'tunnel':v-ground[i]!>2.6||floor[i]!>-Infinity?'bridge':'ground');
  // A short gap between tunnels or bridges is joined, single points vanish.
  for(const kind of ['tunnel','bridge'] as const)for(let i=0;i<n;i++)if(bed[i]===kind&&bed[(i+1)%n]!==kind)for(let k=2;k<=5;k++)if(bed[(i+k)%n]===kind){for(let q=1;q<k;q++)bed[(i+q)%n]=kind;break;}
  // A platform stands on solid ground: a hollow under it is filled instead of bridged.
  for(const stop of stops.slice(0,2))for(let k=-STOP_FLAT;k<=STOP_FLAT;k++){const i=(stop+k+n)%n;if(bed[i]==='bridge'&&y[i]!-ground[i]!<7&&floor[i]===-Infinity)bed[i]='ground';}
  // A hump that hides the line for less than 28 m is cut open: two mouths would stand in each other's way.
  for(let i=0;i<n;i++)if(bed[i]==='tunnel'&&bed[(i+n-1)%n]!=='tunnel'){let long=0;while(long<n&&bed[(i+long)%n]==='tunnel')long++;if(long<8)for(let k=0;k<long;k++)bed[(i+k)%n]='ground';}
  const portals:number[]=[];for(let i=0;i<n;i++)if((bed[i]==='tunnel')!==(bed[(i+1)%n]==='tunnel'))portals.push(i*RAIL_STEP+RAIL_STEP/2);
  const dirAt=(i:number)=>{const a=line[(i+n-3)%n]!,b=line[(i+3)%n]!,l=hypot(b.x-a.x,b.z-a.z)||1;return{dx:(b.x-a.x)/l,dz:(b.z-a.z)/l};};let bad=0;
  // In the open the line keeps clear of every place, also where a curve was widened or a tunnel comes up.
  for(let i=0;i<n;i++)if(bed[i]!=='tunnel'&&places.some(p=>hypot(p.x-line[i]!.x,p.z-line[i]!.z)<(p.kind===TRADING_POST?46:PLACE_CLEAR)||inYard(p,line[i]!.x,line[i]!.z,6)))bad+=40;
  // Nothing of the open line lies near the level of the sea, and no mouth opens under a high cliff.
  for(let i=0;i<n;i++){if(bed[i]!=='tunnel'){if(y[i]!<OPEN_LOW)bad+=40;}else for(const k of [-1,1])if(bed[(i+k+n)%n]!=='tunnel')bad+=Math.max(0,ground[(i-k*2+n)%n]!-y[i]!-13)*6;}
  // Platforms in the open keep their ramps and a little track clear of tunnel mouths.
  for(const stop of stops.slice(0,2))for(let k=-STOP_FLAT;k<=STOP_FLAT;k++)if(bed[(stop+k+n)%n]==='tunnel')bad+=30;
  const placed=stops.map((i,k)=>{const p=line[i]!,{dx,dz}=dirAt(i),name=choice[k]!.place;let best:{side:1|-1;x:number;z:number;v:number;y:number}|null=null;
    for(const side of [1,-1] as const){const d=k>1?ENTRANCE_SIDE:6,x=p.x-dz*side*d,z=p.z+dx*side*d;let low=Infinity,high=-Infinity,sum=0;for(let a=0;a<8;a++)for(const r of [5,11]){const g=land.heightAt(x+Math.cos(a*Math.PI/4)*r,z+Math.sin(a*Math.PI/4)*r);low=Math.min(low,g);high=Math.max(high,g);sum+=g/16;}
      let v=(high-low)*1.5+(low<2?40:0)+(k>1?Math.max(0,8.6-(sum-y[i]!-1))*30+Math.max(0,sum-y[i]!-1-13)*30:0);for(const q of places)if(q.id!==name&&hypot(q.x-x,q.z-z)<36||hypot(q.x-x,q.z-z)<30)v+=60;if(fresh&&freshWaterDistance(fresh,x,z)<14)v+=60;if(!best||v<best.v)best={side,x,z,v,y:sum};}
    bad+=best!.v;return{side:best!.side,entrance:k>1?{x:best!.x,y:best!.y,z:best!.z,yaw:Math.atan2(dx,dz)}:null};});
  // What is wrong with this line, in points: platforms off the ground, steep or tight track, long viaducts, too little of either half.
  let faults=bad;for(const i of stops.slice(0,2))for(let k=-STOP_FLAT;k<=STOP_FLAT;k++)if(bed[(i+k+n)%n]!=='ground')faults+=3;faults+=Math.max(0,bed.filter((b,i)=>(b==='tunnel')!==(bed[(i+1)%n]==='tunnel')).length-2)*4;stops.forEach((i,k)=>{const d=ground[i]!-y[i]!;faults+=k<2?Math.max(0,Math.abs(d)-1.2)*22:Math.max(0,STOP_DEPTH-.6-d)*30+Math.max(0,d-17)*6;});
  const share=(kind:RailBed)=>bed.filter(b=>b===kind).length*RAIL_STEP;faults+=Math.max(0,420-share('ground'))*.12+Math.max(0,700-share('tunnel'))*.1+Math.max(0,share('bridge')-90)*.12;
  for(let i=0;i<n;i++){const a=line[(i+n-3)%n]!,p=line[i]!,b=line[(i+3)%n]!,turn=Math.atan2(b.z-p.z,b.x-p.x)-Math.atan2(p.z-a.z,p.x-a.x),radius=3*RAIL_STEP/(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))+1e-6);faults+=Math.max(0,36-radius)*.5+Math.max(0,Math.abs(y[(i+1)%n]!-y[i]!)/RAIL_STEP-.056)*200;if(bed[i]==='ground')faults+=Math.max(0,Math.abs(ground[i]!-y[i]!)-4.5)*.3;if(bed[i]==='tunnel'&&roof[i]!<Infinity)faults+=Math.max(0,y[i]!-roof[i]!-.8)*3;}
  for(let k=0;k<4;k++)faults+=Math.max(0,170-((stops[(k+1)%4]!-stops[k]!+n)%n)*RAIL_STEP);
  return{faults,line:{points:line.map((p,i)=>({x:p.x,y:y[i]!,z:p.z})),bed,length,stops:stops.map((i,k)=>({id:`stop-${k}`,place:choice[k]!.place,at:i*RAIL_STEP,under:k>1,lot:null,terminal:false,...placed[k]!})),portals,crossings:[],sidings:[{from:((stops[0]!-SIDING+n)%n)*RAIL_STEP,to:((stops[0]!+SIDING)%n)*RAIL_STEP,side:placed[0]!.side===1?-1:1,stop:0}]}};
  }
}

/** Stops join the road network like small places. */
const STOP_KIND=99;
function planRoads(land:TransportLand,sites:readonly TransportPlace[],rail:RailLine|null):{roads:Road[];junctions:Junction[]}{
  const places:TransportPlace[]=[...sites,...rail?.stops.map(s=>{const p=rail.points[s.at/RAIL_STEP]!,q=rail.points[(s.at/RAIL_STEP+1)%rail.points.length]!,l=hypot(q.x-p.x,q.z-p.z)||1;return{id:s.id,kind:STOP_KIND,x:s.lot?.x??s.entrance?.x??p.x-(q.z-p.z)/l*s.side*9,z:s.lot?.z??s.entrance?.z??p.z+(q.x-p.x)/l*s.side*9};})??[]];
  const router=new Router(land,CELL),{h,n}=router,fresh=land.fresh,cost=new Float32Array(h.length),railNear=new Map<number,number>();
  if(rail)rail.points.forEach((p,i)=>{if(rail.bed[i]==='tunnel')return;const id=router.id(p.x,p.z);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const q=id+dz*n+dx;if(!railNear.has(q)||dx===0&&dz===0)railNear.set(q,i);}});
  for(let i=0;i<cost.length;i++){const p=router.at(i),g=h[i]!;let low=g;for(const [dx,dz] of [[8,0],[-8,0],[0,8],[0,-8]] as const)low=Math.min(low,land.heightAt(p.x+dx,p.z+dz));let v=low<1.9?Infinity:1+Math.pow(Math.max(0,g-20)/22,2)*2+Math.max(0,1-(low-1.9)/3)*2;
    if(fresh){if(fresh.lakes.some(l=>lakeEdge(l,p.x,p.z)<12))v=Infinity;else if(freshWaterDistance(fresh,p.x,p.z)<8)v=v===Infinity?Infinity:v+9;}
    if(places.some(q=>q.kind!==18&&hypot(q.x-p.x,q.z-p.z)<(q.kind===STOP_KIND?15:q.kind===TRADING_POST?46:25)||inYard(q,p.x,p.z,4)))v=Infinity;if(rail?.stops.some(s=>s.lot&&s.entrance&&hypot(s.entrance.x-p.x,s.entrance.z-p.z)<14))v=Infinity;if(hypot(land.spawn.x-p.x,land.spawn.z-p.z)<24)v=Infinity;if(railNear.has(i)){const at=railNear.get(i)!;v+=5+Math.max(0,Math.abs(g-rail!.points[at]!.y)-1.5)*9;if(rail!.stops.some(s=>!s.under&&Math.abs(((at-s.at/RAIL_STEP+rail!.points.length*1.5)%rail!.points.length)-rail!.points.length/2)<STOP_FLAT+3)||rail!.portals.some(q=>Math.abs(q/RAIL_STEP-at)<5))v=Infinity;}cost[i]=v;}
  const edges=new Map<string,{a:number;b:number;kind:RoadClass}>(),onRoad=new Uint8Array(h.length),key=(a:number,b:number)=>a<b?`${a}:${b}`:`${b}:${a}`;
  const price=(a:number,b:number,l:number,known=.3)=>{if(cost[b]===Infinity)return Infinity;const grade=Math.abs(h[b]!-h[a]!)/l;if(grade>.75)return Infinity;if(railNear.has(a)&&railNear.has(b)&&onRoad[b]===0){/* along the rails is dear, across them cheap */const i=railNear.get(b)!,p=rail!.points[i]!,q=rail!.points[(i+1)%rail!.points.length]!,u=router.at(a),v=router.at(b),dot=Math.abs((q.x-p.x)*(v.x-u.x)+(q.z-p.z)*(v.z-u.z))/(hypot(q.x-p.x,q.z-p.z)*l||1);if(dot>.72)return l*30;}
    return l*(edges.has(key(a,b))?known:(cost[a]!+cost[b]!)*.5+grade*grade*110+Math.max(0,grade-.11)*120);};
  const lay=(way:readonly number[],kind:RoadClass)=>{for(let i=1;i<way.length;i++){const k=key(way[i-1]!,way[i]!);if(!edges.has(k))edges.set(k,{a:way[i-1]!,b:way[i]!,kind});}for(const id of way)onRoad[id]=1;};
  // A car park is entered from the side away from the station.
  const lots=new Map((rail?.stops??[]).flatMap(s=>s.lot?[[s.id,s.lot] as const]:[])),behind=(id:string,x:number,z:number)=>{const l=lots.get(id);if(l)return(x-l.x)*Math.sin(l.yaw)+(z-l.z)*Math.cos(l.yaw)<-.15*hypot(x-l.x,z-l.z);/* and a harbour from its land side */const p=places.find(q=>q.id===id);return !!p?.yard&&(x-p.x)*Math.sin(p.yard.yaw)+(z-p.z)*Math.cos(p.yard.yaw)>-.35*hypot(x-p.x,z-p.z);};
  // Every place has a gate: the best open cell some way in front of it. The ring joins the gates of the large places.
  const gates=new Map<string,number>(),gate=(p:TransportPlace)=>{let best=-1,v=Infinity;for(let a=0;a<32;a++)for(const d of p.kind===STOP_KIND?[19,25,31,40]:p.kind===TRADING_POST?[52,60,68]:[31,39,48,58]){const id=router.id(p.x+Math.cos(a*Math.PI/16)*d,p.z+Math.sin(a*Math.PI/16)*d);if(cost[id]===Infinity)continue;const q=router.at(id);if(behind(p.id,q.x,q.z))continue;const s=cost[id]!+Math.max(0,Math.abs(h[id]!-land.heightAt(p.x,p.z))-d*.12)*3+hypot(q.x-p.x,q.z-p.z)*.05+hypot(q.x,q.z)*.004;if(s<v){v=s;best=id;}}return best;};
  for(const p of places)if(p.kind!==18){const id=gate(p);if(id>=0)gates.set(p.id,id);}
  const large=places.filter(p=>p.kind<8&&gates.has(p.id)).sort((a,b)=>Math.atan2(a.z,a.x)-Math.atan2(b.z,b.x));
  for(let i=0;i<large.length;i++){const a=gates.get(large[i]!.id)!,b=gates.get(large[(i+1)%large.length]!.id)!;if(a===b)continue;const way=router.way(a,id=>id===b,(p,q,l)=>price(p,q,l,.8),router.at(b),.8);if(way)lay(way,'main');}
  const small=places.filter(p=>p.kind>=8&&gates.has(p.id)).map(p=>({p,d:Math.min(...large.map(q=>hypot(q.x-p.x,q.z-p.z)))})).sort((a,b)=>a.d-b.d);
  for(const {p} of small){const a=gates.get(p.id)!;if(onRoad[a])continue;const way=router.way(a,id=>onRoad[id]===1,price);if(way)lay(way,'side');}
  // Edges to roads: a road runs from one crossing to the next.
  const around=new Map<number,{to:number;kind:RoadClass}[]>();for(const e of edges.values()){(around.get(e.a)??around.set(e.a,[]).get(e.a)!).push({to:e.b,kind:e.kind});(around.get(e.b)??around.set(e.b,[]).get(e.b)!).push({to:e.a,kind:e.kind});}
  const ends=new Set<number>(gates.values()),isNode=(id:number)=>{const list=around.get(id)!;return list.length!==2||list[0]!.kind!==list[1]!.kind||ends.has(id);},seen=new Set<string>(),raw:{cells:number[];kind:RoadClass}[]=[];
  for(const id of [...around.keys()].sort((a,b)=>a-b)){if(!isNode(id))continue;for(const first of around.get(id)!){if(seen.has(key(id,first.to)))continue;const cells=[id];let from=id,at=first.to;seen.add(key(from,at));cells.push(at);while(!isNode(at)){const next=around.get(at)!.find(e=>e.to!==from)!;from=at;at=next.to;seen.add(key(from,at));cells.push(at);}raw.push({cells,kind:first.kind});}}
  const nodeHeight=new Map<number,number>(),high=(id:number)=>{let v=nodeHeight.get(id);if(v===undefined){const p=router.at(id);v=0;for(let i=0;i<8;i++)v+=land.heightAt(p.x+Math.cos(i*Math.PI/4)*6,p.z+Math.sin(i*Math.PI/4)*6)/8;nodeHeight.set(id,v);}return v;};
  const wet=(x:number,z:number)=>land.heightAt(x,z)<1.7||!!fresh&&fresh.lakes.some(l=>lakeEdge(l,x,z)<7),roads:Road[]=[];
  /** Where a line crosses the rails in the open: level with them, or below a viaduct. */
  const meets=(line:readonly Flat[]):{point:number;at:number;y:number;under:boolean}[]=>{const out:{point:number;at:number;y:number;under:boolean}[]=[];if(!rail)return out;const count=rail.points.length;
    for(let k=0;k+1<line.length;k++){const p=line[k]!,q=line[k+1]!;for(let i=0;i<count;i++){const a=rail.points[i]!;if(rail.bed[i]==='tunnel'||Math.abs(a.x-p.x)>12||Math.abs(a.z-p.z)>12)continue;const b=rail.points[(i+1)%count]!,den=(q.x-p.x)*(b.z-a.z)-(q.z-p.z)*(b.x-a.x);if(Math.abs(den)<1e-6)continue;const t=((a.x-p.x)*(b.z-a.z)-(a.z-p.z)*(b.x-a.x))/den,u=((a.x-p.x)*(q.z-p.z)-(a.z-p.z)*(q.x-p.x))/den;if(t>=0&&t<1&&u>=0&&u<1){const y=a.y+(b.y-a.y)*u;out.push({point:k,at:(i+u)*RAIL_STEP,y,under:rail.bed[i]==='bridge'&&y-land.heightAt(p.x,p.z)>4.4});}}}
    return out;};
  /** First the lines and what the water asks of them, then the heights of the crossings, then every road between them. */
  const drafts:{line:Flat[];kind:RoadClass;ends:[string,string];water:(number|null)[];bridges:Span[];floor:number[];pins:{at:number;y:number;under:boolean}[]}[]=[],nodes=new Map<string,number>();
  const draft=(flat:readonly Flat[],kind:RoadClass,ends:[string,string],ya:number,yb:number)=>{
    const line=resample(round(flat,9,false,wet),3,false),m=line.length;if(m<3)return;const water=line.map(p=>fresh?freshLevelAt(fresh,p.x,p.z):null),bridges:Span[]=[];
    for(let i=0;i<m;i++){if(water[i]===null)continue;let to=i;while(to+1<m&&(water[to+1]!==null||to+2<m&&water[to+2]!==null))to++;bridges.push({from:Math.max(1,i-2),to:Math.min(m-2,to+2)});i=to;}
    const floor=line.map((_,i)=>{let f=-Infinity;for(const b of bridges){const top=Math.max(...water.slice(b.from,b.to+1).filter((v):v is number=>v!==null))+1.75,d=i<b.from?b.from-i:i>b.to?i-b.to:0;f=Math.max(f,top-d*3*.12);}return f;});
    nodes.set(ends[0],Math.max(nodes.get(ends[0])??ya,floor[0]!));nodes.set(ends[1],Math.max(nodes.get(ends[1])??yb,floor[m-1]!));drafts.push({line,kind,ends,water,bridges,floor,pins:meets(line).map(c=>({at:c.point,y:c.under?c.y-5.4:c.y,under:c.under}))});
  };
  for(const r of raw)draft(r.cells.map(id=>router.at(id)),r.kind,[`node-${r.cells[0]}`,`node-${r.cells.at(-1)}`],high(r.cells[0]!),high(r.cells.at(-1)!));
  const yards=new Set<string>();
  const gradeOf=(kind:RoadClass)=>kind==='track'?.24:ROAD_GRADE;
  for(let k=0;k<160;k++)for(const d of drafts){for(const pin of d.pins)for(const [name,far] of [[d.ends[0],pin.at],[d.ends[1],d.line.length-1-pin.at]] as const){if(yards.has(name))continue;const v=nodes.get(name)!,room=gradeOf(d.kind)*.92*3*far;nodes.set(name,Math.min(pin.y+room,pin.under?v:Math.max(pin.y-room,v)));}
    const [a,b]=d.ends,ya=nodes.get(a)!,yb=nodes.get(b)!,most=gradeOf(d.kind)*.92*(d.line.length-1)*3*(d.line.length?1:1),over=Math.abs(ya-yb)-most;if(over<=0)continue;const sign=ya>yb?1:-1,fixed=yards.has(b);nodes.set(a,ya-sign*over*(fixed?1:.5));if(!fixed)nodes.set(b,yb+sign*over*.5);}
  const build=(d:(typeof drafts)[number])=>{
    const {line,floor}=d,m=line.length,g=gradeOf(d.kind),ya=nodes.get(d.ends[0])!,yb=nodes.get(d.ends[1])!,step=line.reduce((l,p,i)=>i?Math.min(l,hypot(p.x-line[i-1]!.x,p.z-line[i-1]!.z)):l,3);
    let y=line.map((_,i)=>{let sum=0,w=0;for(let k=-6;k<=6;k++){const q=line[Math.max(0,Math.min(m-1,i+k))]!,v=1-Math.abs(k)/7;sum+=land.heightAt(q.x,q.z)*v;w+=v;}return sum/w;});
    y=profile(y,step,g,false,floor).map((v,i)=>Math.max(ya-g*step*i,yb-g*step*(m-1-i),Math.min(v,ya+g*step*i,yb+g*step*(m-1-i))));
    for(const pin of d.pins)y=y.map((v,i)=>{const room=g*step*Math.max(0,Math.abs(i-pin.at-.5)-1.6);return Math.min(pin.y+room,pin.under?v:Math.max(pin.y-room,v));});
    // The sharpest changes of slope are eased.
    for(let k=0;k<6;k++)y=y.map((v,i)=>i&&i<m-1?(y[i-1]!+2*v+y[i+1]!)/4:v);
    roads.push({id:`road-${roads.length}`,kind:d.kind,points:line.map((p,i)=>({x:p.x,y:y[i]!,z:p.z})),bridges:d.bridges,ends:d.ends});for(const c of meets(line))if(!c.under)rail!.crossings.push({at:c.at,road:roads.at(-1)!.id,point:c.point});
  };
  drafts.forEach(build);const junctionHeight=new Map(nodes);
  // A dirt track into every yard, from the nearest point of a road; the yard keeps its height.
  /* the yard of an underground stop is levelled to the floor of its house */const floorOf=(p:TransportPlace)=>{const s=rail?.stops.find(s=>s.id===p.id);return s?s.lot?s.lot.y:s.entrance?s.entrance.y-.12:rail!.points[Math.round(s.at/RAIL_STEP)%rail!.points.length]!.y-RAIL_TOP:p.yard?.y??land.heightAt(p.x,p.z);};
  const paved=roads.slice();for(const p of places){const id=gates.get(p.id);if(id===undefined||!around.has(id))continue;let from:Way|null=null,least=Infinity;for(const road of paved)road.points.forEach((q,i)=>{if(road.bridges.some(b=>i>=b.from-2&&i<=b.to+2)||behind(p.id,q.x,q.z))return;const y=floorOf(p),d=hypot(q.x-p.x,q.z-p.z)+Math.max(0,Math.abs(q.y-y)-hypot(q.x-p.x,q.z-p.z)*.2)*4;if(d<least){least=d;from=q;}});
    const g=from as Way|null;if(!g||hypot(g.x-p.x,g.z-p.z)>90)continue;const before=drafts.length;yards.add(p.id);nodes.delete(`node-${id}`);const end=p.kind===TRADING_POST?1-POST_GATE/hypot(g.x-p.x,g.z-p.z):1,parts=p.kind===TRADING_POST?12:6;draft(Array.from({length:parts+1},(_,i)=>({x:g.x+(p.x-g.x)*end*i/parts,z:g.z+(p.z-g.z)*end*i/parts})),'track',[`node-${id}`,p.id],g.y,floorOf(p));if(drafts.length>before)build(drafts.at(-1)!);nodes.set(`node-${id}`,junctionHeight.get(`node-${id}`)!);}
  const junctions=[...around.entries()].filter(([,list])=>list.length>2).map(([id,list])=>({id:`node-${id}`,...router.at(id),y:nodes.get(`node-${id}`)??high(id),roads:list.length}));
  return{roads,junctions};
}
/** Half widths of the level ground under a way, and how far its slopes reach. */
export const RAIL_HALF=2.9,SLOPE=9;
/** Ground right behind a tunnel mouth, metres above the rails: over the vault of the tunnel. */
const COVERED=5.6;
/** So far behind the mouth the ground is still dug away, metres: the portal stands there. */
const MOUTH=7.3;
/** Corners of the ground near roads and rails: their new height, and whether the ground is open there for a tunnel mouth. */
export function shapeGround(plan:TransportPlan,land:{halfSize:number;step:number;resolution:number;heights:Float32Array;/** Nothing is filled into rivers and lakes. */wet(x:number,z:number):boolean},/** The levelled yards exist already: only the tracks that lead into them are cut once more. */yards?:readonly {x:number;z:number}[]):{heights:Map<number,number>;paved:Uint8Array}{
  const n=land.resolution,best=new Map<number,{edge:number;y:number}>(),paved=new Uint8Array((n+1)*(n+1));
  const strip=(a:Way,b:Way,half:number,rank:number,startCut=false,endCut=false)=>{const reach=half+SLOPE,x0=Math.max(0,Math.ceil((Math.min(a.x,b.x)-reach+land.halfSize)/land.step)),x1=Math.min(n,Math.floor((Math.max(a.x,b.x)+reach+land.halfSize)/land.step)),z0=Math.max(0,Math.ceil((Math.min(a.z,b.z)-reach+land.halfSize)/land.step)),z1=Math.min(n,Math.floor((Math.max(a.z,b.z)+reach+land.halfSize)/land.step)),dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
    for(let j=z0;j<=z1;j++)for(let k=x0;k<=x1;k++){const x=k*land.step-land.halfSize,z=j*land.step-land.halfSize,raw=((x-a.x)*dx+(z-a.z)*dz)/l2;/* nothing is dug in front of a tunnel mouth into the hill */const past=raw<0?-raw:raw-1,into=past*Math.sqrt(l2);if((startCut&&raw<0||endCut&&raw>1)&&(into>MOUTH||Math.abs((x-a.x)*dz-(z-a.z)*dx)/Math.sqrt(l2)>4.2))continue;const t=Math.max(0,Math.min(1,raw)),edge=hypot(x-a.x-dx*t,z-a.z-dz*t)-half;if(edge>SLOPE)continue;const id=j*(n+1)+k,old=best.get(id),/* a yard rules its flat part only; a road may cross its slope */e=rank>5&&edge>.5?edge:edge-rank;if(!old||e<old.edge)best.set(id,{edge:e,y:a.y+(b.y-a.y)*t});if(edge<.6)paved[id]=1;}};
  const park=()=>{for(const s of plan.rail?.stops??[])if(s.lot){const l=s.lot,c=Math.cos(l.yaw)*7,q=-Math.sin(l.yaw)*7;strip({x:l.x-c,y:l.y,z:l.z-q},{x:l.x+c,y:l.y,z:l.z+q},9.8,9);}};
  for(const road of plan.roads)for(let i=1;i<road.points.length;i++){const at=road.points[i]!;if(yards&&(road.kind!=='track'||yards.some(y=>hypot(y.x-at.x,y.z-at.z)<13.5)))continue;if(road.bridges.some(b=>i>b.from&&i<=b.to))continue;/* one square of the ground beyond the edge stays level, so the surface has no fold */strip(road.points[i-1]!,road.points[i]!,ROAD_HALF[road.kind]+(road.kind==='track'?1.5:1.4),0);}
  // A car park keeps its level where the track comes in.
  if(yards)park();
  if(yards)for(const road of plan.roads)if(road.kind!=='track')for(const p of road.points)for(const id of [...best.keys()]){const x=id%(n+1)*land.step-land.halfSize-p.x;if(Math.abs(x)>5)continue;const z=Math.floor(id/(n+1))*land.step-land.halfSize-p.z;if(Math.abs(z)<5&&hypot(x,z)<ROAD_HALF[road.kind]+1.6)best.delete(id);}
  // The tracks that are cut once more leave the open line and its platforms as they are.
  if(yards&&plan.rail){const {points,bed,stops}=plan.rail;points.forEach((p,i)=>{if(bed[i]!=='ground')return;const wide=doubled(plan.rail!,i)?5.6:0,r=RAIL_HALF+2.4+wide;for(const id of [...best.keys()]){const x=id%(n+1)*land.step-land.halfSize-p.x,z=Math.floor(id/(n+1))*land.step-land.halfSize-p.z;if(Math.abs(x)<r&&Math.abs(z)<r&&hypot(x,z)<r)best.delete(id);}});}
  if(plan.rail&&!yards){const {points,bed}=plan.rail;for(let i=0;i<points.length;i++){if(bed[i]!=='ground')continue;const a=points[i]!,b=points[(i+1)%points.length]!;const wide=doubled(plan.rail,i)?5.6:0;strip({...a,y:a.y-RAIL_TOP},{...b,y:b.y-RAIL_TOP},RAIL_HALF+1+wide,.6,bed[(i+points.length-1)%points.length]==='tunnel',bed[(i+1)%points.length]==='tunnel');}
    for(const s of [...plan.rail.stops,...plan.deep?.stops??[]])if(s.entrance&&!s.link){const e=s.entrance,at={x:e.x,y:e.y-.12,z:e.z};strip(at,{...at,x:at.x+.01},11.5,9);}
    park();
    // Where a yard would cut a paved road off by more than a step, the road keeps its bed and the yard ends beside it.
    const levels=[...plan.rail.stops,...(plan.deep?.stops??[]).filter(s=>!s.link)].flatMap(s=>[...s.lot?[s.lot]:[],...s.entrance?[{x:s.entrance.x,y:s.entrance.y-.12,z:s.entrance.z}]:[]]);
    for(const road of plan.roads)if(road.kind!=='track')for(let i=1;i<road.points.length;i++){const a=road.points[i-1]!,b=road.points[i]!;if(road.bridges.some(r=>i>r.from&&i<=r.to)||!levels.some(l=>hypot(l.x-b.x,l.z-b.z)<24&&Math.abs(l.y-b.y)>.6))continue;strip(a,b,ROAD_HALF[road.kind]+1.4,20);}}
  const heights=new Map<number,number>();for(const [id,v] of best){const x=id%(n+1)*land.step-land.halfSize,z=Math.floor(id/(n+1))*land.step-land.halfSize,g=land.heights[id]!;if(land.wet(x,z))continue;const w=1-smooth(Math.max(0,v.edge)/SLOPE);heights.set(id,g+(v.y-g)*w);}
  // No bank stands over the deck of a bridge that begins on it.
  if(!yards)for(const road of plan.roads)for(const b of road.bridges)for(let i=b.from+1;i<=b.to;i++){const p=road.points[i-1]!,q=road.points[i]!,dx=q.x-p.x,dz=q.z-p.z,l2=dx*dx+dz*dz||1,r=ROAD_HALF[road.kind]+.7+land.step*.5;
    for(let j=Math.max(0,Math.ceil((Math.min(p.z,q.z)-r+land.halfSize)/land.step));j<=Math.min(n,Math.floor((Math.max(p.z,q.z)+r+land.halfSize)/land.step));j++)for(let k=Math.max(0,Math.ceil((Math.min(p.x,q.x)-r+land.halfSize)/land.step));k<=Math.min(n,Math.floor((Math.max(p.x,q.x)+r+land.halfSize)/land.step));k++){const x=k*land.step-land.halfSize,z=j*land.step-land.halfSize,t=((x-p.x)*dx+(z-p.z)*dz)/l2;if(t<0||t>1||hypot(x-p.x-dx*t,z-p.z-dz*t)>r)continue;const id=j*(n+1)+k,top=p.y+(q.y-p.y)*t-.1;if((heights.get(id)??land.heights[id]!)>top)heights.set(id,top);}}
  // The slopes beside the open line end at a tunnel mouth: behind it the ground covers the tunnel.
  if(plan.rail){const {points,bed}=plan.rail,m=points.length;for(let i=0;i<m;i++){if([-1,0,1].some(k=>bed[(i+k+m)%m]!=='tunnel'))continue;const p=points[i]!,q=points[(i+1)%m]!,r=5.2,l=hypot(q.x-p.x,q.z-p.z)||1,dx=(q.x-p.x)/l,dz=(q.z-p.z)/l;
    for(let j=Math.max(0,Math.ceil((p.z-r+land.halfSize)/land.step));j<=Math.min(n,Math.floor((p.z+r+land.halfSize)/land.step));j++)for(let k=Math.max(0,Math.ceil((p.x-r+land.halfSize)/land.step));k<=Math.min(n,Math.floor((p.x+r+land.halfSize)/land.step));k++){const x=k*land.step-land.halfSize-p.x,z=j*land.step-land.halfSize-p.z,along=x*dx+z*dz;if(Math.abs(x*dz-z*dx)>4.4||bed[(i+m-2)%m]!=='tunnel'&&along<-.5||bed[(i+2)%m]!=='tunnel'&&along>.5)continue;const id=j*(n+1)+k,now=heights.get(id)??land.heights[id]!;if(now<p.y+COVERED)heights.set(id,p.y+COVERED);}}}
  return{heights,paved};
}
/** Height of the running surface of the rails above the graded ground. */
export const RAIL_TOP=.52;
/** Sideways place of the passing track beside point `i`, 0 where there is none. */
export function sidingAt(line:Pick<RailLine,'sidings'|'length'>,metres:number,k=0):number{const s=line.sidings[k];if(!s)return 0;const at=((metres-s.from)%line.length+line.length)%line.length,long=((s.to-s.from)%line.length+line.length)%line.length;if(at>long)return 0;return s.side*SIDING_GAP*smooth(at/22)*smooth((long-at)/22);}
/** What the map shows of the roads and rails, taken from the same line the trains run on. A stop carries the name of the place it serves. */
export function transportLayers(plan:TransportPlan|null,places:readonly {id:string;kind:number}[],heightAt:(x:number,z:number)=>number=()=>0):{roads?:RoadClass[];bridges?:P2[][];rail?:MapRailway}{
  if(!plan)return{};const roads=plan.roads.map(r=>r.kind),bridges=plan.roads.flatMap(r=>r.bridges.map(b=>r.points.slice(b.from,b.to+1).map(flat))),old=plan.rail?mapLine(plan.rail,places,heightAt):null,deep=plan.deep?mapLine(plan.deep,places,heightAt):null;if(!old||!deep)return{roads,bridges,...old??deep?{rail:(old??deep)!}:{}};
  // Both lines on one map: the points and stops of the deep one follow those of the older.
  const first=plan.rail!.sidings.length;return{roads,bridges,rail:{length:old.length,deep:deep.length,runs:[...old.runs,...deep.runs],sidings:[...old.sidings,...deep.sidings],switches:[...old.switches,...deep.switches.map(s=>({...s,siding:s.siding+first}))],portals:old.portals,stops:[...old.stops,...deep.stops.map(s=>({...s,deep:true}))]}};
}
function mapLine(line:RailLine,places:readonly {id:string;kind:number}[],heightAt:(x:number,z:number)=>number):MapRailway{
  const n=line.points.length,at=(metres:number)=>line.points[mod(Math.round(metres/RAIL_STEP),n)]!,below=(metres:number)=>line.bed[mod(Math.round(metres/RAIL_STEP),n)]==='tunnel',runs:{under:boolean;bridge:boolean;points:P2[]}[]=[];
  line.points.forEach((p,i)=>{const bed=line.bed[i]!,under=bed==='tunnel',bridge=bed==='bridge',q=line.points[(i+1)%n]!,last=runs.at(-1);if(last&&last.under===under&&last.bridge===bridge)last.points.push(flat(q));else runs.push({under,bridge,points:[flat(p),flat(q)]});});
  const way=(k:number,metres:number)=>beam(line,metres/RAIL_STEP).at(sidingAt(line,mod(metres,line.length),k)),sidings=line.sidings.map((s,k)=>({under:below(s.from),points:Array.from({length:Math.round(mod(s.to-s.from,line.length)/RAIL_STEP)+1},(_,j)=>way(k,s.from+j*RAIL_STEP))}));
  const switches=line.sidings.flatMap((s,k)=>([0,1] as const).map(end=>{const from=end?s.to:s.from,far=from+(end?-1:1)*RAIL_STEP*4;return{...flat(at(from)),siding:k,end,under:below(from),main:flat(at(far)),aside:way(k,far)};}));
  const stops=line.stops.map((s,k)=>{const p=at(s.at),e=s.entrance;return{...flat(p),id:s.id,at:s.at,under:s.under,name:stopName(s,line.stops,places),twin:line.sidings.some(t=>t.stop===k),terminal:s.terminal,lot:s.lot!==null,...(s.link?{link:s.link}:{}),entrance:e?flat(e):null,depth:Math.max(0,(e?e.y:heightAt(p.x,p.z))-p.y)};}).sort((a,b)=>a.at-b.at);
  return{length:line.length,runs,sidings,switches,portals:line.portals.map(m=>flat(at(m))),stops};
}
type P2={x:number;z:number};const flat=(p:P2):P2=>({x:p.x,z:p.z}),mod=(v:number,n:number):number=>((v%n)+n)%n;
/** Name of a stop. Two stops at places of one kind are told apart by a number. */
export function stopName(stop:RailStop,stops:readonly RailStop[],places:readonly {id:string;kind:number}[]):{en:string;cs:string}{
  if(stop.name)return stop.name;const kind=(s:RailStop)=>places.find(p=>p.id===s.place)?.kind??0,mine=kind(stop),same=stops.filter(s=>kind(s)===mine),k=same.indexOf(stop),no=k>0?` ${k+1}`:'';return{en:poiName('en',mine)+no,cs:poiName('cs',mine)+no};}
/** Is there room for two tracks, or a platform, beside point i of the open line? */
const doubled=(line:RailLine,i:number):boolean=>{const n=line.points.length,near=(a:number)=>Math.abs(((i-a+n*1.5)%n)-n/2);return line.stops.some(s=>!s.under&&near(s.at/RAIL_STEP)<=STOP_FLAT)||line.sidings.some(s=>{const from=s.from/RAIL_STEP,long=((s.to-s.from)/RAIL_STEP+n)%n;return((i-from+1+n)%n)<=long+2;});};
const beam=(line:RailLine,i:number)=>{const n=line.points.length,p=line.points[((i%n)+n)%n]!,a=line.points[(((i-1)%n)+n)%n]!,b=line.points[(((i+1)%n)+n)%n]!,l=hypot(b.x-a.x,b.z-a.z)||1;return{p,dx:(b.x-a.x)/l,dz:(b.z-a.z)/l,at:(d:number)=>({x:p.x-(b.z-a.z)/l*d,z:p.z+(b.x-a.x)/l*d})};};
/** Car parks: in the open behind the platform, for the metro in front of the door of its house. */
function planLots(land:TransportLand,places:readonly TransportPlace[],line:RailLine):void{
  const fresh=land.fresh;for(const s of line.stops){const b=beam(line,s.at/RAIL_STEP),e=s.entrance,yaw=e?e.yaw+Math.PI:Math.atan2(-b.dz*s.side,b.dx*s.side),far=e?14.2:12.9,from=e??b.p,x=from.x+Math.sin(yaw)*far,z=from.z+Math.cos(yaw)*far,y=e?e.y-.12:b.p.y-RAIL_TOP;let ok=hypot(x-land.spawn.x,z-land.spawn.z)>26&&!places.some(p=>hypot(p.x-x,p.z-z)<29);
    for(let u=-14;u<=14&&ok;u+=7)for(let v=-3.5;v<=10.5;v+=7){const X=x+Math.cos(yaw)*u+Math.sin(yaw)*v,Z=z-Math.sin(yaw)*u+Math.cos(yaw)*v,g=land.heightAt(X,Z);if(g<1.9||Math.abs(g-y)>6||fresh&&(freshWaterDistance(fresh,X,Z)<5||fresh.lakes.some(l=>lakeEdge(l,X,Z)<7))){ok=false;break;}}
    if(ok&&line.points.some((p,i)=>line.bed[i]!=='tunnel'&&hypot(p.x-x,p.z-z)<(e?17:11.6)))ok=false;if(ok)s.lot={x,y,z,yaw};}
  const open=line.stops.filter(s=>!s.under&&s.lot);/* the first stop with a car park; it has a second track on most islands, so loading rarely blocks the line */const chosen=open[0];if(chosen)chosen.terminal=true;
}
/** Second tracks: at every stop that has room, and one long stretch in the open where trains pass each other. */
function planSidings(land:TransportLand,line:RailLine,roads:readonly Road[]):void{
  const n=line.points.length,fresh=land.fresh,bed=(i:number)=>line.bed[((i%n)+n)%n]!,apart=(i:number,k:number)=>Math.abs((((i-k)%n+n*1.5)%n)-n/2);
  const open=(i:number,side:number)=>{if([-3,0,3].some(k=>bed(i+k)!=='ground'))return false;const b=beam(line,i),p=b.at(side*SIDING_GAP),q=b.at(side*(SIDING_GAP+3)),g=land.heightAt(p.x,p.z),h=land.heightAt(q.x,q.z);if(Math.min(g,h)<2||Math.abs(g-b.p.y)>4.5||fresh&&freshWaterDistance(fresh,p.x,p.z)<7)return false;return!line.crossings.some(c=>apart(Math.round(c.at/RAIL_STEP),i)<5);};
  const clear=(i:number,side:number)=>{const p=beam(line,i).at(side*SIDING_GAP);return!roads.some(r=>r.points.some(q=>Math.abs(q.x-p.x)<10&&Math.abs(q.z-p.z)<10&&hypot(q.x-p.x,q.z-p.z)<ROAD_HALF[r.kind]+4));};
  const deep=(i:number,side:number)=>{if([-5,0,5].some(k=>bed(i+k)!=='tunnel'))return false;const b=beam(line,i);for(const d of [SIDING_GAP,SIDING_GAP+4]){const p=b.at(side*d);if(land.heightAt(p.x,p.z)-b.p.y<TUNNEL_COVER-1.6||fresh&&fresh.lakes.some(l=>lakeEdge(l,p.x,p.z)<8))return false;}const p=b.at(side*(SIDING_GAP+1));return!line.points.some((q,k)=>apart(k,i)>18&&hypot(q.x-p.x,q.z-p.z)<13);};
  line.stops.forEach((s,k)=>{if(!k)return;const i=Math.round(s.at/RAIL_STEP),side=-s.side as 1|-1;for(let j=-SIDING;j<=SIDING;j++)if(!(s.under?deep(i+j,side):open(i+j,side)&&clear(i+j,side)))return;line.sidings.push({from:((i-SIDING+n)%n)*RAIL_STEP,to:((i+SIDING)%n)*RAIL_STEP,side,stop:k});});
  let best:Siding|null=null,most=DOUBLE_MIN-1;for(const side of [1,-1] as const){const good=Array.from({length:n},(_,i)=>open(i,side)&&clear(i,side)&&!line.stops.some(s=>!s.under&&apart(Math.round(s.at/RAIL_STEP),i)<STOP_FLAT+3));for(let i=0;i<n;i++){if(!good[i]||good[(i+n-1)%n])continue;let long=0;while(long<DOUBLE_MAX&&good[(i+long)%n])long++;if(long-1>most){most=long-1;best={from:i*RAIL_STEP,to:((i+long-1)%n)*RAIL_STEP,side,stop:-1};}}}
  if(best)line.sidings.push(best);
}
/** `laid` is a line drawn by hand, as on the Development Island; everything else follows from it in the same way. */
export function planTransport(land:TransportLand,places:readonly TransportPlace[],laid?:RailLine):TransportPlan{return runAll(transportSteps(land,places,laid));}
/** The same plan in small pieces, for a page that has to stay awake. */
export function*transportSteps(land:TransportLand,places:readonly TransportPlace[],laid?:RailLine):Steps<TransportPlan>{const rail=laid??(yield*planRail(land,places));yield;if(rail)planLots(land,places,rail);yield;const {roads,junctions}=planRoads(land,places,rail);if(rail)planSidings(land,rail,roads);return{roads,junctions,rail};}
