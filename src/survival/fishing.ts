import type {ItemStack,Vec3} from '../core/types';
import {freshLevelAt,freshSheetAt,type FreshWaterPlan} from '../world/freshWater';

/**
 * Fishing: where fish are, how many are left, and the fight on the line. Water is divided into squares; each holds a few fish that come back with
 * the time of play, so neither rods nor traps give food without end. Only squares that were fished are saved.
 */
export const FISHING={CELL:32,FRESH:5,SEA:8,RENEW_SECONDS:420,/** Shallowest water that holds fish. */DEPTH:.35,REACH:18,LINE:24,TRAP_SECONDS:240} as const;
export type FishingMemory=Record<string,{caught:number;at:number}>;
export interface FishingSpot {key:string;fresh:boolean;level:number;depth:number;/** 0 in still water, 1 in rapids. */flow:number;/** Ground beside the water lies high. */high:boolean}
export type FishName='trout'|'perch'|'pike'|'mackerel'|'flounder'|'cod'|/* v0.22 */'roach'|'char'|'eel'|'zander'|'herring'|'bass'|'redfish';
export type BaitId='bait'|'berries'|'rawMeat';
/** Portions of raw fish, how hard it pulls and its length in metres. */
export const CATCH:Readonly<Record<FishName,{portions:number;pull:number;size:number;en:string;cs:string}>>={
  perch:{portions:1,pull:.50,size:.26,en:'perch',cs:'okoun'},trout:{portions:1,pull:.66,size:.34,en:'trout',cs:'pstruh'},pike:{portions:3,pull:.94,size:.78,en:'pike',cs:'štika'},
  flounder:{portions:1,pull:.48,size:.3,en:'flounder',cs:'platýs'},mackerel:{portions:2,pull:.76,size:.42,en:'mackerel',cs:'makrela'},cod:{portions:3,pull:.90,size:.7,en:'cod',cs:'treska'},
  roach:{portions:1,pull:.46,size:.24,en:'roach',cs:'plotice'},char:{portions:1,pull:.70,size:.36,en:'arctic char',cs:'siven'},eel:{portions:1,pull:.62,size:.6,en:'eel',cs:'úhoř'},zander:{portions:3,pull:.88,size:.68,en:'zander',cs:'candát'},
  herring:{portions:2,pull:.66,size:.32,en:'herring',cs:'sleď'},bass:{portions:2,pull:.84,size:.52,en:'sea bass',cs:'mořský vlk'},redfish:{portions:3,pull:.86,size:.46,en:'redfish',cs:'okouník mořský'},
};
/** The water at one place, or null where nobody can fish: on land and where it is too shallow. */
export function fishingSpot(plan:FreshWaterPlan|null|undefined,x:number,z:number,heightAt:(x:number,z:number)=>number,sea=0):FishingSpot|null{
  const fresh=plan?freshLevelAt(plan,x,z):null,level=fresh===null?sea:Math.max(fresh,sea),depth=level-heightAt(x,z);if(!(depth>=FISHING.DEPTH))return null;
  const inland=fresh!==null&&fresh>sea-.2,flow=inland?Math.min(1,(freshSheetAt(plan!,x,z)?.fall??0)*14):0;
  return {key:`${inland?'f':'s'}${Math.floor(x/FISHING.CELL)}:${Math.floor(z/FISHING.CELL)}`,fresh:inland,level,depth,flow,high:level>26};
}
export const stockSize=(spot:Pick<FishingSpot,'fresh'>)=>spot.fresh?FISHING.FRESH:FISHING.SEA;
/** Fish left in this square now. */
export function fishLeft(memory:FishingMemory|undefined,spot:Pick<FishingSpot,'key'|'fresh'>,elapsed:number):number{
  const m=memory?.[spot.key];return stockSize(spot)-(m?Math.max(0,m.caught-Math.floor(Math.max(0,elapsed-m.at)/FISHING.RENEW_SECONDS)):0);
}
/** Takes one fish out; false when none is left. */
export function takeFish(memory:FishingMemory,spot:Pick<FishingSpot,'key'|'fresh'>,elapsed:number):boolean{
  const left=fishLeft(memory,spot,elapsed);if(left<=0)return false;const m=memory[spot.key],caught=stockSize(spot)-left;
  // Squares that are full again are forgotten, so the save stays small.
  for(const [key,old] of Object.entries(memory))if(key!==spot.key&&elapsed-old.at>=old.caught*FISHING.RENEW_SECONDS)delete memory[key];
  memory[spot.key]={caught:caught+1,at:m&&caught>0?m.at+Math.floor((elapsed-m.at)/FISHING.RENEW_SECONDS)*FISHING.RENEW_SECONDS:elapsed};return true;
}
export function validFishing(value:unknown,elapsed:number):value is FishingMemory{
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length<=4096&&Object.entries(value).every(([key,m])=>/^[fs]-?\d{1,4}:-?\d{1,4}$/.test(key)&&!!m&&typeof m==='object'&&Number.isInteger(m.caught)&&m.caught>0&&m.caught<=FISHING.SEA&&Number.isFinite(m.at)&&m.at>=0&&m.at<=elapsed);
}
/** What the player hooks on. Meat draws the big hunters but takes longer and costs a meal; berries bring small fish soon. */
export const BAITS:Readonly<Record<BaitId,{power:number;wait:number;en:string;cs:string;note:readonly [string,string]}>>={
  bait:{power:1,wait:1,en:'bait',cs:'návnada',note:['any fish','jakákoli ryba']},berries:{power:1.6,wait:.8,en:'berries',cs:'plody',note:['small fish, soon','menší ryby, dřív']},rawMeat:{power:.5,wait:1.25,en:'raw meat',cs:'syrové maso',note:['big hunters, slowly','velcí dravci, pomalu']},
};
export const BAIT_ORDER=Object.keys(BAITS) as BaitId[];
/** The roll of `whichFish` as the bait bends it: high rolls are the big fish. */
export const baited=(roll:number,bait:BaitId):number=>Math.pow(roll,BAITS[bait].power);
export interface Waters{/** 0 cold to 1 warm. */warmth:number;marsh:boolean;hour:number;rain:number;storm:number}
/** Which kind of its size bites here and now. The size, and with it the food, is settled before by `whichFish`; this only gives it a name. */
export function kindOf(base:FishName,spot:Pick<FishingSpot,'depth'>,w:Waters,roll:number):FishName{
  const night=w.hour<5||w.hour>20.5,dusk=night||w.hour<8||w.hour>18;
  switch(base){
    case 'perch':return (night||w.rain>.4)&&roll<(w.marsh?.6:.35)?'eel':(w.marsh||w.warmth>.55)&&roll>.45||roll>.8?'roach':'perch';
    case 'trout':return roll<(w.warmth<.34?.7:.12)?'char':'trout';
    case 'pike':return roll<(dusk||w.rain>.4?.6:.2)?'zander':'pike';
    case 'mackerel':return roll<(w.storm>.3||w.rain>.5?.5:.15)?'bass':roll>(w.warmth<.4?.45:.78)?'herring':'mackerel';
    case 'cod':return roll<Math.min(.65,Math.max(.12,(spot.depth-7)*.09))?'redfish':'cod';
    default:return base;
  }
}
export function whichFish(spot:FishingSpot,roll:number):FishName{
  if(spot.fresh)return spot.flow>.12||spot.high?'trout':spot.depth>1.3&&roll>.82?'pike':'perch';
  return spot.depth<1.6?roll>.75?'mackerel':'flounder':spot.depth>4&&roll>.6?'cod':'mackerel';
}
/** Seconds until something bites. Dawn, dusk and rain are good times; a fished-out place is slow. */
export function biteDelay(spot:FishingSpot,left:number,hour:number,rain:number,roll:number):number{
  const dusk=Math.max(0,1-Math.min(Math.abs(hour-6.5),Math.abs(hour-19.5))/2.2);return (5+roll*11)*(1.55-.55*left/stockSize(spot))*(1-.32*dusk)*(1-.2*Math.min(1,rain));
}

export type LinePhase='idle'|'waiting'|'bite'|'fight';
export type LineEvent='bite'|'missed'|'hooked'|'snapped'|'slipped'|'caught';
/** Seconds to strike after a bite, and with a slack line before the fish shakes off the hook. */
export const STRIKE_SECONDS=1.35,SLACK_SECONDS=2.4;
/** One line in the water. Pure: time, chance and the hand on the reel come from outside. */
export class FishingLine {
  phase:LinePhase='idle';/** 0 slack, 1 breaks. */tension=0;distance=0;fish:FishName|null=null;private clock=0;private slack=0;private time=0;private wild=0;
  cast(distance:number):void{this.phase='waiting';this.distance=distance;this.tension=0;this.fish=null;this.clock=Infinity;}
  /** Something will bite after these seconds. */
  expect(seconds:number,fish:FishName):void{this.clock=seconds;this.fish=fish;}
  get expecting():boolean{return Number.isFinite(this.clock);}
  strike():boolean{if(this.phase!=='bite')return false;this.phase='fight';this.tension=.42;this.slack=0;this.time=0;this.wild=this.distance*1.7;return true;}
  reset():void{this.phase='idle';this.tension=0;this.fish=null;this.clock=Infinity;}
  /** How hard the fish pulls now, 0 to 1: it runs and rests by turns and tires. */
  get pull():number{if(!this.fish||this.phase!=='fight')return 0;const tired=1-Math.min(.4,this.time*.013);return CATCH[this.fish].pull*tired*(.42+.58*Math.max(0,Math.sin(this.time*1.55+this.wild)));}
  update(dt:number,reeling:boolean):LineEvent|null{
    if(this.phase==='waiting'){this.clock-=dt;if(this.clock<=0){this.phase='bite';this.clock=STRIKE_SECONDS;return 'bite';}return null;}
    if(this.phase==='bite'){this.clock-=dt;if(this.clock<=0){this.reset();return 'missed';}return null;}
    if(this.phase!=='fight')return null;
    this.time+=dt;const pull=this.pull,target=reeling?.36+pull*.98:pull*.30;this.tension=Math.max(0,this.tension+(target-this.tension)*(1-Math.exp(-dt*2.6)));
    this.distance+=(reeling?-(1.9-1.5*pull):pull*.85)*dt;
    if(this.tension>=1||this.distance>FISHING.LINE+2){this.reset();return 'snapped';}
    this.slack=this.tension<.11?this.slack+dt:0;if(this.slack>SLACK_SECONDS){this.reset();return 'slipped';}
    if(this.distance<=1.6){this.phase='idle';this.tension=0;this.clock=Infinity;return 'caught';}
    return null;
  }
}

/** What a trap needs from a station. */
export interface TrapStation {position:Vec3;inventory:(ItemStack|null)[];job:{recipe:string;remaining:number}|null;active:boolean}
/** A trap works through one bait at a time and takes its fish from the same stock as the rod. Without water, bait, room or fish it waits. */
export function tickTrap(s:TrapStation,dt:number,spot:FishingSpot|null,memory:FishingMemory,elapsed:number,fits:(slots:(ItemStack|null)[])=>boolean,store:(slots:(ItemStack|null)[])=>boolean):void{
  if(!spot||!(dt>0))return;let budget=Math.min(dt,3600);
  for(let n=0;n<20&&budget>0;n++){
    if(!s.job){const bait=s.inventory[0];if(!bait||bait.itemId!=='bait'||fishLeft(memory,spot,elapsed)<=0||!fits(s.inventory))return;if(--bait.count<=0)s.inventory[0]=null;s.job={recipe:'trap',remaining:FISHING.TRAP_SECONDS};}
    const used=Math.min(budget,s.job.remaining);s.job.remaining-=used;budget-=used;if(s.job.remaining>0)return;
    if(fishLeft(memory,spot,elapsed)<=0)return;if(!store(s.inventory))return;takeFish(memory,spot,elapsed);s.job=null;
  }
}
