import { describe, expect, it } from 'vitest';
import { coastalClearOfBox, planCoastalComposition, type CoastalTerrain } from '../../../src/world/coastalComposition';

const terrain: CoastalTerrain = {
  seed: 731942, heightAt: () => 2, biomeAt: () => 'COAST', colliders: [],
};
const pois = [
  { id: 'poi-6', kind: 6, position: { x: 0, z: 0 } },
  { id: 'poi-5', kind: 5, position: { x: 0, z: 500 } },
];

describe('QA coastal composition', () => {
  it('creates five distinct deterministic compositions without changing POIs', () => {
    const before = structuredClone(pois);
    const sites = planCoastalComposition(terrain, pois, [], []);
    expect(sites.map(s => s.kind)).toEqual(['industrial-pier', 'wreck-yard', 'container-depot', 'rocky-cove', 'overgrown-works']);
    expect(sites.every(s => s.placements.length >= 3)).toBe(true);
    expect(planCoastalComposition(terrain, pois, [], [])).toEqual(sites);
    expect(planCoastalComposition({ ...terrain, seed: 42 }, pois, [], [])).not.toEqual(sites);
    expect(pois).toEqual(before);
  });
  it('keeps props separated from existing landmarks and one another', () => {
    const sites = planCoastalComposition(terrain, pois, [], []);
    const placed = sites.flatMap(s => s.placements);
    for (const [i, p] of placed.entries()) {
      for (const q of placed.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(p.radius + q.radius + .34);
      for (const poi of pois) expect(Math.hypot(p.x - poi.position.x, p.z - poi.position.z)).toBeGreaterThanOrEqual(p.radius + 8);
    }
  });
  it('respects rotated collider footprints and rejects submerged terrain', () => {
    const box = { position: { x: 0, y: 1, z: 0 }, halfExtents: { x: 5, y: 1, z: 1 }, rotation: Math.PI / 2 };
    expect(coastalClearOfBox({ x: 0, z: 4 }, .5, box)).toBe(false);
    expect(coastalClearOfBox({ x: 4, z: 0 }, .5, box)).toBe(true);
    expect(planCoastalComposition({ ...terrain, heightAt: () => -2 }, pois, [], [])).toEqual([]);
  });
  it('connects dry routes without passing through placed props', () => {
    const trail = Array.from({ length: 140 }, (_, i) => ({ x: i * 2 - 140, z: 35 }));
    const sites = planCoastalComposition(terrain, pois, [trail], []);
    expect(sites.some(s => s.access.length > 1)).toBe(true);
    for (const site of sites) for (const p of site.access) for (const prop of site.placements)
      expect(Math.hypot(p.x - prop.x, p.z - prop.z)).toBeGreaterThanOrEqual(prop.radius + 1);
  });
});
