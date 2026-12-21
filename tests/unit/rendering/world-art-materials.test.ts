import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { familyFiles, loadTerrainPair } from '../../../src/rendering/envArt/worldArtMaterials';
import type { TextureCache } from '../../../src/rendering/envArt/environmentArtOverhaul';

describe('world-art terrain material loading', () => {
  it('resolves full-size albedo and packed normal/roughness pairs', () => {
    expect(familyFiles('textures-v4/granite', 512)).toEqual({
      albedo: 'textures-v4/granite/albedo-512.webp',
      nr: 'textures-v4/granite/nr-512.webp',
    });
    expect(familyFiles('textures-v4/sandstone', 1024)).toEqual({
      albedo: 'textures-v4/sandstone/albedo-1024.webp',
      nr: 'textures-v4/sandstone/nr-1024.webp',
    });
  });

  it('uses the shared cache with sRGB albedo and linear normal/roughness', async () => {
    const calls: [string, boolean, boolean][] = [];
    const albedo = new THREE.Texture(), nr = new THREE.Texture();
    const cache = { get: async (path: string, srgb: boolean, repeat: boolean) => {
      calls.push([path, srgb, repeat]);
      return path.endsWith('/nr-1024.webp') ? nr : albedo;
    } } as unknown as TextureCache;

    const pair = await loadTerrainPair(cache, 'textures-v4/granite', 1024);
    expect(pair).toEqual({ albedo, nr });
    expect(calls).toEqual([
      ['textures-v4/granite/albedo-1024.webp', true, false],
      ['textures-v4/granite/nr-1024.webp', false, false],
    ]);
  });
});
