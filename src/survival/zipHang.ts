import type {HandPose} from '../rendering/viewmodel/swimStroke';
import {normPose} from '../rendering/viewmodel/swimStroke';

/** How a rider hangs from the handle: metres in front of the eyes, below the cable, and half the width between the hands. */
export const GRIP={AHEAD:.44,/** Above the eyes. */OVER:.13,HALF:.155,/** Seconds from the post to a firm hold. */REACH:.55} as const;
const smooth=(v:number)=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t);};
/** The body swings under the pulley: it stays behind when the ride speeds up and runs on when it brakes. */
export class HangSwing{
  fore=0;side=0;private foreV=0;private sideV=0;private wasFore=0;private wasSide=0;
  start():void{this.fore=this.side=this.wasFore=this.wasSide=0;this.foreV=.3;this.sideV=.10;}
  /** `push` is the gain of speed in m/s², `aside` where the rider looks from the line, in radians, `speed` in m/s. */
  step(dt:number,push:number,aside:number,speed:number,time:number):void{
    this.wasFore=this.fore;this.wasSide=this.side;const w=3.3;
    this.foreV+=(-w*w*this.fore-2*.26*w*this.foreV-Math.max(-7,Math.min(7,push))*.34)*dt;this.fore=Math.max(-.32,Math.min(.32,this.fore+this.foreV*dt));
    const lean=Math.max(-.06,Math.min(.06,-aside*.045))+Math.sin(time*1.9)*.011*Math.min(1,speed/10);this.sideV+=(w*w*(lean-this.side)-2*.3*w*this.sideV)*dt;this.side=Math.max(-.12,Math.min(.12,this.side+this.sideV*dt));
  }
  /** Between the last two steps, as the eyes are. */
  at(alpha:number):{fore:number;side:number}{return{fore:this.wasFore+(this.fore-this.wasFore)*alpha,side:this.wasSide+(this.side-this.wasSide)*alpha};}
}
type V=readonly [number,number,number];
/**
 * Pose of one hand on the handle. `grip` is its place on the bar and `up`, `ahead` the axes of the handle, all in the space of the
 * world camera; `lens` turns them into the space of the hand camera. `hold` runs from 0 (reaching up) to 1 (closed round the bar).
 */
export function hangPose(side:1|-1,grip:V,up:V,ahead:V,lens:number,hold:number):HandPose{
  const h=smooth(hold),close=smooth((hold-.55)/.45),mix=(a:number,b:number)=>[0,1,2].map(i=>up[i]!*a+ahead[i]!*b) as unknown as V,finger=mix(.82,.57),palm=mix(-.57,.82),low=.085,back=.045,wrist=[0,1,2].map(i=>grip[i]!-up[i]!*low-ahead[i]!*back) as unknown as V;
  // Behind the shoulders nobody sees the own hands: they leave the picture upwards before they would cross the face.
  const seen=smooth((-grip[2]-.10)/.16),k=lens,rise=(1-seen)*.55,reach=1-h;
  return normPose({x:(wrist[0]*k+0)*side+reach*.05,y:wrist[1]*k+rise-reach*.30,z:Math.min(-.16,wrist[2])+reach*.10,fx:finger[0]*side,fy:finger[1],fz:finger[2],px:palm[0]*side,py:palm[1],pz:palm[2],curl:.05+close*1.35});
}
