import type {GameState,Vec3} from '../core/types';
import type {ItemId} from '../core/types';
import {insertItem} from '../inventory/inventory';
import {randomSource} from '../world/noise';
import {createStation,type Station} from './stations';
import {ensureProgression} from './progression';

/** Seconds of play, metres. The plane is seen and heard long before it drops anything; the crate waits long enough to walk across the island. */
export const AIR_DROP={FIRST:1200,LIT:900,REST:1500,SPREAD:900,RETRY:90,SPEED:46,RUN:1500,AWAY:1900,HIGH:120,SINK:5.2,DRIFT:16,LIFE:1500,SMOKE:480,NEAR:45,HOURS:[6,19]} as const;
export type AirStage='wait'|'coming'|'falling'|'landed';
/** Everything that moves follows from the start of the flight, so a save in the middle of it goes on where it was. */
export interface AirDrop{sequence:number;stage:AirStage;/** Waiting: since when, and when the next plane may come. */since?:number;nextAt?:number;startedAt?:number;target?:Vec3;/** Way of the plane, from +Z towards +X. */heading?:number;/** Height of the flight above the sea. */top?:number}
export type AirNews='coming'|'falling'|'landed'|'gone';
export interface AirHost{/** A dry, level and free place somebody on foot can reach. */spot(sequence:number):Vec3|null;/** Moves the landing aside when something was built there in the meantime. */settle(at:Vec3):Vec3;/** Ground under the flight, for its height. */highest:number;/** No plane flies in a storm or in fog. */calm:boolean;/** The lighthouse shines: the wait is shorter. */lit?:boolean}

const PREFIX='event-air-drop-';
export const airDropId=(sequence:number):string=>`${PREFIX}${sequence}`;
export const isAirDropId=(id:string):boolean=>id.startsWith(PREFIX);
export const releaseAt=(e:AirDrop):number=>(e.startedAt??0)+AIR_DROP.RUN/AIR_DROP.SPEED;
export const landingAt=(e:AirDrop):number=>releaseAt(e)+Math.max(1,(e.top??0)-(e.target?.y??0)-3)/AIR_DROP.SINK;
const LOOT:readonly (readonly [ItemId,number,number,number])[]=[['scrap',40,80,1],['techParts',1,2,.85],['machineParts',2,4,.8],['gears',2,4,.7],['sheetMetal',2,4,.7],['fuel',2,4,.75],['bandage',2,4,.8],['cannedFish',2,4,.6],['pistolAmmo',8,16,.55],['shotgunShells',4,8,.4],['wiring',3,6,.6],['tarp',1,2,.5],['rifleAmmo',8,16,.45],['semiAutoBody',1,1,.2],['smgBody',1,1,.16],['rifleBody',1,1,.16]];
function pack(station:Station,seed:number):void{const rand=randomSource(seed);for(const [item,min,max,chance] of LOOT){const roll=rand(),size=rand();if(roll<=chance)insertItem(station.inventory,item,min+Math.floor(size*(max-min+1)));}}
const rest=(state:GameState,sequence:number):AirDrop=>({sequence,stage:'wait',since:state.elapsed,nextAt:state.elapsed+AIR_DROP.REST+Math.floor(randomSource((state.seed^Math.imul(sequence+1,0x2545f491))>>>0)()*AIR_DROP.SPREAD)});

/** One step of the event; says what has just happened. */
export function updateAirDrop(state:GameState,host:AirHost):AirNews|null{
  const p=ensureProgression(state),e=p.airDrop??={sequence:0,stage:'wait',since:state.elapsed,nextAt:state.elapsed+AIR_DROP.FIRST},now=state.elapsed;
  if(e.stage==='wait'){
    const due=e.nextAt??0;if(now<(host.lit&&e.since!==undefined&&e.since+AIR_DROP.LIT<due?e.since+AIR_DROP.LIT:due))return null;const [from,to]=AIR_DROP.HOURS;if(!host.calm||state.timeOfDay<from||state.timeOfDay>to)return null;
    return callAirDrop(state,host)?'coming':(e.nextAt=now+AIR_DROP.RETRY,delete e.since,null);}
  if(!e.target)return null;
  if(e.stage==='coming'){if(now<releaseAt(e))return null;e.stage='falling';return'falling';}
  if(e.stage==='falling'){
    if(now<landingAt(e))return null;e.target={...host.settle(e.target)};e.stage='landed';const seed=(state.seed^Math.imul(e.sequence,0x9e3779b1))>>>0,crate=createStation(airDropId(e.sequence),'loot',{...e.target},randomSource(seed)()*Math.PI*2);pack(crate,seed^0x41d2);p.stations.push(crate);return'landed';}
  const me=state.player.position;if(now<landingAt(e)+AIR_DROP.LIFE||Math.hypot(me.x-e.target.x,me.z-e.target.z)<AIR_DROP.NEAR)return null;
  p.stations=p.stations.filter(s=>s.id!==airDropId(e.sequence));p.airDrop=rest(state,e.sequence);return'gone';
}
/** Sends a plane now, if a place for the crate is found. */
export function callAirDrop(state:GameState,host:Pick<AirHost,'spot'|'highest'>):boolean{
  const p=ensureProgression(state),last=p.airDrop;if(last&&last.stage!=='wait')return false;const sequence=(last?.sequence??0)+1,target=host.spot(sequence);if(!target)return false;
  const rand=randomSource((state.seed^Math.imul(sequence,0x5bd1e995))>>>0);p.airDrop={sequence,stage:'coming',startedAt:state.elapsed,target:{...target},heading:rand()*Math.PI*2,top:Math.max(host.highest+45,target.y+AIR_DROP.HIGH)};return true;
}
/** The emptied crate ends the event. */
export function resolveAirDrop(state:GameState,stationId:string):boolean{const e=state.progression?.airDrop;if(!e||e.stage!=='landed'||stationId!==airDropId(e.sequence))return false;state.progression!.airDrop=rest(state,e.sequence);return true;}

export interface AirView{/** Null once it has left. */plane:(Vec3&{heading:number})|null;crate:(Vec3&{sway:number;/** 0 folded, 1 open. */open:number})|null;/** Strength of the smoke at the landing place. */smoke:number}
export function airView(e:AirDrop|undefined,now:number):AirView{
  const none:AirView={plane:null,crate:null,smoke:0};if(!e||e.stage==='wait'||!e.target||e.startedAt===undefined)return none;
  const {target:t,heading=0,top=0}=e,sin=Math.sin(heading),cos=Math.cos(heading),far=(now-e.startedAt)*AIR_DROP.SPEED-AIR_DROP.RUN,on=far>=-AIR_DROP.RUN&&far<AIR_DROP.AWAY,start={x:t.x-sin*AIR_DROP.DRIFT,z:t.z-cos*AIR_DROP.DRIFT};
  const plane=on?{x:start.x+sin*far,y:top,z:start.z+cos*far,heading}:null,since=now-releaseAt(e),fall=landingAt(e)-releaseAt(e);let crate:AirView['crate']=null;
  if(e.stage==='falling'){const k=Math.max(0,Math.min(1,since/fall)),slide=1-(1-k)*(1-k);crate={x:start.x+sin*AIR_DROP.DRIFT*slide,y:top-3-(top-3-t.y)*k,z:start.z+cos*AIR_DROP.DRIFT*slide,sway:Math.sin(since*1.15)*.13*(1-k*.6),open:Math.min(1,Math.max(0,since-.5)/1.6)};}
  const age=now-landingAt(e),smoke=e.stage==='landed'?Math.max(0,Math.min(1,(AIR_DROP.SMOKE-age)/40)):0;return{plane,crate,smoke};
}
const real=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
/** A save is sound when its fields fit the stage and the crate lies there exactly while the event says so. */
export function validAirDrop(value:unknown,elapsed:number,half:number,ids:ReadonlySet<string>):boolean{
  const crates=[...ids].filter(isAirDropId);if(value===undefined)return !crates.length;if(!value||typeof value!=='object')return false;const e=value as Partial<AirDrop>;
  if(!Number.isInteger(e.sequence)||!real(e.sequence,0,1e6))return false;if(e.stage==='wait')return real(e.nextAt,0,1e12)&&(e.since===undefined||real(e.since,0,elapsed))&&!crates.length;if(!['coming','falling','landed'].includes(e.stage as string))return false;
  const t=e.target;if(!t||!real(t.x,-half,half)||!real(t.z,-half,half)||!real(t.y,-50,500)||!real(e.startedAt,0,elapsed)||!real(e.heading,0,7)||!real(e.top,0,1000))return false;
  return e.stage==='landed'?crates.length===1&&crates[0]===airDropId(e.sequence):!crates.length;
}
