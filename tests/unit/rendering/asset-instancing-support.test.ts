import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SharedMaterialPool, createInstancedLodBatch } from '../../../src/rendering/assetInstancingSupport';

describe('assetInstancingSupport', () => {
  it('shares materials by key and disposes only when refcount reaches zero', () => {
    const pool = new SharedMaterialPool();
    const m1 = pool.acquire('pine-bark', () => new THREE.MeshStandardMaterial({ color: 0x665544 }));
    const m2 = pool.acquire('pine-bark', () => new THREE.MeshStandardMaterial({ color: 0x111111 }));
    expect(m1).toBe(m2);
    expect(pool.size).toBe(1);
    pool.release('pine-bark');
    expect(pool.size).toBe(1);
    pool.release('pine-bark');
    expect(pool.size).toBe(0);
  });

  it('creates an instanced LOD batch with matrices and colors', () => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial();
    const m = new THREE.Matrix4().makeTranslation(2, 3, 4);
    const c = new THREE.Color(0x88aa66);
    const batch = createInstancedLodBatch(1, geo, mat, [m], [c]);
    expect(batch.lod).toBe(1);
    expect(batch.mesh.count).toBe(1);
    geo.dispose();
    mat.dispose();
  });
});
