import {describe,expect,it} from 'vitest';
import {maxDurability} from '../../../src/combat/durability';
import {EQUIPMENT} from '../../../src/combat/equipment';
import {wildlifeFat} from '../../../src/combat/wildlife';
import {usedIn} from '../../../src/crafting/chains';
import {RECIPES} from '../../../src/crafting/recipes';
import {TECH_NODES} from '../../../src/crafting/techTree';
import type {ItemId} from '../../../src/core/types';
import {ITEMS} from '../../../src/items/definitions';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {blowDamage} from '../../../src/survival/containers';
import {FINS} from '../../../src/survival/diving';
import {isSalvageComponent} from '../../../src/survival/economy';
import {openLab,powerLab} from '../../../src/survival/labs';
import {accepts,createStation,PROCESSING} from '../../../src/survival/stations';

const at={x:0,y:2,z:0},game=()=>{const g=new GameSimulation(42,at);g.state.inventory.fill(null);return g;};
describe('fuel from animal fat',()=>{
  const recipe=RECIPES.fuel_from_fat!;
  it('is learned with the other uses of fat and made at the first workbench',()=>{
    expect(recipe).toMatchObject({resultItemId:'fuel',resultCount:1,ingredients:{animalFat:3,cloth:1},requiredWorkbenchLevel:1});expect(TECH_NODES[recipe.requiredTech!].unlocksRecipes).toContain('fuel_from_fat');expect(usedIn('animalFat')).toContain('fuel_from_fat');
  });
  it('takes more than one ordinary animal, and wood stays the common fuel',()=>{
    expect(recipe.ingredients.animalFat!).toBeGreaterThan(wildlifeFat('islandDeer'));expect(PROCESSING.petrol.seconds/PROCESSING.power.seconds).toBeLessThanOrEqual(5);
  });
  it('cannot be turned round in the recycler',()=>{
    const recycler=createStation('r','recycler',at);for(const id of ['fuel','animalFat','cloth'] as ItemId[]){expect(isSalvageComponent(id),id).toBe(false);expect(accepts(recycler,0,{itemId:id,count:1}),id).toBe(false);}
    expect(Object.values(RECIPES).filter(r=>r.ingredients.fuel).map(r=>r.resultItemId)).not.toContain('animalFat');
  });
});
describe('things of v0.20 no test named',()=>{
  it('relay access card: opens a laboratory with power and stays with the player',()=>{
    const {state}=game(),none=()=>0,one=(id:ItemId)=>id==='relayAccessCard'?1:0;expect(openLab(state,'lab-1',one)).toBe('power');expect(powerLab(state,'lab-1',()=>9,()=>undefined)).toBe(true);
    expect(openLab(state,'lab-1',none)).toBe('card');expect(openLab(state,'lab-1',one)).toBe('open');expect(openLab(state,'lab-1',none)).toBe('open');
  });
  it('fishing rod: made without a bench, wears out',()=>{const recipe=RECIPES.fishing_rod!;expect(recipe.requiredWorkbenchLevel).toBeUndefined();expect(maxDurability('fishingRod')).toBeGreaterThan(20);expect(ITEMS.fishingRod.maxStack).toBe(1);});
  it('diving mask and fins: worn on the head and the feet, fins push in water and are in the way on land',()=>{
    const g=game();g.state.inventory[0]={itemId:'divingMask',count:1};g.state.inventory[1]={itemId:'divingFins',count:1};g.equip(0);g.equip(1);
    expect(g.state.player.equipment).toMatchObject({head:'divingMask',feet:'divingFins'});expect([EQUIPMENT.divingMask!.slot,EQUIPMENT.divingFins!.slot]).toEqual(['head','feet']);expect(FINS.SWIM).toBeGreaterThan(1);expect(FINS.LAND).toBeLessThan(1);
    expect(g.takeOff('feet')).toBe(true);expect(g.count('divingFins')).toBe(1);
  });
  it('pry bar: the best tool for barrels among those of its bench, and it wears',()=>{
    expect(blowDamage('pryBar')).toBeGreaterThan(blowDamage('hatchet'));expect(blowDamage('pryBar')).toBeLessThan(blowDamage('quarryMaul'));const g=game();g.state.inventory[0]={itemId:'pryBar',count:1};g.wearItem(0,3);expect(g.state.inventory[0]!.condition).toBe(maxDurability('pryBar')-3);
  });
});
