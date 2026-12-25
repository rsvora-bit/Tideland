import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  disposeMaterialTextures,
  fabricMaterial,
  materialWithSurfaceFamily,
  metalMaterial,
  stoneMaterial as buildRenderingStoneMaterial,
  woodMaterial,
} from '../../../src/rendering/materials';
import { stoneMaterial as buildWorldStoneMaterial, terrainMaterial } from '../../../src/world/materials';
import {
  acquireSharedTexture,
  getSharedTextureCacheStats,
  getSharedTextureRefCount,
  resetSharedTextureCacheForTest,
} from '../../../src/rendering/sharedTextureCache';
import { disposeObject3DResources } from '../../../src/rendering/resourceOwnership';
import { resetStartupTrace, startupTraceReport } from '../../../src/benchmark/startupTrace';

function stubCanvasDocument(): void {
  const methods: Record<string, unknown> = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  };
  const ctx = new Proxy(methods, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      return vi.fn();
    },
  }) as unknown as CanvasRenderingContext2D;
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  vi.stubGlobal('document', { createElement: () => canvas });
}

describe('shared procedural material & texture ownership (CP01-B1)', () => {
  beforeEach(() => {
    resetSharedTextureCacheForTest(true);
    resetStartupTrace();
  });

  it('shares rock textures across all 5 world-space stone variants with zero wasted allocations and distinct material properties', () => {
    const wetness = { value: 0.42 };
    const tints = [0xb0ada0, 0x9b988e, 0x8b7567, 0xb7a74a, 0x65757d];
    const mats = tints.map((tint) => buildWorldStoneMaterial(tint, true, wetness));

    const stats = getSharedTextureCacheStats();
    expect(stats.activeTextures).toBe(2); // 1 shared rock color + 1 shared 128px roughness
    expect(stats.totalRefCount).toBe(10); // 2 textures * 5 stone materials
    expect(stats.hits).toBe(8);
    expect(stats.creates).toBe(2);
    expect(startupTraceReport().counters['tex.stoneMaterialDisposedWaste'] ?? 0).toBe(0);

    // Distinct per-material tints & uniform preservation.
    mats.forEach((mat, index) => {
      expect(mat.color.getHex()).toBe(tints[index]);
      expect(mat.map).toBe(mats[0]!.map);
      expect(mat.roughnessMap).toBe(mats[0]!.roughnessMap);
      expect(mat.normalMap).toBeNull();
      expect(mat.userData.surfaceWetness).toBe(wetness);
      expect(mat.map?.wrapS).toBe(THREE.RepeatWrapping);
      expect(mat.map?.anisotropy).toBe(8);
      expect(mat.roughnessMap?.repeat.toArray()).toEqual([3, 3]);
    });

    // Disposing first 4 keeps shared textures alive for the 5th.
    const sharedColor = mats[0]!.map!;
    let underlyingDisposed = 0;
    sharedColor.addEventListener('dispose', () => {
      underlyingDisposed += 1;
    });
    const finalMaterialDisposed = vi.fn();
    mats[4]!.addEventListener('dispose', finalMaterialDisposed);

    for (let i = 0; i < 4; i++) {
      disposeMaterialTextures(mats[i]!);
    }
    expect(getSharedTextureRefCount(sharedColor)).toBe(1);
    expect(underlyingDisposed).toBe(0);

    // Disposing final owner releases GPU textures once; duplicate calls are safe.
    disposeMaterialTextures(mats[4]!);
    disposeMaterialTextures(mats[4]!);
    expect(getSharedTextureRefCount(sharedColor)).toBe(0);
    expect(underlyingDisposed).toBe(1);
    expect(finalMaterialDisposed).toHaveBeenCalledOnce();
    expect(getSharedTextureCacheStats().activeTextures).toBe(0);
  });

  it('retains shared textures across materialWithSurfaceFamily clones and woodMaterial variants without leaking', () => {
    stubCanvasDocument();
    const shoreWood = woodMaterial('#696858');
    const heldWood = woodMaterial('#665238');
    const cloned = materialWithSurfaceFamily(new THREE.MeshStandardMaterial({ color: 0x334455 }), shoreWood, 'weathered-wood');

    // Grain canvas is shared across both wood tints plus the clone (3 refs).
    expect(shoreWood.map).toBe(heldWood.map);
    expect(cloned.map).toBe(shoreWood.map);
    expect(getSharedTextureRefCount(shoreWood.map)).toBe(3);

    // Distinct color surface maps stay independent by tint seed, while clone retains shoreWood's surface maps (2 refs).
    expect(shoreWood.roughnessMap).not.toBe(heldWood.roughnessMap);
    expect(getSharedTextureRefCount(shoreWood.roughnessMap)).toBe(2);
    expect(getSharedTextureRefCount(heldWood.roughnessMap)).toBe(1);

    // Disposing shoreWood does not free cloned or heldWood textures.
    disposeMaterialTextures(shoreWood);
    expect(getSharedTextureRefCount(heldWood.map)).toBe(2);
    expect(getSharedTextureRefCount(cloned.roughnessMap)).toBe(1);

    disposeMaterialTextures(cloned);
    expect(getSharedTextureRefCount(cloned.roughnessMap)).toBe(0);
    expect(getSharedTextureRefCount(heldWood.map)).toBe(1);

    disposeMaterialTextures(heldWood);
    expect(getSharedTextureCacheStats().activeTextures).toBe(0);
  });

  it('shares rendering stoneMaterial across independent owners and frees cleanly on full disposal', () => {
    stubCanvasDocument();
    const stationStone = buildRenderingStoneMaterial();
    const structureStone = buildRenderingStoneMaterial();
    const heldStone = buildRenderingStoneMaterial();
    expect(stationStone.map).toBe(structureStone.map);
    expect(stationStone.normalMap).toBe(heldStone.normalMap);
    expect(getSharedTextureRefCount(stationStone.map)).toBe(3);

    disposeMaterialTextures(stationStone);
    disposeMaterialTextures(structureStone);
    expect(getSharedTextureRefCount(heldStone.map)).toBe(1);

    disposeMaterialTextures(heldStone);
    expect(getSharedTextureCacheStats().activeTextures).toBe(0);
  });

  it('safe-handles repeated disposal of metalMaterial and fabricMaterial without corrupting active clones', () => {
    const m1 = metalMaterial(0x545b59, 0.8, 0.35, 571);
    const m2 = metalMaterial(0x545b59, 0.8, 0.35, 571);
    const f1 = fabricMaterial(0x6b755d, 922, THREE.DoubleSide);
    const fClone = materialWithSurfaceFamily(new THREE.MeshStandardMaterial(), f1, 'weathered-wood');

    expect(getSharedTextureRefCount(m1.map)).toBe(2);
    expect(getSharedTextureRefCount(f1.map)).toBe(2);

    disposeMaterialTextures(m1);
    disposeMaterialTextures(f1);
    expect(getSharedTextureRefCount(m2.map)).toBe(1);
    expect(getSharedTextureRefCount(fClone.map)).toBe(1);

    disposeMaterialTextures(m2);
    disposeMaterialTextures(fClone);
    expect(getSharedTextureCacheStats().activeTextures).toBe(0);
    // Keep TS check happy using acquireSharedTexture
    const t = acquireSharedTexture('unit:canary', () => new THREE.DataTexture(new Uint8Array(16), 2, 2));
    expect(getSharedTextureRefCount(t)).toBe(1);
    t.dispose();
    expect(getSharedTextureCacheStats().activeTextures).toBe(0);
  });

  it('releases a cached texture once for each material owner in one loaded scene and is idempotent', () => {
    const first = acquireSharedTexture('unit:scene-owned', () => new THREE.DataTexture(new Uint8Array(4), 1, 1));
    const second = acquireSharedTexture('unit:scene-owned', () => new THREE.DataTexture(new Uint8Array(4), 1, 1));
    const disposed = vi.fn();
    first.addEventListener('dispose', disposed);
    const one = new THREE.MeshBasicMaterial({ map: first });
    const two = new THREE.MeshBasicMaterial({ map: second });
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), one), new THREE.Mesh(new THREE.BoxGeometry(), two));

    expect(getSharedTextureRefCount(first)).toBe(2);
    disposeObject3DResources(root);
    disposeObject3DResources(root);

    expect(getSharedTextureRefCount(first)).toBe(0);
    expect(disposed).toHaveBeenCalledOnce();
    expect(getSharedTextureCacheStats().activeTextures).toBe(0);
  });

  it('disposes one ordinary GLTF texture once across repeated materials while retaining transferred resources', () => {
    const texture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const disposed = vi.fn();
    texture.addEventListener('dispose', disposed);
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ map: texture })));
    root.add(new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshBasicMaterial({ map: texture })));
    disposeObject3DResources(root);
    expect(disposed).toHaveBeenCalledOnce();

    const retained = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const retainedDispose = vi.fn();
    retained.addEventListener('dispose', retainedDispose);
    const transferred = new THREE.Group();
    transferred.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ map: retained })));
    disposeObject3DResources(transferred, new Set([retained.uuid]));
    expect(retainedDispose).not.toHaveBeenCalled();
    retained.dispose();
  });

  it('assigns distinct customProgramCacheKey values to revision terrain materials', () => {
    stubCanvasDocument();
    const rev6 = terrainMaterial(6);
    const legacy = terrainMaterial(1);
    expect(rev6.customProgramCacheKey()).toBe('tideland-terrain-v1-rev6');
    expect(legacy.customProgramCacheKey()).toBe('tideland-terrain-v1-legacy');
    expect(rev6.customProgramCacheKey()).not.toBe(legacy.customProgramCacheKey());
    disposeMaterialTextures(rev6);
    disposeMaterialTextures(legacy);
  });
});
