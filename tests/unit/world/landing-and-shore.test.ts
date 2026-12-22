import {describe,expect,it} from 'vitest';
import {chooseLanding,landingPlaces,type LandingWorld} from '../../../src/world/landing';
import {palmShore} from '../../../src/world/climate';
import {parseWorldSeed} from '../../../src/world/seed';
import {placeFlocks} from '../../../src/rendering/AmbientBirds';
import {IslandTerrain} from '../../../src/terrain/island';
import type {ResourceNode} from '../../../src/core/types';

const world=(seed:number):LandingWorld=>{
  const terrain=new IslandTerrain(seed,5,6),nodes:ResourceNode[]=[];
  for(let x=-704;x<700;x+=16)for(let z=-704;z<700;z+=16){const y=terrain.heightAt(x,z);if(y>1)nodes.push({id:`${x},${z}`,kind:(x+z)%64?'tree':'wood',position:{x:x+5,y,z:z+5},scale:1,rotation:0,capacity:1,remaining:1});}
  return {spawn:terrain.spawn,halfSize:terrain.halfSize,heightAt:(x,z)=>terrain.heightAt(x,z),slopeAt:(x,z)=>terrain.slopeAt(x,z),biomeAt:(x,z)=>terrain.biomeAt(x,z),nodes,colliders:[],landmarks:[]};
};
describe('landing places of a new game',()=>{
  it('finds several dry, level places by the sea and always picks the same one for a seed',()=>{
    for(const seed of [11,4242]){
      const w=world(seed),places=landingPlaces(w);expect(places.length).toBeGreaterThan(2);
      for(const place of places){expect(w.heightAt(place.x,place.z)).toBeGreaterThan(2);expect(w.slopeAt(place.x,place.z)).toBeLessThanOrEqual(.2);}
      expect(chooseLanding(seed,w)).toEqual(chooseLanding(seed,w));
    }
  });
  it('starts different seeds on different sides of the island, but keeps the reference world unchanged',()=>{
    const w=world(11),picked=new Set(Array.from({length:24},(_,seed)=>{const p=chooseLanding(seed,w);return `${p.x.toFixed()},${p.z.toFixed()}`;}));
    expect(picked.size).toBeGreaterThan(2);expect(chooseLanding(731942,w)).toEqual(w.spawn);
  });
});
describe('palms',()=>{
  const sea=(x:number)=>x>30?-2:4;
  it('grow on the low shore only',()=>{expect(palmShore('COAST',4,0,0,sea)).toBe(true);expect(palmShore('TEMPERATE FOREST',4,0,0,sea)).toBe(false);expect(palmShore('COAST',4,-300,0,sea)).toBe(false);expect(palmShore('COAST',18,0,0,sea)).toBe(false);});
});
describe('world seed field',()=>{
  it('empty means random, numbers stay as typed and words always give the same island',()=>{expect(parseWorldSeed('  ')).toBeUndefined();expect(parseWorldSeed('731942')).toBe(731942);expect(parseWorldSeed('Tideland')).toBe(parseWorldSeed(' tideland '));expect(parseWorldSeed('Tideland')).not.toBe(parseWorldSeed('Island'));});
});
describe('ambient birds',()=>{
  it('come from the seed alone and stay over shore and forest',()=>{const w=world(11),a=placeFlocks(11,w.halfSize,w.heightAt,w.biomeAt);expect(a).toEqual(placeFlocks(11,w.halfSize,w.heightAt,w.biomeAt));expect(a.length).toBeGreaterThan(5);for(const flock of a)if(flock.forest)expect(w.biomeAt(flock.x,flock.z)).toBe('TEMPERATE FOREST');else expect(w.heightAt(flock.x,flock.z)).toBeLessThanOrEqual(4);});
});
