import type {GameState,ItemId,Vec3} from '../core/types';
import {insertItem} from '../inventory/inventory';
import {randomSource} from '../world/noise';
import {SHIP,shipWorld,type ShipBerth} from '../world/shipLane';
import {createStation} from './stations';
import {ensureProgression} from './progression';

/** Seconds of play. The ship can be boarded only while it lies at anchor: loose things and guards would slide off a deck under way (tests/unit/world/moving-deck.test.ts). */
export const CARGO={FIRST:3000,REST:4200,SPREAD:1800,SAIL:120,STAY:1500,WARN:[180,60,15],LEAVE:110,LOCK:180,RETRY:120,PATIENCE:75} as const;
export type CargoStage='wait'|'coming'|'anchored'|'leaving';
export interface CargoShip{sequence:number;stage:CargoStage;/** When the next one may come, on the clock of the game. */nextAt?:number;/** Seconds in this stage; it stands still while somebody is in the way. */t?:number;/** Seconds for which it has waited for somebody in its way. */held?:number;/** Clock of the chest on the bridge: seconds left, 0 = open. */lock?:number}
export type CargoNews='coming'|'anchored'|'warn'|'open'|'leaving'|'gone';
export interface CrateSpot extends Vec3{name:string;yaw:number}
export interface CargoHost{berth:ShipBerth;/** Places of the crates on the decks; 'safe' is the chest. */crates:readonly CrateSpot[];/** The way ahead of the hull is free. */free:boolean;/** Nothing sails in a storm. */calm:boolean}

const PREFIX='event-cargo-';
export const cargoCrateId=(sequence:number,name:string):string=>`${PREFIX}${sequence}-${name}`;
export const isCargoCrate=(id:string):boolean=>id.startsWith(PREFIX);
export const cargoGuardId=(seed:number,sequence:number,i:number):string=>`scavenger-${seed}-ship${sequence}-${i}`;
type Loot=readonly (readonly [ItemId,number,number,number])[];
const CRATE:Loot=[['scrap',15,35,1],['sheetMetal',1,3,.5],['gears',1,2,.45],['machineParts',1,2,.4],['fuel',1,3,.4],['cannedFish',1,3,.5],['bandage',1,3,.45],['wiring',2,4,.4],['pistolAmmo',8,14,.4],['shotgunShells',4,8,.3],['tarp',1,2,.35],['techParts',1,1,.25]];
/** Worth less than the vault of the large rig, which needs two cards and a fuse. */
const SAFE:Loot=[['scrap',60,90,1],['hqMetal',12,20,1],['techParts',2,4,1],['blueprint',1,1,.8],['rifleAmmo',15,30,.8],['medicalSyringe',1,2,.7],['semiAutoBody',1,1,.3]];
function stow(state:GameState,e:CargoShip,at:CrateSpot,table:Loot):void{
  const p=ensureProgression(state),id=cargoCrateId(e.sequence,at.name);if(p.stations.some(s=>s.id===id))return;let hash=state.seed^Math.imul(e.sequence,0x9e3779b1);for(const c of at.name)hash=Math.imul(hash^c.charCodeAt(0),16777619);
  const rand=randomSource(hash>>>0),crate=createStation(id,'loot',{x:at.x,y:at.y,z:at.z},at.yaw);for(const [item,min,max,chance] of table){const roll=rand(),size=rand();if(roll<=chance)insertItem(crate.inventory,item,min+Math.floor(size*(max-min+1)));}p.stations.push(crate);
}
/** What belongs to the ship goes with it: its crates and the memory of its fallen guards. */
function clear(state:GameState):void{const p=ensureProgression(state);p.stations=p.stations.filter(s=>!isCargoCrate(s.id));for(const id of Object.keys(state.nodeChanges))if(/^scavenger-\d+-ship\d+-\d+$/.test(id))delete state.nodeChanges[id];}
const rest=(state:GameState,sequence:number):CargoShip=>({sequence,stage:'wait',nextAt:state.elapsed+CARGO.REST+Math.floor(randomSource((state.seed^Math.imul(sequence+1,0x71f3a9b5))>>>0)()*CARGO.SPREAD)});
/** Distance of the hull from its berth along the lane: it slows down when it comes and gathers way when it goes. */
export function cargoWay(e:CargoShip|undefined):number|null{
  if(!e||e.stage==='wait')return null;if(e.stage==='anchored')return 0;const k=Math.min(1,(e.t??0)/(e.stage==='coming'?CARGO.SAIL:CARGO.LEAVE));return e.stage==='coming'?-SHIP.RUN*(1-k)*(1-k):SHIP.RUN*k*k;
}
export const cargoPose=(b:ShipBerth,way:number)=>({...shipWorld(b,0,way),yaw:b.yaw});
/** Seconds until it leaves. */
export const cargoLeft=(e:CargoShip):number=>Math.max(0,CARGO.STAY-(e.t??0));
/** One step of the event; says what has just happened. */
export function updateCargo(state:GameState,host:CargoHost,dt:number):CargoNews|null{
  const p=ensureProgression(state),e=p.cargoShip??={sequence:0,stage:'wait',nextAt:state.elapsed+CARGO.FIRST};
  if(e.stage==='wait'){if(state.elapsed<(e.nextAt??0))return null;if(!host.calm){e.nextAt=state.elapsed+CARGO.RETRY;return null;}return callCargo(state)?'coming':null;}
  const before=e.t??0;
  if(e.stage!=='anchored'&&!host.free&&(e.held??0)<CARGO.PATIENCE){e.held=(e.held??0)+dt;return null;}
  e.t=before+dt;
  if(e.stage==='coming'){if(e.t<CARGO.SAIL)return null;p.cargoShip={sequence:e.sequence,stage:'anchored',t:0};for(const c of host.crates)if(c.name!=='safe')stow(state,p.cargoShip,c,CRATE);return'anchored';}
  if(e.stage==='leaving'){if(e.t<CARGO.LEAVE)return null;p.cargoShip=rest(state,e.sequence);return'gone';}
  if(e.t>=CARGO.STAY){clear(state);p.cargoShip={sequence:e.sequence,stage:'leaving',t:0};return'leaving';}
  if(e.lock){e.lock=Math.max(0,e.lock-dt);if(!e.lock){const safe=host.crates.find(c=>c.name==='safe');if(safe)stow(state,e,safe,SAFE);return'open';}}
  return CARGO.WARN.some(left=>CARGO.STAY-before>left&&CARGO.STAY-e.t!<=left)?'warn':null;
}
/** Sends the ship now. */
export function callCargo(state:GameState):boolean{const p=ensureProgression(state),last=p.cargoShip;if(last&&last.stage!=='wait')return false;p.cargoShip={sequence:(last?.sequence??0)+1,stage:'coming',t:0};return true;}
/** For the console: brings a ship that is on its way to the last seconds before the berth, or ends its stay. */
export function hurryCargo(state:GameState,to:'dock'|'leave'):boolean{const e=state.progression?.cargoShip;if(!e||e.stage!==(to==='dock'?'coming':'anchored'))return false;e.t=Math.max(e.t??0,to==='dock'?CARGO.SAIL-12:CARGO.STAY-1);return true;}
/** Starts the clock of the chest; it works once in a call. */
export function startCargoLock(state:GameState):boolean{const e=state.progression?.cargoShip;if(!e||e.stage!=='anchored'||e.lock!==undefined)return false;e.lock=CARGO.LOCK;return true;}

const real=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
/** A save is sound when its fields fit the stage and crates lie on a ship at anchor only. */
export function validCargo(value:unknown,ids:ReadonlySet<string>):boolean{
  const crates=[...ids].filter(isCargoCrate);if(value===undefined)return !crates.length;if(!value||typeof value!=='object'||Array.isArray(value))return false;const e=value as Partial<CargoShip>;
  if(!Number.isInteger(e.sequence)||!real(e.sequence,0,1e6)||!['wait','coming','anchored','leaving'].includes(e.stage as string))return false;
  if(e.stage==='wait')return real(e.nextAt,0,1e12)&&!crates.length;if(!real(e.t,0,CARGO.STAY)||e.held!==undefined&&!real(e.held,0,CARGO.PATIENCE+10)||e.lock!==undefined&&(e.stage!=='anchored'||!real(e.lock,0,CARGO.LOCK)))return false;
  return e.stage==='anchored'?crates.every(id=>id.startsWith(`${PREFIX}${e.sequence}-`)):!crates.length;
}
