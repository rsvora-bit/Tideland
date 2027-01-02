import {describe,expect,it,vi} from 'vitest';
// @ts-expect-error Node built-ins have no types in this browser project.
import fs from 'node:fs';
import {createWildlifePopulation,tickWildlife,wildlifeBody,wildlifeDefinition,wildlifeYield,type WildlifeActor,type WildlifeSpawnContext,type WildlifeSpecies} from '../../../src/combat/wildlife';
import {GAITS,gaitFor,wildlifeClip} from '../../../src/rendering/envArt/worldArtCatalog';
import {wildlifeVocal} from '../../../src/audio/worldAudio';

const NEW=['islandHare','islandFox','mountainGoat','brownBear'] as const;
// West is grassland, east is forest, the north is a high snowy mountain.
const height=(x:number,z:number)=>z>250?44:12,biome=(x:number,z:number)=>z>250?'SNOW / ALPINE':x>0?'TEMPERATE FOREST':'TEMPERATE GRASSLAND';
const base:WildlifeSpawnContext={seed:731942,generation:5,spawn:{x:0,y:3,z:0},halfSize:800,heightAt:height,biomeAt:biome,temperatureAt:()=>.6,moistureAt:()=>.5,slopeAt:()=>.1};
const make=(extra:Partial<WildlifeSpawnContext>={})=>createWildlifePopulation({...base,fauna:'varied-with-bears',...extra}),of=(actors:WildlifeActor[],species:WildlifeSpecies)=>actors.filter(actor=>actor.species===species);
describe('hares, foxes, goats and bears',()=>{
  it('keeps every animal that lived on the island before, and repeats the new ones',()=>{
    const old=createWildlifePopulation(base),all=make();expect(all.slice(0,old.length).map(a=>[a.id,a.species,a.position,a.health])).toEqual(old.map(a=>[a.id,a.species,a.position,a.health]));
    expect(all.map(a=>[a.id,a.position])).toEqual(make().map(a=>[a.id,a.position]));expect(new Set(all.map(a=>a.id)).size).toBe(all.length);for(const species of NEW)expect(of(all,species).length,species).toBeGreaterThan(0);
  });
  it('gives each species its own ground, bears far from the landing and only on new islands',()=>{
    const all=make();for(const a of of(all,'mountainGoat'))expect(a.home.y).toBeGreaterThan(26);for(const a of of(all,'islandFox'))expect(biome(a.home.x,a.home.z)).not.toContain('SNOW');
    for(const a of of(all,'brownBear')){expect(biome(a.home.x,a.home.z)).toContain('FOREST');expect(Math.hypot(a.home.x,a.home.z)).toBeGreaterThanOrEqual(190);}expect(of(make({fauna:'varied'}),'brownBear')).toHaveLength(0);
  });
  it('remembers killed and wounded animals from the save',()=>{const [first,second]=of(make(),'islandHare'),again=make({nodeChanges:{[first!.id]:0,[second!.id]:5}});expect(again.some(a=>a.id===first!.id)).toBe(false);expect(again.find(a=>a.id===second!.id)!.health).toBe(5);expect(again).toHaveLength(make().length-1);});
  it('startles shy animals only nearby, and they never attack',()=>{for(const species of ['islandHare','islandFox','mountainGoat'] as const){const a=of(make(),species)[0]!,attack=vi.fn();tickWildlife(a,.1,{x:a.position.x+30,y:0,z:a.position.z},()=>3,attack);expect(a.state,species).toBe('wander');
    const x=a.position.x;for(let i=0;i<10;i++)tickWildlife(a,.1,{x:x+4,y:0,z:a.position.z},()=>3,attack);expect(a.state,species).toBe('flee');expect(a.position.x).toBeLessThan(x-2);expect(attack).not.toHaveBeenCalled();}});
  it('lets a bear pass at a distance, charge when near and strike hard',()=>{const bear=of(make(),'brownBear')[0]!,attack=vi.fn(),far={x:bear.position.x+20,y:0,z:bear.position.z};tickWildlife(bear,.1,far,()=>3,attack);expect(bear.state).toBe('wander');const near={x:bear.position.x+8,y:0,z:bear.position.z};
    for(let i=0;i<40&&!attack.mock.calls.length;i++)tickWildlife(bear,.1,near,()=>3,attack);expect(attack).toHaveBeenCalledWith(27,bear.id);expect(Math.hypot(near.x-bear.position.x,near.z-bear.position.z)).toBeGreaterThan(1.5);});
  it('has gaits that keep the feet planted, sensible bodies and yields',()=>{for(const species of NEW){const spec=wildlifeDefinition(species),run=gaitFor(species,spec.speed),walk=gaitFor(species,spec.stroll!);expect(run.timeScale,species).toBeGreaterThan(.65);expect(run.timeScale,species).toBeLessThan(1.35);expect(walk.clip).toBe('walk');expect(walk.timeScale,species).toBeGreaterThan(.7);expect(walk.timeScale,species).toBeLessThan(1.35);
    const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(fs.readFileSync(`assets-qa/env-art/models-v22/${species}.json`)))) as {clips:Record<string,{metresPerSecond?:number}>};for(const gait of GAITS[species])expect(gait.speed).toBeCloseTo(meta.clips[gait.clip]!.metresPerSecond!*spec.scale,2);
    expect(wildlifeBody(species,.68,.55)).not.toEqual({height:.68,radius:.55});const y=wildlifeYield(species);expect(y.rawMeat).toBeGreaterThan(0);expect(y.hide).toBeGreaterThan(0);}
    expect(wildlifeBody('islandWolf',.68,.55)).toEqual({height:.68,radius:.55});expect(wildlifeYield('islandDeer')).toEqual({rawMeat:2,hide:3});expect(wildlifeYield('coastalBoar')).toEqual({rawMeat:3,hide:2});expect(wildlifeVocal('islandHare','wander','flee')).toBeNull();});
  it('ships a model with every clip the game can ask for',()=>{const read=fs.readFileSync as unknown as (path:string)=>Uint8Array;for(const species of NEW){const b=new Uint8Array(read(`public/assets/world-art/models-v22/${species}.glb`)),n=new DataView(b.buffer,b.byteOffset).getUint32(12,true),gltf=JSON.parse(new TextDecoder().decode(b.subarray(20,20+n))) as {nodes:{name:string;mesh?:number}[];animations:{name:string}[]},clips=new Set(gltf.animations.map(a=>a.name));
    for(const state of ['wander','flee','chase','attack','stagger','dead'] as const)for(const speed of [0,...GAITS[species].map(g=>g.speed)])expect(clips.has(wildlifeClip(species,state,speed).clip),`${species} ${state} ${speed}`).toBe(true);for(const lod of [0,1,2])expect(gltf.nodes.some(node=>node.name.startsWith(`${species}__lod${lod}__`))).toBe(true);}});
});
