import {describe,expect,it} from 'vitest';
import {beachPlaces,chooseLanding,landingPlaces,shoreView,type LandingWorld} from '../../../src/world/landing';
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
describe('waking up on the beach',()=>{
  it('uses open, level sand above the waves and close to the sea',()=>{
    for(const seed of [11,4242,90210,7]){
      const w=world(seed),places=beachPlaces(w);expect(places.length).toBeGreaterThan(2);
      for(const p of places){expect(p.y).toBeGreaterThan(1.8);expect(p.y).toBeLessThan(3.3);expect(w.biomeAt(p.x,p.z)).toBe('COAST');expect(w.nodes.some(n=>Math.hypot(n.position.x-p.x,n.position.z-p.z)<1.8)).toBe(false);const r=Math.hypot(p.x,p.z);expect(Math.min(...[10,18,26].map(d=>w.heightAt(p.x*(1+d/r),p.z*(1+d/r))))).toBeLessThan(.3);}
      const p=chooseLanding(seed,w);expect(places).toContainEqual(p);const yaw=shoreView(w,p)-.62;expect(w.heightAt(p.x-Math.sin(yaw)*40,p.z-Math.cos(yaw)*40)).toBeLessThan(.5);
    }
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
