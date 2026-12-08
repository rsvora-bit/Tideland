import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {observeDevelopmentTextureUpload,developmentTextureUploadStatus} from '../src/rendering/developmentMaterialVariants';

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
    expect(developmentTextureUploadStatus(texture)).toEqual({version:texture.version,uploadedVersion:texture.version,uploaded:true});
    expect(prior).toHaveBeenCalledTimes(1);
    texture.needsUpdate=true;
    expect(developmentTextureUploadStatus(texture).uploaded).toBe(false);
    Reflect.apply(texture.onUpdate!,texture,[texture]);
    expect(developmentTextureUploadStatus(texture).uploaded).toBe(true);
    texture.dispose();
    expect(developmentTextureUploadStatus(texture)).toMatchObject({uploaded:false,uploadedVersion:null});
  });
});
