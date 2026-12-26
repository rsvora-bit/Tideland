import * as THREE from 'three';
import {RAIL_STEP,ROAD_HALF,type TransportPlan} from '../../world/transport';
import type {RoadSide} from './roadWorks';
import {frame,stations} from './kit';

/** Where the asphalt begins beside the planks and where it lies on the ground again, metres from the middle of the rails. */
export const APRON=[1.56,2.3,3.1,4,4.9,5.8] as const;
export interface CrossingShape{at:number;/** Middle of the rails at rail level; z runs along the track. */m:THREE.Matrix4;/** The road moves this far along the track for each metre across it. */slope:number;/** Half of the asphalt measured along the track. */reach:number;half:number;/** Metre of the road, for its painted middle line; -1 without one. */dash:number;/** Height of the road over the rails in the frame, |x| from APRON. */level:(x:number,z:number)=>number}
/** The road meets the rails at its own angle; planks, asphalt, posts and arms all follow it. */
export function crossingShapes(plan:TransportPlan,land:RoadSide):CrossingShape[]{
  const line=plan.rail;if(!line)return[];const way=stations(line.points,true),n=way.length;
  return line.crossings.flatMap(c=>{const road=plan.roads.find(r=>r.id===c.road);if(!road)return[];const k=Math.floor(c.at/RAIL_STEP),t=c.at/RAIL_STEP-k,a=way[k%n]!,b=way[(k+1)%n]!,m=frame(a.p.x+(b.p.x-a.p.x)*t,a.p.y+(b.p.y-a.p.y)*t,a.p.z+(b.p.z-a.p.z)*t,Math.atan2(b.p.x-a.p.x,b.p.z-a.p.z)),back=m.clone().invert();
    const last=road.points.length-1,p=road.points[Math.max(0,c.point-1)]!,q=road.points[Math.min(last,c.point+2)]!,d=new THREE.Vector3(q.x-p.x,0,q.z-p.z).transformDirection(back),slope=THREE.MathUtils.clamp(d.z/(Math.abs(d.x)<.05?.05:d.x),-1.1,1.1),half=ROAD_HALF[road.kind];
    const level=(x:number,z:number)=>{const w=new THREE.Vector3(x,0,z).applyMatrix4(m),ground=land.heightAt(w.x,w.z)-w.y,f=(Math.abs(x)-APRON[0])/(APRON[APRON.length-1]!-APRON[0]);return f>=1?ground-.06:f<=0?0:Math.max(ground+.03,f*ground);};
    return[{at:c.at,m,slope,half,reach:half*Math.hypot(1,slope),dash:road.kind==='main'?c.point*3:-1,level}];});
}
/** Asphalt from the ground up to the planks on both sides, for the material of the bridges. */
export function crossingAprons(shapes:readonly CrossingShape[],out:{pos:number[];nor:number[];lane:number[];index:number[]}):void{
  for(const c of shapes)for(const side of [-1,1]){const start=out.pos.length/3,rows=[-1,-.5,0,.5,1],put=(x:number,u:number)=>{const z=c.slope*x+u*c.reach;return new THREE.Vector3(x,c.level(x,z),z);};
    APRON.forEach((d,i)=>{for(const u of rows){const x=side*d,p=put(x,u),px=put(side*APRON[Math.min(APRON.length-1,i+1)]!,u).sub(put(side*APRON[Math.max(0,i-1)]!,u)),pz=put(x,Math.min(1,u+.5)).sub(put(x,Math.max(-1,u-.5))),nn=pz.cross(px);if(nn.y<0)nn.negate();nn.normalize().transformDirection(c.m);p.applyMatrix4(c.m);out.pos.push(p.x,p.y,p.z);out.nor.push(nn.x,nn.y,nn.z);out.lane.push(u*c.half,c.half,c.dash<0?-1:c.dash+d);}
      if(i)for(let k=0;k<rows.length-1;k++){const a=start+(i-1)*rows.length+k,b=a+rows.length;out.index.push(...(side>0?[a,a+1,b,b,a+1,b+1]:[a,b,a+1,a+1,b,b+1]));}});}
}
