import type {Vec3} from '../../core/types';

/** How an animal is drawn, kept apart from the rules: they may turn at once, the body may not. */
export interface Bearing{yaw:number;pitch:number;/** Seconds of animation not yet shown. */owed:number;/** Seconds since it died before the player's eyes. */dead?:number}
/** Part of an attack clip at which the teeth or claws arrive; the same in all models. */
export const CONTACT=.38;
/** Where in its clip a blow is when `cooldown` seconds are left to the next one: it is wound up before zero and follows through after it. */
export function blowTime(duration:number,cooldown:number,pace:number):number{
  const contact=duration*CONTACT,since=pace-cooldown;if(since>=0&&since<duration-contact&&cooldown>contact)return contact+since;return cooldown<contact?contact-cooldown:0;
}
/** Turns by the shorter way, quicker the further it still is. */
export function turnTowards(from:number,to:number,dt:number,rate:number):number{
  let left=(to-from)%(Math.PI*2);if(left>Math.PI)left-=Math.PI*2;else if(left<-Math.PI)left+=Math.PI*2;return from+left*(1-Math.exp(-dt*rate));
}
/** Tilt of a four-legged body on a slope, from the ground under its front and its back. */
export function lean(actor:{position:Vec3;species:string;afloat?:boolean;state:string},yaw:number,heightAt:(x:number,z:number)=>number):number{
  if(actor.species==='shark'||actor.species==='snake'||actor.species==='chicken'||actor.afloat)return 0;
  const {x,z}=actor.position,sx=Math.sin(yaw)*.7,cz=Math.cos(yaw)*.7,rise=heightAt(x+sx,z+cz)-heightAt(x-sx,z-cz);return Number.isFinite(rise)?Math.max(-.5,Math.min(.5,Math.atan2(rise,1.4))):0;
}
