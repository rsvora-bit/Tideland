import type {ItemId,ItemStack} from '../core/types';
import {RECIPES} from './recipes';
/** Materials made by hand from something simpler. Only these are taken apart; ore, scrap and parts are found, metal and leather come from a station. */
const MADE=new Map<ItemId,string>(Object.values(RECIPES).filter(r=>r.category==='Materials').map(r=>[r.resultItemId,r.id]));
/** Where a material comes from when it is not made by hand, [en, cs]. */
export const SOURCES:Partial<Record<ItemId,readonly [string,string]>>={
  wood:['trees, driftwood','stromy, naplavené dřevo'],stone:['rocks','skály'],fiber:['wild flax','divoký len'],hide:['animals','zvířata'],animalFat:['animals','zvířata'],
  ore:['rusty rocks','rezavé skály'],sulfurOre:['yellow rocks','žluté skály'],hqMetalOre:['rare rocks in the hills','vzácné skály v horách'],
  metal:['furnace: metal ore','pec: železná ruda'],sulfur:['furnace: sulfur ore','pec: sirná ruda'],hqMetal:['furnace: quality ore','pec: kvalitní ruda'],charcoal:['left in a furnace heated with wood','zbude v peci po dřevu'],leather:['drying rack: hide','sušák: kůže'],
  scrap:['barrels, crates, recycler','barely, bedny, recyklér'],gears:['barrels and crates','barely a bedny'],spring:['yellow barrels, tool chests','žluté barely, bedny na nářadí'],machineParts:['crates, abandoned places','bedny, opuštěná místa'],wiring:['crates, abandoned places','bedny, opuštěná místa'],techParts:['guarded places','hlídaná místa'],glassPane:['crates, abandoned places','bedny, opuštěná místa'],tarp:['crates, abandoned places','bedny, opuštěná místa'],
  berrySeeds:['one berry bush in four','každý čtvrtý keř s bobulemi'],herbSeeds:['one yarrow in four','každý čtvrtý řebříček'],flaxSeeds:['one wild flax in four','každý čtvrtý divoký len'],feather:['chickens','slepice'],
  herbs:['yarrow in meadows','řebříček na loukách'],mushroom:['forest','les'],berries:['berry bushes','keře s bobulemi'],rawMeat:['animals','zvířata'],rawFish:['rivers, lakes and the sea','řeky, jezera a moře'],
  electricFuse:['pump rooms of small laboratories, the generator room of the oil rig','strojovny malých laboratoří, strojovna ropné plošiny'],blueAccessCard:['the secure store of a small laboratory','zajištěný sklad malé laboratoře'],redAccessCard:['the control room of the oil rig','velín ropné plošiny'],
  semiAutoBody:['large crates, tool chests','velké bedny, bedny na nářadí'],smgBody:['large crates, sunken chests','velké bedny, potopené truhly'],rifleBody:['large crates, sunken chests','velké bedny, potopené truhly'],
  sewingKit:['large crates, medical cases, sunken chests','velké bedny, lékárničky, potopené truhly'],blueprint:['large crates, tool chests, sunken chests','velké bedny, bedny na nářadí, potopené truhly'],
};
export interface ChainLine {itemId:ItemId;count:number;/** Made by hand on the way, not gathered. */made:boolean}
/** Everything one recipe needs down to what lies on the island, in whole batches, using nothing the player carries. */
export function chainOf(recipeId:string,times=1):ChainLine[]{
  const need=new Map<ItemId,number>(),made=new Map<ItemId,number>(),queue:[ItemId,number][]=Object.entries(RECIPES[recipeId]?.ingredients??{}).map(([id,n])=>[id as ItemId,n!*times]);
  // Totals first, batches after: two steps that share a part must not both round up.
  for(const [id,n] of queue)need.set(id,(need.get(id)??0)+n);
  for(let guard=0;guard<50;guard++){
    // Take apart something no other open material is made of, so its whole amount is known.
    const open=[...need.keys()].filter(id=>MADE.has(id)),pick=open.find(id=>!open.some(other=>other!==id&&uses(other,id)));if(!pick)break;
    const recipe=RECIPES[MADE.get(pick)!]!,count=need.get(pick)!,batches=Math.ceil(count/recipe.resultCount);need.delete(pick);made.set(pick,count);
    for(const [id,n] of Object.entries(recipe.ingredients))need.set(id as ItemId,(need.get(id as ItemId)??0)+n!*batches);
  }
  return [...[...made].map(([itemId,count])=>({itemId,count,made:true})),...[...need].map(([itemId,count])=>({itemId,count,made:false}))];
}
function uses(product:ItemId,part:ItemId,depth=0):boolean{const id=MADE.get(product);if(!id||depth>8)return false;return Object.keys(RECIPES[id]!.ingredients).some(x=>x===part||uses(x as ItemId,part,depth+1));}
export const usedIn=(item:ItemId):string[]=>Object.values(RECIPES).filter(r=>r.ingredients[item]).map(r=>r.id);
export const recipeFor=(item:ItemId):string|undefined=>Object.values(RECIPES).find(r=>r.resultItemId===item)?.id;
/** What the pinned goal still lacks. */
export function missingFor(recipeId:string,inventory:readonly (ItemStack|null)[]):{itemId:ItemId;have:number;need:number}[]{
  return Object.entries(RECIPES[recipeId]?.ingredients??{}).map(([id,need])=>({itemId:id as ItemId,need:need!,have:inventory.reduce((n,s)=>n+(s?.itemId===id?s.count:0),0)}));
}
