import { describe, expect, it } from 'vitest';
import { contourInterval, contourLabels, hillshade, mapTerrain, paintRows, surfaceAt, type MapTerrain, type MapWindow } from '../../../src/ui/v19/mapRaster';
import { LAYERS, readLayers, toScreen, toWorld } from '../../../src/ui/v19/MapView';

/** A cone of 60 m on a square island of 400 m, falling to 20 m under the sea. */
function cone(side = 101, size = 400): MapTerrain {
  const heights = new Float32Array(side * side); for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) heights[j * side + i] = Math.max(-20, 60 - Math.hypot(i / (side - 1) - .5, j / (side - 1) - .5) * size * .4);
  return { size, side, heights, cover: new Uint8Array(side * side * 5) };
}
const view = (part: Partial<MapWindow> = {}): MapWindow => ({ x: -200, z: -200, scale: 1, width: 400, height: 400, density: 1, relief: false, contours: false, biomes: false, ...part });
function paint(t: MapTerrain, v: MapWindow): (x: number, z: number) => [number, number, number] {
  const data = new Uint8ClampedArray(v.width * v.height * 4); paintRows(t, v, data, 0, v.height);
  return (x, z) => { const o = (Math.floor((z - v.z) * v.scale) * v.width + Math.floor((x - v.x) * v.scale)) * 4; return [data[o]!, data[o + 1]!, data[o + 2]!]; };
}
const light = (c: readonly number[]) => c[0]! + c[1]! + c[2]!;

describe('map relief', () => {
  it('lights level ground neutrally, north-west slopes brightly and south-east slopes darkly', () => {
    expect(hillshade(0, 0)).toBeCloseTo(1, 10);
    // Ground that rises towards the south-east faces the light in the north-west.
    expect(hillshade(.3, .3)).toBeGreaterThan(1.1); expect(hillshade(-.3, -.3)).toBeLessThan(.7);
    // A ridge along the main light still shows two different sides.
    expect(Math.abs(hillshade(.3, -.3) - hillshade(-.3, .3))).toBeGreaterThan(.02);
  });
  it('follows the real heights and slopes of the grid', () => {
    const t = cone(), s = surfaceAt(t, 60, 0); expect(s.h).toBeCloseTo(36, 0); expect(s.dx).toBeCloseTo(-.4, 1); expect(s.dz).toBeCloseTo(0, 2);
  });
  it('paints sunlit and shaded sides, and tints the sea by depth', () => {
    const at = paint(cone(), view({ relief: true })); expect(light(at(-50, -50))).toBeGreaterThan(light(at(50, 50)) + 90);
    const plain = paint(cone(), view()); expect(light(plain(153, 0))).toBeGreaterThan(light(plain(163, 0))); expect(plain(163, 0)[2]).toBeGreaterThan(plain(163, 0)[0]);
  });
  it('paints the same pixels in slices as in one piece', () => {
    const t = cone(), v = view({ relief: true, contours: true, biomes: true }), a = new Uint8ClampedArray(640000), b = new Uint8ClampedArray(640000); paintRows(t, v, a, 0, 400); for (let y = 0; y < 400; y += 7) paintRows(t, v, b, y, Math.min(400, y + 7)); expect(b).toEqual(a);
  });
});

describe('map contours', () => {
  it('uses finer lines when the map is closer, with every fifth line strong', () => {
    const all = [.6, 2, 6].map(contourInterval); expect(all.map(c => c.step)).toEqual([10, 5, 2]); for (const c of all) expect(c.index / c.step).toBe(5);
  });
  it('draws lines at the right heights only', () => {
    const v = view({ scale: 3, width: 1200, height: 1200 }), lines = paint(cone(), { ...v, contours: true }), none = paint(cone(), v), darker = (x: number) => light(none(x, .2)) - light(lines(x, .2));
    // The cone falls .4 m per metre: 50 m lies 25 m from the top, 47.5 m lies between two lines.
    const near = (x: number) => Math.max(...[-.6, -.3, 0, .3, .6].map(o => darker(x + o))); expect(near(25)).toBeGreaterThan(60); expect(near(37.5)).toBeGreaterThan(20); expect(near(25)).toBeGreaterThan(near(37.5)); expect(near(31.2)).toBe(0);
  });
  it('puts height numbers on lines of that height, apart from each other and never upside down', () => {
    const t = cone(), labels = contourLabels(t, 30); expect(labels.length).toBeGreaterThan(5);
    for (const l of labels) { expect(l.height % 10 === 0 || l.height % 25 === 0).toBe(true); expect(surfaceAt(t, l.x, l.z).h).toBeCloseTo(l.height, 0); expect(Math.abs(l.angle)).toBeLessThanOrEqual(Math.PI / 2); }
    for (const a of labels) for (const b of labels) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(30);
  });
  it('copies the terrain, so the map never changes the world', () => {
    const heights = new Float32Array(9).fill(5), t = mapTerrain({ size: 10, resolution: 2, heights, surface: new Float32Array(27).fill(1), climate: new Float32Array(36), forestAt: () => 1 }); t.heights[0] = 99; expect(heights[0]).toBe(5); expect(t.cover[0]).toBe(255); expect(t.cover[3]).toBe(255);
  });
});

describe('map view', () => {
  it('returns the same world point for a screen point at every zoom', () => {
    for (const scale of [.37, 1.1, 5.2]) for (const p of [{ x: -812, z: 640 }, { x: 0, z: 0 }, { x: 17.25, z: -404.5 }]) { const s = toScreen(p, { x: 31, z: -77 }, scale, 1920, 1080), b = toWorld(s.x, s.y, { x: 31, z: -77 }, scale, 1920, 1080); expect(b.x).toBeCloseTo(p.x, 8); expect(b.z).toBeCloseTo(p.z, 8); }
  });
  it('shows every layer unless the player hid it', () => {
    for (const text of [null, '', 'null', '[]', '{', '{"relief":"no"}']) expect(Object.values(readLayers(text)).every(Boolean)).toBe(true);
    const some = readLayers('{"biomes":false,"other":1}'); expect(some.biomes).toBe(false); expect(Object.keys(some)).toEqual([...LAYERS]);
  });
});
