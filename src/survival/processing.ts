import type {ItemId,ItemStack} from '../core/types';
import {ITEMS} from '../items/definitions';
import {copyInventory,insertItem} from '../inventory/inventory';

/** One batch a station turns into something else. Seconds are for a station of speed 1. */
export interface ProcessRecipe {id:string;inputs:readonly (readonly [ItemId,number])[];/** Any one of these heats the batch; empty means the station needs no fuel. */fuels:readonly (readonly [ItemId,number])[];seconds:number;output:ItemId;amount:number}
export interface ProcessLayout {inputs:readonly number[];fuel:number|null;outputs:readonly number[];recipes:readonly ProcessRecipe[];/** What a batch heated with this fuel leaves in the last output slot. */residue?:{fuel:ItemId;output:ItemId;amount:number}}
/** The first recipe with everything in place is made. Charcoal is not a recipe: it is what burnt wood leaves behind. */
export const SMELTING:readonly ProcessRecipe[]=[
  {id:'metal',inputs:[['ore',10]],fuels:[['wood',5],['charcoal',2]],seconds:8,output:'metal',amount:10},
  {id:'sulfur',inputs:[['sulfurOre',10]],fuels:[['wood',5],['charcoal',2]],seconds:8,output:'sulfur',amount:10},
  {id:'hqMetal',inputs:[['hqMetalOre',4]],fuels:[['charcoal',2]],seconds:14,output:'hqMetal',amount:2},
];
export const DRYING:readonly ProcessRecipe[]=[
  {id:'leather',inputs:[['hide',2],['animalFat',1]],fuels:[],seconds:90,output:'leather',amount:2},
  {id:'driedMeat',inputs:[['rawMeat',2]],fuels:[],seconds:75,output:'driedMeat',amount:2},
];
export const TRAPPING:readonly ProcessRecipe[]=[{id:'trap',inputs:[['bait',1]],fuels:[],seconds:240,output:'rawFish',amount:1}];
/** Teas, pills and larger batches; the table wants a little more order than hands, and wastes less. */
export const MIXING:readonly ProcessRecipe[]=[
  {id:'oreTea',inputs:[['herbTea',2],['mushroom',3]],fuels:[],seconds:20,output:'oreTea',amount:2},
  {id:'woodTea',inputs:[['herbTea',2],['berries',6]],fuels:[],seconds:20,output:'woodTea',amount:2},
  {id:'scrapTea',inputs:[['herbTea',2],['cannedFruit',1]],fuels:[],seconds:20,output:'scrapTea',amount:2},
  {id:'detoxPills',inputs:[['charcoal',10],['herbs',3]],fuels:[],seconds:12,output:'detoxPills',amount:3},
  {id:'gunpowder',inputs:[['charcoal',30],['sulfur',20]],fuels:[],seconds:24,output:'gunpowder',amount:120},
  {id:'fuel',inputs:[['animalFat',8],['cloth',3]],fuels:[],seconds:24,output:'fuel',amount:3},
];
export const PROCESS_LAYOUTS:Readonly<Record<string,ProcessLayout>>={
  furnace:{inputs:[0,1],fuel:2,outputs:[3,4],recipes:SMELTING,residue:{fuel:'wood',output:'charcoal',amount:2}},
  largeFurnace:{inputs:[0,1,2,3,4,5],fuel:6,outputs:[7,8,9],recipes:SMELTING,residue:{fuel:'wood',output:'charcoal',amount:2}},
  /* The trap only looks like a process: its fish come from the water, see fishing.ts. */fishTrap:{inputs:[0],fuel:null,outputs:[1,2,3],recipes:TRAPPING},
  electricFurnace:{inputs:[0,1,2],fuel:null,outputs:[3,4],recipes:SMELTING.map(recipe=>({...recipe,fuels:[]}))},
  mixingTable:{inputs:[0,1,2,3],fuel:null,outputs:[4,5],recipes:MIXING},
  dryingRack:{inputs:[0,1,2,3],fuel:null,outputs:[4,5,6],recipes:DRYING},
};
type Slots=(ItemStack|null)[];
const held=(slots:Slots,at:readonly number[],item:ItemId)=>at.reduce((sum,i)=>sum+(slots[i]?.itemId===item?slots[i]!.count:0),0);
export const isProcessInput=(layout:ProcessLayout,item:ItemId)=>layout.recipes.some(recipe=>recipe.inputs.some(([id])=>id===item));
export const isProcessFuel=(layout:ProcessLayout,item:ItemId)=>layout.recipes.some(recipe=>recipe.fuels.some(([id])=>id===item));
export const isProcessOutput=(layout:ProcessLayout,item:ItemId)=>layout.residue?.output===item||layout.recipes.some(recipe=>recipe.output===item);
export const processAccepts=(layout:ProcessLayout,index:number,item:ItemId)=>layout.inputs.includes(index)?isProcessInput(layout,item):index===layout.fuel&&isProcessFuel(layout,item);
export const processRecipe=(layout:ProcessLayout,id:string|undefined)=>layout.recipes.find(recipe=>recipe.id===id);
const fuelFor=(layout:ProcessLayout,slots:Slots,recipe:ProcessRecipe)=>recipe.fuels.find(([item,count])=>layout.fuel!==null&&slots[layout.fuel]?.itemId===item&&slots[layout.fuel]!.count>=count);
/** What the station can do next, or what stops it. */
export function nextProcess(layout:ProcessLayout,slots:Slots):{recipe:ProcessRecipe}|{blocked:'input'|'fuel'}{
  let fed=false;for(const recipe of layout.recipes){if(!recipe.inputs.every(([item,count])=>held(slots,layout.inputs,item)>=count))continue;fed=true;if(!recipe.fuels.length||fuelFor(layout,slots,recipe))return {recipe};}
  return {blocked:fed?'fuel':'input'};
}
/** Takes the inputs and the fuel of one batch. Call only with a recipe from `nextProcess`. */
export function startProcess(layout:ProcessLayout,slots:Slots,recipe:ProcessRecipe):void{
  const use=(i:number,count:number)=>{const stack=slots[i]!;stack.count-=count;if(!stack.count)slots[i]=null;},fuel=fuelFor(layout,slots,recipe);
  for(const [item,count] of recipe.inputs){let left=count;for(const i of layout.inputs){if(!left||slots[i]?.itemId!==item)continue;const used=Math.min(left,slots[i]!.count);left-=used;use(i,used);}}
  if(fuel&&layout.fuel!==null)use(layout.fuel,fuel[1]);
  // Charcoal only takes a place nothing else needs; without one it is raked out with the ash.
  const left=layout.residue;if(!left||fuel?.[0]!==left.fuel)return;const at=layout.outputs[layout.outputs.length-1]!,stack=slots[at];
  if(!stack)slots[at]={itemId:left.output,count:left.amount};else if(stack.itemId===left.output)stack.count=Math.min(ITEMS[left.output].maxStack,stack.count+left.amount);
}
/** Puts the finished batch out; false and unchanged when it does not fit. */
export function finishProcess(layout:ProcessLayout,slots:Slots,recipe:ProcessRecipe):boolean{
  const out=copyInventory(layout.outputs.map(i=>slots[i]??null));if(insertItem(out,recipe.output,recipe.amount))return false;layout.outputs.forEach((slot,i)=>{slots[slot]=out[i]??null;});return true;
}
