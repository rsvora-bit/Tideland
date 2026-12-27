import {describe,expect,it} from 'vitest';
import {railPieces,railPoint,railWay} from '../../../src/world/railCurve';
import {RAIL_STEP,type RailLine} from '../../../src/world/transport';
import {carPose,makeCar,pointAt,type RailState} from '../../../src/world/train';

// Straight, a curve of 42 m, straight: closed far away so that both joints of the curve are in the middle of the list.
const points:{x:number;y:number;z:number}[]=[];{let x=0,z=0,yaw=0;for(let i=0;i<120;i++){points.push({x,y:4+Math.min(1,i/60),z});if(i>=40&&i<60)yaw+=RAIL_STEP/42;x+=Math.sin(yaw)*RAIL_STEP;z+=Math.cos(yaw)*RAIL_STEP;}}
const line:RailLine={points,bed:Array(120).fill('ground'),length:480,stops:[],portals:[],crossings:[],sidings:[]};
const bend=(at:number,step:number)=>{const a=railWay(points,at),b=railWay(points,at+step);return Math.atan2(a.z*b.x-a.x*b.z,a.x*b.x+a.z*b.z);};

describe('curve of the rails',()=>{
  it('stays by the planned points, so that saves, buildings and the map keep their places',()=>{for(let i=5;i<115;i++){const p=railPoint(points,i),q=points[i]!;expect(Math.hypot(p.x-q.x,p.z-q.z)).toBeLessThan(.07);expect(Math.abs(p.y-q.y)).toBeLessThan(.03);}});
  it('is straight where the points are',()=>{for(let at=6;at<36;at+=.13)expect(railPoint(points,at).x).toBeCloseTo(0,6);expect(railPieces(points,20)).toBe(1);expect(railPieces(points,50)).toBe(4);});
  it('never turns by a jump, and neither does its bend',()=>{let last=bend(30,.05);for(let at=30.05;at<70;at+=.05){const now=bend(at,.05);expect(Math.abs(now)).toBeLessThan(.0055);expect(Math.abs(now-last)).toBeLessThan(.0004);last=now;}});
  it('gives the way as the derivative of the place',()=>{for(const at of [12.3,41.7,50,59.9]){const a=railPoint(points,at-.001),b=railPoint(points,at+.001),w=railWay(points,at);expect((b.x-a.x)/.002).toBeCloseTo(w.x,3);expect((b.z-a.z)/.002).toBeCloseTo(w.z,3);}});
  it('turns a cab evenly all the way through a curve',()=>{const s:RailState={version:2,next:1,rakes:[],points:[]};s.rakes.push({at:0,speed:0,cars:[makeCar(s,'open')]});const yaw=(at:number)=>{s.rakes[0]!.at=at;return carPose(line,s.rakes[0]!,0).yaw;};let was=yaw(120),rate=0;for(let at=120.15;at<280;at+=.15){const now=yaw(at),r=Math.atan2(Math.sin(now-was),Math.cos(now-was));expect(Math.abs(r)).toBeLessThan(.0042);expect(Math.abs(r-rate)).toBeLessThan(.0002);was=now;rate=r;}});
  it('goes on round the closed ring',()=>{const a=pointAt(line,0),b=pointAt(line,480);expect(Math.hypot(a.x-b.x,a.z-b.z)).toBeLessThan(1e-9);});
});
