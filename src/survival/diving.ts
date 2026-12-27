import type {GameState,ItemId,ItemStack} from '../core/types';
import {maxDurability} from '../combat/durability';
import {deductCosts} from '../inventory/inventory';
import {nearbyWorkbench,WORKBENCH_CRAFT_RANGE} from './stations';
import {ensureProgression} from './progression';

/** The condition of a diving tank is the air in it: one point is a second of calm swimming, 1 is an empty tank. So it is kept with the tank in the pack, on the ground and on the back. */
export const TANK={ITEM:'divingTank' as ItemId,EMPTY:1,SPRINT:1.4,LOW:120,CRITICAL:40} as const;
export const FILL_COST:Partial<Record<ItemId,number>>={fuel:1};
/** Fins push in water and are in the way on land; a mask keeps the view clear. */
export const FINS={SWIM:1.35,LAND:.72} as const;
const full=()=>maxDurability(TANK.ITEM);
const seconds=(condition:number|undefined)=>Math.max(0,Math.min(full(),condition??full())-TANK.EMPTY);
export const tankCapacity=():number=>full()-TANK.EMPTY;
/** Seconds of air on the back; undefined without a tank. */
export const tankAir=(state:GameState):number|undefined=>state.player.equipment?.back===TANK.ITEM?seconds(state.player.equipmentCondition?.back):undefined;
/** Takes the air of `dt` seconds. True while the tank breathes for the diver; the last breath is then still in the lungs. */
export function breatheTank(state:GameState,dt:number,sprinting:boolean):boolean{
  const air=tankAir(state);if(!air||!(dt>0))return !!air;
  (state.player.equipmentCondition??={}).back=TANK.EMPTY+Math.max(0,air-dt*(sprinting?TANK.SPRINT:1));return true;
}
/** Which warning the step from `before` to `after` seconds crosses. */
export const tankWarning=(before:number,after:number):'low'|'critical'|'empty'|null=>before>0&&after<=0?'empty':before>TANK.CRITICAL&&after<=TANK.CRITICAL?'critical':before>TANK.LOW&&after<=TANK.LOW?'low':null;

/** The tank that would be filled: the one on the back, or the emptiest in the pack. */
function wanting(state:GameState,slot?:number):{fill():void}|null{
  const pack=(stack:ItemStack)=>({fill:()=>{delete stack.condition;}});
  if(slot!==undefined){const stack=state.inventory[slot];return stack?.itemId===TANK.ITEM&&seconds(stack.condition)<tankCapacity()?pack(stack):null;}
  const air=tankAir(state);if(air!==undefined&&air<tankCapacity())return{fill:()=>{(state.player.equipmentCondition??={}).back=full();}};
  const stack=state.inventory.filter((s):s is ItemStack=>s?.itemId===TANK.ITEM&&seconds(s.condition)<tankCapacity()).sort((a,b)=>seconds(a.condition)-seconds(b.condition))[0];return stack?pack(stack):null;
}
export const tankWantsAir=(state:GameState):boolean=>!!wanting(state);
/** At a workbench or a repair bench a hand compressor burns fuel; the pumps of a laboratory with power fill for nothing. */
export function fillTank(state:GameState,source:'bench'|'lab',slot?:number,free=false):'ok'|'full'|'workbench'|'resources'{
  const tank=wanting(state,slot);if(!tank)return'full';
  if(source==='bench'){const p=state.player.position,stations=ensureProgression(state).stations,near=stations.some(s=>s.kind==='repairBench'&&Math.hypot(p.x-s.position.x,p.y-s.position.y,p.z-s.position.z)<=WORKBENCH_CRAFT_RANGE)||nearbyWorkbench(stations,p)>0;
    if(!near&&!free)return'workbench';if(!free&&!deductCosts(state.inventory,FILL_COST))return'resources';}
  tank.fill();return'ok';
}
