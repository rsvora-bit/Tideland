import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { COAST_SHOWCASE_PROFILE, applyWorldProjection, coastCollider } from '../../../src/rendering/coastShowcase';
import { DEVELOPMENT_MATERIAL_VARIANTS } from '../../../src/rendering/developmentMaterialVariants';

describe('v0.19 coast showcase profile', () => {
  it('uses only existing approved material families at offered resolutions', () => {
    const p = COAST_SHOWCASE_PROFILE;
    const ids = [...p.terrain, ...p.rocks, p.bark, ...Object.values(p.surfaces).map(s => s.id), ...Object.values(p.dressing).map(s => s.id)];
    for (const id of ids) expect(DEVELOPMENT_MATERIAL_VARIANTS[id], id).toBeDefined();
    for (const id of p.terrain) expect(DEVELOPMENT_MATERIAL_VARIANTS[id].surface).toBe('terrain');
    for (const id of p.terrain) expect(DEVELOPMENT_MATERIAL_VARIANTS[id].availableResolutions).toContain(p.terrainQuality);
    for (const id of p.rocks) expect(DEVELOPMENT_MATERIAL_VARIANTS[id].surface).toBe('rock');
    expect(DEVELOPMENT_MATERIAL_VARIANTS[p.bark].surface).toBe('bark');
  });
  it('rotates local collision centers without rotating the half extents', () => {
    const bounds = new THREE.Box3(new THREE.Vector3(1, 0, -1), new THREE.Vector3(5, 2, 1));
    const box = coastCollider(bounds, new THREE.Vector3(10, 3, 20), Math.PI / 2);
    expect(box.position.x).toBeCloseTo(10);
    expect(box.position.y).toBeCloseTo(4);
    expect(box.position.z).toBeCloseTo(17);
    expect(box.halfExtents).toEqual({ x: 2, y: 1, z: 1 });
    expect(box.rotation).toBeCloseTo(Math.PI / 2);
  });
  it('world projection replaces UV maps and gets its own program key', () => {
    const t = new THREE.Texture(), m = new THREE.MeshStandardMaterial({ map: t });
    applyWorldProjection(m, { albedo: t, normal: t, roughness: t } as never, 2, 'triplanar');
    expect(m.map).toBeNull();
    expect(m.customProgramCacheKey()).toContain('tideland-coast-showcase-triplanar');
  });
});
