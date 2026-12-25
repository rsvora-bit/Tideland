/**
 * Lakes and streams: water that does not lie at the level of the sea. The Development Island has the fixed plan below; islands of revision 10 and
 * newer get their own from freshPlan.ts, older ones have none. Everything follows from the plan, nothing is saved.
 */
export interface LakePlan {x:number;z:number;rx:number;rz:number;level:number;/** Metres from the surface to the bed in the middle. */deep:number}
/** Points of a stream from its spring to the sea; `level` falls from point to point. */
export type StreamPlan=readonly Readonly<{x:number;z:number;level:number;half:number}>[];
export interface FreshWaterPlan {lakes:readonly LakePlan[];streams:readonly StreamPlan[]}
const STREAM_DEEP=.85,ease=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};

/** Metres outside (+) or inside (-) the edge of a lake; the shore is not a perfect oval. */
export function lakeEdge(l:LakePlan,x:number,z:number):number{
  const dx=(x-l.x)/l.rx,dz=(z-l.z)/l.rz,r=Math.hypot(dx,dz),a=Math.atan2(dz,dx),wave=1+.07*Math.sin(a*3+1.1)+.05*Math.sin(a*5+.4);return (r/wave-1)*Math.min(l.rx,l.rz);
}
const STARTS=new WeakMap<StreamPlan,number[]>();
function startsOf(s:StreamPlan):number[]{let list=STARTS.get(s);if(!list){let along=0;list=s.map((p,i)=>i?along+=Math.hypot(p.x-s[i-1]!.x,p.z-s[i-1]!.z)||1:0);STARTS.set(s,list);}return list;}
export interface StreamSpot {/** Metres from the bank: negative in the water. */edge:number;level:number;half:number;/** Direction of the flow and how steep it falls. */fx:number;fz:number;fall:number;/** Metres from the spring. */along:number}
export function streamAt(s:StreamPlan,x:number,z:number,pieces?:readonly number[]):StreamSpot{
  let best=Infinity,spot:StreamSpot={edge:Infinity,level:0,half:1,fx:0,fz:1,fall:0,along:0};const starts=startsOf(s),count=pieces?.length??s.length-1;
  for(let k=0;k<count;k++){
    const i=pieces?pieces[k]!:k;
    const a=s[i]!,b=s[i+1]!,dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(length*length))),half=a.half+(b.half-a.half)*t,edge=Math.hypot(x-a.x-dx*t,z-a.z-dz*t)-half;
    if(edge<best){best=edge;spot={edge,level:a.level+(b.level-a.level)*t,half,fx:dx/length,fz:dz/length,fall:(a.level-b.level)/length,along:starts[i]!+length*t};}
  }
  return spot;
}
/** What lies near a square of ground. Rivers of a whole island have hundreds of pieces; a question about one place looks only at those around it. */
const CELL=16,REACH=28;
interface Near{lakes:LakePlan[];streams:{plan:StreamPlan;pieces:number[]}[]}
const INDEX=new WeakMap<FreshWaterPlan,{size:number;cells:Map<number,Near>}>(),NOTHING:Near={lakes:[],streams:[]},cellKey=(cx:number,cz:number)=>(cx+4096)*8192+cz+4096;
function cellsOf(plan:FreshWaterPlan):Map<number,Near>{
  const size=plan.lakes.length*1000+plan.streams.length,old=INDEX.get(plan);if(old?.size===size)return old.cells;const cells=new Map<number,Near>();
  const cover=(x0:number,x1:number,z0:number,z1:number,add:(near:Near)=>void)=>{for(let cx=Math.floor((x0-REACH)/CELL);cx<=Math.floor((x1+REACH)/CELL);cx++)for(let cz=Math.floor((z0-REACH)/CELL);cz<=Math.floor((z1+REACH)/CELL);cz++){const key=cellKey(cx,cz);let near=cells.get(key);if(!near)cells.set(key,near={lakes:[],streams:[]});add(near);}};
  for(const l of plan.lakes)cover(l.x-l.rx*1.13,l.x+l.rx*1.13,l.z-l.rz*1.13,l.z+l.rz*1.13,near=>near.lakes.push(l));
  for(const s of plan.streams)for(let i=0;i+1<s.length;i++){const a=s[i]!,b=s[i+1]!,w=Math.max(a.half,b.half);cover(Math.min(a.x,b.x)-w,Math.max(a.x,b.x)+w,Math.min(a.z,b.z)-w,Math.max(a.z,b.z)+w,near=>{const last=near.streams.at(-1);if(last?.plan===s)last.pieces.push(i);else near.streams.push({plan:s,pieces:[i]});});}
  INDEX.set(plan,{size,cells});return cells;
}
const nearOf=(plan:FreshWaterPlan,x:number,z:number):Near=>cellsOf(plan).get(cellKey(Math.floor(x/CELL),Math.floor(z/CELL)))??NOTHING;
/** Squares of ground (metres of the west and north edge, and the side) that hold or touch fresh water. */
export function freshCells(plan:FreshWaterPlan):{x:number;z:number;side:number}[]{return [...cellsOf(plan).keys()].map(key=>({x:(Math.floor(key/8192)-4096)*CELL,z:(key%8192-4096)*CELL,side:CELL}));}
/** The ground with beds cut into it and banks that hold the water. */
export function carveFreshWater(plan:FreshWaterPlan,x:number,z:number,ground:number):number{
  let h=ground,inLake=0;const near=nearOf(plan,x,z);
  for(const l of near.lakes){
    const d=lakeEdge(l,x,z);if(d>17)continue;
    const target=d<0?l.level-.08-(l.deep-.08)*ease(-d/8):l.level-.08+.62*ease(d/2.4),w=1-ease((d-2)/15);h+=(target-h)*w;inLake=Math.max(inLake,1-ease((d+1.5)/3));
  }
  for(const s of near.streams){
    const n=streamAt(s.plan,x,z,s.pieces);if(n.edge>9)continue;
    const target=n.edge<0?n.level-.06-(STREAM_DEEP-.06)*ease(-n.edge/(n.half*.75)):n.level-.06+.72*ease(n.edge/1.35),w=(1-ease((n.edge-1.3)/7.5))*(1-inLake);h+=((n.edge<0?Math.min(h,target):target)-h)*w;
  }
  return h;
}
/** Level of the fresh water over this place, or null. The bank is higher, so a little margin does no harm. */
export function freshLevelAt(plan:FreshWaterPlan,x:number,z:number):number|null{
  let level:number|null=null;const near=nearOf(plan,x,z);
  for(const l of near.lakes)if(lakeEdge(l,x,z)<.9)level=Math.max(level??-Infinity,l.level);
  for(const s of near.streams){const n=streamAt(s.plan,x,z,s.pieces);if(n.edge<.8)level=Math.max(level??-Infinity,n.level);}
  return level;
}
/** A corner of the drawn sheet: its level, and the direction and fall of the stream; null away from the water. */
export function freshSheetAt(plan:FreshWaterPlan,x:number,z:number):{level:number;fx:number;fz:number;fall:number}|null{
  const near=nearOf(plan,x,z);let level=-Infinity,fx=0,fz=0,fall=0;for(const l of near.lakes)if(lakeEdge(l,x,z)<2.2)level=Math.max(level,l.level);
  for(const s of near.streams){const n=streamAt(s.plan,x,z,s.pieces);if(n.edge<2&&n.level>=level-.02){level=Math.max(level,n.level);const w=1-Math.max(0,n.edge)/2;fx=n.fx*w;fz=n.fz*w;fall=n.fall*w;}}
  return Number.isFinite(level)?{level,fx,fz,fall}:null;
}
/** Metres to the nearest fresh water; 0 in it, Infinity when none is within about 28 m. Plants, trees and rocks keep away from it. */
export function freshWaterDistance(plan:FreshWaterPlan,x:number,z:number):number{let d=Infinity;const near=nearOf(plan,x,z);for(const l of near.lakes)d=Math.min(d,lakeEdge(l,x,z));for(const s of near.streams)d=Math.min(d,streamAt(s.plan,x,z,s.pieces).edge);return Math.max(0,d);}

/** Ground within this many metres of a bank is bed and shore, not meadow. */
export const SHORE=2.4;
/** A spring under the hub, a lake, and the stream that carries it to the sea in the east. */
export const DEVELOPMENT_FRESH_WATER:FreshWaterPlan={
  lakes:[{x:35,z:-62,rx:17,rz:14,level:3.4,deep:2.35}],
  streams:[
    [{x:19,z:-17,level:5.25,half:.3},{x:20,z:-21,level:5.1,half:1.3},{x:24,z:-29,level:4.75,half:1.9},{x:21,z:-38,level:4.2,half:2.1},{x:28,z:-46,level:3.7,half:2.3},{x:31,z:-53,level:3.4,half:2.6}],
    [{x:47,z:-66,level:3.4,half:2.5},{x:55,z:-71,level:2.75,half:2.3},{x:61,z:-69,level:2.0,half:2.3},{x:68,z:-74,level:1.05,half:2.6},{x:76,z:-73,level:.2,half:3.2},{x:85,z:-76,level:-.45,half:4}],
  ],
};
