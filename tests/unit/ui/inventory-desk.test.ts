import {describe,expect,it} from 'vitest';
import {RECIPES} from '../../../src/crafting/recipes';
import {browseRecipes,groupOf,readFavourites,RECIPE_GROUPS,storeFavourites,type RecipeGroup} from '../../../src/crafting/recipeBrowser';
import {quickMove} from '../../../src/inventory/inventory';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {createStation,isStationOutputSlot,sendAcross} from '../../../src/survival/stations';
import {slotActions} from '../../../src/ui/InventoryDesk';
import type {ItemStack} from '../../../src/core/types';

const all=Object.values(RECIPES),none=new Set<string>(),find=(query:string,group:RecipeGroup='all',language:'cs'|'en'='cs')=>browseRecipes(all,{group,query,ready:none,favourites:none},language).map(r=>r.resultItemId);
describe('crafting list',()=>{
  it('puts every recipe into exactly one group, and no group is empty',()=>{
    const own=RECIPE_GROUPS.map(g=>g.id).filter(id=>!['all','ready','favourite'].includes(id));
    for(const id of own)expect(all.some(r=>groupOf(r)===id),id).toBe(true);
    expect(own.reduce((n,id)=>n+find('',id).length,0)).toBe(all.length);
  });
  it('finds a name without accents, in both languages, before things that only use it',()=>{
    expect(find('krumpac')).toContain('pickaxe');expect(find('pickaxe')).toContain('pickaxe');expect(find('  ')).toHaveLength(all.length);expect(find('xyzzy')).toEqual([]);
    expect(find('kůže').length).toBeGreaterThan(0);
  });
  it('searches everywhere, whatever group is open',()=>expect(find('pickaxe','building','en')).toContain('pickaxe'));
  it('keeps favourites and drops recipes that no longer exist',()=>{
    const box=new Map<string,string>(),store={getItem:(k:string)=>box.get(k)??null,setItem:(k:string,v:string)=>void box.set(k,v)};
    storeFavourites(new Set(['hatchet','gone']),store);expect([...readFavourites(id=>id in RECIPES,store)]).toEqual(['hatchet']);
    expect(readFavourites(()=>true,{getItem:()=>'{broken'}).size).toBe(0);
  });
});
describe('quick move',()=>{
  const pack=(entries:Record<number,ItemStack>)=>Array.from({length:30},(_,i)=>entries[i]??null);
  it('fills stacks first and loses nothing',()=>{
    const slots=pack({0:{itemId:'wood',count:600},7:{itemId:'wood',count:900}});expect(quickMove(slots,0,6)).toBe(true);
    expect(slots.reduce((n,s)=>n+(s?.count??0),0)).toBe(1500);expect(slots[0]).toBeNull();
  });
  it('keeps condition and rounds, and does nothing when there is no room',()=>{
    const slots=pack({8:{itemId:'hatchet',count:1,condition:12}});quickMove(slots,8,6);expect(slots[0]).toEqual({itemId:'hatchet',count:1,condition:12});
    const full=Array.from({length:30},():ItemStack=>({itemId:'hatchet',count:1})),before=structuredClone(full);expect(quickMove(full,0,6)).toBe(false);expect(full).toEqual(before);
  });
});
describe('queue',()=>{
  it('returns the materials of a cancelled job, once',()=>{
    const sim=new GameSimulation(7,{x:0,y:2,z:0});sim.addItem('fiber',50);sim.addItem('wood',300);sim.addItem('stone',300);const before={wood:sim.count('wood'),stone:sim.count('stone')};
    expect(sim.craft('hatchet')).toBe(true);expect(sim.count('wood')).toBeLessThan(before.wood);expect(sim.cancelCraft(0)).toBe(true);
    expect({wood:sim.count('wood'),stone:sim.count('stone')}).toEqual(before);expect(sim.cancelCraft(0)).toBe(false);
  });
});
it('offers the usual action of an item first',()=>{
  const inventory:(ItemStack|null)[]=Array(30).fill(null);inventory[0]={itemId:'bandage',count:3};inventory[7]={itemId:'boots',count:1};
  expect(slotActions({inventory},0)[0]![0]).toBe('consume');expect(slotActions({inventory},7)[0]![0]).toBe('wear');expect(slotActions({inventory},9)).toEqual([]);
});
describe('sending a stack across at a station',()=>{
  const pack=(entries:Record<number,ItemStack>)=>Array.from({length:30},(_,i)=>entries[i]??null),fits=()=>true;
  it('puts wood into the fuel and ore into the input of a furnace, never into its output',()=>{
    const furnace=createStation('s1','furnace',{x:0,y:0,z:0}),slots=pack({7:{itemId:'wood',count:50},8:{itemId:'ore',count:30},9:{itemId:'berries',count:4}});
    expect(sendAcross(slots,furnace,{container:'player',slot:7},false,fits)).toBe(true);expect(sendAcross(slots,furnace,{container:'player',slot:8},false,fits)).toBe(true);
    expect(sendAcross(slots,furnace,{container:'player',slot:9},false,fits)).toBe(false);expect(slots[9]).toEqual({itemId:'berries',count:4});
    furnace.inventory.forEach((stack,i)=>{if(isStationOutputSlot(furnace,i))expect(stack).toBeNull();});expect(furnace.inventory.filter(Boolean).map(s=>s!.itemId).sort()).toEqual(['ore','wood']);
  });
  it('takes from a chest into the pack before the belt, half on request, and loses nothing',()=>{
    const chest=createStation('s2','storage',{x:0,y:0,z:0}),slots=pack({});chest.inventory[3]={itemId:'stone',count:101};
    expect(sendAcross(slots,chest,{container:'station',slot:3},true,fits)).toBe(true);expect(slots[6]).toEqual({itemId:'stone',count:51});expect(chest.inventory[3]!.count).toBe(50);
    sendAcross(slots,chest,{container:'station',slot:3},false,fits);expect(slots[6]!.count).toBe(101);expect(chest.inventory[3]).toBeNull();
  });
});
