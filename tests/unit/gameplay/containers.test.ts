import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {ensureProgression} from '../../../src/survival/progression';
import {createStation} from '../../../src/survival/stations';
import {CONTAINERS,CONTAINER_BASE,CONTAINER_NEAR,blowForce,containerLoot,containerPresent,emptyContainer,insideBase,planContainers,renewContainers,type ContainerGround,type ContainerSpot} from '../../../src/survival/containers';
import {containerSpots} from '../../../src/app/ContainerField';
import {validateGameState} from '../../../src/save/storage';
import type {ContainerKind} from '../../../src/rendering/lootContainers';

const KINDS=Object.keys(CONTAINERS) as ContainerKind[],pos={x:0,y:2,z:0};
const spot=(over:Partial<ContainerSpot>={}):ContainerSpot=>({id:'road-0-1-0',kind:'barrelBlue',x:300,y:2,z:0,yaw:0,...over});
const away={x:0,z:0,fx:-1,fz:0};
const ground=(over:Partial<ContainerGround>={}):ContainerGround=>({seed:731942,heightAt:()=>3,free:()=>true,sites:[{id:'poi-5',kind:5,x:120,z:40},{id:'outpost-8',kind:8,x:-90,z:60}],trails:[Array.from({length:120},(_,i)=>({x:i*4-240,z:0}))],...over});
describe('loot containers',()=>{
  it('stand at the same places in every session and never inside each other',()=>{
    const a=planContainers(ground()),b=planContainers(ground());expect(a).toEqual(b);expect(a.length).toBeGreaterThan(10);expect(new Set(a.map(s=>s.id)).size).toBe(a.length);
    for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)expect(Math.hypot(a[i]!.x-a[j]!.x,a[i]!.z-a[j]!.z)).toBeGreaterThan(.9);
    expect(a.some(s=>s.id.startsWith('poi-5')&&s.kind==='foodCrate')).toBe(true);expect(new Set(a.map(s=>s.kind)).size).toBe(KINDS.length);
    expect(planContainers(ground({free:()=>false}))).toEqual([]);
  });
  it('hold loot that a save cannot reroll and that changes when they come back',()=>{
    for(const kind of KINDS){for(let i=0;i<200;i++){const loot=containerLoot(7,`c${i}`,kind,0);expect(loot).toEqual(containerLoot(7,`c${i}`,kind,0));expect(loot.length).toBeGreaterThanOrEqual(CONTAINERS[kind].least);
      for(const stack of loot){const rule=CONTAINERS[kind].loot.find(entry=>entry.item===stack.itemId)!;expect(stack.count).toBeGreaterThanOrEqual(rule.min);expect(stack.count).toBeLessThanOrEqual(rule.max);}}
      expect(Array.from({length:12},(_,n)=>JSON.stringify(containerLoot(7,'c',kind,n))).filter((v,i,all)=>all.indexOf(v)===i).length).toBeGreaterThan(3);}
  });
  it('gives its contents once, also after saving and loading',()=>{
    const game=new GameSimulation(5,pos);game.state.elapsed=50;expect(emptyContainer(game.state,5,spot())).not.toBeNull();expect(emptyContainer(game.state,5,spot())).toBeNull();
    const saved=JSON.parse(JSON.stringify(game.state));expect(validateGameState(saved)).toBe(true);expect(containerPresent(saved,spot().id)).toBe(false);expect(emptyContainer(saved,5,spot())).toBeNull();
    for(const bad of [[],{a:{cycle:-1}},{a:{cycle:0,emptied:51}},{a:{cycle:.5}},{a:null}])expect(validateGameState({...saved,progression:{...saved.progression,containers:bad}})).toBe(false);
  });
  it('comes back only after its time, out of reach, out of sight and outside a base',()=>{
    const game=new GameSimulation(5,pos),state=game.state,s=spot();emptyContainer(state,5,s);state.elapsed=CONTAINERS.barrelBlue.renew-1;expect(renewContainers(state,[s],away)).toEqual([]);
    state.elapsed+=2;expect(renewContainers(state,[s],{x:s.x-CONTAINER_NEAR+1,z:0,fx:-1,fz:0})).toEqual([]);expect(renewContainers(state,[s],{x:s.x-120,z:0,fx:1,fz:0})).toEqual([]);
    const box=createStation('station-900','storage',{x:s.x+CONTAINER_BASE-2,y:2,z:0});ensureProgression(state).stations.push(box);expect(insideBase(state,s)).toBe(true);expect(renewContainers(state,[s],away)).toEqual([]);
    state.progression!.stations=state.progression!.stations.filter(x=>x!==box);expect(renewContainers(state,[s],away)).toEqual([s.id]);expect(containerPresent(state,s.id)).toBe(true);expect(state.progression!.containers![s.id]).toEqual({cycle:1});
  });
  it('breaks faster with a better tool',()=>{expect(blowForce('quarryMaul')).toBeGreaterThan(blowForce('hatchet'));expect(blowForce('hatchet')).toBeGreaterThan(blowForce('rock'));expect(blowForce('rock')).toBeGreaterThan(blowForce(null));});
});
describe('container places in a world',()=>{
  it('leaves worlds from before revision 9 as they were',()=>{expect(containerSpots({worldRevision:8} as never,1)).toEqual([]);});
});
