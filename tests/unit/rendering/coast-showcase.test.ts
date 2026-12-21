import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { COAST_SHOWCASE_PROFILE, applyWorldProjection } from '../../../src/rendering/coastShowcase';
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
  it('world projection replaces UV maps and gets its own program key', () => {
    const t = new THREE.Texture(), m = new THREE.MeshStandardMaterial({ map: t });
    applyWorldProjection(m, { albedo: t, normal: t, roughness: t } as never, 2, 'triplanar');
    expect(m.map).toBeNull();
    expect(m.customProgramCacheKey()).toContain('tideland-coast-showcase-triplanar');
  });
});
