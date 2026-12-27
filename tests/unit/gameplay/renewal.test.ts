import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {createWildlifePopulation,type WildlifeSpawnContext} from '../../../src/combat/wildlife';
import {RENEWAL,updateRenewal} from '../../../src/survival/renewal';
import {ensureProgression} from '../../../src/survival/progression';
import {deathCauseText} from '../../../src/survival/deathCause';
import {containerPresent,emptyContainer,renewContainers} from '../../../src/survival/containers';
import {validateGameState} from '../../../src/save/storage';
import type {ResourceNode} from '../../../src/core/types';

const spawn={x:0,y:4,z:0},far={x:5000,y:4,z:5000};
const world=(nodeChanges:Record<string,number>,keepDefeated=true):WildlifeSpawnContext=>({seed:731942,generation:5,spawn,halfSize:640,heightAt:()=>8,biomeAt:()=>'FOREST',temperatureAt:()=>.6,moistureAt:()=>.5,slopeAt:()=>.1,scavengerSites:[{x:200,y:8,z:0},{x:-200,y:8,z:0},{x:0,y:8,z:220},{x:0,y:8,z:-220}],nodeChanges,keepDefeated,fauna:'varied'});
const plant=(id:string,kind:ResourceNode['kind'],x=0):ResourceNode=>({id,kind,position:{x,y:4,z:0},scale:1,rotation:0,capacity:30,remaining:0});

describe('cause of death',()=>{it('names the killer or the reason in both languages and stays silent when it is not known',()=>{
  const actors=createWildlifePopulation(world({})),wolf=actors.find(actor=>actor.species==='islandWolf')!;expect(deathCauseText(wolf.id,actors,'en')).toBe('Killed by a wolf');expect(deathCauseText(wolf.id,actors,'cs')).toBe('Zabil tě vlk');
  for(const cause of ['hunger','thirst','drowning','fall','cold exposure','toxic relay contamination'])for(const language of ['en','cs'] as const)expect(deathCauseText(cause,[],language),cause).not.toBe('');
  for(const cause of [undefined,'survival','environment','constructor'])expect(deathCauseText(cause,actors,'en')).toBe('');
});});

describe('renewal of the island',()=>{
  it('grows picked plants back after their time and only out of sight; ores and trees take longer',()=>{
    const {state}=new GameSimulation(1,spawn),nodes=[plant('a','fiber'),plant('b','berries'),plant('c','wood'),plant('d','stone'),plant('e','tree')];for(const node of nodes)state.nodeChanges[node.id]=0;
    expect(updateRenewal(state,nodes,[],far).plants).toEqual([]);state.elapsed+=RENEWAL.PLANT_SECONDS-1;expect(updateRenewal(state,nodes,[],far).plants).toEqual([]);
    state.elapsed+=1;expect(updateRenewal(state,nodes,[],spawn).plants).toEqual([]);
    expect(updateRenewal(state,nodes,[],far).plants.map(node=>node.id)).toEqual(['a','b','c']);expect(nodes[0]!.remaining).toBe(30);expect(state.nodeChanges).toEqual({d:0,e:0});expect(Object.keys(ensureProgression(state).taken!)).toEqual(['d','e']);
  });
  it('lets nothing grow through a floor, and lets it grow again once the house is gone',()=>{
    const {state}=new GameSimulation(1,spawn),nodes=[plant('p','pebbles'),plant('s','sticks',30)];for(const node of nodes)state.nodeChanges[node.id]=0;updateRenewal(state,nodes,[],far);
    state.structures.push({id:'floor',pieceType:'foundation',position:{x:1,y:4,z:0},rotation:0,health:100,createdAt:0});state.elapsed+=RENEWAL.PLANT_SECONDS;expect(updateRenewal(state,nodes,[],far).plants.map(n=>n.id)).toEqual(['s']);
    state.structures.length=0;expect(updateRenewal(state,nodes,[],far).plants.map(n=>n.id)).toEqual(['p']);
  });
  it('stays in balance over a hundred days of play with a load every day',()=>{
    let {state}=new GameSimulation(1,spawn);const kinds=['berries','sticks','pebbles','orebits','mint','stone'] as const,nodes=Array.from({length:60},(_,i)=>({...plant(`${kinds[i%6]}-${i}`,kinds[i%6]!,i*3),remaining:30})),spots=Array.from({length:12},(_,i)=>({id:`barrel-${i}`,kind:'barrelBlue' as const,x:i*20,y:4,z:40,yaw:0}));let picked=0,opened=0,sizes=0;
    for(let step=0;step<1000;step++){
      state.elapsed+=180;for(const node of nodes)if(node.remaining>0){node.remaining=0;state.nodeChanges[node.id]=0;picked++;}
      for(const spot of spots)if(containerPresent(state,spot.id)&&emptyContainer(state,1,spot))opened++;
      updateRenewal(state,nodes,[],far);renewContainers(state,spots,{x:far.x,z:far.z,fx:1,fz:0});
      if(step%10===9){expect(validateGameState(state)).toBe(true);state=JSON.parse(JSON.stringify(state)) as typeof state;for(const node of nodes)node.remaining=state.nodeChanges[node.id]===0?0:30;sizes=Math.max(sizes,Object.keys(state.nodeChanges).length+Object.keys(ensureProgression(state).taken??{}).length);}
    }
    // Every thing comes back at most once per wait, and the save never holds more than one entry of each.
    const seconds=180*1000;expect(picked).toBeLessThanOrEqual(50*(1+seconds/RENEWAL.PLANT_SECONDS)+10*(1+seconds/RENEWAL.ORE_SECONDS));expect(picked).toBeGreaterThan(60*20);expect(opened).toBeGreaterThan(12);expect(sizes).toBeLessThanOrEqual(nodes.length*2);
  });
  it('keeps the wait in the save, so loading neither shortens nor restarts it',()=>{
    const {state}=new GameSimulation(1,spawn),nodes=[plant('a','fiber')];state.nodeChanges.a=0;updateRenewal(state,nodes,[],far);state.elapsed+=RENEWAL.PLANT_SECONDS/2;
    expect(validateGameState(state)).toBe(true);const loaded=JSON.parse(JSON.stringify(state)) as typeof state;expect(updateRenewal(loaded,nodes,[],far).plants).toEqual([]);loaded.elapsed+=RENEWAL.PLANT_SECONDS/2;expect(updateRenewal(loaded,nodes,[],far).plants).toHaveLength(1);
    state.progression!.taken={a:state.elapsed+1};expect(validateGameState(state)).toBe(false);
  });
  it('brings defeated animals home, keeps them down across a load and leaves everyone else in place',()=>{
    const {state}=new GameSimulation(1,spawn),fresh=createWildlifePopulation(world({})),wolf=fresh.find(actor=>actor.species==='islandWolf')!,scavenger=fresh.find(actor=>actor.archetype==='scavenger')!,guard=fresh.find(actor=>actor.archetype==='guard')!;
    for(const actor of [wolf,scavenger,guard])state.nodeChanges[actor.id]=0;
    const loaded=createWildlifePopulation(world(state.nodeChanges));expect(loaded.map(actor=>[actor.id,actor.home])).toEqual(fresh.map(actor=>[actor.id,actor.home]));
    expect(loaded.filter(actor=>actor.state==='dead').map(actor=>actor.id).sort()).toEqual([wolf.id,scavenger.id,guard.id].sort());
    expect(updateRenewal(state,[],loaded,far).actors).toEqual([]);state.elapsed+=RENEWAL.ANIMAL_SECONDS;expect(updateRenewal(state,[],loaded,wolf.home).actors).toEqual([]);
    expect(updateRenewal(state,[],loaded,far).actors.map(actor=>actor.id)).toEqual([wolf.id]);state.elapsed+=RENEWAL.SCAVENGER_SECONDS;const back=updateRenewal(state,[],loaded,far).actors;
    expect(back.map(actor=>actor.id)).toEqual([scavenger.id]);expect(back[0]).toMatchObject({state:'wander',health:back[0]!.maxHealth,angered:false});expect(state.nodeChanges).toEqual({[guard.id]:0});
  });
  it('leaves the list as it was for callers that do not keep the defeated',()=>{const all=createWildlifePopulation(world({}));expect(createWildlifePopulation(world({[all.at(-1)!.id]:0},false))).toHaveLength(all.length-1);});
});
