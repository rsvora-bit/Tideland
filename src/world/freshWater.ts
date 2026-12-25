/**
 * Lakes and streams: water that does not lie at the level of the sea. A prototype that stands on the Development Island only; the islands
 * players live on keep their shape until Roman decides. Everything follows from the plan below, nothing is saved.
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
export interface StreamSpot {/** Metres from the bank: negative in the water. */edge:number;level:number;half:number;/** Direction of the flow and how steep it falls. */fx:number;fz:number;fall:number;/** Metres from the spring. */along:number}
export function streamAt(s:StreamPlan,x:number,z:number):StreamSpot{
  let best=Infinity,spot:StreamSpot={edge:Infinity,level:0,half:1,fx:0,fz:1,fall:0,along:0},along=0;
  for(let i=0;i+1<s.length;i++){
    const a=s[i]!,b=s[i+1]!,dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(length*length))),half=a.half+(b.half-a.half)*t,edge=Math.hypot(x-a.x-dx*t,z-a.z-dz*t)-half;
    if(edge<best){best=edge;spot={edge,level:a.level+(b.level-a.level)*t,half,fx:dx/length,fz:dz/length,fall:(a.level-b.level)/length,along:along+length*t};}along+=length;
  }
  return spot;
}
/** The ground with beds cut into it and banks that hold the water. */
export function carveFreshWater(plan:FreshWaterPlan,x:number,z:number,ground:number):number{
  let h=ground,inLake=0;
  for(const l of plan.lakes){
    const d=lakeEdge(l,x,z);if(d>17)continue;
    const target=d<0?l.level-.08-(l.deep-.08)*ease(-d/8):l.level-.08+.62*ease(d/2.4),w=1-ease((d-2)/15);h+=(target-h)*w;inLake=Math.max(inLake,1-ease((d+1.5)/3));
  }
  for(const s of plan.streams){
    const n=streamAt(s,x,z);if(n.edge>9)continue;
    const target=n.edge<0?n.level-.06-(STREAM_DEEP-.06)*ease(-n.edge/(n.half*.75)):n.level-.06+.72*ease(n.edge/1.35),w=(1-ease((n.edge-1.3)/7.5))*(1-inLake);h+=((n.edge<0?Math.min(h,target):target)-h)*w;
  }
  return h;
}
/** Level of the fresh water over this place, or null. The bank is higher, so a little margin does no harm. */
export function freshLevelAt(plan:FreshWaterPlan,x:number,z:number):number|null{
  let level:number|null=null;
  for(const l of plan.lakes)if(lakeEdge(l,x,z)<.9)level=Math.max(level??-Infinity,l.level);
  for(const s of plan.streams){const n=streamAt(s,x,z);if(n.edge<.8)level=Math.max(level??-Infinity,n.level);}
  return level;
}
/** Metres to the nearest fresh water; 0 in it. Plants, trees and rocks keep away from it. */
export function freshWaterDistance(plan:FreshWaterPlan,x:number,z:number):number{let d=Infinity;for(const l of plan.lakes)d=Math.min(d,lakeEdge(l,x,z));for(const s of plan.streams)d=Math.min(d,streamAt(s,x,z).edge);return Math.max(0,d);}

/** A spring under the hub, a lake, and the stream that carries it to the sea in the east. */
export const DEVELOPMENT_FRESH_WATER:FreshWaterPlan={
  lakes:[{x:35,z:-62,rx:17,rz:14,level:3.4,deep:2.35}],
  streams:[
    [{x:19,z:-17,level:5.25,half:.3},{x:20,z:-21,level:5.1,half:1.3},{x:24,z:-29,level:4.75,half:1.9},{x:21,z:-38,level:4.2,half:2.1},{x:28,z:-46,level:3.7,half:2.3},{x:31,z:-53,level:3.4,half:2.6}],
    [{x:47,z:-66,level:3.4,half:2.5},{x:55,z:-71,level:2.75,half:2.3},{x:61,z:-69,level:2.0,half:2.3},{x:68,z:-74,level:1.05,half:2.6},{x:76,z:-73,level:.2,half:3.2},{x:85,z:-76,level:-.45,half:4}],
  ],
};
