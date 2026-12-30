import type {ItemId} from '../core/types';
import {randomSource} from './noise';

/** A horse that belongs to the player. Wild ones are not saved; they come back with the island. */
export interface Horse{id:string;x:number;y:number;z:number;yaw:number;/** 0 to 1. */stamina:number;/** 0 to 1, falls within an hour of play. */food:number;saddle:boolean;/** Moment of play when `food` was counted last. */fed:number;coat:number}
export interface HorseMotion{speed:number;vy:number;pitch:number;lean:number;air:boolean;turn:number}
export const still=():HorseMotion=>({speed:0,vy:0,pitch:0,lean:0,air:false,turn:0});
export interface HorseInput{/** Speed it is asked for; below zero it backs up. */pace:number;/** 1 turns to the right. */steer:number;jump:boolean}
export const REST:HorseInput={pace:0,steer:0,jump:false};
export type HorseSurface='road'|'track'|'grass'|'snow'|'sand';
export interface HorseGround{floor(x:number,y:number,z:number,id:string):number|null;surface(x:number,y:number,z:number):HorseSurface;blocked(h:Pick<Horse,'id'>,x:number,y:number,z:number,yaw:number,pitch:number):boolean;/** Depth of water over a point. */water(x:number,y:number,z:number):number}
/** Metres and seconds. LEG is the distance from the middle to the hooves in front and behind. */
export const HORSE={LEG:.72,WALK:1.5,TROT:4.4,GALLOP:9.6,BACK:-.9,STEP:.48,DEEP:1.05,JUMP:4.5,/** Deepest drop it steps into of its own will. */DROP:1.7,STEEP:.62,SEAT:1.60,EYE:.82,OWNED:4,FOOD:3600,GALLOP_TIME:38,REST_TIME:60} as const;
const PACE:Readonly<Record<HorseSurface,number>>={road:1.12,track:1.06,grass:1,snow:.78,sand:.8};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v)),near=(a:number,b:number,k:number)=>a+(b-a)*k;
export const ahead=(yaw:number)=>({x:-Math.sin(yaw),z:-Math.cos(yaw)});
export interface HorseStep{/** Speed lost against something solid. */bump:number;/** Speed of the fall at a landing. */land:number;/** It would not go on: deep water, a precipice or too steep. */refused:'water'|'drop'|'steep'|null;jumped:boolean}
export function stepHorse(h:Pick<Horse,'id'|'x'|'y'|'z'|'yaw'>,m:HorseMotion,input:HorseInput,g:HorseGround,dt:number):HorseStep{
  const out:HorseStep={bump:0,land:0,refused:null,jumped:false},surface=g.surface(h.x,h.y,h.z),wade=g.water(h.x,h.y,h.z);let v=m.speed;
  if(!m.air){
    const want=clamp(input.pace,HORSE.BACK,HORSE.GALLOP*1.2)*(input.pace>HORSE.WALK?PACE[surface]:1)*(1-clamp(m.pitch,0,.6)*.9)*(1-clamp(wade,0,1)*.6),gain=want>v?(v<HORSE.TROT?3.6:2.7):want<=0?7.5:4.2;v=want>v?Math.min(want,v+gain*dt):Math.max(want,v-gain*dt);
    if(input.jump&&v>2.6&&wade<.4){m.vy=HORSE.JUMP;m.air=true;out.jumped=true;}
  }
  // A walking horse turns on its hocks, a galloping one needs room.
  const most=m.air?.25:clamp(2.1-Math.abs(v)*.135,.72,2.1);m.turn=near(m.turn,clamp(input.steer,-1,1)*most*(Math.abs(v)<.3?.75:1),1-Math.exp(-dt*7));
  const yaw=h.yaw-m.turn*dt*(v<-.1?-1:1),f=ahead(yaw),x=h.x+f.x*v*dt,z=h.z+f.z*v*dt,probe=h.y+HORSE.STEP,front=g.floor(x+f.x*HORSE.LEG,probe,z+f.z*HORSE.LEG,h.id),rear=g.floor(x-f.x*HORSE.LEG,probe,z-f.z*HORSE.LEG,h.id),way=v<0?rear:front;
  const tilt=front!==null&&rear!==null?Math.atan2(front-rear,2*HORSE.LEG):0,under=front===null&&rear===null?-Infinity:front===null?rear!:rear===null?front:(front+rear)/2,at=m.air?h.y+Math.max(0,m.vy*dt):Math.max(h.y,Math.min(under,h.y+HORSE.STEP));
  if(!m.air&&v!==0){
    const next=g.water(x+f.x*Math.sign(v)*HORSE.LEG,under>-Infinity?under:h.y,z+f.z*Math.sign(v)*HORSE.LEG);
    if(next>HORSE.DEEP&&next>=wade)out.refused='water';else if(way===null||way<h.y-HORSE.DROP)out.refused='drop';else if(tilt*Math.sign(v)>HORSE.STEEP)out.refused='steep';
  }
  if(out.refused){v=0;h.yaw=wrap(g.blocked(h,h.x,h.y,h.z,yaw,m.pitch)?h.yaw:yaw);}
  else if(g.blocked(h,x,at,z,yaw,m.pitch)){out.bump=Math.abs(v);v=0;if(!g.blocked(h,h.x,h.y,h.z,yaw,m.pitch))h.yaw=wrap(yaw);}
  else{h.x=x;h.z=z;h.yaw=wrap(yaw);}
  const floor=out.refused||out.bump?g.floor(h.x,probe,h.z,h.id)??h.y:under;
  if(m.air){m.vy-=9.81*dt;h.y+=m.vy*dt;if(floor>-Infinity&&h.y<=floor&&m.vy<=0){out.land=-m.vy;h.y=floor;m.air=false;m.vy=0;}m.pitch=near(m.pitch,clamp(m.vy*.07,-.3,.3),1-Math.exp(-dt*6));}
  else if(floor>=h.y-.12-Math.abs(v)*dt*1.2){h.y=near(h.y,floor,1-Math.exp(-dt*16));if(Math.abs(h.y-floor)>.2)h.y=floor+Math.sign(h.y-floor)*.2;m.pitch=near(m.pitch,clamp(tilt,-.6,.6),1-Math.exp(-dt*8));}
  else{m.air=true;m.vy=0;}
  m.speed=v;m.lean=near(m.lean,clamp(v*m.turn*.030,-.22,.22),1-Math.exp(-dt*5));return out;
}
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Harm to the rider. A horse stops by itself before most things, so only a hard landing hurts. */
export const riderHurt=(land:number):number=>Math.round(Math.max(0,land-8.5)*7);
/** Strength: a gallop uses it up, everything slower brings it back; a hungry horse recovers slowly. */
export function tireHorse(h:Pick<Horse,'stamina'|'food'>,speed:number,dt:number,jumped=false):void{
  const run=speed>HORSE.TROT*PACE.road+.6;h.stamina=clamp(h.stamina+(run?-dt/HORSE.GALLOP_TIME:dt/HORSE.REST_TIME*(speed>1?.45:1)*(.25+.75*h.food))-(jumped?.05:0),0,1);
}
/** Hunger that passed since it was counted last, also while the game was saved elsewhere. */
export function hunger(h:Horse,now:number):void{h.food=clamp(h.food-Math.max(0,now-h.fed)/HORSE.FOOD,0,1);h.fed=now;}
/** What it eats and how many at once. */
export const FEED:Partial<Record<ItemId,number>>={berries:5,herbs:3};
/** Meals that a wild horse takes from the hand before it can be led. */
export const TAMING=3;

export interface HorseSpot{id:string;x:number;z:number;coat:number}
/** Two or three small herds on open grass, away from the landing. `free` says whether a horse finds good level ground there. */
export function planHorses(seed:number,half:number,start:{x:number;z:number},free:(x:number,z:number)=>boolean,herds=3):HorseSpot[]{
  const rand=randomSource((seed+771204)|0),out:HorseSpot[]=[],middles:{x:number;z:number}[]=[];
  for(let i=0;i<900&&middles.length<herds;i++){
    const x=(rand()-.5)*half*1.7,z=(rand()-.5)*half*1.7,far=Math.hypot(x-start.x,z-start.z);if(far<120||middles.length===0&&i<400&&far>420||middles.some(m=>Math.hypot(m.x-x,m.z-z)<260)||!free(x,z))continue;
    const near:{x:number;z:number}[]=[{x,z}];for(let k=0;k<30&&near.length<3;k++){const a=rand()*Math.PI*2,r=4+rand()*7,p={x:x+Math.cos(a)*r,z:z+Math.sin(a)*r};if(free(p.x,p.z)&&near.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>3.5))near.push(p);}
    if(near.length<3)continue;middles.push({x,z});for(const p of near)out.push({id:`herd-${middles.length-1}-${out.length%3}`,x:p.x,z:p.z,coat:Math.floor(rand()*4)});
  }
  return out;
}
export interface HorseMemory{version:1;list:Horse[];next:number;/** Wild horses that were led away, and when. */taken:Record<string,number>;ride?:string}
export const newHorses=():HorseMemory=>({version:1,list:[],next:1,taken:{}});
/** Seconds of play until another horse joins the herd. */
export const HERD_RENEW=7200;
export function validHorses(value:unknown,elapsed:number):value is HorseMemory{
  const m=value as HorseMemory|null,num=(v:unknown,a=-1e7,b=1e7)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;if(!m||typeof m!=='object'||m.version!==1||!Array.isArray(m.list)||m.list.length>HORSE.OWNED||!num(m.next,1)||!m.taken||typeof m.taken!=='object'||Array.isArray(m.taken)||Object.keys(m.taken).length>32||!Object.entries(m.taken).every(([k,v])=>k.length<24&&num(v,0,elapsed)))return false;
  const ids=new Set<string>();for(const h of m.list){if(!h||typeof h.id!=='string'||h.id.length>24||ids.has(h.id)||![h.x,h.y,h.z,h.yaw].every(v=>num(v))||!num(h.stamina,0,1)||!num(h.food,0,1)||!num(h.fed,0,elapsed)||typeof h.saddle!=='boolean'||!Number.isInteger(h.coat)||h.coat<0||h.coat>3)return false;ids.add(h.id);}return m.ride===undefined||ids.has(m.ride)&&m.list.some(h=>h.id===m.ride&&h.saddle);
}

/** What a horse without a rider does: graze, stroll near its place, look at who comes, and run from noise or a runner when it is wild. */
export interface Grazing{state:'graze'|'stroll'|'watch'|'flee';wait:number;goal:{x:number;z:number}|null;home:{x:number;z:number};seed:number}
export const grazing=(x:number,z:number,seed:number):Grazing=>({state:'graze',wait:2+seed%7,goal:null,home:{x,z},seed:seed|0||1});
const roll=(g:Grazing):number=>{g.seed=Math.imul(g.seed^(g.seed>>>15),0x2c1b3c6d)+0x9e3779b9|0;return ((g.seed^(g.seed>>>13))>>>0)/0x1_0000_0000;};
export interface Visitor{x:number;z:number;/** Metres a second. */speed:number;/** Crouches or holds food. */gentle:boolean;/** A shot was heard. */loud:boolean}
export function thinkHorse(h:Pick<Horse,'x'|'z'|'yaw'>,g:Grazing,tame:boolean,who:Visitor,dt:number):HorseInput{
  const dx=who.x-h.x,dz=who.z-h.z,d=Math.hypot(dx,dz)||1;g.wait-=dt;
  if(!tame&&(who.loud&&d<60||d<(who.gentle?0:who.speed>3.4?17:who.speed>1?5.5:0))){if(g.state!=='flee'){const out=Math.hypot(h.x-g.home.x,h.z-g.home.z),a=Math.atan2(-dx,-dz)+(roll(g)-.5)*.8;/* far from its meadow it circles back */const to=out>70?Math.atan2(g.home.x-h.x,g.home.z-h.z)+(roll(g)-.5):a;g.goal={x:h.x+Math.sin(to)*42,z:h.z+Math.cos(to)*42};g.state='flee';}g.wait=2.5;}
  else if(g.state==='flee'){if(g.wait<=0||!g.goal||Math.hypot(g.goal.x-h.x,g.goal.z-h.z)<4){g.state='watch';g.wait=3;g.goal=null;}}
  else if(d<(tame?4:9)){g.state='watch';g.wait=1.5;g.goal=null;}
  else if(g.wait<=0){if(g.state==='graze'){const a=roll(g)*Math.PI*2,r=(tame?2:4)+roll(g)*(tame?3:11);g.goal={x:g.home.x+Math.cos(a)*r,z:g.home.z+Math.sin(a)*r};g.state='stroll';g.wait=14;}else{g.state='graze';g.goal=null;g.wait=6+roll(g)*13;}}
  const aim=g.goal??(g.state==='watch'?who:null);if(!aim)return REST;const ax=aim.x-h.x,az=aim.z-h.z,l=Math.hypot(ax,az);if(g.goal&&l<1.4){g.goal=null;g.state='graze';g.wait=5+roll(g)*11;return REST;}
  const off=wrap(Math.atan2(-ax,-az)-h.yaw),steer=clamp(-off*1.8,-1,1);if(!g.goal)return Math.abs(off)<1?REST:{pace:0,steer:steer*.7,jump:false};
  return{pace:Math.abs(off)>1.4?HORSE.WALK*.6:g.state==='flee'?HORSE.GALLOP*.95:HORSE.WALK,steer,jump:false};
}
