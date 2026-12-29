import type {DamageType} from './damage';
import type {EquipmentCondition,EquipmentSlot,ItemId,PlayerEquipment} from '../core/types';
import {maxDurability} from './durability';

export interface EquipmentDefinition {slot:EquipmentSlot; /** Further places it takes. The same item stands in all of them, its condition only in `slot`. */also?:readonly EquipmentSlot[]; mitigation:Partial<Record<DamageType,number>>}

/** Field-made clothing offers modest, type-specific protection. */
export const EQUIPMENT:Partial<Record<ItemId,EquipmentDefinition>>={
  shirt:{slot:'body',mitigation:{melee:.04}},
  warmJacket:{slot:'body',mitigation:{melee:.06,cold:.28,projectile:.03}},
  leatherCap:{slot:'head',mitigation:{melee:.07,projectile:.03,cold:.08}},
  clothHeadwrap:{slot:'head',mitigation:{melee:.02,cold:.05}},
  rainCape:{slot:'body',mitigation:{melee:.02,cold:.20,environmental:.06}},
  pants:{slot:'legs',mitigation:{melee:.04,environmental:.04}},
  boots:{slot:'feet',mitigation:{melee:.03,environmental:.08,cold:.06}},
  protectiveHood:{slot:'head',mitigation:{melee:.04,cold:.12,toxic:.35}},
  salvageVest:{slot:'body',mitigation:{melee:.16,projectile:.24,environmental:.03}},
  divingTank:{slot:'back',mitigation:{}},
  fieldPack:{slot:'back',mitigation:{}},
  divingMask:{slot:'head',mitigation:{melee:.01}},
  divingFins:{slot:'feet',mitigation:{environmental:.02}},
  yardPlate:{slot:'body',mitigation:{melee:.28,projectile:.38,environmental:.08}},
  coffeeCanHelmet:{slot:'head',mitigation:{melee:.16,projectile:.33,environmental:.03}},
  roadsignKilt:{slot:'legs',mitigation:{melee:.12,projectile:.20,environmental:.05}},
  metalFacemask:{slot:'head',mitigation:{melee:.22,projectile:.47,cold:.02}},
  hazmatSuit:{slot:'body',also:['head','legs','feet'],mitigation:{melee:.08,projectile:.27,environmental:.12,cold:.16,toxic:.85}},
};

/** Every place a thing takes when it is worn. */
export const slotsOf=(itemId:ItemId):readonly EquipmentSlot[]=>{const worn=EQUIPMENT[itemId];return worn?[worn.slot,...worn.also??[]]:[];};
/** The things worn, each once, at the place that keeps their condition. */
export const wornItems=(equipment:PlayerEquipment|undefined):[EquipmentSlot,ItemId][]=>(Object.entries(equipment??{}) as [EquipmentSlot,ItemId][]).filter(([slot,itemId])=>EQUIPMENT[itemId]?.slot===slot);
/** What a saved outfit can look like: everything at its place, and a thing with several places in all of them. */
export const outfitFits=(equipment:Readonly<Record<string,unknown>>):boolean=>Object.entries(equipment).every(([slot,item])=>typeof item==='string'&&Object.hasOwn(EQUIPMENT,item)&&(slotsOf(item as ItemId) as readonly string[]).includes(slot)&&slotsOf(item as ItemId).every(place=>equipment[place]===item));
/** Armour adds up to a limit, so nobody walks through bullets; a sealed suit may go further against poison, as far as `resolveDamage` lets anything. */
const MOST:Partial<Record<DamageType,number>>={toxic:.85,projectile:.7};

export function equipmentMitigation(equipment:PlayerEquipment|undefined,type:DamageType,condition?:EquipmentCondition):number {
  const total=wornItems(equipment).reduce((sum,[slot,itemId])=>{
    const durability=maxDurability(itemId),remaining=Math.max(0,Math.min(durability,condition?.[slot]??durability));
    return sum+(EQUIPMENT[itemId]?.mitigation[type]??0)*(durability?remaining/durability:1);
  },0);
  return Math.min(MOST[type]??.55,total);
}

export function canEquip(itemId:ItemId):boolean{return EQUIPMENT[itemId]!==undefined;}

export function equipmentWear(amount:number,type:DamageType):number{
  if(!Number.isFinite(amount)||amount<=0)return 0;
  return type==='melee'||type==='projectile'?1+Math.min(60,amount)*.08:Math.min(20,amount)*.025;
}
