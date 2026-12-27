import type {ItemId,ItemStack} from '../core/types';
import {ITEMS} from '../items/definitions';
import {copyInventory,insertItem} from '../inventory/inventory';

/** Drinking water in a pot comes from a bottle or from the pouch, which is given back empty. */
export const WATER_SOURCES=['waterBottle','canteen'] as const satisfies readonly ItemId[];
export type CookInput=ItemId|'water';
export interface CookRecipe {id:string;inputs:readonly (readonly [CookInput,number])[];fuel:number;seconds:number;output:ItemId;amount:number}
/** Richest meals first: the bench cooks the first one for which everything is on it. */
export const COOK_RECIPES:readonly CookRecipe[]=[
  {id:'islandGoulash',inputs:[['cannedFood',1],['rawMeat',2],['water',1]],fuel:4,seconds:36,output:'islandGoulash',amount:2},
  {id:'hunterStew',inputs:[['rawMeat',2],['berries',4],['water',1]],fuel:3,seconds:28,output:'hunterStew',amount:2},
  {id:'mushroomSoup',inputs:[['mushroom',4],['water',1]],fuel:2,seconds:20,output:'mushroomSoup',amount:2},
  {id:'berrySoup',inputs:[['berries',6],['water',1]],fuel:2,seconds:18,output:'berrySoup',amount:2},
  {id:'herbTea',inputs:[['herbs',2],['water',1]],fuel:1,seconds:12,output:'herbTea',amount:2},
  {id:'boiledSea',inputs:[['seaWater',2]],fuel:3,seconds:32,output:'canteen',amount:2},
  {id:'panFish',inputs:[['rawFish',1]],fuel:1,seconds:7,output:'cookedFish',amount:1},
  {id:'panMeat',inputs:[['rawMeat',1]],fuel:1,seconds:8,output:'cookedMeat',amount:1},
];
export const cookRecipe=(id:string|undefined)=>COOK_RECIPES.find(recipe=>recipe.id===id);
/** Slots of the bench: wood, four ingredients, three outputs. */
export const COOK_SLOTS={fuel:0,inputs:[1,2,3,4],outputs:[5,6,7]} as const;
type Slots=(ItemStack|null)[];
const INGREDIENTS=new Set<ItemId>([...COOK_RECIPES.flatMap(r=>r.inputs.flatMap(([item])=>item==='water'?[...WATER_SOURCES]:[item]))]),OUTPUTS=new Set<ItemId>([...COOK_RECIPES.map(r=>r.output),'emptyCanteen']);
export const isIngredient=(item:ItemId)=>INGREDIENTS.has(item);
export const isCookOutput=(item:ItemId)=>OUTPUTS.has(item);
const matches=(need:CookInput,item:ItemId)=>need==='water'?(WATER_SOURCES as readonly ItemId[]).includes(item):need===item;
const held=(slots:Slots,need:CookInput)=>COOK_SLOTS.inputs.reduce((sum,i)=>sum+(slots[i]&&matches(need,slots[i]!.itemId)?slots[i]!.count:0),0);
export const nextMeal=(slots:Slots):CookRecipe|undefined=>COOK_RECIPES.find(recipe=>recipe.inputs.every(([item,count])=>held(slots,item)>=count));
/** Takes the ingredients and the fuel of one meal; false and unchanged when something is missing or an empty pouch has no place. */
export function startMeal(slots:Slots,recipe:CookRecipe):boolean{
  const next=copyInventory(slots),wood=next[COOK_SLOTS.fuel];if(!wood||wood.count<recipe.fuel)return false;wood.count-=recipe.fuel;if(!wood.count)next[COOK_SLOTS.fuel]=null;let pouches=0;
  for(const [need,count] of recipe.inputs){let left=count;for(const source of need==='water'?WATER_SOURCES:[need])for(const i of COOK_SLOTS.inputs){const stack=next[i];if(!left||!stack||stack.itemId!==source)continue;const used=Math.min(left,stack.count);stack.count-=used;left-=used;if(source==='canteen')pouches+=used;if(!stack.count)next[i]=null;}if(left)return false;}
  if(pouches&&!store(next,'emptyCanteen',pouches))return false;slots.splice(0,slots.length,...next);return true;
}
function store(slots:Slots,item:ItemId,count:number):boolean{const out=copyInventory(COOK_SLOTS.outputs.map(i=>slots[i]??null));if(insertItem(out,item,count))return false;COOK_SLOTS.outputs.forEach((slot,i)=>{slots[slot]=out[i]??null;});return true;}
export const finishMeal=(slots:Slots,recipe:CookRecipe):boolean=>store(slots,recipe.output,recipe.amount);
export const mealFits=(slots:Slots,recipe:CookRecipe):boolean=>finishMeal(copyInventory(slots),recipe);
/** Puts one portion of a recipe and its wood from the pack on the bench. Returns what was missing; nothing moves then. */
export function layOut(pack:Slots,slots:Slots,recipe:CookRecipe):CookInput[]{
  const from=copyInventory(pack),to=copyInventory(slots),missing:CookInput[]=[];
  const move=(need:CookInput,count:number,targets:readonly number[])=>{let left=count;for(const source of need==='water'?WATER_SOURCES:[need])for(const stack of from){if(!left||!stack||stack.itemId!==source||!stack.count)continue;
    while(left&&stack.count){const slot=targets.find(i=>to[i]?.itemId===source&&to[i]!.count<ITEMS[source].maxStack)??targets.find(i=>!to[i]);if(slot===undefined)break;to[slot]=to[slot]?{...to[slot]!,count:to[slot]!.count+1}:{itemId:source,count:1};stack.count--;left--;}}if(left)missing.push(need);};
  for(const [need,count] of recipe.inputs)move(need,count,COOK_SLOTS.inputs);move('wood',recipe.fuel,[COOK_SLOTS.fuel]);
  if(missing.length)return missing;pack.splice(0,pack.length,...from.map(stack=>stack&&stack.count?stack:null));slots.splice(0,slots.length,...to);return [];
}
