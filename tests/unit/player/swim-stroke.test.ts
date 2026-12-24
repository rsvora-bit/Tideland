import {describe,expect,it} from 'vitest';
import {CYCLE_METRES,SwimStroke,breastPose,crawlPose} from '../../../src/rendering/viewmodel/swimStroke';
import {Swimming} from '../../../src/player/swimming';
const swim=(speed:number,seconds:number,under=false)=>{const s=new SwimStroke();s.start(under);for(let i=0;i<seconds*60;i++)s.update(1/60,{under,speed,vertical:0});return s;};
describe('hands of a swimmer',()=>{
  it('follow a closed path without jumps',()=>{for(const pose of [crawlPose,breastPose]){let last=pose(0);for(let i=1;i<=400;i++){const p=pose(i/400);expect(Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z)).toBeLessThan(.02);last=p;}expect(Math.hypot(last.x-pose(0).x,last.y-pose(0).y,last.z-pose(0).z)).toBeLessThan(1e-9);}});
  it('alternate on the surface and move together under water',()=>{
    const top=swim(2.7,3),deep=swim(2.5,3,true);let apart=0;for(let i=0;i<60;i++){top.update(1/60,{under:false,speed:2.7,vertical:0});apart=Math.max(apart,Math.abs(top.hand(1).z-top.hand(-1).z));const r=deep.hand(1),l=deep.hand(-1);expect(l.y).toBeCloseTo(r.y,2);expect(l.z).toBeCloseTo(r.z,2);}expect(apart).toBeGreaterThan(.25);});
  it('keep the pace of the distance swum',()=>{
    const cycles=(speed:number)=>{const s=swim(speed,3);let sum=0,last=s.phase;for(let i=0;i<600;i++){s.update(1/60,{under:false,speed,vertical:0});sum+=(s.phase-last+1)%1;last=s.phase;}return sum;};
    expect(cycles(2.7)).toBeCloseTo(27/CYCLE_METRES.surface,1);expect(cycles(3.9)/cycles(2.7)).toBeCloseTo(3.9/2.7,1);});
  it('only tread water when the body rests',()=>{const s=swim(2.7,2);for(let i=0;i<240;i++)s.update(1/60,{under:false,speed:0,vertical:0});expect(s.effort).toBeLessThan(.02);const a=s.hand(1);s.update(1/60,{under:false,speed:0,vertical:0});const b=s.hand(1);expect(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)).toBeLessThan(.004);});
});
describe('a dive has to be meant',()=>{
  const run=(pitch:number,down:boolean)=>{const s=new Swimming();let depth=2.4,v=0,mode='';for(let i=0;i<240;i++){const step=s.step(1/60,v,{depth,grounded:false,forward:1,moving:true,pitch,up:false,down,sprint:false,stamina:100,stuck:false});v=step.vertical;depth-=v/60;mode=step.mode;}return{depth,mode};};
  it('a swimmer who slid in looking slightly down comes up',()=>{expect(run(-.12,false).mode).toBe('swim');});
  it('a clear look down or the crouch key dives',()=>{expect(run(-.6,false).depth).toBeGreaterThan(4);expect(run(0,true).depth).toBeGreaterThan(4);});
});
