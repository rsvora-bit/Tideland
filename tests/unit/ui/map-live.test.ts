import { describe, expect, it } from 'vitest';
import type { MapTerrain } from '../../../src/ui/v19/mapRaster';
import { mapTerrain, paintRows, type MapWindow } from '../../../src/ui/v19/mapRaster';
import { cloudDrift, cloudNoise, firstAt, hull, lampShare, packPlants, pieceCorners, skyWash, snowWord, solidOutlines, waveCrest, waveLines, WAVE_DEPTHS, type MapSky } from '../../../src/ui/v19/mapLive';
import { SNOW_BANDS } from '../../../src/world/snow';

const sky = (part: Partial<MapSky> = {}): MapSky => ({ daylight: 1, timeOfDay: 12, rain: 0, storm: 0, snow: 0, blend: 0, wind: 1, ...part });
function cone(side = 101, size = 400): MapTerrain {
  const heights = new Float32Array(side * side); for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) heights[j * side + i] = Math.max(-20, 60 - Math.hypot(i / (side - 1) - .5, j / (side - 1) - .5) * size * .4);
  return { size, side, heights, cover: new Uint8Array(side * side * 5) };
}
const view = (part: Partial<MapWindow> = {}): MapWindow => ({ x: -200, z: -200, scale: 1, width: 400, height: 400, density: 1, relief: false, contours: false, biomes: false, ...part });

describe('hour of the map', () => {
  it('leaves a clear day alone, warms the twilight and darkens the night', () => {
    expect(skyWash(sky())).toEqual([]);
    const night = skyWash(sky({ daylight: 0 })), dusk = skyWash(sky({ daylight: .5 })); expect(night[0]!.a).toBeGreaterThan(.5); expect(night[0]!.b).toBeGreaterThan(night[0]!.r);
    expect(dusk.some(w => w.r > w.b * 2)).toBe(true); expect(night.some(w => w.r > w.b * 2)).toBe(false);
    for (const d of [0, .2, .5, .8, 1]) for (const w of skyWash(sky({ daylight: d, storm: 1, rain: 1 }))) expect(w.a).toBeLessThanOrEqual(.65);
  });
  it('lights lamps from dusk on', () => { expect(lampShare(1)).toBe(0); expect(lampShare(.7)).toBe(0); expect(lampShare(0)).toBe(1); expect(lampShare(.35)).toBeGreaterThan(lampShare(.5)); });
  it('keeps the same word for the same snow, so nothing is painted twice', () => {
    expect(snowWord(undefined)).toBe(''); expect(snowWord(Array<number>(SNOW_BANDS).fill(0))).toBe(''); const some = Array.from({ length: SNOW_BANDS }, (_, i) => i < 6 ? 1 : 0); expect(snowWord(some)).toBe('9999990000000000'); expect(snowWord(some.map(v => v * .999))).toBe(snowWord(some));
  });
});

describe('snow in the relief', () => {
  const pixel = (snow: string, x: number, z: number) => { const t = cone(), v = view({ snow }), d = new Uint8ClampedArray(640000); paintRows(t, v, d, 0, 400); const o = ((z + 200) * 400 + x + 200) * 4; return d[o]! + d[o + 1]! + d[o + 2]!; };
  it('whitens land, leaves the sea and an island without snow as they were', () => {
    const full = '9'.repeat(SNOW_BANDS), none = '0'.repeat(SNOW_BANDS); expect(pixel(full, 20, 20)).toBeGreaterThan(pixel('', 20, 20) + 60); expect(pixel(full, 190, 0)).toBe(pixel('', 190, 0)); expect(pixel(none, 20, 20)).toBe(pixel('', 20, 20));
  });
});

describe('surf', () => {
  it('follows the depth along the open coast and leaves lakes calm', () => {
    const t = cone(), lines = waveLines(t); expect(lines).toHaveLength(WAVE_DEPTHS.length);
    lines.forEach((l, i) => { expect(l.length).toBeGreaterThan(80); expect(l.length % 4).toBe(0); for (let q = 0; q < l.length; q += 2) expect(60 - Math.hypot(l[q]!, l[q + 1]!) * .4).toBeCloseTo(-WAVE_DEPTHS[i]!, 0); });
    expect(waveLines({ ...t, fresh: new Uint8Array(t.side * t.side).fill(1) }).every(l => l.length === 0)).toBe(true); expect(mapTerrain).toBeTypeOf('function');
  });
  it('walks towards the beach and never flashes', () => { for (let l = 0; l < 5; l++) for (let s = 0; s < 20; s += .066) { const a = waveCrest(l, s); expect(a).toBeGreaterThanOrEqual(0); expect(a).toBeLessThanOrEqual(1); expect(Math.abs(waveCrest(l, s + .066) - a)).toBeLessThan(.05); } });
});

describe('clouds', () => {
  it('join at the edges of their tile and drift with the wind', () => {
    for (const v of [0, .3, .77]) { expect(cloudNoise(0, v)).toBeCloseTo(cloudNoise(1, v), 9); expect(cloudNoise(v, 0)).toBeCloseTo(cloudNoise(v, 1), 9); }
    expect(cloudDrift(10, 2).x).toBeGreaterThan(cloudDrift(10, 0).x);
  });
});

describe('real outlines', () => {
  it('makes a convex outline', () => { const h = hull([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 2 }, { x: 0, z: 2 }, { x: 1, z: 1 }, { x: 1, z: 0 }]); expect(h).toHaveLength(4); });
  it('reads the corners of solid parts and leaves out what lies below the ground', () => {
    const box = (y: number) => Float32Array.from([0, y, 0, 2, y, 0, 2, y, 1, 0, y, 1, 0, y - 1, 0, 2, y - 1, 1]); const all = solidOutlines([{ hulls: [box(14)] }, { hulls: [box(10)] }, {}, { hulls: [box(12)] }], 10);
    expect(all.map(o => o.top)).toEqual([2, 4]); expect(all[0]!.points).toHaveLength(4);
  });
  it('turns a building piece like its model', () => { const p = pieceCorners({ pieceType: 'wall', position: { x: 5, y: 0, z: 7 }, rotation: Math.PI / 2 }); expect(Math.max(...p.map(q => q.z)) - Math.min(...p.map(q => q.z))).toBeCloseTo(3, 5); expect(Math.max(...p.map(q => q.x)) - Math.min(...p.map(q => q.x))).toBeLessThan(.5); });
});

describe('trees and rocks', () => {
  const trees = Array.from({ length: 200 }, (_, i) => ({ id: `t${i}`, position: { x: (i * 37) % 200 - 100, z: i % 90 }, scale: 1 }));
  it('leaves out felled trees and small stones, sorted for a quick look-up', () => {
    const all = packPlants(trees, [{ position: { x: 3, z: 3 }, scale: { x: 2, z: 1 } }, { position: { x: 4, z: 3 }, scale: { x: .3, z: .4 } }], { t3: 0, t4: 2 }); expect(all.length / 4).toBe(200);
    for (let i = 4; i < all.length; i += 4) expect(all[i]!).toBeGreaterThanOrEqual(all[i - 4]!); const k = firstAt(all, 0); expect(all[k * 4]!).toBeGreaterThanOrEqual(0); expect(all[(k - 1) * 4]!).toBeLessThan(0);
  });
});
