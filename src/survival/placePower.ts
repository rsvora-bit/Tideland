import type {GameState} from '../core/types';
import type {ItemId} from '../core/types';
import {ensureProgression} from './progression';

/** The substation feeds the petrol station and the lighthouse of an island. Mended once, it stays on; everything else follows from it. */
export interface PlacePower{on:boolean;/** The lighthouse is switched on; supply planes come more often then. */lit:boolean;/** Petrol left in the tank of each station, and when that was counted. */tanks:Record<string,{left:number;at:number}>}
export const SUBSTATION_NEEDS:readonly (readonly [ItemId,number])[]=[['wiring',4],['machineParts',2],['fuel',1]];
/** Cans in a full tank, and seconds until one more has seeped together. */
export const TANK={FULL:5,EVERY:600} as const;
export const placePower=(state:GameState):PlacePower=>ensureProgression(state).placePower??={on:false,lit:false,tanks:{}};
export const lighthouseLit=(state:GameState):boolean=>!!state.progression?.placePower?.on&&!!state.progression.placePower.lit;
export function restorePower(state:GameState,count:(item:ItemId)=>number,take:(item:ItemId,n:number)=>unknown):boolean{const p=placePower(state);if(p.on||SUBSTATION_NEEDS.some(([item,n])=>count(item)<n))return false;for(const [item,n] of SUBSTATION_NEEDS)take(item,n);p.on=true;return true;}
export function switchLighthouse(state:GameState):boolean{const p=placePower(state);if(!p.on)return false;p.lit=!p.lit;return true;}
export function tankLeft(state:GameState,id:string):number{const t=state.progression?.placePower?.tanks[id];return t?Math.min(TANK.FULL,t.left+Math.max(0,Math.floor((state.elapsed-t.at)/TANK.EVERY))):TANK.FULL;}
/** One can out of the pump. */
export function drawPetrol(state:GameState,id:string):boolean{
  const p=placePower(state),left=tankLeft(state,id);if(!p.on||left<1)return false;const old=p.tanks[id];
  // A can that is just seeping together is not lost by drawing another one.
  p.tanks[id]={left:left-1,at:!old||left===TANK.FULL?state.elapsed:old.at+(left-old.left)*TANK.EVERY};return true;
}
export function validPlacePower(value:unknown,elapsed:number):boolean{
  if(value===undefined)return true;if(!value||typeof value!=='object')return false;const p=value as Partial<PlacePower>;if(typeof p.on!=='boolean'||typeof p.lit!=='boolean'||p.lit&&!p.on||!p.tanks||typeof p.tanks!=='object'||Array.isArray(p.tanks))return false;
  const all=Object.entries(p.tanks);return all.length<=16&&all.every(([id,t])=>id.length<=64&&!!t&&Number.isInteger(t.left)&&t.left>=0&&t.left<=TANK.FULL&&Number.isFinite(t.at)&&t.at>=0&&t.at<=elapsed);
}
