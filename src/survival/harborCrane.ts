import type {GameState,ItemId,Vec3} from '../core/types';
import {insertItem} from '../inventory/inventory';
import {randomSource} from '../world/noise';
import {accessMemory} from './access';
import {createStation} from './stations';
import {ensureProgression} from './progression';

/** Seconds of play. The crane of the Harbor takes its power from a fuse in the customs house; where the fuse gives out, the box hangs still until there is a new one. */
export const CRANE={ROOM:'harbor-crane',LIFT:44,REST:5400,/** A new box is put up only while nobody looks on. */AWAY:90} as const;
export interface HarborCrane{sequence:number;stage:'ready'|'lift'|'down';/** Seconds of the lift. */t?:number;/** When the next box may stand on the stack, on the clock of the game. */nextAt?:number}
export type CraneNews='down'|'ready';
const PREFIX='event-harbor-';
export const harborBoxId=(sequence:number):string=>`${PREFIX}${sequence}`;
export const isHarborBox=(id:string):boolean=>id.startsWith(PREFIX);
export const harborGuardId=(seed:number,watch:number,i:number):string=>`scavenger-${seed}-harbor${watch}-${i}`;
/** The guards are the same people for this long; whoever has fallen is replaced with the next watch. */
export const WATCH_SECONDS=5400;
export const harborWatch=(elapsed:number):number=>Math.floor(elapsed/WATCH_SECONDS);
/** About what two crates of the freighter hold; the fuse costs 30 scrap at the Outpost. */
const LOOT:readonly (readonly [ItemId,number,number,number])[]=[['scrap',35,55,1],['sheetMetal',2,4,.7],['metalPipe',2,4,.6],['gears',2,3,.55],['machineParts',1,3,.55],['fuel',2,4,.6],['techParts',1,2,.4],['rope',1,3,.5],['tarp',1,2,.45],['rifleAmmo',8,14,.3]];
const memory=(state:GameState):HarborCrane=>ensureProgression(state).harbor??={sequence:1,stage:'ready'};
export const cranePower=(state:GameState):number=>accessMemory(state,CRANE.ROOM).fuse??0;
export function startCrane(state:GameState):'ok'|'power'|'busy'|'empty'{const e=memory(state);if(e.stage==='down')return'empty';if(e.stage==='lift')return'busy';if(!(cranePower(state)>0))return'power';state.progression!.harbor={sequence:e.sequence,stage:'lift',t:0};return'ok';}
/** `under`: somebody stands where the box comes down. `away`: metres of the player from the crane. */
export function updateCrane(state:GameState,at:Vec3&{yaw:number},under:boolean,away:number,dt:number):CraneNews|null{
  const e=memory(state),p=state.progression!;
  if(e.stage==='lift'){
    if(!(cranePower(state)>0)||under&&e.t!/CRANE.LIFT>.62&&e.t!/CRANE.LIFT<.95)return null;e.t=(e.t??0)+dt;if(e.t<CRANE.LIFT)return null;
    p.harbor={sequence:e.sequence,stage:'down',nextAt:state.elapsed+CRANE.REST};const id=harborBoxId(e.sequence),rand=randomSource((state.seed^Math.imul(e.sequence,0x5bd1e995))>>>0),crate=createStation(id,'loot',{x:at.x,y:at.y,z:at.z},at.yaw);
    for(const [item,min,max,chance] of LOOT){const roll=rand(),size=rand();if(roll<=chance)insertItem(crate.inventory,item,min+Math.floor(size*(max-min+1)));}p.stations=p.stations.filter(s=>s.id!==id);p.stations.push(crate);return'down';
  }
  if(e.stage==='down'&&state.elapsed>=(e.nextAt??0)&&away>CRANE.AWAY){
    // Nothing that still lies in the crate is taken away from the player.
    const id=harborBoxId(e.sequence),crate=p.stations.find(s=>s.id===id);if(crate?.inventory.some(i=>!!i))return null;p.stations=p.stations.filter(s=>s.id!==id);p.harbor={sequence:e.sequence+1,stage:'ready'};return'ready';
  }
  return null;
}
/** Where the box starts and ends in the frame of the site, and how high it is carried. */
export const CRANE_PATH={X:22.4,FROM:{z:-2.6,y:2.38},TO:{z:4.2,y:.06},HIGH:6.9} as const;
const ease=(a:number,b:number,k:number,from:number,to:number)=>{const u=Math.max(0,Math.min(1,(k-a)/(b-a)));return from+(to-from)*u*u*(3-2*u);};
/** Trolley, hook and box at a moment. */
export function cranePose(e:HarborCrane|undefined):{z:number;hook:number;box:{z:number;y:number}}{
  const {FROM,TO,HIGH}=CRANE_PATH;if(!e||e.stage==='ready')return{z:FROM.z,hook:HIGH,box:{...FROM}};if(e.stage==='down')return{z:TO.z,hook:HIGH,box:{...TO}};
  const k=Math.min(1,(e.t??0)/CRANE.LIFT),z=ease(.42,.7,k,FROM.z,TO.z),hook=k<.18?ease(0,.18,k,HIGH,FROM.y):k<.42?ease(.18,.42,k,FROM.y,HIGH):k<.94?ease(.7,.94,k,HIGH,TO.y):ease(.95,1,k,TO.y,HIGH);
  return{z,hook,box:k<.18?{...FROM}:k<.94?{z,y:hook}:{...TO}};
}
const real=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function validHarbor(value:unknown,ids:ReadonlySet<string>):boolean{
  const boxes=[...ids].filter(isHarborBox);if(value===undefined)return!boxes.length;if(!value||typeof value!=='object'||Array.isArray(value))return false;const e=value as Partial<HarborCrane>;
  if(!Number.isInteger(e.sequence)||!real(e.sequence,1,1e6))return false;if(e.stage==='ready')return!boxes.length;if(e.stage==='lift')return real(e.t,0,CRANE.LIFT)&&!boxes.length;return e.stage==='down'&&real(e.nextAt,0,1e12)&&boxes.every(id=>id===harborBoxId(e.sequence!));
}
