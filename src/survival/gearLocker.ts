import type {EquipmentSlot,GameState,ItemStack} from '../core/types';
import {EQUIPMENT,slotsOf} from '../combat/equipment';
import {maxDurability} from '../combat/durability';
import {packHolds,PACK_SLOTS} from './fieldPack';

export const LOCKER_ROW=['head','body','legs','feet','back'] as const satisfies readonly EquipmentSlot[];
export const OUTFITS=3;
export const lockerSlot=(index:number):EquipmentSlot=>LOCKER_ROW[index%LOCKER_ROW.length]!;
export const lockerAccepts=(index:number,stack:ItemStack)=>EQUIPMENT[stack.itemId]?.slot===lockerSlot(index);
/** Everything worn and one outfit change places in a single step, so nothing can fall in between. */
export function swapOutfit(state:GameState,slots:(ItemStack|null)[],outfit:number):'ok'|'empty'|'pack'|'clash'{
  if(!Number.isInteger(outfit)||outfit<0||outfit>=OUTFITS)return 'empty';const at=outfit*LOCKER_ROW.length,worn=state.player.equipment??{},conditions=state.player.equipmentCondition??{};
  if(!LOCKER_ROW.some((slot,i)=>worn[slot]||slots[at+i]))return 'empty';if(packHolds(state))return 'pack';
  // A suit takes several places, so an outfit with a suit and a helmet cannot be put on.
  const places=LOCKER_ROW.flatMap((_,i)=>slots[at+i]?slotsOf(slots[at+i]!.itemId):[]);if(new Set(places).size!==places.length)return 'clash';
  const nextWorn:GameState['player']['equipment']={},nextCondition:Partial<Record<EquipmentSlot,number>>={},stored:(ItemStack|null)[]=[];
  LOCKER_ROW.forEach((slot,i)=>{
    const on=worn[slot]&&EQUIPMENT[worn[slot]!]?.slot===slot?worn[slot]:undefined,off=slots[at+i];stored.push(on?{itemId:on,count:1,...((conditions[slot]??maxDurability(on))<maxDurability(on)?{condition:Math.max(1,conditions[slot]!)}:{})}:null);
    if(off){for(const place of slotsOf(off.itemId))nextWorn[place]=off.itemId;if(maxDurability(off.itemId))nextCondition[slot]=off.condition??maxDurability(off.itemId);}
  });
  stored.forEach((stack,i)=>{slots[at+i]=stack;});state.player.equipment=nextWorn;state.player.equipmentCondition=nextCondition;
  if(nextWorn.back==='fieldPack')state.player.pack=Array(PACK_SLOTS).fill(null);else delete state.player.pack;return 'ok';
}
