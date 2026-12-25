import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {MaterialVariantCache,observeDevelopmentTextureUpload,developmentTextureUploadStatus} from '../../../src/rendering/developmentMaterialVariants';

describe('Development Island per-texture upload evidence',()=>{
  it('distinguishes loading, renderer update, a new version and disposal',()=>{
    const texture=new THREE.Texture(),prior=vi.fn();
    texture.onUpdate=prior;
    observeDevelopmentTextureUpload(texture);
    observeDevelopmentTextureUpload(texture);
    texture.needsUpdate=true;
    expect(developmentTextureUploadStatus(texture)).toMatchObject({uploaded:false,uploadedVersion:null});
    // Simulate the renderer notification; browser QA verifies actual callbacks.
    Reflect.apply(texture.onUpdate!,texture,[texture]);
    expect(developmentTextureUploadStatus(texture)).toMatchObject({version:texture.version,uploadedVersion:texture.version,uploaded:true,gpuCompressed:false,gpuFormat:texture.format,mipCount:0});
    expect(prior).toHaveBeenCalledTimes(1);
    texture.needsUpdate=true;
    expect(developmentTextureUploadStatus(texture).uploaded).toBe(false);
    Reflect.apply(texture.onUpdate!,texture,[texture]);
    expect(developmentTextureUploadStatus(texture).uploaded).toBe(true);
    texture.dispose();
    expect(developmentTextureUploadStatus(texture)).toMatchObject({uploaded:false,uploadedVersion:null});
  });
});

describe('Development material ownership',()=>{
  const renderer={capabilities:{getMaxAnisotropy:()=>16}} as THREE.WebGLRenderer;
  it('disposes all shared textures exactly once after the final owner releases them',async()=>{
    const cache=new MaterialVariantCache(renderer,'./',async()=>new THREE.Texture());
    const [a,b]=await Promise.all([cache.acquire('rock-01',512,2),cache.acquire('rock-01',512,2)]);
    expect(cache.diagnostics()).toEqual({entries:3,references:6,pendingLoads:0,liveTextures:3,createdTextures:3,disposedTextures:0});
    a.dispose();expect(cache.diagnostics().liveTextures).toBe(3);
    b.dispose();b.dispose();await Promise.resolve();
    expect(cache.diagnostics()).toEqual({entries:0,references:0,pendingLoads:0,liveTextures:0,createdTextures:3,disposedTextures:3});
  });
  it('releases partial acquisition after a failed map',async()=>{
    let n=0;const cache=new MaterialVariantCache(renderer,'./',async()=>{if(++n===2)throw new Error('test failure');return new THREE.Texture();});
    await expect(cache.acquire('rock-01',512,2)).rejects.toThrow(/Texture load failed .*rock-01\/normal-512\.webp: test failure/);await Promise.resolve();
    expect(cache.diagnostics()).toEqual({entries:0,references:0,pendingLoads:0,liveTextures:0,createdTextures:1,disposedTextures:1});
  });
});
