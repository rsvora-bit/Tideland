import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {Noise} from '../../../src/world/noise';
import {mineralMaps,periodicMineralNoise} from '../../../src/world/mineralMaps';
import {mineralColorTexture} from '../../../src/world/materials';
import {disposeMaterialTextures} from '../../../src/rendering/materials';

describe('Renaissance mineral maps',()=>{
  it('is periodic across both axes and negative coordinates',()=>{
    const noise=new Noise(541);
    for(const [u,v] of [[.13,.77],[-.21,.02],[0,0],[.998,.57]] as const){
      const a=periodicMineralNoise(noise,u,v,13);
      expect(periodicMineralNoise(noise,u+1,v,13)).toBeCloseTo(a,12);
      expect(periodicMineralNoise(noise,u,v-1,13)).toBeCloseTo(a,12);
    }
  });
  it('produces deterministic, distinct rock and soil surfaces',()=>{
    const rock=mineralMaps('rock',541,32);
    expect(mineralMaps('rock',541,32)).toEqual(rock);
    expect(mineralMaps('rock',542,32).color).not.toEqual(rock.color);
    expect(mineralMaps('soil',541,32).color).not.toEqual(rock.color);
    expect(rock.color.length).toBe(32*32*4);
  });
  it('encodes valid upward unit normals and bounded grayscale roughness',()=>{
    const maps=mineralMaps('rock',773,32);
    for(let i=0;i<maps.normal.length;i+=4){
      const x=maps.normal[i]!/255*2-1,y=maps.normal[i+1]!/255*2-1,z=maps.normal[i+2]!/255*2-1;
      expect(Math.abs(Math.hypot(x,y,z)-1)).toBeLessThan(Math.sqrt(3)/255+1e-8);
      expect(z).toBeGreaterThan(0);
      expect(maps.normal[i+3]).toBe(255);
      expect(maps.roughness[i]).toBeGreaterThanOrEqual(166);
      expect(maps.roughness[i]).toBeLessThanOrEqual(253);
      expect(maps.roughness[i]).toBe(maps.roughness[i+1]);
      expect(maps.roughness[i]).toBe(maps.roughness[i+2]);
    }
  });
  it('uses repeat wrapping, sRGB, filtered mipmaps and the existing disposal path',()=>{
    const map=mineralColorTexture('soil',712,32);
    expect(map.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(map.wrapS).toBe(THREE.RepeatWrapping);
    expect(map.wrapT).toBe(THREE.RepeatWrapping);
    expect(map.generateMipmaps).toBe(true);
    expect(map.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    const dispose=vi.spyOn(map,'dispose');
    const material=new THREE.MeshStandardMaterial({map});
    material.userData.textures=[map];
    disposeMaterialTextures(material);
    expect(dispose).toHaveBeenCalledOnce();
    material.dispose();
  });
  it('rejects invalid texture dimensions',()=>{
    expect(()=>mineralMaps('soil',1,0)).toThrow(RangeError);
    expect(()=>mineralMaps('rock',1,12.5)).toThrow(RangeError);
  });
});
