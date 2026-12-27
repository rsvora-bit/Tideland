import type {Vec3} from '../core/types';
import type {Station} from './stations';

/** Metres and metres per second of a cable line between two posts. */
export const ZIP={MIN:12,MAX:120,/** Height of the cable on a post. */TOP:3.04,/** Feet below the cable. */HANG:2.28,/** Metres the cable sags in its middle, per metre of length. */SAG:.014,/** A higher end this far above the other is too steep. */STEEP:.5,/** The most a ride may climb. */CLIMB:.05,/** The ride ends this far before the post. */STOP:1.25,SLOW:3.5,FAST:13} as const;
export const zipTop=(p:Vec3):Vec3=>({x:p.x,y:p.y+ZIP.TOP,z:p.z});
export const zipLength=(a:Vec3,b:Vec3)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
/** Point of the cable; `t` runs from 0 at the first post to 1 at the second. */
export function zipPoint(a:Vec3,b:Vec3,t:number):Vec3{const p=zipTop(a),q=zipTop(b);return {x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t-ZIP.SAG*zipLength(a,b)*4*t*(1-t),z:p.z+(q.z-p.z)*t};}
export const zipFeet=(a:Vec3,b:Vec3,t:number):Vec3=>{const p=zipPoint(a,b,t);return {x:p.x,y:p.y-ZIP.HANG,z:p.z};};
/** What two posts lack to carry a line, apart from things in its way. */
export function zipProblem(a:Vec3,b:Vec3):'near'|'far'|'steep'|null{const flat=Math.hypot(b.x-a.x,b.z-a.z);return flat<ZIP.MIN?'near':zipLength(a,b)>ZIP.MAX?'far':Math.abs(b.y-a.y)>flat*ZIP.STEEP?'steep':null;}
export const canRide=(from:Vec3,to:Vec3)=>to.y-from.y<=Math.hypot(to.x-from.x,to.z-from.z)*ZIP.CLIMB;
/** Speed after `dt`: gravity along the cable against the friction of the pulley, never standing still in the middle. */
export function zipSpeed(speed:number,from:Vec3,to:Vec3,t:number,dt:number):number{
  const length=zipLength(from,to),drop=(from.y-to.y)/length+ZIP.SAG*4*(1-2*t),goal=Math.max(ZIP.SLOW,Math.min(ZIP.FAST,5.5+drop*26)),left=length*(1-t)-ZIP.STOP;
  // The brake at the post: slower the nearer it is.
  const wanted=Math.min(goal,2.2+Math.max(0,left)*.9);return speed+(wanted-speed)*(1-Math.exp(-dt*(wanted<speed?4:1.3)));
}
export const partnerOf=(post:Station,stations:readonly Station[]):Station|undefined=>post.link?stations.find(s=>s.id===post.link&&s.kind==='zipPost'&&s.link===post.id):undefined;
/** Joins a post to the nearest free one a line can reach. `free` tells whether a rider fits all the way. */
export function linkPost(post:Station,stations:readonly Station[],free:(a:Vec3,b:Vec3)=>boolean):{partner:Station}|{reason:'alone'|'near'|'far'|'steep'|'blocked'}{
  const others=stations.filter(s=>s.kind==='zipPost'&&s!==post&&!partnerOf(s,stations)).sort((a,b)=>zipLength(post.position,a.position)-zipLength(post.position,b.position));let reason:'alone'|'near'|'far'|'steep'|'blocked'='alone';
  for(const other of others){const problem=zipProblem(post.position,other.position)??(free(post.position,other.position)?null:'blocked');if(problem){if(reason==='alone')reason=problem;continue;}post.link=other.id;other.link=post.id;return {partner:other};}
  return {reason};
}
/** A post was taken away: the other one is free again. */
export function cutLoose(stations:readonly Station[]):void{for(const s of stations)if(s.link&&!partnerOf(s,stations))delete s.link;}
