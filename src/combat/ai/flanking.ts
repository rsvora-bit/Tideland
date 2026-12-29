import type {Vec3} from '../../core/types';
import {footing} from './cover';

export interface Fighter {id:string;position:Vec3;ranged:boolean;sees:boolean}
export type Role={kind:'hold'}|{kind:'flank';side:-1|1;turn:number};
/** Metres from the target: how far a flanker with a weapon and one with a blade keeps, and what counts as one group. */
export const FLANK={RANGED:13,BLADE:4.2,GROUP:28,TURN:64*Math.PI/180,LEVEL:2.2} as const;
/** One keeps the player busy, the others go round him, on alternating sides. The same fight always gives the same roles. */
export function roles(fighters:readonly Fighter[],target:Vec3):Map<string,Role>{
  const out=new Map<string,Role>(),far=(f:Fighter)=>Math.hypot(f.position.x-target.x,f.position.z-target.z),list=[...fighters].sort((a,b)=>Number(b.ranged)-Number(a.ranged)||Number(b.sees)-Number(a.sees)||far(a)-far(b)||(a.id<b.id?-1:1));
  const holder=list.shift();if(!holder)return out;out.set(holder.id,{kind:'hold'});const base=Math.atan2(holder.position.z-target.z,holder.position.x-target.x);
  /* the first flanker goes to the side he stands on already */let next:-1|1|0=0;list.forEach((f,i)=>{const a=Math.atan2(f.position.z-target.z,f.position.x-target.x)-base,own:-1|1=Math.sin(a)>=0?1:-1,side:-1|1=next||own;next=side>0?-1:1;out.set(f.id,{kind:'flank',side,turn:FLANK.TURN*(1+Math.floor(i/2)*.45)});});return out;
}
/** Where a flanker goes: on a circle round the target, turned away from the one who holds. Null when the floor does not reach so far. */
export function flankPoint(holder:Vec3,target:Vec3,role:{side:-1|1;turn:number},radius:number,y:number,floor:(p:Vec3)=>number):Vec3|null{
  const base=Math.atan2(holder.z-target.z,holder.x-target.x);for(const turn of [role.turn,role.turn*.7,role.turn*1.35])for(const r of [radius,radius*.75]){const a=base+role.side*turn,p=footing(target.x+Math.cos(a)*r,target.z+Math.sin(a)*r,y,floor,2.4);if(p)return p;}return null;
}
/** The next point of the arc to a flanking place, so that nobody cuts across in front of the target. */
export function alongArc(from:Vec3,to:Vec3,target:Vec3):{x:number;z:number}{
  const a=Math.atan2(from.z-target.z,from.x-target.x),b=Math.atan2(to.z-target.z,to.x-target.x),ra=Math.hypot(from.x-target.x,from.z-target.z),rb=Math.hypot(to.x-target.x,to.z-target.z),turn=Math.atan2(Math.sin(b-a),Math.cos(b-a));if(Math.abs(turn)<.3)return{x:to.x,z:to.z};
  const next=a+Math.sign(turn)*.3,r=ra+(rb-ra)*(.3/Math.abs(turn));return{x:target.x+Math.cos(next)*r,z:target.z+Math.sin(next)*r};
}
