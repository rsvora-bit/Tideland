import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {ensureProgression} from '../../../src/survival/progression';
import {validateGameState} from '../../../src/save/storage';
import {breatheTank,fillTank,FINS,tankAir,tankCapacity,TANK,tankWarning} from '../../../src/survival/diving';
import {Swimming} from '../../../src/player/swimming';

const diver=()=>{const sim=new GameSimulation(42,{x:0,y:2,z:0});sim.state.inventory.fill(null);sim.state.inventory[0]={itemId:'divingTank',count:1};sim.equip(0);return sim;};
describe('diving gear',()=>{
  it('breathes from the tank until it is empty and leaves the last breath to the lungs',()=>{
    const {state}=diver();expect(tankAir(state)).toBe(tankCapacity());
    expect(breatheTank(state,100,false)).toBe(true);expect(tankAir(state)).toBeCloseTo(380);
    breatheTank(state,100,true);expect(tankAir(state)).toBeCloseTo(380-100*TANK.SPRINT);
    expect(breatheTank(state,1e4,false)).toBe(true);expect(tankAir(state)).toBe(0);
    expect(breatheTank(state,1,false)).toBe(false);expect(state.player.equipment?.back).toBe('divingTank');
  });
  it('warns once at every limit',()=>{expect(tankWarning(120.5,119.9)).toBe('low');expect(tankWarning(119,118)).toBeNull();expect(tankWarning(40.2,39.8)).toBe('critical');expect(tankWarning(.1,0)).toBe('empty');expect(tankWarning(0,0)).toBeNull();});
  it('keeps the air when the tank moves between the back and the pack, and saves an empty one',()=>{
    const sim=diver(),{state}=sim;breatheTank(state,200,false);expect(validateGameState(state)).toBe(true);
    expect(sim.takeOff('back')).toBe(true);const at=state.inventory.findIndex(s=>s?.itemId==='divingTank');expect(at).toBeGreaterThanOrEqual(6);expect(state.inventory[at]!.condition).toBeCloseTo(281);
    sim.equip(at);expect(tankAir(state)).toBeCloseTo(280);breatheTank(state,1e4,false);expect(validateGameState(state)).toBe(true);sim.takeOff('back');expect(validateGameState(state)).toBe(true);
  });
  it('swaps an empty tank for a full one',()=>{const sim=diver(),{state}=sim;breatheTank(state,1e4,false);state.inventory[3]={itemId:'divingTank',count:1};sim.equip(3);expect(tankAir(state)).toBe(tankCapacity());expect(state.inventory[3]).toEqual({itemId:'divingTank',count:1,condition:1});});
  it('stays on the back when the pack is full',()=>{const sim=diver(),{state}=sim;for(let i=0;i<state.inventory.length;i++)state.inventory[i]={itemId:'rock',count:1};expect(sim.takeOff('back')).toBe(false);expect(state.player.equipment?.back).toBe('divingTank');});
  it('is filled at a bench for fuel, in a laboratory for nothing, and nowhere else',()=>{
    const {state}=diver();expect(fillTank(state,'bench')).toBe('full');breatheTank(state,300,false);expect(fillTank(state,'bench')).toBe('workbench');
    ensureProgression(state).stations.push({id:'b',kind:'repairBench',position:{...state.player.position},rotation:0} as never);expect(fillTank(state,'bench')).toBe('resources');
    state.inventory[1]={itemId:'fuel',count:1};expect(fillTank(state,'bench')).toBe('ok');expect(state.inventory[1]).toBeNull();expect(tankAir(state)).toBe(tankCapacity());
    breatheTank(state,300,false);expect(fillTank(state,'lab')).toBe('ok');expect(tankAir(state)).toBe(tankCapacity());
  });
  it('is not worn out by blows',()=>{const sim=diver();breatheTank(sim.state,1e4,false);for(let i=0;i<5;i++)sim.takeDamage({amount:5,type:'melee'} as never);expect(sim.state.player.equipment?.back).toBe('divingTank');});
  it('lets fins push the swimmer',()=>{const i={depth:4,grounded:false,forward:1,moving:true,pitch:0,up:false,down:false,sprint:false,stamina:80,stuck:false};expect(new Swimming().step(.02,0,{...i,push:FINS.SWIM}).speed).toBeCloseTo(new Swimming().step(.02,0,i).speed*FINS.SWIM);});
});
