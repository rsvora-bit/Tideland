import type {Vec3} from '../core/types';

/** Something the field glasses can name: `size` is its radius in metres, `look` the height of its middle above `at`. */
export interface FarTarget{name:string;at:Vec3;size:number;look:number;/** A click through the glasses puts it on the map. */mark?:boolean}
export interface FarSight{name:string;metres:number;/** Where it stands, when it can be marked on the map. */at?:Vec3}
/** Radians around the middle of the picture within which even a small thing counts as aimed at. */
const AIM=.022;
/** What stands in the middle of the view: the nearest to the line of sight that the ground does not hide. */
export function farSight(targets:Iterable<FarTarget>,eye:Vec3,look:Vec3,heightAt:(x:number,z:number)=>number,reach=900):FarSight|null{
  const found:{t:FarTarget;off:number;far:number;p:Vec3}[]=[];
  for(const t of targets){const p={x:t.at.x,y:t.at.y+t.look,z:t.at.z},dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,far=Math.hypot(dx,dy,dz);if(far<8||far>reach)continue;const angle=Math.acos(Math.max(-1,Math.min(1,(dx*look.x+dy*look.y+dz*look.z)/far))),wide=Math.max(AIM,Math.atan(t.size/far));if(angle<wide)found.push({t,off:angle/wide+Math.min(.5,t.size/60),far,p});}
  found.sort((a,b)=>a.off-b.off);
  // A big thing is seen over a rise that hides its foot, so the line goes to its upper part.
  for(const {t,far,p} of found){const top=p.y+Math.min(t.size*.5,6),steps=Math.min(120,Math.ceil(far/5));let clear=true;for(let i=1;i<steps&&clear;i++){const k=i/steps;if(far*(1-k)<=t.size)break;if(heightAt(eye.x+(p.x-eye.x)*k,eye.z+(p.z-eye.z)*k)>eye.y+(top-eye.y)*k)clear=false;}if(clear)return {name:t.name,metres:far<100?Math.round(far):Math.round(far/5)*5,...(t.mark?{at:{...t.at}}:{})};}
  return null;
}
