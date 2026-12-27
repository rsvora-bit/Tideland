import type { Structure } from '../../core/types';
import { DECK_PIECES, GROUND_PIECES, outline, WALL_PIECES } from '../../building/shapes';
import type { MapTerrain } from './mapRaster';
import type { Pen } from './mapRailway';

/** What makes the map a living one: the time of day, lights, power lines, clouds, waves, and the real outlines of buildings, trees and rocks. The pure parts are tested without a canvas. */
type P = { x: number; z: number };
export interface MapSky { /** 0 night to 1 day. */ daylight: number; timeOfDay: number; rain: number; storm: number; snow: number; /** Clouds of the weather, 0 to 1. */ blend: number; wind: number; /** Lying snow by temperature, see snow.ts; missing where it never snows. */ snowCover?: readonly number[] }
export type MapLightKind = 'lamp' | 'fire' | 'place' | 'station' | 'beam' | 'lighthouse';
/** `yaw` is the way a head lamp points. */
export interface MapLight extends P { kind: MapLightKind; yaw?: number }
export interface MapLine { a: P; b: P }
export interface MapOutline { /** Top above the ground, for the order and the tone. */ top: number; points: readonly P[] }

const clamp = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v;
/** The colours that lie over the map: blue in the night, warm in the twilight, grey in a storm. A clear day has none. */
export function skyWash(sky: MapSky): { r: number; g: number; b: number; a: number }[] {
  const day = clamp(sky.daylight), night = (1 - day) ** 1.4 * .62, twilight = 4 * day * (1 - day) * .17, grey = clamp(sky.storm) * .18 + clamp(sky.rain) * .07;
  return [{ r: 9, g: 18, b: 42, a: night }, { r: 226, g: 122, b: 58, a: twilight }, { r: 70, g: 82, b: 92, a: grey * day }].filter(w => w.a > .01);
}
/** How strongly lamps show on the map. */
export const lampShare = (daylight: number): number => { const t = clamp((.62 - daylight) / .5); return t * t * (3 - 2 * t); };
/** Sixteen numbers in one word, so a picture is painted again only when the snow has really changed. */
export const snowWord = (cover: readonly number[] | undefined): string => !cover || cover.every(v => v < .06) ? '' : cover.map(v => Math.round(clamp(v) * 9)).join('');

/** Convex outline of points, counter-clockwise. */
export function hull(points: readonly P[]): P[] {
  const p = [...points].sort((a, b) => a.x - b.x || a.z - b.z), cross = (o: P, a: P, b: P) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x), half = (list: P[]) => { const out: P[] = []; for (const q of list) { while (out.length > 1 && cross(out[out.length - 2]!, out[out.length - 1]!, q) <= 1e-9) out.pop(); out.push(q); } out.pop(); return out; };
  return p.length < 3 ? p : [...half(p), ...half(p.reverse())];
}
/** Outlines of the solid parts of a building from the corners the physics uses, low ones first. */
export function solidOutlines(solids: readonly { hulls?: readonly Float32Array[] }[], ground: number): MapOutline[] {
  return solids.flatMap(s => (s.hulls ?? []).map(h => { const points: P[] = []; let top = -Infinity; for (let i = 0; i < h.length; i += 3) { points.push({ x: h[i]!, z: h[i + 2]! }); top = Math.max(top, h[i + 1]!); } return { top: top - ground, points: hull(points) }; })).filter(o => o.points.length > 2 && o.top > .12).sort((a, b) => a.top - b.top);
}

/** Trees and rocks as four numbers each: x, z, radius, and 0 for a tree or 1 for a rock. Sorted by x, so a view finds its part at once. */
export function packPlants(trees: readonly { position: P; scale: number; id: string }[], rocks: readonly { position: P; scale: { x: number; z: number } }[], left: Readonly<Record<string, number>>): Float32Array {
  const list = [...trees.filter(t => left[t.id] !== 0).map(t => [t.position.x, t.position.z, 1.7 * t.scale, 0]), ...rocks.map(r => [r.position.x, r.position.z, Math.max(r.scale.x, r.scale.z), 1]).filter(r => r[2]! > .9)].sort((a, b) => a[0]! - b[0]!);
  return Float32Array.from(list.flat());
}
/** First entry whose x is not below `x`. */
export function firstAt(plants: Float32Array, x: number): number { let a = 0, b = plants.length / 4; while (a < b) { const m = a + b >> 1; if (plants[m * 4]! < x) a = m + 1; else b = m; } return a; }
export function drawPlants({ c, X, Y }: Pen, plants: Float32Array, view: { x0: number; x1: number; z0: number; z1: number }, k: number): number {
  let shown = 0; const crowns = new Path2D(), lit = new Path2D(), rocks = new Path2D();
  for (let i = firstAt(plants, view.x0 - 6) * 4; i < plants.length && plants[i]! < view.x1 + 6; i += 4) {
    const z = plants[i + 1]!; if (z < view.z0 - 6 || z > view.z1 + 6) continue; shown++; const x = X(plants[i]!), y = Y(z), r = Math.max(1.2, plants[i + 2]! * k);
    if (plants[i + 3]) { rocks.moveTo(x + r, y + r * .1); for (const [a, b] of [[.35, .75], [-.5, .8], [-.95, .1], [-.55, -.7], [.4, -.8]] as const) rocks.lineTo(x + r * a, y + r * b); rocks.closePath(); }
    else { crowns.moveTo(x + r, y); crowns.arc(x, y, r, 0, 6.2832); if (r > 4) { lit.moveTo(x - r * .28 + r * .45, y - r * .28); lit.arc(x - r * .28, y - r * .28, r * .45, 0, 6.2832); } }
  }
  c.fillStyle = 'rgb(44 74 44 / 82%)'; c.fill(crowns); c.lineWidth = 1; c.strokeStyle = 'rgb(18 32 20 / 70%)'; c.stroke(crowns); c.fillStyle = 'rgb(116 150 88 / 55%)'; c.fill(lit);
  c.fillStyle = '#8f8b80'; c.fill(rocks); c.strokeStyle = 'rgb(48 44 38 / 80%)'; c.stroke(rocks); return shown;
}

const poly = (c: CanvasRenderingContext2D, points: readonly P[], X: (x: number) => number, Y: (z: number) => number) => { c.beginPath(); points.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z))); c.closePath(); };
export function drawOutlines({ c, X, Y }: Pen, outlines: readonly MapOutline[]): void {
  c.lineWidth = 1; for (const o of outlines) { const t = clamp(o.top / 6); poly(c, o.points, X, Y); c.fillStyle = `rgb(${96 + t * 74} ${92 + t * 66} ${84 + t * 48})`; c.fill(); c.strokeStyle = 'rgb(24 20 16 / 70%)'; c.stroke(); }
}
const GRADE = { wood: ['#a67c4c', '#4c3318'], stone: ['#a9a598', '#4b483f'], metal: ['#87a0ab', '#25343c'], armored: ['#59656e', '#0f1519'] } as const;
/** Corners of a piece in the world, turned the way the model is. */
export function pieceCorners(s: Pick<Structure, 'pieceType' | 'position' | 'rotation'>): P[] { const sin = Math.sin(s.rotation), cos = Math.cos(s.rotation); return outline(s.pieceType).map(([x, z]) => ({ x: s.position.x + x * cos + z * sin, z: s.position.z - x * sin + z * cos })); }
const rank = (s: Structure) => GROUND_PIECES.has(s.pieceType) ? 0 : DECK_PIECES.has(s.pieceType) ? 1 : s.pieceType === 'stairs' || s.pieceType === 'ramp' ? 2 : 3;
/** The player's own building: floors by their material, walls as strong lines, higher floors over lower ones. */
export function drawStructures(pen: Pen, list: readonly Structure[], view: { x0: number; x1: number; z0: number; z1: number }): void {
  const { c, X, Y } = pen, near = list.filter(s => s.position.x > view.x0 - 4 && s.position.x < view.x1 + 4 && s.position.z > view.z0 - 4 && s.position.z < view.z1 + 4).sort((a, b) => a.position.y - b.position.y || rank(a) - rank(b));
  for (const s of near) { const [fill, edge] = GRADE[s.grade ?? 'wood'], wall = WALL_PIECES.has(s.pieceType) || s.pieceType === 'door' || s.pieceType === 'shutter'; poly(c, pieceCorners(s), X, Y); c.globalAlpha = rank(s) === 1 ? .8 : 1; c.fillStyle = wall ? edge : fill; c.fill(); c.globalAlpha = 1; c.lineWidth = wall ? 1.6 : 1; c.strokeStyle = edge; c.stroke(); }
}

/** The colours of the hour over the land. */
export function drawWash(c: CanvasRenderingContext2D, sky: MapSky, w: number, h: number): void { for (const { r, g, b, a } of skyWash(sky)) { c.fillStyle = `rgb(${r} ${g} ${b} / ${(a * 100).toFixed(1)}%)`; c.fillRect(0, 0, w, h); } }
const REACH: Record<MapLightKind, number> = { lamp: 15, fire: 13, place: 24, station: 22, beam: 46, lighthouse: 150 }, TONE: Record<MapLightKind, string> = { lamp: '255 214 138', fire: '255 142 62', place: '255 222 160', station: '222 232 255', beam: '255 240 205', lighthouse: '255 240 196' };
const sprites = new Map<string, HTMLCanvasElement>();
/** One soft disc per colour; drawing it is much cheaper than a gradient per lamp. */
function glow(tone: string): HTMLCanvasElement { let s = sprites.get(tone); if (!s) { s = document.createElement('canvas'); s.width = s.height = 96; const c = s.getContext('2d')!, g = c.createRadialGradient(48, 48, 0, 48, 48, 48); g.addColorStop(0, `rgb(${tone} / 85%)`); g.addColorStop(.25, `rgb(${tone} / 40%)`); g.addColorStop(1, `rgb(${tone} / 0%)`); c.fillStyle = g; c.fillRect(0, 0, 96, 96); sprites.set(tone, s); } return s; }
export function drawLights({ c, X, Y, u }: Pen, lights: readonly MapLight[], k: number, share: number, time: number, w: number, h: number): void {
  if (share <= .01) return; c.save(); c.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const x = X(l.x), y = Y(l.z), r = Math.max(u * .55, REACH[l.kind] * k); if (x < -r || y < -r || x > w + r || y > h + r) continue; const tone = TONE[l.kind], flicker = l.kind === 'fire' ? .86 + .14 * Math.sin(time * 7 + l.x) : 1;
    // A lighthouse turns two arms, an engine throws one ahead of it.
    if (l.kind === 'lighthouse' || l.kind === 'beam') for (const yaw of l.kind === 'beam' ? [l.yaw ?? 0] : [time * .5, time * .5 + Math.PI]) { const g = c.createRadialGradient(x, y, 0, x, y, r), wide = l.kind === 'beam' ? .3 : .13, a = Math.PI / 2 - yaw; g.addColorStop(0, `rgb(${tone} / 62%)`); g.addColorStop(1, `rgb(${tone} / 0%)`); c.globalAlpha = share; c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a - wide, a + wide); c.closePath(); c.fill(); }
    const s = l.kind === 'lighthouse' ? Math.max(u, 26 * k) : l.kind === 'beam' ? Math.max(u * .5, 8 * k) : r; c.globalAlpha = share * flicker * .8; c.drawImage(glow(tone), x - s, y - s, s * 2, s * 2);
  }
  c.restore();
}
/** Thin lines of the running networks. */
export function drawPower({ c, X, Y }: Pen, lines: readonly MapLine[], share: number): void { if (!lines.length || share <= .01) return; c.save(); c.globalAlpha = share * .75; c.strokeStyle = '#ffdc8c'; c.lineWidth = 1.2; c.beginPath(); for (const l of lines) { c.moveTo(X(l.a.x), Y(l.a.z)); c.lineTo(X(l.b.x), Y(l.b.z)); } c.stroke(); c.restore(); }

// ---- clouds ----
const CLOUD = 192, STEPS = 5, clouds: (HTMLCanvasElement | undefined)[] = [];
const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Noise that joins at the edges of its tile, 0 to 1. */
export function cloudNoise(u: number, v: number): number { let sum = 0, all = 0; for (let o = 0, n = 4, a = 1; o < 4; o++, n *= 2, a *= .52) { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), at = (p: number, q: number) => hash((p % n + n) % n + o * 17, (q % n + n) % n + o * 31); sum += a * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t); all += a; } return sum / all; }
function cloudTile(step: number): HTMLCanvasElement { let t = clouds[step]; if (t) return t; t = clouds[step] = document.createElement('canvas'); t.width = t.height = CLOUD; const c = t.getContext('2d')!, image = c.createImageData(CLOUD, CLOUD), from = .58 - step / (STEPS - 1) * .28; for (let y = 0; y < CLOUD; y++) for (let x = 0; x < CLOUD; x++) { const o = (y * CLOUD + x) * 4, d = clamp((cloudNoise(x / CLOUD, y / CLOUD) - from) / .34); image.data[o] = image.data[o + 1] = image.data[o + 2] = 255; image.data[o + 3] = Math.round(d * d * (3 - 2 * d) * 255); } c.putImageData(image, 0, 0); return t; }
/** Metres one tile of clouds covers, and metres they have drifted. */
export const CLOUD_TILE = 760, cloudDrift = (time: number, wind: number): P => ({ x: time * (3 + wind * 5), z: time * (1.2 + wind * 2) });
export function drawClouds({ c, X, Y }: Pen, sky: MapSky, drift: P, k: number, w: number, h: number): void {
  const tile = cloudTile(Math.round(clamp(sky.blend) * (STEPS - 1))), size = CLOUD_TILE * k;
  // Close up the player reads the ground, so the clouds open.
  const alpha = (.22 + .1 * clamp(sky.blend)) * clamp(1.5 - k / 2.6) * (.3 + .7 * clamp(sky.daylight)); if (alpha < .01) return; c.save(); c.globalAlpha = alpha; c.imageSmoothingEnabled = true; const x0 = ((X(drift.x) % size) + size) % size - size, y0 = ((Y(drift.z) % size) + size) % size - size;
  for (let x = x0; x < w; x += size) for (let y = y0; y < h; y += size) c.drawImage(tile, x, y, size + 1, size + 1); c.restore();
}

// ---- waves along the coast ----
export const WAVE_DEPTHS = [.35, .9, 1.6, 2.5, 3.6] as const;
/** Lines of equal depth along the open coast, four numbers a piece. Lakes and rivers have no surf. */
export function waveLines(t: MapTerrain): Float32Array[] {
  const cell = t.size / (t.side - 1), half = t.size / 2, out: number[][] = WAVE_DEPTHS.map(() => []), v = [0, 0, 0, 0], e: number[] = [];
  for (let j = 1; j < t.side - 2; j++) for (let i = 1; i < t.side - 2; i++) {
    const o = j * t.side + i, a = t.heights[o]!, b = t.heights[o + 1]!, c = t.heights[o + t.side + 1]!, d = t.heights[o + t.side]!, low = Math.min(a, b, c, d), high = Math.max(a, b, c, d); if (low > -WAVE_DEPTHS[0] || high < -WAVE_DEPTHS[4]) continue; if (t.fresh && (t.fresh[o] || t.fresh[o + 1] || t.fresh[o + t.side] || t.fresh[o + t.side + 1])) continue;
    for (let l = 0; l < WAVE_DEPTHS.length; l++) { const h = -WAVE_DEPTHS[l]!; if (low >= h || high < h) continue; v[0] = a; v[1] = b; v[2] = c; v[3] = d; e.length = 0;
      for (let q = 0; q < 4; q++) { const p = v[q]!, n = v[(q + 1) % 4]!; if (p < h === n < h) continue; const f = (h - p) / (n - p); e.push(-half + (i + [f, 1, 1 - f, 0][q]!) * cell, -half + (j + [0, f, 1, 1 - f][q]!) * cell); }
      for (let q = 0; q + 3 < e.length; q += 4) out[l]!.push(e[q]!, e[q + 1]!, e[q + 2]!, e[q + 3]!); }
  }
  return out.map(l => Float32Array.from(l));
}
/** Brightness of each line at a time: a crest walks from the deep line to the beach. */
export const waveCrest = (line: number, time: number): number => { const at = (time * .16 + line / WAVE_DEPTHS.length) % 1; return Math.max(0, 1 - Math.abs(at - .5) * 3.2) * (1 - line * .13); };
export function drawWaves({ c, X, Y }: Pen, lines: readonly Float32Array[], view: { x0: number; x1: number; z0: number; z1: number }, k: number, time: number, daylight: number): void {
  const fade = clamp((k - .45) / .5); if (fade <= 0) return; c.save(); c.lineCap = 'round'; c.lineWidth = Math.max(.8, Math.min(2.2, k * .8)); c.strokeStyle = '#eef8f4';
  lines.forEach((l, i) => { const a = waveCrest(i, time) * fade * (.24 + .36 * daylight); if (a < .02) return; c.globalAlpha = a; c.beginPath(); for (let q = 0; q < l.length; q += 4) { const x = l[q]!, z = l[q + 1]!; if (x < view.x0 || x > view.x1 || z < view.z0 || z > view.z1) continue; c.moveTo(X(x), Y(z)); c.lineTo(X(l[q + 2]!), Y(l[q + 3]!)); } c.stroke(); }); c.restore();
}
