import * as THREE from 'three';
import {describe,expect,it,vi} from 'vitest';
import {createWildlifePopulation,WildlifeSystem,type WildlifeSpawnContext} from '../../../src/combat/wildlife';
import {rockTest} from '../../../src/world/rockTest';

const base:WildlifeSpawnContext={seed:731942,generation:5,spawn:{x:0,y:3,z:0},halfSize:800,heightAt:()=>12,biomeAt:x=>x>0?'TEMPERATE FOREST':'TEMPERATE GRASSLAND',fauna:'varied-with-bears'};
const rock=(x:number,z:number,half=3,rotation=0)=>({position:{x,y:12,z},halfExtents:{x:half,y:2,z:half},rotation});
describe('animals and rocks',()=>{
  it('finds rocks with their turn and margin, and leaves out ores and trees',()=>{
    const test=rockTest([rock(100,50,2,Math.PI/4),{...rock(0,0),nodeId:'stone-1'}]);
    expect(test(100,52.6,0)).toBe(true);expect(test(101.9,51.9,0)).toBe(false);expect(test(101.9,51.9,1)).toBe(true);expect(test(0,0,0)).toBe(false);
  });
  it('moves only the homes that are inside a rock, to free ground near by, the same way every time',()=>{
    const plain=createWildlifePopulation(base),[first,second]=[plain[0]!,plain.find(a=>a.species==='islandHare')!],solidAt=rockTest([rock(first.home.x,first.home.z),rock(second.home.x+1,second.home.z)]),moved=createWildlifePopulation({...base,solidAt});
    expect(moved.map(a=>a.id)).toEqual(plain.map(a=>a.id));expect(moved.map(a=>a.home)).toEqual(createWildlifePopulation({...base,solidAt}).map(a=>a.home));
    for(const a of moved)expect(solidAt(a.home.x,a.home.z,.5),a.id).toBe(false);
    for(const target of [first,second]){const a=moved.find(a=>a.id===target.id)!;expect(a.position).toEqual(a.home);expect(Math.hypot(a.home.x-target.home.x,a.home.z-target.home.z)).toBeLessThan(8);}
    expect(moved.filter((a,i)=>a.home.x!==plain[i]!.home.x).length).toBeLessThan(6);
  });
  it('stops a stroll at the rock',()=>{
    const plain=createWildlifePopulation(base),home=plain[0]!.home,solidAt=rockTest([rock(home.x+4.2,home.z,2),rock(home.x-4.2,home.z,2),rock(home.x,home.z+4.2,2),rock(home.x,home.z-4.2,2)]),system=new WildlifeSystem(new THREE.Scene(),{...base,solidAt}),actor=system.actors[0]!,player={x:home.x+60,y:12,z:home.z};
    for(let i=0;i<1200;i++){system.update(.05,player,()=>12,vi.fn(),()=>false);expect(solidAt(actor.position.x,actor.position.z,.3)).toBe(false);}
    system.dispose();
  });
});
