import {RAIL_STEP,sidingAt,type RailLine} from './transport';
import type {Vec3} from '../core/types';

/** The work train of an island as it is saved: a locomotive and one wagon behind it. */
export interface TrainState{version:1;/** Metres along the line of the middle of the locomotive. */at:number;/** Metres a second, forward along the line. */speed:number;/** Position of the regulator, -3 (back) to 5 (ahead). */notch:number;/** Fuel cans in the tank. */fuel:number;/** Points at both ends of the passing track: true leads to it. */points:[boolean,boolean];/** Which vehicle stands on the passing track. */aside:[boolean,boolean]}
export const TRAIN={CARS:2,/** Between the middles of the vehicles. */GAP:7.5,BOGIE:2.2,HALF:3.3,WIDTH:1.35,FLOOR:1,TANK:10,START_FUEL:3,TOP:12,BACK:5,MIN:-3,MAX:5,BRAKE:2.6}as const;
const mod=(v:number,n:number)=>((v%n)+n)%n;
export function newTrain(line:RailLine):TrainState{const at=line.siding?mod(line.siding.from+span(line)/2+TRAIN.GAP/2,line.length):0;return{version:1,at,speed:0,notch:0,fuel:TRAIN.START_FUEL,points:[true,true],aside:[!!line.siding,!!line.siding]};}
const span=(line:RailLine)=>line.siding?mod(line.siding.to-line.siding.from,line.length):0;
/** From the first bogie on the points to the last one off them. */
const within=(line:RailLine,at:number)=>!!line.siding&&mod(at-line.siding.from+TRAIN.BOGIE,line.length)<=span(line)+TRAIN.BOGIE*2;
export function validTrain(value:unknown):value is TrainState{
  if(!value||typeof value!=='object')return false;const t=value as TrainState,num=(v:unknown,a:number,b:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b,pair=(v:unknown)=>Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='boolean');
  return t.version===1&&num(t.at,0,1e5)&&num(t.speed,-TRAIN.TOP*1.5,TRAIN.TOP*1.5)&&num(t.notch,TRAIN.MIN,TRAIN.MAX)&&Number.isInteger(t.notch)&&num(t.fuel,0,TRAIN.TANK)&&pair(t.points)&&pair(t.aside);
}
/** A loaded train stands: nobody holds the regulator. */
export function restTrain(train:TrainState,line:RailLine):TrainState{return{...train,at:mod(train.at,line.length),speed:0,notch:0,points:[...train.points],aside:line.siding?[...train.aside]:[false,false]};}
export function pointAt(line:RailLine,metres:number,aside=false):Vec3{
  const n=line.points.length,v=mod(metres,line.length)/RAIL_STEP,i=Math.floor(v)%n,t=v-Math.floor(v),a=line.points[i]!,b=line.points[(i+1)%n]!,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t};
  if(!aside)return p;const side=(k:number)=>{const q=line.points[mod(k-1,n)]!,r=line.points[mod(k+1,n)]!,l=Math.hypot(r.x-q.x,r.z-q.z)||1;return[-(r.z-q.z)/l,(r.x-q.x)/l];},s=side(i),u=side(i+1),da=sidingAt(line,i*RAIL_STEP),db=sidingAt(line,mod((i+1)*RAIL_STEP,line.length));
  p.x+=s[0]!*da*(1-t)+u[0]!*db*t;p.z+=s[1]!*da*(1-t)+u[1]!*db*t;return p;
}
export interface CarPose{x:number;y:number;z:number;yaw:number;pitch:number}
/** A vehicle rides on two bogies, so it cuts the corners a little like a real one. */
export function carPose(line:RailLine,train:TrainState,car:number):CarPose{
  const at=train.at-car*TRAIN.GAP,aside=!!train.aside[car],a=pointAt(line,at-TRAIN.BOGIE,aside),b=pointAt(line,at+TRAIN.BOGIE,aside);return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,yaw:Math.atan2(b.x-a.x,b.z-a.z),pitch:-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z))};
}
/** Highest safe speed of a place: slower in tight curves and over points. */
export function speedLimit(line:RailLine,at:number):number{
  const n=line.points.length,i=Math.round(at/RAIL_STEP),p=(k:number)=>line.points[mod(i+k,n)]!,a=p(-3),b=p(0),c=p(3),u=Math.atan2(b.x-a.x,b.z-a.z),v=Math.atan2(c.x-b.x,c.z-b.z),turn=Math.abs(Math.atan2(Math.sin(v-u),Math.cos(v-u))),radius=turn<1e-3?1e4:3*RAIL_STEP/turn;
  let limit=Math.min(TRAIN.TOP,Math.sqrt(2.1*radius));if(line.siding)for(const end of [line.siding.from,line.siding.to]){const d=Math.abs(mod(at-end+line.length/2,line.length)-line.length/2);if(d<26)limit=Math.min(limit,6);}return limit;
}
export interface Hands{/** Someone stands at the regulator. */manned:boolean;brake:boolean}
/** One step of the drive. Without a driver the train brakes by itself. */
export function stepTrain(line:RailLine,train:TrainState,dt:number,hands:Hands):{moved:number;empty:boolean}{
  if(!hands.manned)train.notch=0;const n=train.fuel>0?train.notch:0,ahead=n>=0?1:-1,want=n===0?0:ahead*(n>0?n/TRAIN.MAX*TRAIN.TOP:n/TRAIN.MIN*TRAIN.BACK);let v=train.speed;
  const sign=Math.sign(v),limit=Math.min(speedLimit(line,train.at),speedLimit(line,train.at+sign*14),speedLimit(line,train.at+sign*28)+1.6),goal=Math.abs(want)>limit?Math.sign(want)*limit:want;
  const stop=(rate:number)=>{const cut=rate*dt;v=Math.abs(v)<=cut?0:v-Math.sign(v)*cut;};
  if(hands.brake||!hands.manned)stop(TRAIN.BRAKE);else if(n===0)stop(.22);else if(v!==0&&Math.sign(v)!==Math.sign(goal))stop(1.5);else if(Math.abs(v)>Math.abs(goal))stop(1.2);
  else{const slope=(pointAt(line,train.at+4).y-pointAt(line,train.at-4).y)/8*ahead,pull=Math.max(.12,(.35+.15*Math.abs(n))*(1-Math.abs(v)/(TRAIN.TOP*1.15))-slope*4);v+=Math.sign(goal)*Math.min(pull*dt,Math.abs(goal-v));}
  if(n!==0){const had=train.fuel;train.fuel=Math.max(0,train.fuel-dt*(.0012+.0022*Math.abs(n)));if(had>0&&train.fuel===0){train.notch=0;return finish(true);}}
  return finish(false);
  function finish(empty:boolean){
    train.speed=v;const moved=v*dt;if(moved&&line.siding)for(let c=0;c<TRAIN.CARS;c++){const from=mod(train.at-c*TRAIN.GAP,line.length),to=mod(from+moved,line.length),was=within(line,from),is=within(line,to);if(was===is)continue;const end=(moved>0)===is?0:1;
      if(is)train.aside[c]=train.points[end]!;else{/* running through the points from behind throws them */train.points[end]=train.aside[c]!;train.aside[c]=false;}}
    train.at=mod(train.at+moved,line.length);return{moved,empty};
  }
}
/** Points may not be thrown under a vehicle, nor between two that belong together. */
export function pointsFree(line:RailLine,train:TrainState,end:0|1):boolean{if(!line.siding)return false;const at=end?line.siding.to:line.siding.from,ahead=mod(at-train.at+line.length/2,line.length)-line.length/2;return ahead>TRAIN.HALF+3||ahead<-(TRAIN.GAP*(TRAIN.CARS-1)+TRAIN.HALF+3);}
export type Aspect='red'|'amber'|'green';
/** Aspect of every signal, in order along the line: red while the train is in the section behind it, amber one before. */
export function aspects(line:RailLine,signals:readonly number[],train:TrainState):Aspect[]{
  const k=signals.length,order=signals.map((_,i)=>i).sort((a,b)=>signals[a]!-signals[b]!),out:Aspect[]=signals.map(()=>'green');if(!k)return out;
  const inside=(i:number,m:number)=>{const from=signals[order[i]!]!,to=signals[order[(i+1)%k]!]!,long=mod(to-from,line.length)||line.length;return mod(m-from,line.length)<long;},ends=[train.at+TRAIN.HALF,train.at-TRAIN.GAP*(TRAIN.CARS-1)-TRAIN.HALF],red=order.map((_,i)=>ends.some(m=>inside(i,mod(m,line.length))));
  order.forEach((s,i)=>{out[s]=red[i]?'red':red[(i+1)%k]?'amber':'green';});return out;
}
/** A level crossing closes when the train comes near and opens behind its last wagon. */
export function crossingShut(line:RailLine,train:TrainState,at:number):boolean{
  const ahead=mod(at-train.at+line.length/2,line.length)-line.length/2,back=-(TRAIN.GAP*(TRAIN.CARS-1)+TRAIN.HALF);if(ahead<=TRAIN.HALF+2&&ahead>=back-2)return true;if(Math.abs(train.speed)<.2)return false;
  const d=train.speed>0?ahead-TRAIN.HALF:back-ahead;return d>0&&d<Math.max(34,Math.abs(train.speed)*9);
}
