import {describe,expect,it} from 'vitest';
import {BALLOON,newBalloon,stepBalloon,type Balloon,type BalloonAir} from '../../../src/world/balloon';

const air=(more:Partial<BalloonAir>={}):BalloonAir=>({wind:y=>({x:2+y*.02,z:y*.03}),floor:()=>5,water:()=>0,blocked:()=>false,half:1600,storm:false,...more});
const fly=(b:Balloon,seconds:number,input:(b:Balloon)=>{burn:boolean;vent:boolean},a=air(),dt=1/60)=>{let hit=0,fast=0,bumps=0;for(let i=0;i<seconds/dt;i++){const r=stepBalloon(b,input(b),a,dt);hit=Math.max(hit,r.hit);fast=Math.max(fast,Math.abs(b.vy));bumps+=r.bump?1:0;}return{hit,fast,bumps};},hold=(to:number)=>(b:Balloon)=>({burn:b.y+b.vy*4<to&&b.heat<.9,vent:false}),idle=()=>({burn:false,vent:false});
describe('hot air balloon',()=>{
  it('stays on the ground cold and rises only when it is warm',()=>{const b=newBalloon(0,5,0);fly(b,30,idle);expect(b.down&&b.y===5&&b.x===0).toBe(true);fly(b,20,()=>({burn:true,vent:false}));expect(b.y).toBeGreaterThan(8);});
  it('holds a height with short burns for five minutes',()=>{const b=newBalloon(0,5,0);fly(b,90,hold(60));let low=1e9,high=0;for(let i=0;i<60;i++){fly(b,3.5,hold(60));low=Math.min(low,b.y);high=Math.max(high,b.y);}expect(low).toBeGreaterThan(45);expect(high).toBeLessThan(75);expect(b.fuel).toBeGreaterThan(0);});
  it('comes down softly by itself when the fuel is gone, and hard only when all the air is let out',()=>{const soft=newBalloon(0,5,0,40);fly(soft,45,()=>({burn:true,vent:false}));expect(soft.y).toBeGreaterThan(30);const end=fly(soft,400,idle);expect(soft.down).toBe(true);expect(end.fast).toBeLessThan(6);const b=newBalloon(0,5,0);fly(b,90,hold(70));expect(fly(b,60,()=>({burn:false,vent:true})).hit).toBeGreaterThan(BALLOON.SOFT);});
  it('goes where the wind of its height goes and never through a wall, the ground or the edge',()=>{const b=newBalloon(0,5,0);fly(b,120,hold(80));expect(b.x).toBeGreaterThan(100);expect(b.z).toBeGreaterThan(50);const w=newBalloon(0,5,0),wall=fly(w,200,hold(60),air({blocked:x=>x>40}));expect(w.x).toBeLessThanOrEqual(40);expect(wall.bumps).toBeGreaterThan(0);const e=newBalloon(1500,5,0);fly(e,200,hold(60));expect(e.x).toBeLessThanOrEqual(1600);expect(e.y).toBeGreaterThanOrEqual(5);});
  it('does not start in a storm and lands on the water',()=>{const b=newBalloon(0,5,0);fly(b,60,()=>({burn:true,vent:false}),air({storm:true}));expect(b.down).toBe(true);const s=newBalloon(0,0,0,30);fly(s,300,()=>({burn:true,vent:false}),air({floor:()=>-20}));expect(s.down).toBe(true);expect(s.y).toBe(0);});
  it('gives nearly the same flight at 30 and at 120 steps a second',()=>{const a=newBalloon(0,5,0),b=newBalloon(0,5,0),burn=()=>({burn:true,vent:false});fly(a,30,burn,air(),1/30);fly(b,30,burn,air(),1/120);expect(Math.abs(a.y-b.y)).toBeLessThan(1);expect(Math.abs(a.x-b.x)).toBeLessThan(1);});
});
import {addBalloon,balloonHurt,balloonWind,crownPush,newBalloonMemory,validBalloons} from '../../../src/world/balloon';
describe('balloons of a world',()=>{
  const at={x:1,y:5,z:2,yaw:0,fuel:75};
  it('holds three at most and survives a save, but not a broken one',()=>{const m=newBalloonMemory();for(let i=0;i<4;i++)addBalloon(m,at);expect(m.list).toHaveLength(3);m.ride=m.list[1]!.id;const copy=JSON.parse(JSON.stringify(m)) as typeof m;expect(validBalloons(copy)).toBe(true);
    expect(validBalloons({...copy,ride:'nobody'})).toBe(false);copy.list[0]!.heat=7;expect(validBalloons(copy)).toBe(false);copy.list[0]!.heat=0;copy.list[0]!.x=NaN;expect(validBalloons(copy)).toBe(false);expect(validBalloons(null)).toBe(false);});
  it('turns the wind with height so that a pilot can choose a way',()=>{const along={x:1,z:0},turn=(y:number)=>{const w=balloonWind(y,0,.3,along);return Math.atan2(w.x,w.z);};expect(Math.abs(turn(100)-turn(0))).toBeGreaterThan(1.5);expect(Math.hypot(...Object.values(balloonWind(100,0,.3,along)))).toBeGreaterThan(Math.hypot(...Object.values(balloonWind(0,0,.3,along))));});
  it('is pushed out of a crown and free above it',()=>{const tree=[{x:0,y:0,z:0,top:12}];expect(crownPush(2,1,0,tree)!.x).toBeGreaterThan(.9);expect(crownPush(2,13,0,tree)).toBeNull();expect(crownPush(20,1,0,tree)).toBeNull();});
  it('hurts only after a hard landing',()=>{expect(balloonHurt(2)).toBe(0);expect(balloonHurt(6)).toBeGreaterThan(10);expect(balloonHurt(99)).toBe(45);});
});
