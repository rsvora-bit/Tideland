import {describe,expect,it} from 'vitest';
import {HangSwing,hangPose} from '../../../src/survival/zipHang';

describe('hanging from the zip line',()=>{
  it('swings gently, stays behind on a start and runs on under the brake, then comes to rest',()=>{
    const s=new HangSwing();s.start();const seen:number[]=[];const run=(seconds:number,push:number,speed:number)=>{for(let i=0;i<seconds*60;i++){s.step(1/60,push,0,speed,i/60);seen.push(s.fore);}};
    run(.8,5,4);expect(Math.min(...seen)).toBeLessThan(-.05);expect(Math.max(...seen.map(Math.abs))).toBeLessThan(.32);seen.length=0;run(.8,-6,6);expect(Math.max(...seen)).toBeGreaterThan(.05);run(8,0,0);expect(Math.abs(s.fore)).toBeLessThan(.005);expect(Math.abs(s.side)).toBeLessThan(.03);
  });
  it('gives the picture a place between two steps',()=>{const s=new HangSwing();s.start();s.step(1/60,3,0,2,0);s.step(1/60,3,0,2,0);const a=s.at(0).fore,b=s.at(1).fore;expect(s.at(.5).fore).toBeCloseTo((a+b)/2,9);expect(b).toBe(s.fore);});
  it('closes the hand on the bar and takes it out of the picture behind the shoulders',()=>{
    const up=[0,1,0] as const,ahead=[0,0,-1] as const,right=hangPose(1,[.15,.13,-.44],up,ahead,.8,1),left=hangPose(-1,[-.15,.13,-.44],up,ahead,.8,1);
    expect(left.x).toBeCloseTo(right.x,9);expect(right.curl).toBeGreaterThan(1.2);expect(hangPose(1,[.15,.13,-.44],up,ahead,.8,.2).curl).toBeLessThan(.1);expect(hangPose(1,[.15,.13,.4],up,ahead,.8,1).y).toBeGreaterThan(right.y+.4);
    for(const p of [right,left])expect(Math.hypot(p.fx,p.fy,p.fz)).toBeCloseTo(1,6);
  });
});
