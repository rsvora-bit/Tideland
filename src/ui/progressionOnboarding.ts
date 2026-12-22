import type {ItemId,Language} from '../core/types';
import {RECIPES} from '../crafting/recipes';
import {itemName} from '../items/localization';

export interface ProgressionSnapshot {
  count:(item:ItemId)=>number;
  /** Kinds of stations the player has already placed. */
  stationKinds:ReadonlySet<string>;
}

const recipeCost=(id:string,language:Language)=>Object.entries(RECIPES[id]!.ingredients).map(([item,amount])=>`${amount} ${itemName(item as ItemId,language)}`).join(' + ');

/**
 * Next step once the first shelter stands: tools, furnace, metal, hammer, workbench.
 * Derived from inventory and placed stations only, so nothing is added to the save.
 */
export function progressionHint(language:Language,{count,stationKinds}:ProgressionSnapshot):string{
  const cs=language==='cs',name=(id:ItemId)=>itemName(id,language);
  const craft=(id:string,lead:string)=>`${lead} · TAB: ${name(RECIPES[id]!.resultItemId)} (${recipeCost(id,language)})`;
  const place=(id:ItemId)=>cs?`Vezmi do ruky: ${name(id)} · LMB: umístit`:`Equip ${name(id)} · LMB to place it`;
  const bench=['workbench1','workbench2','workbench3'].some(kind=>stationKinds.has(kind));
  if(!bench&&count('workbench1')>0)return place('workbench1');
  if(!bench){
    if(count('hatchet')+count('pickaxe')===0)return craft('hatchet',cs?'Sekera těží dřevo rychleji':'A hatchet gathers wood faster');
    if(!stationKinds.has('furnace'))return count('furnace')>0?place('furnace'):craft('furnace',cs?'K tavení rudy potřebuješ pec':'Smelting ore needs a furnace');
    if(count('hammer')===0&&count('metal')<(RECIPES.hammer!.ingredients.metal??0))return cs?'Vlož do pece kovovou rudu a dřevo a zapni ji':'Load metal ore and wood into the furnace, then switch it on';
    if(count('hammer')===0)return craft('hammer',cs?'Kladivem vylepšíš úkryt':'A hammer upgrades your shelter');
    return craft('workbench1',cs?'Ponk otevře výzkum':'A workbench opens research');
  }
  if(count('hammer')===0)return craft('hammer',cs?'Kladivem vylepšíš úkryt':'A hammer upgrades your shelter');
  return cs?'Vybav stavební kladivo a RMB vylepšuj svůj úkryt.':'Equip a builder\'s hammer and use RMB to improve your shelter.';
}

/** A dropped pack is the most valuable thing a freshly respawned player owns. */
export function lostPackHint(language:Language,distance:number,mapKey:string):string{
  const metres=Math.max(0,Math.round(distance));
  return language==='cs'?`Tvůj ztracený batoh leží ${metres} m daleko · ${mapKey}: mapa`:`Your lost pack is ${metres} m away · ${mapKey}: map`;
}
/** Stop reminding about an abandoned pack after this much played time. */
export const LOST_PACK_HINT_SECONDS=600;
