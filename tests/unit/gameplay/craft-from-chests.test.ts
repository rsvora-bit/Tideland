import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {createStation} from '../../../src/survival/stations';
import {nearbyStores,payFrom,stockOf,STORE_RANGE} from '../../../src/crafting/stores';
import {itemCount} from '../../../src/inventory/inventory';

const world=()=>{
  const sim=new GameSimulation(7,{x:0,y:0,z:0});sim.state.inventory.fill(null);sim.useChests=true;
  const near=createStation('near','storage',{x:3,y:0,z:0}),far=createStation('far','largeStorage',{x:STORE_RANGE-1,y:0,z:0}),away=createStation('away','storage',{x:STORE_RANGE+1,y:0,z:0}),cache=createStation('cache','loot',{x:1,y:0,z:0});
  sim.state.progression!.stations.push(far,near,away,cache);return {sim,near,far,away,cache};
};
const all=(s:ReturnType<typeof world>)=>[s.sim.state.inventory,s.near.inventory,s.far.inventory,s.away.inventory,s.cache.inventory].map(x=>itemCount(x as never,'wood'));

describe('crafting from nearby chests',()=>{
  it('uses only the player\'s own chests within reach, nearest first',()=>{const w=world();expect(nearbyStores(w.sim.state.progression!.stations,{x:0,y:0,z:0}).map(s=>s.id)).toEqual(['near','far']);w.near.locked=true;expect(nearbyStores(w.sim.state.progression!.stations,{x:0,y:0,z:0}).map(s=>s.id)).toEqual(['far']);});
  it('takes from the pack first, then from the nearest chest, exactly the price',()=>{
    const w=world();w.sim.state.inventory[0]={itemId:'wood',count:30};w.near.inventory[2]={itemId:'wood',count:40};w.far.inventory[0]={itemId:'wood',count:40};
    expect(stockOf(w.sim.state.inventory,nearbyStores(w.sim.state.progression!.stations,{x:0,y:0,z:0}),'wood')).toEqual({carried:30,stored:80,chests:2});
    expect(payFrom(w.sim.state.inventory,[w.near,w.far],{wood:80})).toBe(true);expect(all(w).slice(0,3)).toEqual([0,0,30]);
  });
  it('takes nothing anywhere when one material is short',()=>{const w=world();w.near.inventory[0]={itemId:'wood',count:100};expect(payFrom(w.sim.state.inventory,[w.near],{wood:50,rope:1})).toBe(false);expect(all(w)[1]).toBe(100);});
  it('crafts once for one price and leaves caches and distant chests alone',()=>{
    const w=world();w.near.inventory[0]={itemId:'wood',count:200};w.near.inventory[1]={itemId:'rope',count:2};w.away.inventory[0]={itemId:'wood',count:500};w.cache.inventory[0]={itemId:'wood',count:500};
    expect(w.sim.craft('wooden_ladder')).toBe(true);expect(all(w)).toEqual([0,80,0,500,500]);expect(w.sim.craft('wooden_ladder')).toBe(false);expect(all(w)[1]).toBe(80);
    w.sim.tick(60,false);expect(itemCount(w.sim.state.inventory,'woodenLadder')).toBe(1);
  });
  it('changes nothing when the pack has no room for the result',()=>{const w=world();w.sim.state.inventory.fill({itemId:'rock',count:1});w.near.inventory[0]={itemId:'wood',count:200};w.near.inventory[1]={itemId:'rope',count:2};expect(w.sim.craftStatus('wooden_ladder').reason).toBe('inventory-space');expect(w.sim.craft('wooden_ladder')).toBe(false);expect(all(w)[1]).toBe(200);});
  it('stays with the pack alone when it is switched off',()=>{const w=world();w.sim.useChests=false;w.near.inventory[0]={itemId:'wood',count:200};w.near.inventory[1]={itemId:'rope',count:2};expect(w.sim.craftStatus('wooden_ladder').reason).toBe('resources');});
});
