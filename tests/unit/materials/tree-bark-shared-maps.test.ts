import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import * as materials from '../../../src/rendering/materials';
import { disposeMaterialTextures, treeBarkMaterial, woodSurfaceMaps } from '../../../src/rendering/materials';
import {
  acquireSharedTexture,
  getSharedTextureCacheStats,
  getSharedTextureRefCount,
  resetSharedTextureCacheForTest,
} from '../../../src/rendering/sharedTextureCache';

/**
 * Environment builds `this.bark` from one `woodSurfaceMaps(449)` acquisition and
 * later reuses the same maps for `generatedTreeBarkMaterial`. Both materials are
 * disposed through `disposeMaterialTextures`, so the second material must hold
 * its own reference or the shared maps are released twice for one acquire.
 */
describe('tree bark materials reusing one wood surface map acquisition', () => {
  beforeEach(() => resetSharedTextureCacheForTest(true));

  it('keeps refcounts balanced when a second bark material reuses acquired maps', () => {
    const retain = (materials as Record<string, unknown>).retainWoodSurfaceMaps as
      | ((maps: materials.WoodSurfaceMaps) => materials.WoodSurfaceMaps)
      | undefined;
    expect(typeof retain).toBe('function');

    const bark = new THREE.Texture();
    const maps = woodSurfaceMaps(449);
    // An unrelated live owner of the same cache keys (e.g. a later world built before teardown).
    const otherOwner = woodSurfaceMaps(449);
    expect(otherOwner.normal).toBe(maps.normal);

    const environmentBark = treeBarkMaterial(bark, maps);
    const generatedTrunk = treeBarkMaterial(bark, retain!(maps), true);
    expect(getSharedTextureRefCount(maps.normal)).toBe(3);

    let gpuDisposals = 0;
    maps.normal.addEventListener('dispose', () => { gpuDisposals += 1; });

    disposeMaterialTextures(environmentBark);
    disposeMaterialTextures(generatedTrunk);

    expect(getSharedTextureRefCount(otherOwner.normal)).toBe(1);
    expect(getSharedTextureRefCount(otherOwner.roughness)).toBe(1);
    expect(gpuDisposals).toBe(0);

    otherOwner.normal.dispose();
    otherOwner.roughness.dispose();
    expect(gpuDisposals).toBe(1);
    expect(getSharedTextureCacheStats().activeTextures).toBe(0);
  });

  it('retainWoodSurfaceMaps is a no-op for maps that are not cache-owned', () => {
    const retain = (materials as Record<string, unknown>).retainWoodSurfaceMaps as
      | ((maps: materials.WoodSurfaceMaps) => materials.WoodSurfaceMaps)
      | undefined;
    const plain = {
      roughness: new THREE.DataTexture(new Uint8Array(4), 1, 1),
      normal: acquireSharedTexture('test:plain-normal', () => new THREE.DataTexture(new Uint8Array(4), 1, 1)),
    };
    expect(retain!(plain)).toBe(plain);
    expect(getSharedTextureRefCount(plain.roughness)).toBe(0);
    expect(getSharedTextureRefCount(plain.normal)).toBe(2);
  });
});
