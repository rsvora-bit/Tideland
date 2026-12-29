/**
 * Paints the island map from the real height grid of the terrain. Pure functions without DOM or Three.js: the worker and the
 * fallback on the main thread run the same code, and the tests can read single pixels.
 */
import { SNOW_BANDS, coverAt, placeTemperature } from '../../world/snow';

export interface MapTerrain {
  /** Edge of the island in metres and vertices along one side. */
  size: number; side: number; heights: Float32Array;
  /** Five bytes per vertex: rock, dry land, snow, forest, marsh. */
  cover: Uint8Array;
  /** 1 where a lake or a river lies; there is no surf. */
  fresh?: Uint8Array;
}
/** A window on the island: the world position of its top left corner, pixels per metre and what to paint. */
export interface MapWindow { x: number; z: number; scale: number; width: number; height: number; /** Pixels of the picture per pixel of the page. */ density: number; relief: boolean; contours: boolean; biomes: boolean; /** Lying snow by temperature, a digit for each band; empty without any. */ snow?: string }
export interface ContourLabel { x: number; z: number; height: number; /** Reading direction in radians, never upside down. */ angle: number }
type RGB = readonly [number, number, number];

export const OPEN_SEA: RGB = [40, 83, 95];
const COVER = 5;
/** Colour by depth and by height, in metres. */
const SEA: readonly (readonly [number, RGB])[] = [[0, [128, 176, 167]], [1.2, [104, 158, 155]], [4, [71, 126, 131]], [9, [49, 96, 107]], [16, OPEN_SEA]];
const LAND: readonly (readonly [number, RGB])[] = [[0, [216, 201, 160]], [2.6, [205, 194, 150]], [5, [157, 166, 117]], [18, [173, 176, 125]], [34, [197, 184, 137]], [52, [203, 187, 155]], [75, [226, 222, 211]], [110, [244, 243, 238]]];
const BIOME = { sand: [216, 201, 160], meadow: [146, 163, 101], forest: [92, 128, 82], arid: [196, 166, 108], snow: [232, 235, 232], marsh: [113, 137, 108], rock: [152, 148, 137] } as const satisfies Record<string, RGB>;
/** The same colours in typed arrays, which keeps the inner loop free of boxed numbers. */
const [SAND, MEADOW, FOREST, ARID, SNOW, MARSH, ROCK, INK, COAST, PALE, DEEP] = [...Object.values(BIOME), [58, 42, 28], [28, 52, 54], [240, 234, 218], OPEN_SEA].map(c => Float64Array.from(c)) as [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array];

const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function blend(c: Float64Array, to: Float64Array, amount: number): void { if (amount <= 0) return; c[0]! += (to[0] - c[0]!) * amount; c[1]! += (to[1] - c[1]!) * amount; c[2]! += (to[2] - c[2]!) * amount; }
const share = (mixed: Float64Array, k: number, e0: number, f: number) => mixed[k]! * e0 + mixed[k + COVER]! * f;
function ramp(stops: readonly (readonly [number, RGB])[], v: number, out: Float64Array): void {
  let i = 1; while (i < stops.length - 1 && v > stops[i]![0]) i++;
  const [a, ca] = stops[i - 1]!, [b, cb] = stops[i]!, t = clamp((v - a) / (b - a), 0, 1);
  for (let k = 0; k < 3; k++) out[k] = ca[k]! + (cb[k]! - ca[k]!) * t;
}

/** Metres between two contour lines for a zoom, and how many of them make a strong one. */
export function contourInterval(pixelsPerMetre: number): { step: number; index: number } {
  return pixelsPerMetre < 1.25 ? { step: 10, index: 50 } : pixelsPerMetre < 3.4 ? { step: 5, index: 25 } : { step: 2, index: 10 };
}

/** Light on a slope, 1 on level ground. Four lamps keep ridges readable that lie along the main light from the north-west. */
export function hillshade(dx: number, dz: number, steep = 1.7): number {
  const x = -dx * steep, z = -dz * steep, n = 1 / Math.sqrt(x * x + z * z + 1);
  return (.55 * lamp(-.5 * x - .5 * z, n) + .17 * lamp(-UP * x, n) + .17 * lamp(-UP * z, n) + .11 * lamp(.5 * z - .5 * x, n)) / UP;
}
const UP = Math.SQRT1_2;
const lamp = (towards: number, n: number) => { const v = (towards + UP) * n; return v > 0 ? v : 0; };

/** Smooth surface through the grid: cubic B-spline weights for a value and its slope. */
function spline(t: number, w: Float64Array, d: Float64Array, o: number): void {
  const s = 1 - t; w[o] = s * s * s / 6; w[o + 1] = (3 * t * t * t - 6 * t * t + 4) / 6; w[o + 2] = (3 * s * s * s - 6 * s * s + 4) / 6; w[o + 3] = t * t * t / 6;
  d[o] = -s * s / 2; d[o + 1] = (3 * t * t - 4 * t) / 2; d[o + 2] = (4 * s - 3 * s * s) / 2; d[o + 3] = t * t / 2;
}
const W = new Float64Array(8), D = new Float64Array(8);
/** Height and slope of the drawn surface at a world position. */
export function surfaceAt(t: MapTerrain, x: number, z: number): { h: number; dx: number; dz: number } {
  const cell = t.size / (t.side - 1), u = clamp((x + t.size / 2) / cell, 0, t.side - 1), v = clamp((z + t.size / 2) / cell, 0, t.side - 1), i = Math.min(t.side - 2, Math.floor(u)), j = Math.min(t.side - 2, Math.floor(v)), at = (k: number) => clamp(k, 0, t.side - 1);
  spline(u - i, W, D, 0); spline(v - j, W, D, 4); let h = 0, dx = 0, dz = 0;
  for (let b = 0; b < 4; b++) { const row = at(j - 1 + b) * t.side; for (let a = 0; a < 4; a++) { const y = t.heights[row + at(i - 1 + a)]!; h += y * W[a]! * W[4 + b]!; dx += y * D[a]! * W[4 + b]!; dz += y * W[a]! * D[4 + b]!; } }
  return { h, dx: dx / cell, dz: dz / cell };
}

/** Paints rows `from` to `to` of a window into RGBA bytes of the whole window. */
export function paintRows(t: MapTerrain, view: MapWindow, data: Uint8ClampedArray, from: number, to: number): void {
  const { width, scale, density } = view, side = t.side, half = t.size / 2, cell = t.size / (side - 1), heights = t.heights, cover = t.cover;
  const { step, index } = contourInterval(scale / density), line = density * .5, melt = t.size * .075, lying = view.snow?.length === SNOW_BANDS ? [...view.snow].map(d => Number(d) / 9) : null;
  // Horizontal weights are the same for every row.
  const col = new Int32Array(width), wx = new Float64Array(width * 4), dx = new Float64Array(width * 4), fx = new Float64Array(width), inside = new Float64Array(width);
  for (let px = 0; px < width; px++) { const x = view.x + (px + .5) / scale, u = clamp((x + half) / cell, 0, side - 1), i = Math.min(side - 2, Math.floor(u)); col[px] = i; fx[px] = u - i; spline(u - i, wx, dx, px * 4); inside[px] = half - Math.abs(x); }
  const row = new Float64Array(side + 2), slope = new Float64Array(side + 2), wz = new Float64Array(4), dz = new Float64Array(4), mixed = new Float64Array(side * COVER), c = new Float64Array(3);
  const i0 = Math.max(0, col[0]! - 1), i1 = Math.min(side - 1, col[width - 1]! + 3);
  // One call per row lets the engine optimise the loop after the first few rows.
  const paintRow = (py: number): void => {
    const z = view.z + (py + .5) / scale, v = clamp((z + half) / cell, 0, side - 1), j = Math.min(side - 2, Math.floor(v)), fz = v - j, edgeZ = half - Math.abs(z); spline(fz, wz, dz, 0);
    const r0 = Math.max(0, j - 1) * side, r1 = j * side, r2 = (j + 1) * side, r3 = Math.min(side - 1, j + 2) * side;
    // row[k + 1] is column k, with the border column repeated outside.
    for (let i = i0; i <= i1; i++) { const a = heights[r0 + i]!, b = heights[r1 + i]!, d = heights[r2 + i]!, e = heights[r3 + i]!; row[i + 1] = a * wz[0]! + b * wz[1]! + d * wz[2]! + e * wz[3]!; slope[i + 1] = a * dz[0]! + b * dz[1]! + d * dz[2]! + e * dz[3]!; }
    row[0] = row[1]!; slope[0] = slope[1]!; row[side + 1] = row[side]!; slope[side + 1] = slope[side]!;
    if (view.biomes) for (let k = i0 * COVER; k < (i1 + 1) * COVER; k++) mixed[k] = cover[r1 * COVER + k]! * (1 - fz) + cover[r2 * COVER + k]! * fz;
    for (let px = 0; px < width; px++) {
      const o = (py * width + px) * 4, edge = Math.min(inside[px]!, edgeZ); data[o + 3] = 255;
      if (edge <= 0) { data[o] = OPEN_SEA[0]; data[o + 1] = OPEN_SEA[1]; data[o + 2] = OPEN_SEA[2]; continue; }
      const i = col[px]!, q = px * 4, a = row[i]!, b = row[i + 1]!, d = row[i + 2]!, e = row[i + 3]!;
      const h = a * wx[q]! + b * wx[q + 1]! + d * wx[q + 2]! + e * wx[q + 3]!, gx = (a * dx[q]! + b * dx[q + 1]! + d * dx[q + 2]! + e * dx[q + 3]!) / cell, gz = (slope[i]! * wx[q]! + slope[i + 1]! * wx[q + 1]! + slope[i + 2]! * wx[q + 2]! + slope[i + 3]! * wx[q + 3]!) / cell;
      const wet = h < 0; if (wet) ramp(SEA, -h, c);
      else if (!view.biomes) ramp(LAND, h, c);
      else {
        const k = i * COVER, f = fx[px]! / 255, e0 = 1 / 255 - f;
        c.set(MEADOW); blend(c, FOREST, share(mixed, k + 3, e0, f)); blend(c, MARSH, share(mixed, k + 4, e0, f)); blend(c, ARID, share(mixed, k + 1, e0, f)); blend(c, ROCK, share(mixed, k + 0, e0, f) * .82); blend(c, SNOW, share(mixed, k + 2, e0, f)); blend(c, SAND, 1 - smooth(1.9, 3.9, h));
        // Height keeps lifting the tone, so a high meadow never reads as a low one.
        blend(c, PALE, smooth(8, 70, h) * .2);
      }
      if (lying && !wet) { const steep = gx * gx + gz * gz, s = coverAt(lying, placeTemperature(view.x + (px + .5) / scale, h, z, t.size)) * (1 - smooth(.7, 2.6, steep)) * smooth(.3, 1.6, h); if (s > 0) blend(c, SNOW, s * .92); }
      if (view.relief) {
        const light = hillshade(gx, gz, wet ? .6 : 1.7);
        if (light < 1) { /* Deep shade levels off, so lines and colours stay readable in it. */ const d = 1 - light, k = d / (1 + d * .75) * (wet ? .6 : 1); c[0]! *= 1 - k * .98; c[1]! *= 1 - k * .88; c[2]! *= 1 - k * .7; }
        else { const k = clamp((light - 1) * 1.35, 0, .55); c[0]! += (255 - c[0]!) * k; c[1]! += (250 - c[1]!) * k; c[2]! += (228 - c[2]!) * k; }
      }
      const grade = Math.sqrt(gx * gx + gz * gz);
      if (view.contours && !wet && grade > .012 && h > step * .5) {
        const at = h / step, near = Math.round(at), strong = near * step % index === 0, off = Math.abs(at - near) * step / grade * scale, wide = line * (strong ? 1.5 : .85);
        // Lines that would touch on a cliff fade out; the strong ones stay longer.
        const room = step / grade * scale / density, alpha = clamp(wide + .5 - off, 0, 1) * (strong ? .78 * smooth(1.1, 2.6, room * 2) : .5 * smooth(2, 5, room));
        if (alpha > 0) blend(c, INK, alpha);
      }
      // Coast: a dark line on the land side and a pale edge of shallow water.
      const shore = Math.abs(h) / Math.max(grade, .02) * scale, coast = clamp(line * 1.5 + .5 - shore, 0, 1) * .72; if (coast > 0) blend(c, COAST, coast);
      // The sea fades into the open water around the map; an islet at the border stays whole.
      const fade = wet ? melt : melt * .1; if (edge < fade) blend(c, DEEP, 1 - smooth(0, fade, edge));
      data[o] = c[0]!; data[o + 1] = c[1]!; data[o + 2] = c[2]!;
    }
  };
  for (let py = from; py < to; py++) paintRow(py);
}

/** Places for height numbers on the strong contours, spread over the island with the best first. */
export function contourLabels(t: MapTerrain, spacing = 26): ContourLabel[] {
  const cell = t.size / (t.side - 1), half = t.size / 2, found: (ContourLabel & { rank: number })[] = [];
  for (let j = 2; j < t.side - 2; j++) for (let i = 2; i < t.side - 3; i++) {
    const a = t.heights[j * t.side + i]!, b = t.heights[j * t.side + i + 1]!; if (a < 4 && b < 4 || a === b) continue;
    for (const every of [10, 25]) {
      const level = Math.ceil(Math.min(a, b) / every) * every; if (level < every || level > Math.max(a, b) || every === 25 && level % 10 === 0) continue;
      const x = -half + (i + (level - a) / (b - a)) * cell, z = -half + j * cell, s = surfaceAt(t, x, z), grade = Math.hypot(s.dx, s.dz); if (grade < .07 || grade > .6) continue;
      let angle = Math.atan2(s.dx, -s.dz); if (angle > Math.PI / 2) angle -= Math.PI; else if (angle <= -Math.PI / 2) angle += Math.PI;
      // Numbers lie best on even, gentle slopes and read best when they are nearly level.
      const next = surfaceAt(t, x + Math.cos(angle) * 12, z + Math.sin(angle) * 12); found.push({ x, z, height: level, angle, rank: Math.abs(next.h - s.h) * .5 + Math.abs(angle) * .35 + grade });
    }
  }
  found.sort((a, b) => a.rank - b.rank); const taken = new Map<string, ContourLabel[]>(), out: ContourLabel[] = [];
  for (const { rank: _rank, ...f } of found) {
    const cx = Math.floor(f.x / spacing), cz = Math.floor(f.z / spacing); let free = true;
    for (let u = -1; u <= 1 && free; u++) for (let v = -1; v <= 1 && free; v++) free = !(taken.get(`${cx + u},${cz + v}`) ?? []).some(o => Math.hypot(o.x - f.x, o.z - f.z) < spacing);
    if (!free) continue; const key = `${cx},${cz}`; taken.set(key, [...taken.get(key) ?? [], f]); out.push(f);
  }
  return out;
}

/** Copies what the map needs out of the live terrain; takes a few milliseconds. */
export function mapTerrain(source: { size: number; resolution: number; heights: Float32Array; surface: ArrayLike<number>; climate: ArrayLike<number>; /** Worlds before generation 5 keep their forest in noise, not in the climate. */ forestAt?: (x: number, z: number) => number }): MapTerrain {
  const side = source.resolution + 1, cover = new Uint8Array(side * side * COVER), heights = source.heights.slice(), byte = (v: number) => Math.round(clamp(v, 0, 1) * 255);
  for (let i = 0; i < side * side; i++) { cover[i * COVER] = byte(source.surface[i * 3 + 1]!); for (let k = 0; k < 4; k++) cover[i * COVER + 1 + k] = byte(source.climate[i * 4 + k]!); }
  if (source.forestAt) {
    const every = 4, cell = source.size / source.resolution, n = Math.ceil(source.resolution / every) + 1, coarse = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) coarse[j * n + i] = smooth(.38, .56, source.forestAt(i * every * cell - source.size / 2, j * every * cell - source.size / 2));
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) { const a = Math.min(n - 2, Math.floor(i / every)), b = Math.min(n - 2, Math.floor(j / every)), u = i / every - a, v = j / every - b, p = b * n + a; cover[(j * side + i) * COVER + 3] = byte((coarse[p]! * (1 - u) + coarse[p + 1]! * u) * (1 - v) + (coarse[p + n]! * (1 - u) + coarse[p + n + 1]! * u) * v); }
  }
  return { size: source.size, side, heights, cover };
}
