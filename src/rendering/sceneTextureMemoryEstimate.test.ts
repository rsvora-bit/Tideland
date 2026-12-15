import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {estimateSceneMaterialTextureMemory} from './sceneTextureMemoryEstimate';

describe('estimateSceneMaterialTextureMemory',()=>{
  it('deduplicates a shared texture and estimates its complete RGBA8 mip chain',()=>{
    const scene=new THREE.Scene(),texture=new THREE.Texture();texture.image={width:2,height:2} as unknown as TexImageSource;const material=new THREE.MeshBasicMaterial({map:texture});
    scene.add(new THREE.Mesh(new THREE.BufferGeometry(),material),new THREE.Mesh(new THREE.BufferGeometry(),material));
    expect(estimateSceneMaterialTextureMemory(scene)).toEqual({textureCount:1,estimatedBytes:20,knownBytes:20,decodedBytes:20,compressedPayloadBytes:0,unknownTextureCount:0,complete:true,scope:'scene-material-textures'});
    scene.clear();material.dispose();texture.dispose();
  });

  it('reports an incomplete estimate when a texture cannot be measured',()=>{
    const scene=new THREE.Scene(),texture=new THREE.Texture();texture.image={} as TexImageSource;const material=new THREE.MeshBasicMaterial({map:texture});
    scene.add(new THREE.Mesh(new THREE.BufferGeometry(),material));
    expect(estimateSceneMaterialTextureMemory(scene)).toEqual({textureCount:1,estimatedBytes:null,knownBytes:0,decodedBytes:0,compressedPayloadBytes:0,unknownTextureCount:1,complete:false,scope:'scene-material-textures'});
    scene.clear();material.dispose();texture.dispose();
  });

  it('keeps compressed mip payload bytes separate from decoded textures',()=>{
    const scene=new THREE.Scene(),texture=new THREE.Texture(),compressed=Object.assign(texture,{isCompressedTexture:true,mipmaps:[{data:new Uint8Array(8)},{data:new Uint8Array(4)}]}),material=new THREE.MeshBasicMaterial({map:compressed});
    scene.add(new THREE.Mesh(new THREE.BufferGeometry(),material));
    expect(estimateSceneMaterialTextureMemory(scene)).toEqual({textureCount:1,estimatedBytes:12,knownBytes:12,decodedBytes:0,compressedPayloadBytes:12,unknownTextureCount:0,complete:true,scope:'scene-material-textures'});
    scene.clear();material.dispose();texture.dispose();
  });

  it('does not include textures attached only to invisible objects',()=>{
    const scene=new THREE.Scene(),texture=new THREE.Texture();texture.image={width:4,height:4} as unknown as TexImageSource;const material=new THREE.MeshBasicMaterial({map:texture}),mesh=new THREE.Mesh(new THREE.BufferGeometry(),material);
    mesh.visible=false;scene.add(mesh);
    expect(estimateSceneMaterialTextureMemory(scene)).toEqual({textureCount:0,estimatedBytes:0,knownBytes:0,decodedBytes:0,compressedPayloadBytes:0,unknownTextureCount:0,complete:true,scope:'scene-material-textures'});
    scene.clear();material.dispose();texture.dispose();
  });
});
