import {randomSource} from './noise';

/** Rules of a bicycle: pedals, slope, surface, balance. Knows nothing of the picture; heights and obstacles are asked for. */
export interface Bike{id:string;x:number;y:number;z:number;yaw:number;/** Place where it was found; free again when it is gone. */spot?:string;last?:number;/** Somebody rode it, so the map shows where it stands. */used?:boolean}
export interface BikeMotion{speed:number;/** Fall, metres per second. */vy:number;pitch:number;lean:number;/** Angle of the bar. */steer:number;/** Turn of the cranks and of the wheels. */crank:number;roll:number;air:boolean}
export const standing=():BikeMotion=>({speed:0,vy:0,pitch:0,lean:0,steer:0,crank:0,roll:0,air:false});
export interface BikeInput{/** 1 pedals, -1 brakes, then pushes back. */drive:number;/** 1 turns to the right. */steer:number;/** Stands up in the pedals. */hard:boolean;brake:boolean}
export const COAST:BikeInput={drive:0,steer:0,hard:false,brake:false};
/** Rolling resistance in m/s2 and hold of the tyres. */
export const SURFACE={road:{roll:.12,grip:1},track:{roll:.34,grip:.85},grass:{roll:.85,grip:.7},snow:{roll:1.5,grip:.45},sand:{roll:1.9,grip:.55}} as const;
export type BikeSurface=keyof typeof SURFACE;
export interface BikeGround{/** Height of what carries a wheel near `y`, or null over a hole. */floor(x:number,y:number,z:number):number|null;surface(x:number,y:number,z:number):BikeSurface;/** Something solid where the frame and the rider would be. */blocked(b:Bike,x:number,y:number,z:number,yaw:number,pitch:number):boolean;/** Depth of water. */water(x:number,y:number,z:number):number}
export const BIKE={WHEEL:.53,RADIUS:.335,PUSH:2.6,HARD:3.9,TOP:11,DRAG:.018,BRAKE:6.5,GEAR:2.6,EYE:[0,1.53,.36],STEP:.30,DEEP:.55,MOST:10} as const;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v)),near=(a:number,b:number,k:number)=>a+(b-a)*k;
export const forward=(yaw:number)=>({x:-Math.sin(yaw),z:-Math.cos(yaw)});

export function stepBike(b:Bike,m:BikeMotion,input:BikeInput,g:BikeGround,dt:number):{/** Speed lost against something. */bump:number;/** Speed of the fall at a landing. */land:number;wet:boolean}{
  const f=forward(b.yaw),surface=SURFACE[g.surface(b.x,b.y,b.z)],drive=clamp(input.drive,-1,1);let v=m.speed;
  if(!m.air){
    v+=9.81*.86*Math.sin(-m.pitch)*dt;
    if(drive>0)v+=(input.hard?BIKE.HARD:BIKE.PUSH)*Math.max(0,1-Math.max(0,v)/(BIKE.TOP*(input.hard?1.18:1)))*dt;
    const stop=(input.brake||drive<0&&v>.1?BIKE.BRAKE*surface.grip:0)+surface.roll+BIKE.DRAG*v*v+g.water(b.x,b.y,b.z)*5;const less=stop*dt;v=Math.abs(v)<=less?0:v-Math.sign(v)*less;
    if(drive<0&&v<=.1&&!input.brake)v=Math.max(-1.1,v-(1.6+surface.roll)*dt);
    // Nobody pedals: on level ground it stands still, and a brake holds it on a slope.
    if(!drive&&Math.abs(v)<.12&&(input.brake||Math.abs(m.pitch)<.05))v=0;
  }
  const bend=clamp(input.steer,-1,1)*clamp(4.6*surface.grip/Math.max(3,Math.abs(v)),.12,1);m.steer=near(m.steer,bend*.62,1-Math.exp(-dt*8));const rate=m.air?0:clamp(v*Math.tan(m.steer)/(2*BIKE.WHEEL),-1.9,1.9);
  const yaw=b.yaw-rate*dt,x=b.x+f.x*v*dt,z=b.z+f.z*v*dt,w=forward(yaw),probe=b.y+BIKE.STEP,front=g.floor(x+w.x*BIKE.WHEEL,probe,z+w.z*BIKE.WHEEL),rear=g.floor(x-w.x*BIKE.WHEEL,probe,z-w.z*BIKE.WHEEL);
  let bump=0,land=0;const under=front===null&&rear===null?-Infinity:front===null?rear!:rear===null?front:(front+rear)/2;
  if(g.blocked(b,x,Math.max(b.y,under),z,yaw,m.pitch)||g.water(x,Math.max(b.y,under),z)>BIKE.DEEP&&v!==0&&g.water(x,b.y,z)>g.water(b.x,b.y,b.z)){bump=Math.abs(v);v=bump>1?-Math.sign(v)*Math.min(.7,bump*.12):0;}
  else{b.x=x;b.z=z;b.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));}
  const y=bump?g.floor(b.x,probe,b.z)??b.y:under;
  if(y>=b.y-.07-Math.abs(v)*dt*.7&&y>-Infinity){if(m.air)land=-m.vy;b.y=m.air?y:near(b.y,y,1-Math.exp(-dt*22));if(Math.abs(b.y-y)>.12)b.y=y+Math.sign(b.y-y)*.12;m.air=false;m.vy=0;const tilt=front!==null&&rear!==null?Math.atan2(front-rear,2*BIKE.WHEEL):0;m.pitch=near(m.pitch,clamp(tilt,-.7,.7),1-Math.exp(-dt*12));}
  else{m.air=true;m.vy-=9.81*dt;b.y+=m.vy*dt;if(y>-Infinity&&b.y<=y){land=-m.vy;b.y=y;m.air=false;m.vy=0;}m.pitch=near(m.pitch,-.12,dt);}
  m.speed=v;m.lean=near(m.lean,clamp(Math.atan(v*rate/9.81),-.6,.6),1-Math.exp(-dt*7));m.roll+=v*dt/BIKE.RADIUS;if(drive>0&&!m.air)m.crank+=Math.max(1.6,Math.abs(v)/BIKE.RADIUS/BIKE.GEAR*1.15)*dt;
  return{bump,land,wet:g.water(b.x,b.y,b.z)>BIKE.DEEP};
}
/** Damage to the rider from a blow or a landing. */
export const bikeHurt=(bump:number,land:number):number=>Math.round(Math.max(0,bump-6)*3+Math.max(0,land-7)*7);

export interface BikeSpot{id:string;x:number;z:number;yaw:number}
export interface BikeRoad{kind:'main'|'side'|'track';points:readonly {x:number;z:number}[];bridges:readonly {from:number;to:number}[]}
/** Bicycles left beside the roads: one not far from the landing, the others well apart. */
export function planBikes(seed:number,roads:readonly BikeRoad[],start:{x:number;z:number},free:(x:number,z:number)=>boolean,most=4):BikeSpot[]{
  const rand=randomSource((seed+915533)|0),all:BikeSpot[]=[];for(const r of roads){if(r.kind==='track')continue;for(let i=6;i<r.points.length-6;i+=5){if(r.bridges.some(b=>i>b.from-5&&i<b.to+5))continue;const p=r.points[i]!,q=r.points[i+1]!,l=Math.hypot(q.x-p.x,q.z-p.z)||1,side=rand()<.5?-1:1,out=r.kind==='main'?4.1:3.2,x=p.x-(q.z-p.z)/l*side*out,z=p.z+(q.x-p.x)/l*side*out;all.push({id:'',x,z,yaw:Math.atan2(-(q.x-p.x),-(q.z-p.z))+(rand()-.5)*.5});}}
  const far=(p:BikeSpot)=>Math.hypot(p.x-start.x,p.z-start.z),out:BikeSpot[]=[],take=(p:BikeSpot|undefined)=>{if(p)out.push({...p,id:`bike-${out.length}`});};
  take(all.filter(p=>far(p)>30&&free(p.x,p.z)).sort((a,b)=>far(a)-far(b))[0]);for(let i=all.length;i>1;i--){const j=Math.floor(rand()*i);[all[i-1],all[j]]=[all[j]!,all[i-1]!];}
  for(const p of all){if(out.length>=most)break;if(out.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>220)&&free(p.x,p.z))take(p);}return out;
}
export interface BikeMemory{version:1;list:Bike[];next:number;filled:Record<string,number>;ride?:string}
export const newBikeMemory=():BikeMemory=>({version:1,list:[],next:1,filled:{}});
export const BIKE_RENEW=5400;
export function addBike(m:BikeMemory,at:{x:number;y:number;z:number;yaw:number},now:number,spot?:string):Bike|null{if(m.list.length>=BIKE.MOST)return null;const b:Bike={id:`bike-${m.next++}`,x:at.x,y:at.y,z:at.z,yaw:at.yaw,last:now,...(spot?{spot}:{})};m.list.push(b);return b;}
/** Puts bicycles at empty places: at once in a new world, after an hour and a half where one was taken, never before the eyes of the player. */
export function renewBikes(m:BikeMemory,spots:readonly BikeSpot[],now:number,player:{x:number;z:number},heightAt:(x:number,z:number)=>number):void{
  for(const s of spots){const here=m.list.find(b=>b.spot===s.id);if(here){if(Math.hypot(here.x-s.x,here.z-s.z)>12){delete here.spot;m.filled[s.id]=now;}continue;}const was=m.filled[s.id];if(was!==undefined&&(now-was<BIKE_RENEW||Math.hypot(player.x-s.x,player.z-s.z)<110))continue;if(addBike(m,{x:s.x,y:heightAt(s.x,s.z),z:s.z,yaw:s.yaw},now,s.id))m.filled[s.id]=now;}
}
export function validBikes(value:unknown):value is BikeMemory{
  const m=value as BikeMemory|null,num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<1e7;if(!m||typeof m!=='object'||m.version!==1||!Array.isArray(m.list)||m.list.length>BIKE.MOST||!num(m.next)||!m.filled||typeof m.filled!=='object'||!Object.values(m.filled).every(num))return false;
  const ids=new Set<string>();for(const b of m.list){if(!b||typeof b.id!=='string'||b.id.length>24||ids.has(b.id)||![b.x,b.y,b.z,b.yaw].every(num)||b.spot!==undefined&&(typeof b.spot!=='string'||b.spot.length>24)||b.last!==undefined&&!num(b.last)||b.used!==undefined&&typeof b.used!=='boolean')return false;ids.add(b.id);}return m.ride===undefined||ids.has(m.ride);
}
