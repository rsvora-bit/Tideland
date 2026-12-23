import {beforeAll,describe,expect,it} from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {isThrowable,THROW_ARM_SECONDS,THROW_FULL_SECONDS,THROWABLE,throwStrength,throwVelocity,washAshore} from '../../../src/combat/throwing';
import {WorldItemPhysics,type ItemLanding} from '../../../src/app/combat/WorldItemPhysics';
import {PhysicsWorld} from '../../../src/physics/PhysicsWorld';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import type {WorldItems} from '../../../src/entities/WorldItems';
import {SAVE} from '../../../src/config/gameplay';

const items={yaw:()=>0,place:()=>undefined} as unknown as WorldItems;
function ground(size=60):THREE.BufferGeometry{const g=new THREE.PlaneGeometry(size,size,20,20);g.rotateX(-Math.PI/2);return g;}
function world(boxes:ConstructorParameters<typeof PhysicsWorld>[1]=[]){const physics=new PhysicsWorld(ground(),boxes,{x:20,y:0,z:20}),landings:ItemLanding[]=[],bodies=new WorldItemPhysics(physics,items,()=>0,landing=>landings.push(landing),()=>undefined),sim=new GameSimulation(1,{x:0,y:0,z:0});
  const run=(seconds:number)=>{for(let i=0;i<seconds*60;i++){physics.move({x:0,y:0,z:0});bodies.update(1/60);}};return{physics,bodies,sim,landings,run};}
beforeAll(()=>RAPIER.init());

describe('throw strength',()=>{
  it('ignores a tap, grows with the hold and stops at the maximum',()=>{
    expect(throwStrength(.05)).toBeNull();expect(throwStrength(Number.NaN)).toBeNull();expect(throwStrength(THROW_ARM_SECONDS)).toBe(0);expect(throwStrength(.5)!).toBeGreaterThan(.3);expect(throwStrength(THROW_FULL_SECONDS)).toBe(1);expect(throwStrength(30)).toBe(1);
    const speed=(s:number)=>Math.hypot(...Object.values(throwVelocity({x:1,y:0,z:0},s,THROWABLE.rock!)));expect(speed(1)).toBeGreaterThan(speed(0)*2.5);expect(speed(9)).toBeCloseTo(speed(1));
  });
  it('leaves tools with their own right button alone',()=>{for(const id of ['torch','hammer','plan','bow','spear','hatchet','pickaxe','salvageRevolver','campfire','storage'] as const)expect(isThrowable(id)).toBe(false);expect(isThrowable('rock')).toBe(true);expect(isThrowable(null)).toBe(false);});
});

describe('items in the world',()=>{
  it('takes one piece, flies, lands on the ground and rests without a body',()=>{
    const {sim,bodies,physics,landings,run}=world();sim.addItem('stone',5);const slot=sim.state.inventory.findIndex(s=>s?.itemId==='stone'),before=sim.count('stone'),drop=sim.throwItem(slot,{x:0,y:1.5,z:0})!;
    expect(sim.count('stone')).toBe(before-1);expect(drop.stack.count).toBe(1);bodies.throw(drop,{x:9,y:2,z:0});run(.2);expect(bodies.count).toBe(1);expect(drop.position.x).toBeGreaterThan(1);run(8);
    expect(bodies.count).toBe(0);expect(physics.itemCount).toBe(0);expect(drop.position.x).toBeGreaterThan(4);expect(Math.abs(drop.position.y)).toBeLessThan(.06);expect(landings.length).toBeGreaterThan(0);expect(landings[0]!.material).toBe('stone');
    expect(sim.pickup(drop.id)).toBe(true);expect(sim.count('stone')).toBe(before);expect(sim.state.drops).toHaveLength(0);bodies.sync(sim.state.drops);expect(bodies.count).toBe(0);
  });
  it('stops at a wall and lies in front of it',()=>{
    const {sim,bodies,run}=world([{position:{x:4,y:1.5,z:0},halfExtents:{x:.1,y:1.5,z:3}}]);sim.addItem('stone',1);const drop=sim.throwItem(sim.state.inventory.findIndex(s=>s?.itemId==='stone'),{x:0,y:1.5,z:0})!;bodies.throw(drop,{x:19,y:0,z:0});run(8);expect(drop.position.x).toBeLessThan(3.95);expect(bodies.count).toBe(0);
  });
  it('lets an ordinary drop fall and never moves the player',()=>{
    const {sim,bodies,physics,run}=world();sim.addItem('wood',30);const drop=sim.dropItem(sim.state.inventory.findIndex(s=>s?.itemId==='wood'),{x:20,y:2.4,z:20})!;const player=physics.position();bodies.sync(sim.state.drops);run(5);expect(drop.position.y).toBeLessThan(.12);expect(drop.stack.count).toBe(30);const after=physics.position();expect(Math.hypot(after.x-player.x,after.z-player.z)).toBeLessThan(.02);
  });
  it('refuses a throw when the ground is full and keeps the item',()=>{
    const {sim}=world();sim.addItem('stone',2);const slot=sim.state.inventory.findIndex(s=>s?.itemId==='stone');for(let i=0;i<SAVE.MAX_DROPS;i++)sim.state.drops.push({id:`d${i}`,stack:{itemId:'wood',count:1},position:{x:0,y:0,z:0}});const before=sim.count('stone');expect(sim.throwItem(slot,{x:0,y:1,z:0})).toBeNull();expect(sim.count('stone')).toBe(before);
  });
  it('leaves what does not fit on the ground when the inventory is full',()=>{
    const {sim}=world();sim.state.inventory.fill(null);for(let i=0;i<sim.state.inventory.length;i++)sim.state.inventory[i]={itemId:'rock',count:1};sim.state.drops.push({id:'d',stack:{itemId:'stone',count:3},position:{x:0,y:0,z:0}});sim.pickup('d');expect(sim.count('stone')+(sim.state.drops[0]?.stack.count??0)).toBe(3);expect(sim.state.drops).toHaveLength(1);
  });
  it('washes things out of the sea onto the nearest beach',()=>{const shore=washAshore({x:0,y:-3,z:0},x=>x>10?(x-10)*.1:-2)!;expect(shore.x).toBeGreaterThan(11);expect(shore.y).toBeGreaterThan(.1);expect(washAshore({x:0,y:0,z:0},()=>-5)).toBeNull();});
});
