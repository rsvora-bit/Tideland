import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {createStation} from '../../../src/survival/stations';
import {payUpkeep,UPKEEP,upkeepCost} from '../../../src/survival/upkeep';
import {SURVIVAL} from '../../../src/config/gameplay';
import {validateGameState} from '../../../src/save/storage';
import type {Structure,StructureGrade} from '../../../src/core/types';

const DAY=SURVIVAL.DAY_LENGTH_SECONDS,health={wood:250,stone:600,metal:1000,armored:2000};
const piece=(id:string,grade:StructureGrade,x=0):Structure=>({id,pieceType:'foundation',position:{x,y:5,z:0},rotation:0,health:health[grade],maxHealth:health[grade],currentHealth:health[grade],grade}) as Structure;
function base(stock:[string,number][]=[]){
  const sim=new GameSimulation(7,{x:0,y:5,z:0}),state=sim.state,core=createStation('core','homesteadCore',{x:2,y:5,z:0},0),chest=createStation('chest','storage',{x:4,y:5,z:0},0);
  stock.forEach(([itemId,count],i)=>{chest.inventory[i]={itemId:itemId as never,count};});state.progression!.stations=[core,chest];state.structures=[piece('a','wood'),piece('b','stone')];return {sim,state,chest};
}
const live=(sim:GameSimulation,seconds:number)=>{for(let left=seconds;left>0;left-=5){sim.state.player.stats.hunger=sim.state.player.stats.thirst=100;sim.tick(Math.min(5,left),false);}};

describe('optional upkeep',()=>{
  it('is off by default and then never touches chests, pieces or the save',()=>{
    const {sim,state,chest}=base([['wood',100]]),before=JSON.stringify([chest.inventory,state.structures]);live(sim,DAY*3);
    expect(JSON.stringify([chest.inventory,state.structures])).toBe(before);expect(state.progression!.upkeepAt).toBeUndefined();
  });
  it('takes a tenth of a full repair each day from the chests of the claim',()=>{
    const {sim,state,chest}=base([['wood',100],['stone',100]]),cost=upkeepCost(state.structures);expect(cost).toEqual({wood:6,stone:16});sim.upkeep=true;live(sim,DAY*2+20);
    expect(chest.inventory[0]!.count).toBe(100-2*6);expect(chest.inventory[1]!.count).toBe(100-2*16);expect(state.structures.every(s=>s.currentHealth===s.maxHealth)).toBe(true);
  });
  it('wears only what was not paid for, and never the last fifth',()=>{
    const {state,chest}=base([['wood',1000]]);const day=payUpkeep(state);expect(day).toEqual({paid:{wood:6},short:{stone:16},worn:1});expect(state.structures[0]!.currentHealth).toBe(250);expect(state.structures[1]!.currentHealth).toBeCloseTo(600*(1-UPKEEP.WEAR));
    for(let i=0;i<40;i++)payUpkeep(state);expect(state.structures[1]!.currentHealth).toBeCloseTo(600*UPKEEP.FLOOR);expect(state.structures).toHaveLength(2);expect(chest.inventory[0]!.count).toBe(1000-41*6);
  });
  it('a piece outside every claim wears, a chest outside gives nothing',()=>{
    const {state}=base();state.structures=[piece('far','wood',400)];state.progression!.stations[1]!.position.x=400;state.progression!.stations[1]!.inventory[0]={itemId:'wood',count:500};
    expect(payUpkeep(state)).toEqual({paid:{},short:{},worn:1});expect(state.progression!.stations[1]!.inventory[0]!.count).toBe(500);
  });
  it('owes nothing for the time before it was turned on or while it was off',()=>{
    const {sim,state}=base();live(sim,DAY*2);sim.upkeep=true;live(sim,DAY*.5);expect(state.structures[0]!.currentHealth).toBe(250);sim.upkeep=false;live(sim,DAY*2);sim.upkeep=true;live(sim,DAY*.5);expect(state.structures[0]!.currentHealth).toBe(250);
  });
  it('a save with upkeep still loads',()=>{const {sim,state}=base();state.structures=[];sim.upkeep=true;live(sim,30);expect(state.progression!.upkeepAt).toBeGreaterThanOrEqual(0);expect(validateGameState(JSON.parse(JSON.stringify(state)))).toBe(true);});
});
