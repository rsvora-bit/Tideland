import { describe, expect, it } from 'vitest';
import { DETAIL_RULES, GROUND_LAYERS, GROUND_TILE, LANDMARK_RULES, groundWeights, placeCell, shoreBand, type PlacementWorld } from '../../../src/rendering/envArt/landscape/landscapeCatalog';
import { skyTone } from '../../../src/rendering/envArt/landscape/skyIdentity';
import details from '../../../assets-qa/env-art/models-land/details_shore.json';
import manifest from '../../../assets-qa/env-art/textures-land/manifest.json';

const world = (free = true): PlacementWorld => { const heightAt = (x: number, z: number) => x * .06 + Math.sin(z * .05) * .4; return { heightAt, slopeAt: () => .08, biomeAt: (x: number) => x < 60 ? 'COAST' : 'TEMPERATE FOREST', climateAt: (x: number) => ({ arid: 0, snow: 0, forest: x > 60 ? 1 : 0, marsh: 0 }), free: () => free }; };
const all = (w: PlacementWorld, rules = DETAIL_RULES, size = 8) => { const o = []; for (let x = -10; x < 24; x++) for (let z = -8; z < 8; z++) o.push(...placeCell(w, x, z, size, 731942, rules)); return o; };

describe('landscape ground', () => {
  it('keeps the total terrain weight for every input', () => {
    for (let k = 0; k < 400; k++) { const r = (n: number) => Math.abs(Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1, a = [r(1), r(2), r(3)], t = a[0]! + a[1]! + a[2]!;
      const w = groundWeights({ sand: a[0]! / t, rock: a[1]! / t, ground: a[2]! / t, arid: r(4), snow: 0, forest: r(5), marsh: r(6), height: r(7) * 80 - 4, steep: r(8) * .6, n1: r(9), n2: r(10), n3: r(11) }); const v = Object.values(w); expect(Math.min(...v)).toBeGreaterThan(-1e-9); expect(v.reduce((p, q) => p + q, 0)).toBeCloseTo(1, 6); }
  });
  it('matches the texture manifest', () => { expect(Object.keys(GROUND_TILE)).toEqual([...GROUND_LAYERS]); for (const l of GROUND_LAYERS) expect(JSON.stringify(manifest)).toContain(l); });
});
describe('landscape placement', () => {
  it('is deterministic and independent of the visiting order', () => { const w = world(); const a = placeCell(w, 5, 1, 8, 9, DETAIL_RULES); placeCell(w, 9, 9, 8, 9, DETAIL_RULES); expect(placeCell(w, 5, 1, 8, 9, DETAIL_RULES)).toEqual(a); });
  it('puts no vegetation or loose litter in the water and nothing above the ground', () => { const w = world(), p = all(w); expect(p.length).toBeGreaterThan(300); for (const q of p) { const g = w.heightAt(q.x, q.z); expect(q.y).toBeLessThanOrEqual(g + 1e-6); if (/flower|leaf|moss|mushroom|cones|twigs|kelp/.test(q.asset)) expect(g).toBeGreaterThanOrEqual(.7); } });
  it('keeps driftwood and boulders seated', () => { const w = world(), p = all(w, LANDMARK_RULES, 32); expect(p.some(q => q.asset.startsWith('driftwood'))).toBe(true); for (const q of p) expect(q.y).toBeLessThan(w.heightAt(q.x, q.z)); });
  it('respects reserved places', () => { expect(all(world(false))).toHaveLength(0); });
  it('orders the shore bands by height', () => { expect([-1, .3, 1, 2, 4, 9].map(h => shoreBand(h, 5))).toEqual(['sea', 'swash', 'strandline', 'berm', 'backshore', 'inland']); expect(shoreBand(1, 60)).toBe('inland'); });
  it('ships three falling LODs', () => { for (const a of Object.values(details) as { tris: number[] }[]) { expect(a.tris).toHaveLength(3); expect(a.tris[0]!).toBeGreaterThan(a.tris[2]!); } });
});
describe('sky identity', () => {
  const lum = (c: number[]) => c[0]! * .21 + c[1]! * .72 + c[2]! * .07;
  it('is finite and continuous over the whole day', () => { let prev = skyTone(-1, 0, 0, 0); for (let e = -1; e <= 1; e += .004) { const t = skyTone(e, .5, .3, .1); for (const v of Object.values(t).flat()) expect(Number.isFinite(v) && v >= 0).toBe(true); if (e > -.99) expect(Math.abs(lum(t.zenith) - lum(prev.zenith))).toBeLessThan(.03); prev = t; } });
  it('separates dawn from sunset and darkens storms and nights', () => { const dawn = skyTone(.04, 0, 0, 0), dusk = skyTone(.04, 1, 0, 0); expect(dusk.horizon[0] / dusk.horizon[2]).toBeGreaterThan(dawn.horizon[0] / dawn.horizon[2] * 1.5); expect(lum(skyTone(.8, 0, 1, 1).zenith)).toBeLessThan(lum(skyTone(.8, 0, 0, 0).zenith)); expect(lum(skyTone(-.6, 0, 1, 1).zenith)).toBeLessThan(.02); });
});
