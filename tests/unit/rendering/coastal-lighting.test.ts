import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {coastalLighting,naturalCoastalLighting,contactShadowBias,snapShadowTarget} from '../../../src/world/coastalLighting';
import {mineralTerrainNormalTexture} from '../../../src/world/materials';

describe('Renaissance coastal lighting',()=>{
  it('gives the isolated R1 candidate more directional daylight, warm low sun, and bounded night fill',()=>{
    const original=coastalLighting(1,.8,0,0),noon=naturalCoastalLighting(1,.8,0,0),dusk=naturalCoastalLighting(1,.14,0,0),night=naturalCoastalLighting(0,-.8,0,0),storm=naturalCoastalLighting(1,.8,1,1);
    expect(noon.sunIntensity/noon.fillIntensity).toBeGreaterThan(original.sunIntensity/original.fillIntensity);
    expect(dusk.sunColor[2]).toBeLessThan(noon.sunColor[2]);
    expect(night.fillIntensity).toBeCloseTo(.90);expect(night.fillIntensity).toBeLessThan(coastalLighting(0,-.8,0,0).fillIntensity);night.groundColor.forEach((value,i)=>expect(value).toBeCloseTo([.33,.35,.35][i]!));expect(night.sunIntensity).toBeLessThan(noon.sunIntensity);
    expect(storm.sunIntensity).toBeLessThan(noon.sunIntensity*.3);expect(storm.fillIntensity).toBeGreaterThan(1);
    for(const day of [0,.5,1,NaN])for(const height of [-1,0,.2,1,NaN])for(const weather of [0,.5,1,NaN])for(const heavy of [0,.5,1,NaN]){
      const p=naturalCoastalLighting(day,height,weather,heavy);
      expect([p.sunIntensity,p.fillIntensity,p.fogDensity,...p.sunColor,...p.fillColor,...p.groundColor].every(Number.isFinite)).toBe(true);
      expect([...p.sunColor,...p.fillColor,...p.groundColor].every(v=>v>=0&&v<=1)).toBe(true);
      expect(p.fogDensity).toBeGreaterThan(0);
    }
    expect(noon.fogDensity).toBe(original.fogDensity);
    expect(storm.fogDensity).toBe(coastalLighting(1,.8,1,1).fogDensity);
  });
  it('adapts contact offsets to the shadow texel footprint and depth span with bounded fallback',()=>{
    const fine=contactShadowBias(144,2048,222.7),coarse=contactShadowBias(144,1024,222.7);
    expect(fine.normalBias).toBeLessThan(.055);expect(coarse.normalBias).toBeGreaterThan(fine.normalBias);
    expect(Math.abs(fine.bias)).toBeLessThan(.00016);
    for(const width of [70,144,240])for(const size of [1024,2048,3072]){
      const p=contactShadowBias(width,size,222.7);expect(p.bias).toBeGreaterThanOrEqual(-.00016);expect(p.bias).toBeLessThanOrEqual(-.000035);expect(p.normalBias).toBeGreaterThanOrEqual(.020);expect(p.normalBias).toBeLessThanOrEqual(.080);
    }
    expect(contactShadowBias(0,NaN,0)).toEqual({bias:-.00016,normalBias:.055});
  });
  it('reduces direct light in storm conditions while retaining ambient visibility',()=>{
    const clear=coastalLighting(1,.8,0,0),storm=coastalLighting(1,.8,1,1);
    expect(storm.sunIntensity).toBeLessThan(clear.sunIntensity*.5);
    expect(storm.fillIntensity).toBeGreaterThan(1);
    expect(storm.fogDensity).toBeGreaterThan(clear.fogDensity);
    expect(clear.sunIntensity).toBeGreaterThan(clear.fillIntensity);
  });
  it('warms low-angle sunlight, keeps night and invalid weather bounded',()=>{
    const noon=coastalLighting(1,.8,0,0),dusk=coastalLighting(1,.14,0,0),night=coastalLighting(0,-.8,0,0);
    expect(dusk.sunColor[2]).toBeLessThan(noon.sunColor[2]);
    expect(night.sunIntensity).toBeLessThan(noon.sunIntensity);
    expect(coastalLighting(1,.8,NaN,-1)).toEqual(noon);
  });
  it('snaps shadow targets to texels in light space without moving along the light direction',()=>{
    const direction=new THREE.Vector3(.5,.8,.42).normalize(),right=new THREE.Vector3(),up=new THREE.Vector3(),target=new THREE.Vector3(12.37,7.26,-33.12),original=target.clone();
    snapShadowTarget(target,direction,144,144,2048,2048,right,up);
    const step=144/2048;
    expect(target.dot(right)/step).toBeCloseTo(Math.round(target.dot(right)/step),8);
    expect(target.dot(up)/step).toBeCloseTo(Math.round(target.dot(up)/step),8);
    expect(target.dot(direction)).toBeCloseTo(original.dot(direction),8);
    expect(target.distanceTo(original)).toBeLessThan(step);
    const snapped=target.clone();
    snapShadowTarget(target,direction,144,144,2048,2048,right,up);
    expect(target.distanceTo(snapped)).toBeLessThan(1e-8);
  });
  it('replaces the shared normal map with deterministic linear-space mipmapped data',()=>{
    const map=mineralTerrainNormalTexture(8241,32),other=mineralTerrainNormalTexture(8241,32);
    expect(map.image.data).toEqual(other.image.data);
    expect(map.colorSpace).toBe(THREE.NoColorSpace);
    expect(map.repeat.toArray()).toEqual([224,224]);
    expect(map.wrapS).toBe(THREE.RepeatWrapping);
    expect(map.generateMipmaps).toBe(true);
    const data=map.image.data as Uint8Array;
    for(let i=0;i<data.length;i+=4){
      expect(Math.abs(Math.hypot(data[i]!/127.5-1,data[i+1]!/127.5-1,data[i+2]!/127.5-1)-1)).toBeLessThan(Math.sqrt(3)/255+1e-8);
    }
    map.dispose();other.dispose();
  });
});
