import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  ENV_ART_TEXTURE_BUDGET_BYTES,
  EnvArtMaterialRegistry,
  createEnvArtInstancedLod,
  evaluateEnvArtCacheBudget,
  measureLoadedTextures,
  selectEnvArtQualityTier,
} from '../../../src/rendering/envArtOptimization';

describe('envArtOptimization', () => {
  it('selects 512 for low/medium and 1024 for high/ultra', () => {
    expect(selectEnvArtQualityTier('low')).toBe(512);
    expect(selectEnvArtQualityTier('medium')).toBe(512);
    expect(selectEnvArtQualityTier('high')).toBe(1024);
    expect(selectEnvArtQualityTier('ultra')).toBe(1024);
  });

  it('measures unique loaded textures and evaluates 32 MiB budget', () => {
    const tex = new THREE.DataTexture(new Uint8Array(64 * 64 * 4), 64, 64, THREE.RGBAFormat);
    const mat = new THREE.MeshStandardMaterial({ map: tex });
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    const group = new THREE.Group();
    group.add(m1, m2);

    const inv = measureLoadedTextures(group);
    expect(inv.uniqueTextures).toBe(1);
    expect(inv.totalEstimatedBytes).toBeGreaterThan(0);

    const ok = evaluateEnvArtCacheBudget(inv.totalEstimatedBytes);
    expect(ok.pass).toBe(true);
    const over = evaluateEnvArtCacheBudget(ENV_ART_TEXTURE_BUDGET_BYTES + 1);
    expect(over.pass).toBe(false);

    tex.dispose();
    mat.dispose();
    m1.geometry.dispose();
    m2.geometry.dispose();
  });

  it('shares materials by key and builds instanced LOD meshes', () => {
    const reg = new EnvArtMaterialRegistry();
    const a = reg.acquire('bark', () => new THREE.MeshStandardMaterial());
    const b = reg.acquire('bark', () => new THREE.MeshStandardMaterial());
    expect(a).toBe(b);
    expect(reg.size).toBe(1);
    reg.release('bark');
    expect(reg.size).toBe(1);
    reg.release('bark');
    expect(reg.size).toBe(0);

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial();
    const inst = createEnvArtInstancedLod(geo, mat, [new THREE.Matrix4(), new THREE.Matrix4()]);
    expect(inst.count).toBe(2);
    geo.dispose();
    mat.dispose();
  });
});
