import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {ensureProgression} from '../../../src/survival/progression';
import {createStation,isStationInputSlot,isStationOutputSlot,nearbyWorkbench,stationStatus,STATIONS,tickStation,transfer} from '../../../src/survival/stations';
import {COOK_RECIPES,cookRecipe,layOut,nextMeal} from '../../../src/survival/cooking';
import {CONSUMABLES} from '../../../src/config/gameplay';
import {RECIPES} from '../../../src/crafting/recipes';
import {validateGameState} from '../../../src/save/storage';
import type {ItemId,ItemStack} from '../../../src/core/types';

const pos={x:0,y:2,z:0},stack=(itemId:ItemId,count:number):ItemStack=>({itemId,count});
const bench=(...items:(ItemStack|null)[])=>{const s=createStation('station-1','cookingBench',pos);items.forEach((item,i)=>s.inventory[i]=item);s.active=true;return s;};
const run=(s:ReturnType<typeof bench>,seconds:number)=>{for(let t=0;t<seconds;t+=.25)tickStation(s,.25);};
describe('field kitchen',()=>{
  it('cooks one meal after another and takes exactly what each needs',()=>{
    const s=bench(stack('wood',10),stack('rawMeat',4),stack('cannedFood',2),stack('waterBottle',3));run(s,36*2+1);
    expect(s.inventory.slice(5).reduce((n,x)=>n+(x?.itemId==='islandGoulash'?x.count:0),0)).toBe(4);expect(s.inventory[0]).toEqual(stack('wood',2));expect(s.inventory[1]).toBeNull();expect(s.inventory[3]).toEqual(stack('waterBottle',1));expect(s.job).toBeNull();expect(stationStatus(s)).toBe('BLOCKED_NO_INPUT');
  });
  it('picks the richest meal, then goes on with what is left',()=>{
    const s=bench(stack('wood',10),stack('rawMeat',3),stack('berries',4),stack('waterBottle',1));expect(nextMeal(s.inventory)?.id).toBe('hunterStew');run(s,28+8+1);
    expect(s.inventory.slice(5).filter(Boolean)).toEqual([stack('hunterStew',2),stack('cookedMeat',1)]);
  });
  it('gives an empty pouch back and never loses it',()=>{
    const s=bench(stack('wood',2),stack('berries',6),stack('canteen',1));run(s,19);expect(s.inventory.slice(5).filter(Boolean).map(x=>x!.itemId).sort()).toEqual(['berrySoup','emptyCanteen']);
  });
  it('touches nothing without fuel or with full outputs',()=>{
    const cold=bench(stack('wood',1),stack('berries',6),stack('waterBottle',1));run(cold,30);expect(cold.inventory[1]).toEqual(stack('berries',6));expect(stationStatus(cold)).toBe('BLOCKED_NO_FUEL');
    const full=bench(stack('wood',9),stack('rawMeat',1),null,null,null,stack('berrySoup',5),stack('hunterStew',5),stack('islandGoulash',5));run(full,30);expect(full.inventory[1]).toEqual(stack('rawMeat',1));expect(stationStatus(full)).toBe('BLOCKED_OUTPUT_FULL');
  });
  it('goes on after saving in the middle of a meal and refuses a damaged one',()=>{
    const game=new GameSimulation(3,pos),s=bench(stack('wood',4),stack('cannedFood',1),stack('rawMeat',2),stack('waterBottle',1));game.state.nextId=50;ensureProgression(game.state).stations.push(s);run(s,10);
    const saved=JSON.parse(JSON.stringify(game.state)),loaded=saved.progression.stations[0];expect(validateGameState(saved)).toBe(true);run(loaded,27);expect(loaded.inventory[5]).toEqual(stack('islandGoulash',2));
    const broken=structuredClone(game.state);broken.progression!.stations[0]!.job={recipe:'nonsense',remaining:5};expect(validateGameState(broken)).toBe(false);
  });
  it('accepts only food in, only wood in the stove, and lets meals out',()=>{
    const s=bench(),pack:(ItemStack|null)[]=Array.from({length:30},()=>null);pack[0]=stack('stone',5);pack[1]=stack('berries',5);
    expect(transfer(pack,s,{container:'player',slot:0},{container:'station',slot:1},false,()=>true)).toBe(false);expect(transfer(pack,s,{container:'player',slot:1},{container:'station',slot:0},false,()=>true)).toBe(false);expect(transfer(pack,s,{container:'player',slot:1},{container:'station',slot:6},false,()=>true)).toBe(false);expect(transfer(pack,s,{container:'player',slot:1},{container:'station',slot:1},false,()=>true)).toBe(true);
    s.inventory[5]=stack('berrySoup',2);expect(transfer(pack,s,{container:'station',slot:5},{container:'player',slot:3},false,()=>true)).toBe(true);expect(pack[3]).toEqual(stack('berrySoup',2));expect([isStationInputSlot(s,4),isStationInputSlot(s,5),isStationOutputSlot(s,5)]).toEqual([true,false,true]);
  });
  it('lays out a whole recipe or nothing',()=>{
    const pack:(ItemStack|null)[]=[stack('berries',6),stack('canteen',1),stack('wood',1)],slots:(ItemStack|null)[]=Array.from({length:8},()=>null),soup=cookRecipe('berrySoup')!;
    expect(layOut(pack,slots,soup)).toEqual(['wood']);expect(pack[0]).toEqual(stack('berries',6));expect(slots.every(x=>!x)).toBe(true);pack[2]=stack('wood',5);expect(layOut(pack,slots,soup)).toEqual([]);expect(pack).toEqual([null,null,stack('wood',3)]);expect(nextMeal(slots)?.id).toBe('berrySoup');
  });
  it('feeds better than the same ingredients eaten raw, and is a station of its own',()=>{
    for(const recipe of COOK_RECIPES){const raw=recipe.inputs.reduce((n,[item,count])=>n+(item==='water'?0:(CONSUMABLES[item]?.hunger??0)*count),0);expect((CONSUMABLES[recipe.output]?.hunger??0)*recipe.amount,recipe.id).toBeGreaterThanOrEqual(raw*.95);}
    expect(nearbyWorkbench([bench()],pos)).toBe(0);expect(RECIPES.reinforced_storage!.resultItemId).toBe('largeStorage');expect(STATIONS.largeStorage.slots).toBe(STATIONS.storage.slots*2);
  });
});
