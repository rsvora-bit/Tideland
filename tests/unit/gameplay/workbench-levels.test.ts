import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {ensureProgression} from '../../../src/survival/progression';
import {createStation,WORKBENCH_CRAFT_RANGE,type StationKind} from '../../../src/survival/stations';
import {RECIPES} from '../../../src/crafting/recipes';
import {TECH_NODES,ensureTech,researchTech,type TechNodeId} from '../../../src/crafting/techTree';
import {validateGameState} from '../../../src/save/storage';
import {ITEMS} from '../../../src/items/definitions';
import type {ItemId} from '../../../src/core/types';

const pos={x:0,y:2,z:0},byLevel=(level:number)=>Object.values(RECIPES).filter(r=>(r.requiredWorkbenchLevel??0)===level);
/** A survivor with exactly the material of one recipe, standing `away` metres from a bench. */
function setup(recipeId:string,bench:number,away=2,tech=true){
  const game=new GameSimulation(9,pos),recipe=RECIPES[recipeId]!;game.state.inventory=game.state.inventory.map(()=>null);let slot=0;
  for(const [item,count] of Object.entries(recipe.ingredients))for(let left=count!;left>0;){const n=Math.min(left,ITEMS[item as ItemId].maxStack);game.state.inventory[slot++]={itemId:item as ItemId,count:n};left-=n;}
  if(bench)ensureProgression(game.state).stations.push(createStation('station-90',`workbench${bench}` as StationKind,{x:away,y:2,z:0}));game.state.nextId=100;ensureTech(game.state).unlocked=tech&&recipe.requiredTech?[recipe.requiredTech as TechNodeId]:[];return game;
}
describe.each([1,2,3] as const)('workbench %i',level=>{
  it('has recipes of its own and refuses them without the bench, too far from it and without research',()=>{
    const recipes=byLevel(level);expect(recipes.length).toBeGreaterThan(3);
    for(const recipe of recipes){
      expect(setup(recipe.id,level).canCraft(recipe.id),recipe.id).toBe(true);expect(setup(recipe.id,level-1).canCraft(recipe.id),`${recipe.id} one level lower`).toBe(false);
      expect(setup(recipe.id,level,WORKBENCH_CRAFT_RANGE-.05).canCraft(recipe.id)).toBe(true);expect(setup(recipe.id,level,WORKBENCH_CRAFT_RANGE+.05).canCraft(recipe.id),`${recipe.id} too far`).toBe(false);
      expect(!!recipe.requiredTech,`${recipe.id} needs research`).toBe(true);expect(setup(recipe.id,level,2,false).canCraft(recipe.id),`${recipe.id} not researched`).toBe(false);
    }
  });
  it('takes the exact material and time, also across a save',()=>{
    for(const recipe of byLevel(level)){
      const game=setup(recipe.id,level);expect(game.craft(recipe.id)).toBe(true);expect(game.state.inventory.every(stack=>!stack),`${recipe.id} uses all`).toBe(true);
      const saved=JSON.parse(JSON.stringify(game.state));expect(validateGameState(saved)).toBe(true);const later=new GameSimulation(9,pos,saved);
      const count=()=>later.count(recipe.resultItemId);later.tick(recipe.craftTime-.1,false);expect(count(),`${recipe.id} is not ready early`).toBe(0);later.tick(.2,false);expect(count(),recipe.id).toBe(recipe.resultCount);
    }
  });
});
describe('research',()=>{
  it('asks for the bench, the way there and the scrap of every technology',()=>{
    for(const node of Object.values(TECH_NODES)){
      const at=(bench:number,scrap:number,known:TechNodeId[])=>{const game=new GameSimulation(9,pos),state=game.state;state.inventory=state.inventory.map(()=>null);for(let i=0,left=scrap;left>0;i++){const n=Math.min(left,ITEMS.scrap.maxStack);state.inventory[i]={itemId:'scrap',count:n};left-=n;}if(bench)ensureProgression(state).stations.push(createStation('station-90',`workbench${bench}` as StationKind,pos));ensureTech(state).unlocked=[...known];return researchTech(state,node.id,pos).reason;};
      expect(at(node.requiredWorkbenchLevel,node.scrapCost,node.prerequisites),node.id).toBe('ok');expect(at(node.requiredWorkbenchLevel-1,node.scrapCost,node.prerequisites),node.id).toBe('workbench');expect(at(node.requiredWorkbenchLevel,node.scrapCost-1,node.prerequisites),node.id).toBe('resources');if(node.prerequisites.length)expect(at(node.requiredWorkbenchLevel,node.scrapCost,[]),node.id).toBe('prerequisite');
    }
  });
});
