// @ts-expect-error Node API: the game build has no Node types, the test runs in Node.
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {GRASS_VARIANTS,UNDERSTORY_BATCHES,grassVariantForBiome,understoryGeometry,understoryMaterial} from '../../../src/rendering/envArt/v4Understory';

let model:THREE.Object3D;
beforeAll(async()=>{
  const file=readFileSync('public/assets/world-art/models-v4/understory.glb'),loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  model=(await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength) as ArrayBuffer,'')).scene;
});
describe('V4 ground cover',()=>{
  it('builds every plant used in the ordinary game from the shipped file',()=>{
    // Since v0.20 every batch is drawn in all three detail levels.
    for(const choice of Object.values(UNDERSTORY_BATCHES))for(const lod of [0,1,2] as const){
      const geometry=understoryGeometry(model,choice.variant,lod,choice.scale);
      expect(geometry.getAttribute('color').itemSize).toBe(3); // sway in COLOR_0.a must never act as opacity
      expect(geometry.boundingBox!.min.y).toBeGreaterThan(lod?-.3:-.15);expect(geometry.boundingBox!.max.y).toBeGreaterThan(.3);
    }
  });
  it('keeps meadow tufts within 18 triangles',()=>{
    for(const variant of GRASS_VARIANTS)expect(understoryGeometry(model,variant,1).index!.count/3,variant).toBeLessThanOrEqual(18);
  });
  it('chooses plants by biome and repeats the choice',()=>{
    expect(grassVariantForBiome('TEMPERATE GRASSLAND',1)).toBe('meadow_mix');expect(grassVariantForBiome('ARID',4)).toBe('drygrass_a');expect(grassVariantForBiome('SNOW / ALPINE',0)).toBe('drygrass_b');
    for(const biome of ['COAST','WETLAND / MARSH','TEMPERATE FOREST','ROCKY MOUNTAIN'])for(let i=0;i<8;i++)expect(GRASS_VARIANTS).toContain(grassVariantForBiome(biome,i));
  });
  it('reports a missing plant instead of drawing nothing',()=>{expect(()=>understoryGeometry(model,'unknown',0)).toThrow('Missing V4 plant');});
  it('keeps crown normals on both faces of a leaf card',()=>{
    const material=understoryMaterial(new THREE.Texture()),shader={fragmentShader:'#include <normal_fragment_begin>',vertexShader:'',uniforms:{}};
    material.onBeforeCompile(shader as never,undefined as never);expect(shader.fragmentShader).toContain('normal=normalize(vNormal);');expect(material.alphaTest).toBeGreaterThan(0);
  });
});
