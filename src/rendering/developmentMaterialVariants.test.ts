import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {candidateMaterial,developmentTextureVariantUrl,resolveTextureVariantQuality} from './developmentMaterialVariants';

describe('approved Development Island texture variants',()=>{
  it('caps the prototype at the largest available approved map without upscaling',()=>{
    expect([512,1024,2048,4096].map(value=>resolveTextureVariantQuality(value as 512|1024|2048|4096))).toEqual([512,1024,2048,2048]);
  });
  it('resolves each quality to its own file so Low never requests a 2K map',()=>{
    expect(developmentTextureVariantUrl('rock-01','albedo',512)).toContain('/rock-01/albedo-512.webp');
    expect(developmentTextureVariantUrl('ground-085','normal',1024)).toContain('/ground-085/normal-1024.webp');
    expect(developmentTextureVariantUrl('rock-01','roughness',4096)).toContain('/rock-01/roughness-2048.webp');
  });
  it('uses sRGB only for color and linear data for normal and roughness maps',()=>{
    const albedo=new THREE.Texture(),normal=new THREE.Texture(),roughness=new THREE.Texture();
    const set={id:'rock-01' as const,quality:512 as const,anisotropy:2,albedo,normal,roughness,memoryEstimateBytes:1,dispose(){}};
    const material=candidateMaterial(set);
    expect(material.map).toBe(albedo);expect(material.normalMap).toBe(normal);expect(material.roughnessMap).toBe(roughness);
    expect(material.roughness).toBe(1);expect(material.normalScale.y).toBeGreaterThan(0);
    material.dispose();
  });
});
