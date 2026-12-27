import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {ensureProgression} from '../../../src/survival/progression';
import {createStation} from '../../../src/survival/stations';
import {CRATE_START,LOOT_EDITION,SUNKEN,CONTAINERS,CONTAINER_BASE,CONTAINER_NEAR,blowDamage,containerHealth,containerLoot,containerPresent,emptyContainer,insideBase,planContainers,renewContainers,strikeContainer,validContainerMemories,type ContainerGround,type ContainerSpot} from '../../../src/survival/containers';
import {containerSpots} from '../../../src/app/ContainerField';
import {validateGameState} from '../../../src/save/storage';
import type {ContainerKind} from '../../../src/rendering/lootContainers';

const KINDS=Object.keys(CONTAINERS) as ContainerKind[],pos={x:0,y:2,z:0};
const spot=(over:Partial<ContainerSpot>={}):ContainerSpot=>({id:'road-0-1-0',kind:'barrelBlue',x:300,y:2,z:0,yaw:0,...over});
/** The kinds of v0.19: islands made before v0.20 hold only these. */
const FIRST:ContainerKind[]=['barrelBlue','barrelYellow','scrapPile','foodCrate','foodBag'];
const away={x:0,z:0,fx:-1,fz:0};
const ground=(over:Partial<ContainerGround>={}):ContainerGround=>({seed:731942,heightAt:()=>3,free:()=>true,sites:[{id:'poi-5',kind:5,x:120,z:40},{id:'outpost-8',kind:8,x:-90,z:60}],trails:[Array.from({length:120},(_,i)=>({x:i*4-240,z:0}))],...over});
describe('loot containers',()=>{
  it('stand at the same places in every session and never inside each other',()=>{
    const a=planContainers(ground()),b=planContainers(ground());expect(a).toEqual(b);expect(a.length).toBeGreaterThan(10);expect(new Set(a.map(s=>s.id)).size).toBe(a.length);
    for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)expect(Math.hypot(a[i]!.x-a[j]!.x,a[i]!.z-a[j]!.z)).toBeGreaterThan(.9);
    expect(a.some(s=>s.id.startsWith('poi-5')&&s.kind==='foodCrate')).toBe(true);expect([...new Set(a.map(s=>s.kind))].sort()).toEqual([...FIRST].sort());
    expect(planContainers(ground({free:()=>false}))).toEqual([]);
  });
  it('adds the kinds of v0.20 to new islands only and leaves every older container where it stood',()=>{
    const sites=Array.from({length:15},(_,kind)=>({id:`poi-${kind}`,kind,x:-560+kind%5*280,z:-280+Math.floor(kind/5)*280})),heightAt=(x:number,z:number)=>Math.hypot(x,z)<640?3:Math.max(-12,3-(Math.hypot(x,z)-640)*.25),base=ground({sites,heightAt,free:(x,z)=>heightAt(x,z)>=.9});
    const before=planContainers(base),after=planContainers({...base,more:{half:832,start:{x:-560,z:0},seaFree:()=>true}});
    expect(after.slice(0,before.length)).toEqual(before);const added=after.slice(before.length);expect([...new Set(added.map(s=>s.kind))].sort()).toEqual(KINDS.filter(kind=>!FIRST.includes(kind)).sort());expect(new Set(after.map(s=>s.id)).size).toBe(after.length);
    for(const spot of added){if(spot.kind==='supplyCrate')expect(Math.hypot(spot.x+560,spot.z)).toBeGreaterThan(CRATE_START-40);if(spot.kind==='sunkenChest'){expect(heightAt(spot.x,spot.z)).toBeLessThanOrEqual(SUNKEN.SHALLOW);expect(heightAt(spot.x,spot.z)).toBeGreaterThanOrEqual(SUNKEN.DEEP);}else expect(heightAt(spot.x,spot.z)).toBeGreaterThan(.9);}
    const game=new GameSimulation(5,pos);expect(game.state.progression!.lootEdition).toBe(LOOT_EDITION);const old=JSON.parse(JSON.stringify(game.state));delete old.progression.lootEdition;expect(validateGameState(old)).toBe(true);expect(new GameSimulation(5,pos,old).state.progression!.lootEdition).toBeUndefined();old.progression.lootEdition=3;expect(validateGameState(old)).toBe(false);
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
  it('takes more from a better tool',()=>{expect(blowDamage('quarryMaul')).toBeGreaterThan(blowDamage('hatchet'));expect(blowDamage('hatchet')).toBeGreaterThan(blowDamage('rock'));expect(blowDamage('rock')).toBeGreaterThan(blowDamage(null));});
  it('has its own hit points for every kind and loses what the blow is worth',()=>{
    expect(CONTAINERS.barrelYellow.hp).toBe(35);expect(CONTAINERS.barrelBlue.hp).toBe(50);const {state}=new GameSimulation(5,pos),blue=spot(),yellow={...spot(),id:'yellow',kind:'barrelYellow' as const};
    expect(containerHealth(state,blue)).toBe(50);expect(strikeContainer(state,5,blue,'rock')).toEqual({left:42,loot:null});expect(strikeContainer(state,5,yellow,'rock')).toEqual({left:27,loot:null});expect([containerHealth(state,blue),containerHealth(state,yellow)]).toEqual([42,27]);
  });
  it('keeps the damage in the save and forgets it once a new one stands there',()=>{
    const {state}=new GameSimulation(5,pos),s=spot();strikeContainer(state,5,s,'hatchet');const loaded=JSON.parse(JSON.stringify(state)) as typeof state;expect(validContainerMemories(loaded.progression!.containers,loaded.elapsed)).toBe(true);expect(containerHealth(loaded,s)).toBe(36);
    while(!strikeContainer(loaded,5,s,'hatchet')!.loot);expect(containerHealth(loaded,s)).toBe(0);loaded.elapsed+=CONTAINERS.barrelBlue.renew+1;expect(renewContainers(loaded,[s],away)).toEqual([s.id]);expect(containerHealth(loaded,s)).toBe(50);
    for(const damage of [0,-3,NaN,Infinity,'5'])expect(validContainerMemories({x:{cycle:0,damage}},10)).toBe(false);expect(validContainerMemories({x:{cycle:0}},10)).toBe(true);
  });
  it('gives its contents once, however many blows arrive together',()=>{
    const {state}=new GameSimulation(5,pos),s=spot(),loot=Array.from({length:12},()=>strikeContainer(state,5,s,'quarryMaul')).filter(blow=>blow?.loot);expect(loot).toHaveLength(1);expect(strikeContainer(state,5,s,'quarryMaul')).toBeNull();
  });
  it('is not broken by blows when it is opened by hand',()=>{const {state}=new GameSimulation(5,pos);expect(strikeContainer(state,5,{...spot(),kind:'foodCrate'},'quarryMaul')).toBeNull();});
});
describe('container places in a world',()=>{
  it('leaves worlds from before revision 9 as they were',()=>{expect(containerSpots({worldRevision:8} as never,1)).toEqual([]);});
});
