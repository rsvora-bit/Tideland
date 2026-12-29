import {describe,expect,it} from 'vitest';
import {RECIPES} from '../../../src/crafting/recipes';
import {TECH_NODES,TECH_NODE_IDS} from '../../../src/crafting/techTree';
import {GATHERING} from '../../../src/config/gameplay';
import {DRYING,PROCESS_LAYOUTS,SMELTING} from '../../../src/survival/processing';
import {CONTAINERS,RARE} from '../../../src/survival/containers';
import {createStarterInventory} from '../../../src/inventory/starter';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import type {ItemId} from '../../../src/core/types';

/** Everything a survivor can reach from the beach, step by step, with only the sources that come back or are plentiful. */
function reach(){
  const have=new Set<ItemId>(createStarterInventory().flatMap(stack=>stack?[stack.itemId]:[])),tech=new Set<string>(),order:string[]=[];let bench=0;
  for(const rule of Object.values(GATHERING))have.add(rule.itemId);have.add('rawMeat');have.add('hide');have.add('animalFat');
  // Barrels, scrap heaps, crates and bags come back.
  for(const rule of Object.values(CONTAINERS))for(const entry of rule.loot)have.add(entry.item);for(const finds of Object.values(RARE))for(const entry of finds)have.add(entry.item);
  // Scavengers, caches washed ashore after storms and island caches.
  for(const item of ['scrap','wiring','machineParts','gears','techParts'] as const)have.add(item);
  for(let changed=true;changed;){changed=false;const gain=(item:ItemId)=>{if(!have.has(item)){have.add(item);order.push(item);changed=true;}};
    for(const [station,recipes] of [['furnace',SMELTING],['dryingRack',DRYING]] as const)if(have.has(station))for(const recipe of recipes)if(recipe.inputs.every(([item])=>have.has(item))&&(!recipe.fuels.length||recipe.fuels.some(([item])=>have.has(item))))gain(recipe.output);if(have.has('furnace')&&have.has('wood'))gain(PROCESS_LAYOUTS.furnace!.residue!.output);if(have.has('campfire'))gain('cookedMeat');
    for(const kind of [1,2,3] as const)if(have.has(`workbench${kind}` as ItemId)&&bench<kind){bench=kind;changed=true;}
    for(const id of TECH_NODE_IDS){const node=TECH_NODES[id];if(!tech.has(id)&&bench>=node.requiredWorkbenchLevel&&node.prerequisites.every(item=>tech.has(item))){tech.add(id);changed=true;}}
    for(const recipe of Object.values(RECIPES))if((!recipe.requiredTech||tech.has(recipe.requiredTech))&&(recipe.requiredWorkbenchLevel??0)<=bench&&Object.keys(recipe.ingredients).every(item=>have.has(item as ItemId)))gain(recipe.resultItemId);}
  return {have,tech,order,bench};
}
describe('the way from the beach to the last workshop',()=>{
  it('has no dead end: every technology and every recipe can be reached',()=>{const {have,tech,bench}=reach();expect(bench).toBe(3);expect([...tech].sort()).toEqual([...TECH_NODE_IDS].sort());expect(Object.values(RECIPES).filter(recipe=>!have.has(recipe.resultItemId)).map(recipe=>recipe.id)).toEqual([]);});
  it('reaches metal and the first workbench without any research or find',()=>{for(const id of ['furnace','workbench1','campfire','hatchet','pickaxe','bandage','bedroll'])expect(RECIPES[id]!.requiredTech,id).toBeUndefined();expect(Object.keys({...RECIPES.workbench1!.ingredients,...RECIPES.furnace!.ingredients}).sort()).toEqual(['fiber','metal','stone','wood']);});
  it('says exactly which recipes a technology unlocks',()=>{for(const node of Object.values(TECH_NODES))expect([...node.unlocksRecipes].sort(),node.id).toEqual(Object.values(RECIPES).filter(recipe=>recipe.requiredTech===node.id).map(recipe=>recipe.id).sort());});
  it('never leaves a player without a tool: the starting rock gets blunt but stays',()=>{const sim=new GameSimulation(1,{x:0,y:2,z:0});for(let i=0;i<200;i++)expect(sim.wearItem(0,1)).toBe(false);expect(sim.state.inventory[0]).toMatchObject({itemId:'rock',condition:1});sim.state.inventory[1]={itemId:'hatchet',count:1,condition:1};expect(sim.wearItem(1,2)).toBe(true);});
  it('keeps the rounds in a weapon that is dropped and picked up again',()=>{const sim=new GameSimulation(1,{x:0,y:2,z:0});sim.state.inventory[3]={itemId:'salvageRevolver',count:1,condition:40,loadedAmmo:4};const drop=sim.dropItem(3,{x:0,y:2,z:0})!;expect(sim.pickup(drop.id)).toBe(true);expect(sim.state.inventory.find(stack=>stack?.itemId==='salvageRevolver')).toEqual({itemId:'salvageRevolver',count:1,condition:40,loadedAmmo:4});});
});
