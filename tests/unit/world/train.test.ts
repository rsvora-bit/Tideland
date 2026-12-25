import {describe,expect,it} from 'vitest';
import {aspects,carPose,crossingShut,newTrain,pointAt,pointsFree,restTrain,stepTrain,TRAIN,validTrain,type TrainState} from '../../../src/world/train';
import {RAIL_STEP,SIDING_GAP,type RailLine} from '../../../src/world/transport';

// A flat ring of 200 points with a passing track.
const n=200,radius=n*RAIL_STEP/(2*Math.PI),line:RailLine={points:Array.from({length:n},(_,i)=>({x:Math.sin(i/n*2*Math.PI)*radius,y:5,z:Math.cos(i/n*2*Math.PI)*radius})),bed:Array(n).fill('ground'),length:n*RAIL_STEP,stops:[],portals:[],crossings:[],siding:{from:40,to:140,side:1}};
const drive=(t:TrainState,seconds:number,manned=true,brake=false)=>{for(let i=0;i<seconds*60;i++)stepTrain(line,t,1/60,{manned,brake});return t;};
describe('work train',()=>{
  it('stands on the passing track of a new island and never starts by itself',()=>{const t=newTrain(line),at=t.at;expect(t.aside).toEqual([true,true]);t.notch=5;drive(t,20,false);expect(t.at).toBe(at);expect(t.speed).toBe(0);expect(validTrain(t)).toBe(true);});
  it('starts, keeps to its top speed and stops',()=>{const t=newTrain(line);t.notch=5;drive(t,40);expect(t.speed).toBeGreaterThan(8);expect(t.speed).toBeLessThanOrEqual(TRAIN.TOP);drive(t,6,true,true);expect(t.speed).toBe(0);});
  it('goes back as well',()=>{const t=newTrain(line);t.notch=-3;drive(t,20);expect(t.speed).toBeLessThan(-3);expect(t.speed).toBeGreaterThanOrEqual(-TRAIN.BACK);});
  it('brakes when the driver lets go',()=>{const t=newTrain(line);t.notch=5;drive(t,20);drive(t,8,false);expect(t.speed).toBe(0);expect(t.notch).toBe(0);});
  it('burns fuel and stops without it',()=>{const t=newTrain(line);t.fuel=.05;t.notch=5;let empty=0;for(let i=0;i<60*60;i++){if(stepTrain(line,t,1/60,{manned:true,brake:false}).empty)empty++;}expect(empty).toBe(1);expect(t.fuel).toBe(0);expect(t.speed).toBe(0);});
  it('leaves the passing track, throws the points it runs through and follows them on the way back',()=>{
    const t=newTrain(line);t.points=[true,false];t.notch=3;while(t.aside[1])stepTrain(line,t,1/60,{manned:true,brake:false});expect(t.points[1]).toBe(true);expect(t.aside).toEqual([false,false]);
    drive(t,8,true,true);expect(pointsFree(line,t,1)).toBe(true);t.points[1]=false;t.notch=-3;drive(t,14);expect(t.aside).toEqual([false,false]);});
  it('refuses to throw points under the train',()=>{const t=newTrain(line);t.at=142;expect(pointsFree(line,t,1)).toBe(false);t.at=147;expect(pointsFree(line,t,1)).toBe(false);t.at=170;expect(pointsFree(line,t,1)).toBe(true);});
  it('has both vehicles on the rails without a jump anywhere',()=>{
    const t=newTrain(line);t.points=[true,true];t.aside=[false,false];t.at=2;t.notch=5;t.fuel=10;let last=[0,1].map(c=>carPose(line,t,c));for(let i=0;i<60*120;i++){stepTrain(line,t,1/60,{manned:true,brake:false});const now=[0,1].map(c=>carPose(line,t,c));now.forEach((p,c)=>{const q=last[c]!;expect(Math.hypot(p.x-q.x,p.z-q.z)).toBeLessThan(.35);expect(Math.abs(Math.atan2(Math.sin(p.yaw-q.yaw),Math.cos(p.yaw-q.yaw)))).toBeLessThan(.03);});last=now;}
    const a=pointAt(line,90),b=pointAt(line,90,true);expect(Math.hypot(a.x-b.x,a.z-b.z)).toBeCloseTo(SIDING_GAP,1);});
  it('shows red behind the train and closes a crossing in time',()=>{
    const t=newTrain(line);t.at=300;expect(aspects(line,[100,250,400],t)).toEqual(['amber','red','green']);
    t.speed=10;expect(crossingShut(line,t,360)).toBe(true);expect(crossingShut(line,t,300)).toBe(true);expect(crossingShut(line,t,280)).toBe(false);t.speed=0;expect(crossingShut(line,t,360)).toBe(false);});
  it('is saved standing and refuses broken values',()=>{const t=newTrain(line);t.notch=5;drive(t,10);const copy=JSON.parse(JSON.stringify(t));expect(validTrain(copy)).toBe(true);const back=restTrain(copy,line);expect(back.speed).toBe(0);expect(back.notch).toBe(0);expect(back.at).toBeCloseTo(t.at);
    for(const bad of [{...copy,at:NaN},{...copy,fuel:99},{...copy,notch:9},{...copy,points:[true]},null,{}])expect(validTrain(bad)).toBe(false);});
});
