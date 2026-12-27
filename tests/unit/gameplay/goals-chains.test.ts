import {describe,expect,it} from 'vitest';
import type {ItemId,PieceType,Structure} from '../../../src/core/types';
import {chainOf,missingFor,recipeFor,SOURCES,usedIn} from '../../../src/crafting/chains';
import {RECIPES} from '../../../src/crafting/recipes';
import {TECH_NODES,TECH_NODE_IDS,techPath} from '../../../src/crafting/techTree';
import {validateGameState} from '../../../src/save/storage';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {baseOverview} from '../../../src/survival/baseOverview';
import {ensureProgression} from '../../../src/survival/progression';
import {createStation} from '../../../src/survival/stations';

const zero={x:0,y:0,z:0},counts=(id:string,times=1)=>Object.fromEntries(chainOf(id,times).map(line=>[line.itemId,line.count]));
describe('the whole way to a recipe',()=>{
  it('takes 100 fibre for four ropes and rounds shared parts up once',()=>{
    expect(counts('rope',4)).toEqual({fiber:100});
    const twice=Object.values(RECIPES).find(r=>r.ingredients.rope&&r.ingredients.cloth);if(twice){const c=counts(twice.id);expect(c.fiber).toBe((twice.ingredients.fiber??0)+twice.ingredients.rope!*25+twice.ingredients.cloth!*20);}
  });
  it('ends at things that say where they come from, for every recipe',()=>{for(const id of Object.keys(RECIPES))for(const line of chainOf(id)){expect(line.count).toBeGreaterThan(0);if(!line.made&&!recipeFor(line.itemId))expect(SOURCES[line.itemId],`${id}: ${line.itemId}`).toBeDefined();}});
  it('finds the recipe and the uses of an item',()=>{expect(recipeFor('rope')).toBe('rope');expect(recipeFor('wood')).toBeUndefined();for(const id of usedIn('gears'))expect(RECIPES[id]!.ingredients.gears).toBeGreaterThan(0);expect(usedIn('gears').length).toBe(Object.values(RECIPES).filter(r=>r.ingredients.gears).length);});
});
describe('pinned goal',()=>{
  it('survives the save, counts what is missing and goes away once the thing is made',()=>{
    const sim=new GameSimulation(5,zero),p=ensureProgression(sim.state);p.goal='rope';sim.state.inventory.fill(null);sim.state.inventory[0]={itemId:'fiber',count:10};expect(missingFor('rope',sim.state.inventory)).toEqual([{itemId:'fiber',have:10,need:25}]);
    const loaded=JSON.parse(JSON.stringify(sim.state));expect(validateGameState(loaded)).toBe(true);expect(loaded.progression.goal).toBe('rope');
    sim.state.inventory[0]!.count=60;expect(sim.craft('cloth')).toBeTruthy();sim.tick(5,false);expect(p.goal).toBe('rope');expect(sim.craft('rope')).toBeTruthy();sim.tick(5,false);expect(p.goal).toBeUndefined();
  });
});
describe('path to closed research',()=>{it('costs the sum of its unopened steps, earlier ones first',()=>{
  for(const id of TECH_NODE_IDS){const path=techPath(id,[]);expect(path.steps.at(-1)).toBe(id);expect(path.cost).toBe(path.steps.reduce((n,s)=>n+TECH_NODES[s].scrapCost,0));path.steps.forEach((s,i)=>{for(const p of TECH_NODES[s].prerequisites)expect(path.steps.indexOf(p)).toBeLessThan(i);});}
  expect(techPath('renewablePower',[...TECH_NODE_IDS]).steps).toEqual([]);
});});
describe('names and the base overview',()=>{
  const piece=(id:string,x:number,health:number,grade:'wood'|'stone'='wood'):Structure=>({id,pieceType:'wall' as PieceType,position:{x,y:0,z:0},rotation:0,health,createdAt:0,grade});
  it('keeps the name of a chest and a beacon in the save and refuses words anywhere else',()=>{
    const sim=new GameSimulation(5,zero),p=ensureProgression(sim.state);for(const [kind,ok] of [['storage',true],['largeStorage',true],['homesteadCore',true],['woodenSign',true],['furnace',false]] as const){p.stations=[{...createStation('s',kind,zero),text:'Dílna'}];expect(validateGameState(sim.state),kind).toBe(ok);}
  });
  it('counts every piece once, for the beacon that owns it',()=>{
    const a=createStation('a','homesteadCore',zero),b=createStation('b','homesteadCore',{x:50,y:0,z:0}),chest=createStation('c','storage',{x:4,y:0,z:0});chest.inventory[0]={itemId:'wood' as ItemId,count:5};
    const pieces=[piece('1',0,1e6),piece('2',25,20),piece('3',60,1e6,'stone')],one=baseOverview(a,[a,b,chest],pieces),two=baseOverview(b,[a,b,chest],pieces);
    expect(one.pieces+two.pieces).toBe(3);expect([one.damaged,two.damaged]).toEqual([1,0]);expect(one.weakest).toBeLessThan(.5);expect(one).toMatchObject({chests:1,used:1,slots:chest.inventory.length});expect(two.grades.stone).toBe(1);
  });
});
