import {DEVELOPMENT_PLACES} from './developmentIsland';
import {freshLevelAt} from './freshWater';
import {ENTRANCE_SIDE,RAIL_STEP,SIDING,TUNNEL_COVER,planTransport,type RailBed,type RailLine,type RoadClass,type Span,type TransportLand,type TransportPlan,type Way} from './transport';

/** Places of the transport land. The planner joins them with a ring of asphalt, so it takes all of them for large ones. */
export const DEVELOPMENT_EAST_PLACES:readonly Readonly<{id:string;kind:number;x:number;z:number}>[]=[
  {id:'development-place-20',kind:20,x:456,z:-92},{id:'development-place-19',kind:19,x:443,z:162},{id:'development-place-21',kind:21,x:262,z:-160},
];
export const DEVELOPMENT_ALL_PLACES=[...DEVELOPMENT_PLACES,...DEVELOPMENT_EAST_PLACES];
/** Middle of the loop, half of its straights and the radius of its ends, metres; level of its rails. */
const LOOP={x:355,z:0,straight:110,radius:62,rail:6.45} as const;
type Flat=Readonly<{x:number;z:number}>;
/** Ways drawn by hand: the road over the river, the road over the causeway to the old island and a footpath over the brook. */
const BY_HAND:readonly {id:string;kind:RoadClass;/** Ends that take the level of the road they meet. */join:readonly [boolean,boolean];points:readonly Flat[]}[]=[
  {id:'river',kind:'main',join:[true,true],points:[{x:454,z:-62},{x:450,z:-46},{x:447,z:-20},{x:444,z:10},{x:442,z:34}]},
  {id:'causeway',kind:'side',join:[false,true],points:[{x:112,z:186},{x:160,z:190},{x:250,z:190},{x:300,z:184},{x:355,z:185},{x:400,z:181},{x:428,z:160},{x:441,z:130}]},
  {id:'footpath',kind:'track',join:[false,false],points:[{x:397,z:62},{x:388,z:48},{x:375,z:40},{x:362,z:36},{x:350,z:26},{x:347,z:10}]},
];
/** The closed line of the Development Island: open rails, a bridge and a passing track in the east, a tunnel with a station under the hill. */
export function layDevelopmentLine(land:TransportLand):RailLine{
  const {x:cx,z:cz,straight:s,radius:r}=LOOP,arc=Math.PI*r,total=4*s+2*arc,n=Math.round(total/RAIL_STEP);
  const at=(m:number)=>{if(m<2*s)return{x:cx+r,z:cz-s+m};m-=2*s;if(m<arc){const a=m/r;return{x:cx+Math.cos(a)*r,z:cz+s+Math.sin(a)*r};}m-=arc;if(m<2*s)return{x:cx-r,z:cz+s-m};m-=2*s;const a=Math.PI+m/r;return{x:cx+Math.cos(a)*r,z:cz-s+Math.sin(a)*r};};
  const points=Array.from({length:n},(_,i)=>({...at(i*total/n),y:LOOP.rail})),ground=points.map(p=>land.heightAt(p.x,p.z)),level=points.map(p=>land.fresh?freshLevelAt(land.fresh,p.x,p.z):null);
  const bed=points.map((p,i):RailBed=>ground[i]!-p.y>TUNNEL_COVER-1.6?'tunnel':level[i]!==null||p.y-ground[i]!>2.6?'bridge':'ground');
  const nearest=(x:number,z:number)=>points.reduce((best,p,i)=>Math.hypot(p.x-x,p.z-z)<Math.hypot(points[best]!.x-x,points[best]!.z-z)?i:best,0),open=nearest(cx+r,cz+50),deep=nearest(cx-r,cz),portals:number[]=[];
  for(let i=0;i<n;i++)if((bed[i]==='tunnel')!==(bed[(i+1)%n]==='tunnel'))portals.push(i*RAIL_STEP+RAIL_STEP/2);
  const door={x:cx-r-ENTRANCE_SIDE,z:points[deep]!.z};let y=0;for(let a=0;a<8;a++)for(const d of [5,11])y+=land.heightAt(door.x+Math.cos(a*Math.PI/4)*d,door.z+Math.sin(a*Math.PI/4)*d)/16;
  return{points,bed,length:n*RAIL_STEP,portals,crossings:[],
    stops:[{id:'stop-0',place:'development-place-20',at:open*RAIL_STEP,under:false,side:-1,entrance:null,lot:null,terminal:false},{id:'stop-1',place:'development-place-21',at:deep*RAIL_STEP,under:true,side:-1,entrance:{...door,y,yaw:Math.PI},lot:null,terminal:false}],
    sidings:[{from:((open-SIDING+n)%n)*RAIL_STEP,to:((open+SIDING)%n)*RAIL_STEP,side:1,stop:0}],
    // Every engine and every wagon stands somewhere: two sets at the terminal, two in the metro, loose wagons on the passing track.
    stock:[[[['open'],['flat',{wood:40}]],[['heavy'],['metalOre',{ore:60}],['service']]],[[['metro'],['loot',{scrap:18,rope:3}]],[['covered'],['fuelTank',{fuel:4}]]],[[['sulfurOre',{sulfurOre:40}],['charcoal',{charcoal:30}]]]]};
}
function layByHand(plan:TransportPlan,land:TransportLand,way:(typeof BY_HAND)[number]):void{
  const ends=[way.points[0]!,way.points.at(-1)!].map((e,k)=>{if(!way.join[k])return null;let best:Way|null=null,far=26;for(const r of plan.roads)for(const p of r.points){const d=Math.hypot(p.x-e.x,p.z-e.z);if(d<far){far=d;best=p;}}return best as Way|null;});
  let line:Flat[]=way.points.map((p,i)=>(i===0?ends[0]:i===way.points.length-1?ends[1]:null)??p);
  // Corners are cut twice, then a point every three metres.
  for(let k=0;k<2;k++)line=line.flatMap((p,i)=>{const q=line[i+1];if(!q)return[p];const cut=(t:number)=>({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t});return i===0?[p,cut(.75)]:i===line.length-2?[cut(.25)]:[cut(.25),cut(.75)];});
  const path:Flat[]=[];line.forEach((a,i)=>{const b=line[i+1];if(!b)return void path.push(a);const n=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.z-a.z)/3));for(let k=0;k<n;k++)path.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n});});
  const last=path.length-1,wet=path.map(p=>land.fresh?freshLevelAt(land.fresh,p.x,p.z):null),bridges:Span[]=[];for(let i=0;i<=last;i++){if(wet[i]===null)continue;let to=i;while(to<last&&wet[to+1]!==null)to++;bridges.push({from:Math.max(1,i-2),to:Math.min(last-1,to+2)});i=to;}
  const grade=way.kind==='track'?.5:.36,lift=way.kind==='track'?1.2:1.75;let y=path.map((_,i)=>{let sum=0;for(let k=-3;k<=3;k++){const p=path[Math.max(0,Math.min(last,i+k))]!;sum+=land.heightAt(p.x,p.z)/7;}return sum;});
  y=y.map((v,i)=>Math.max(v,...bridges.map(b=>Math.max(...wet.slice(b.from,b.to+1).map(w=>w??-Infinity))+lift-Math.max(0,b.from-i,i-b.to)*grade)));
  // The deck runs from bank to bank: never below the ground it starts and ends on.
  const bank=y.slice();for(const b of bridges){const from=Math.max(0,b.from-1),to=Math.min(last,b.to+1);for(let i=from;i<=to;i++)y[i]=Math.max(y[i]!,bank[from]!+(bank[to]!-bank[from]!)*(i-from)/(to-from));}
  if(ends[0])y=y.map((v,i)=>Math.max(ends[0]!.y-i*grade,Math.min(ends[0]!.y+i*grade,v)));if(ends[1])y=y.map((v,i)=>Math.max(ends[1]!.y-(last-i)*grade,Math.min(ends[1]!.y+(last-i)*grade,v)));
  plan.roads.push({id:`road-${way.id}`,kind:way.kind,points:path.map((p,i)=>({...p,y:y[i]!})),bridges,ends:[`${way.id}-a`,`${way.id}-b`]});
}
export function planDevelopmentTransport(land:TransportLand):TransportPlan{const plan=planTransport(land,DEVELOPMENT_EAST_PLACES.map(p=>({...p,kind:4})),layDevelopmentLine(land));for(const way of BY_HAND)layByHand(plan,land,way);return plan;}
