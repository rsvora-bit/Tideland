import {describe,expect,it} from 'vitest';
import {createStation,stationStatus,tickStation,validateStations,accepts} from '../../../src/survival/stations';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {CONTAINERS} from '../../../src/survival/containers';
import {validateGameState} from '../../../src/save/storage';
import type {ItemId} from '../../../src/core/types';

const pos={x:0,y:2,z:0},stack=(itemId:ItemId,count:number)=>({itemId,count});
describe('smelting and drying',()=>{
  it.each([['ore',10,'wood',5,'metal',10,8],['sulfurOre',10,'wood',5,'sulfur',10,8],['hqMetalOre',4,'charcoal',2,'hqMetal',2,14]] as const)('smelts %s',(input,count,fuel,fuelCount,output,amount,seconds)=>{
    const s=createStation('f','furnace',pos);s.inventory[0]=stack(input,count);s.inventory[2]=stack(fuel,fuelCount);s.active=true;expect(stationStatus(s)).toBe('ON');tickStation(s,seconds);
    expect(s.inventory[3]).toEqual(stack(output,amount));expect(s.inventory[0]).toBeNull();expect(s.inventory[2]).toBeNull();expect(s.inventory[4]).toEqual(fuel==='wood'?stack('charcoal',2):null);expect(validateStations([s])).toBe(true);
  });
  it('asks for charcoal, not wood, for quality metal',()=>{const s=createStation('f','furnace',pos);s.inventory[0]=stack('hqMetalOre',8);s.inventory[2]=stack('wood',50);s.active=true;expect(stationStatus(s)).toBe('BLOCKED_NO_FUEL');});
  it('never loses metal because of charcoal',()=>{const s=createStation('f','furnace',pos);s.inventory=[stack('ore',20),null,stack('wood',10),stack('metal',1000),stack('metal',995)];s.active=true;tickStation(s,60);expect(s.inventory[4]).toEqual(stack('metal',995));expect(stationStatus(s)).toBe('BLOCKED_OUTPUT_FULL');expect(s.inventory[0]).toEqual(stack('ore',10));});
  it('dries hides and meat by itself, in the same result for one long and many short steps',()=>{
    const make=()=>{const s=createStation('d','dryingRack',pos);s.inventory[0]=stack('hide',4);s.inventory[1]=stack('animalFat',2);s.inventory[2]=stack('rawMeat',4);return s;},long=make(),short=make();
    tickStation(long,330);for(let i=0;i<3300;i++)tickStation(short,.1);for(const s of [long,short]){expect(s.inventory[4]).toEqual(stack('leather',4));expect(s.inventory[5]?.itemId).toBe('driedMeat');}tickStation(short,1);expect(short.inventory).toEqual(long.inventory);
    expect(accepts(long,0,stack('wood',1))).toBe(false);expect(accepts(long,4,stack('hide',1))).toBe(false);
  });
  it('runs a generator ten minutes on one can of petrol',()=>{const s=createStation('g','generator',pos);s.inventory[0]=stack('fuel',1);s.active=true;tickStation(s,599);expect(stationStatus(s)).toBe('ON');expect(validateStations([s])).toBe(true);tickStation(s,2);expect(stationStatus(s)).toBe('BLOCKED_NO_FUEL');});
});
describe('new tools, food and remedies',()=>{
  const sim=()=>{const g=new GameSimulation(4,pos);g.state.activeSlot=2;return g;},node=(kind:'tree'|'metal')=>({id:`n-${kind}`,kind,position:pos,capacity:1000,remaining:1000,rotation:0,scale:1});
  it('forged tools gather clearly more than stone ones',()=>{for(const [stone,steel,kind] of [['hatchet','steelHatchet','tree'],['pickaxe','steelPickaxe','metal']] as const){const amount=(item:ItemId)=>{const g=sim();g.state.inventory[2]=stack(item,1);return g.gather(node(kind)).amount;};expect(amount(steel)).toBeGreaterThan(amount(stone)*1.45);}});
  it('salve heals slowly and ends; tea keeps warm for a while; both survive a save',()=>{const g=sim();g.state.player.stats.health=40;g.state.inventory[2]=stack('herbalSalve',2);expect(g.consume(2)).toBe(true);expect(g.consume(2)).toBe(false);expect(g.state.player.stats.health).toBe(40);g.state.player.stats.thirst=50;g.state.inventory[3]=stack('herbTea',1);expect(g.consume(3)).toBe(true);expect(g.state.player.warmth).toBeGreaterThan(200);expect(validateGameState(structuredClone(g.state))).toBe(true);const before=g.state.player.stats.health;for(let i=0;i<31;i++)g.tick(1,false);expect(g.state.player.stats.health).toBeGreaterThan(before+35);expect(g.state.player.salve).toBeUndefined();});
  it('a jug holds four drinks and never breaks',()=>{const g=sim();g.state.inventory[2]=stack('waterJug',1);for(let i=0;i<4;i++){g.state.player.stats.thirst=20;expect(g.consume(2)).toBe(true);}g.state.player.stats.thirst=20;expect(g.consume(2)).toBe(false);expect(g.state.inventory[2]).toEqual({itemId:'waterJug',count:1,condition:1});let water=3;expect(g.fillJug(2,()=>water-->0)).toBe(3);expect(validateGameState(structuredClone(g.state))).toBe(true);expect(g.fillJug(2,()=>true)).toBe(1);expect(g.fillJug(2,()=>true)).toBe(0);});
  it('a filter renews only a worn hood',()=>{const g=sim();g.state.inventory[2]=stack('airFilter',2);expect(g.consume(2)).toBe(false);g.state.player.equipment={head:'protectiveHood'};g.state.player.equipmentCondition={head:10};expect(g.consume(2)).toBe(true);expect(g.state.player.equipmentCondition.head).toBe(95);expect(g.consume(2)).toBe(false);expect(g.state.inventory[2]!.count).toBe(1);});
  it('finds every part that cannot be made in some container',()=>{const found=new Set(Object.values(CONTAINERS).flatMap(rule=>rule.loot.map(entry=>entry.item)));for(const item of ['spring','glassPane','tarp','fuel','cannedFish','cannedFruit'] as const)expect(found.has(item),item).toBe(true);});
});
