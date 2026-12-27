/** Pure data and rules of the v0.19 landscape art (QA/DEV until approved): ground layers, shore bands and detail placement.
 * No Three.js here, so the world generator can use the same functions. */
export const GROUND_LAYERS = ['grass', 'drygrass', 'litter', 'moss', 'soil', 'mud', 'sand', 'shingle', 'scree', 'cliff', 'snow', 'alpine'] as const;
export type GroundLayer = typeof GROUND_LAYERS[number];
/** Metres covered by one texture repeat, same order as GROUND_LAYERS (written by make-landscape-textures.mjs). */
export const GROUND_TILE: Record<GroundLayer, number> = { grass: 2.4, drygrass: 2.4, litter: 2.4, moss: 2, soil: 2.4, mud: 2.6, sand: 3, shingle: 2.2, scree: 2.8, cliff: 5, snow: 4, alpine: 2.4 };

const sst = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function hash2(x: number, z: number, s: number): number { let h = Math.imul(Math.floor(x) | 0, 374761393) ^ Math.imul(Math.floor(z) | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
export function patch(x: number, z: number, metres: number, s: number): number { const u = x / metres, v = z / metres, i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, a = fx * fx * (3 - 2 * fx), b = fz * fz * (3 - 2 * fz), h = (p: number, q: number) => hash2(i + p, j + q, s); return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b; }

export interface GroundInputs { sand: number; rock: number; ground: number; arid: number; snow: number; forest: number; marsh: number; height: number; /** 1 - normal.y */ steep: number; n1: number; n2: number; n3: number }
/** Layer weights before height blending. The terrain shader in landscapeGround.ts evaluates the same expressions; keep both in step. */
export function groundWeights(i: GroundInputs): Record<GroundLayer, number> {
  const steepRock = sst(.15, .33, i.steep), berm = sst(1.3, 2.0, i.height) * (1 - sst(3.0, 4.2, i.height)), low = 1 - sst(-.6, .35, i.height);
  const shingle = i.sand * Math.min(1, sst(.50, .64, i.n2) * (berm * 1.1 + low) + sst(.10, .22, i.steep) * .7), sand = i.sand - shingle, alpineBand = sst(30, 48, i.height);
  const bare = Math.max(sst(.26, .42, i.steep) * .8, sst(.09, .19, i.steep) * sst(15, 30, i.height) * sst(.50, .62, i.n2) * .92), cliff = i.rock * steepRock + i.ground * bare, scree = i.rock * (1 - steepRock) * (1 - alpineBand * .45 * sst(.4, .6, i.n2)), turfOnRock = i.rock - i.rock * steepRock - scree;
  let g = i.ground * (1 - bare); const mud = g * i.marsh * (.55 + .45 * sst(.35, .6, i.n2)), marshGrass = g * i.marsh - mud; g *= 1 - i.marsh;
  const aridSoil = g * i.arid * sst(.46, .62, i.n2), aridGrass = g * i.arid - aridSoil; g *= 1 - i.arid;
  const shade = sst(.30, .85, i.forest), wood = g * shade, moss = wood * sst(.55, .70, i.n2) * .9, glade = wood * sst(.40, .58, i.n1) * (1 - sst(.55, .70, i.n2)) * .85, litter = wood - moss - glade; g *= 1 - shade;
  const alpine = g * alpineBand; g -= alpine; const dune = g * (1 - sst(3.6, 6.2, i.height)) * .75; g -= dune; const soil = g * sst(.68, .82, i.n3 * .45 + i.n2 * .55), dry = (g - soil) * sst(.58, .74, i.n1) * .6;
  return { grass: g - soil - dry + glade + marshGrass, drygrass: dry + dune + aridGrass, litter, moss, soil: soil + aridSoil, mud, sand, shingle, scree, cliff, snow: i.snow, alpine: alpine + turfOnRock };
}

// ---------- shore ----------
export type ShoreBand = 'sea' | 'swash' | 'strandline' | 'berm' | 'backshore' | 'inland';
/** Bands by height above still water; the sea surface moves by about +-0.5 m, so nothing loose is placed below the swash. */
export function shoreBand(height: number, waterDistance: number): ShoreBand { return height < .12 ? 'sea' : height < .7 ? 'swash' : waterDistance > 34 ? 'inland' : height < 1.35 ? 'strandline' : height < 2.7 ? 'berm' : height < 5 ? 'backshore' : 'inland'; }
const RINGS = [2, 4, 7, 11, 17, 25, 34];
/** Horizontal distance to water, quantised to the probe rings; Infinity when none within 34 m. */
export function waterDistance(heightAt: (x: number, z: number) => number, x: number, z: number): number { for (const r of RINGS) for (let k = 0; k < 10; k++) { const a = k * .6283 + r; if (heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) < 0) return r; } return Infinity; }

// ---------- details ----------
export interface DetailContext { biome: string; band: ShoreBand; height: number; slope: number; forest: number; snow: number; arid: number; marsh: number }
export interface DetailRule {
  asset: string; /** instances per 100 m2 where `where` is 1 */ density: number; where(c: DetailContext): number; scale: [number, number]; maxSlope: number;
  /** Natural grouping: patch size in metres and the noise value above which the asset may appear. */ cluster?: [number, number];
  /** lay the asset on the slope instead of standing upright */ flat?: boolean; sink?: number; /** radius for the seating test; the asset sits on the lowest ground under it */ foot?: number; big?: boolean;
}
const land = (c: DetailContext) => c.band === 'inland' || c.band === 'backshore' ? 1 : 0, not = (v: number) => 1 - v;
/** The ground is painted white where the climate says .24 to .6 (materials.ts): nothing green lies there. */
const bare = (c: DetailContext) => not(sst(.24, .6, c.snow));
const wood = (c: DetailContext) => land(c) * c.forest * bare(c), open = (c: DetailContext) => land(c) * not(c.forest) * bare(c) * not(c.arid) * not(c.marsh) * not(sst(30, 45, c.height)), high = (c: DetailContext) => land(c) * sst(26, 42, c.height) * bare(c);
const band = (...b: ShoreBand[]) => (c: DetailContext) => b.includes(c.band) ? 1 : 0;
export const DETAIL_RULES: readonly DetailRule[] = [
  // forest floor
  { asset: 'leaf_pile_a', density: 14, where: wood, scale: [.7, 1.3], maxSlope: .45, cluster: [3.5, .45], flat: true }, { asset: 'leaf_pile_b', density: 12, where: wood, scale: [.7, 1.3], maxSlope: .45, cluster: [4, .48], flat: true },
  { asset: 'twigs_a', density: 5, where: wood, scale: [.7, 1.3], maxSlope: .5, flat: true }, { asset: 'twigs_b', density: 5, where: c => wood(c) + .1 * open(c), scale: [.7, 1.3], maxSlope: .5, flat: true }, { asset: 'twigs_c', density: 4, where: wood, scale: [.8, 1.4], maxSlope: .5, flat: true },
  { asset: 'moss_clump_a', density: 6, where: c => wood(c) + .5 * c.marsh * land(c) * bare(c), scale: [.6, 1.4], maxSlope: .7, cluster: [6, .55], flat: true }, { asset: 'moss_clump_b', density: 5, where: wood, scale: [.6, 1.3], maxSlope: .7, cluster: [6, .55], flat: true },
  { asset: 'cones_a', density: 3, where: wood, scale: [.85, 1.2], maxSlope: .35, cluster: [9, .5], flat: true }, { asset: 'mushroom_a', density: 1.1, where: wood, scale: [.8, 1.4], maxSlope: .4, cluster: [11, .6] }, { asset: 'mushroom_b', density: 1.3, where: wood, scale: [.8, 1.3], maxSlope: .4, cluster: [9, .62] },
  // open ground
  { asset: 'flower_daisy', density: 11, where: open, scale: [.8, 1.25], maxSlope: .5, cluster: [9, .56] }, { asset: 'flower_hawkbit', density: 9, where: open, scale: [.8, 1.25], maxSlope: .5, cluster: [12, .58] }, { asset: 'flower_bell', density: 6, where: c => open(c) + .25 * wood(c), scale: [.8, 1.2], maxSlope: .6, cluster: [8, .6] }, { asset: 'flower_poppy', density: 6, where: c => open(c) * not(sst(12, 22, c.height)) + .35 * c.arid * land(c), scale: [.85, 1.25], maxSlope: .4, cluster: [15, .66] },
  { asset: 'flower_thrift', density: 14, where: c => c.band === 'backshore' ? 1 : c.band === 'berm' ? .15 : 0, scale: [.8, 1.3], maxSlope: .8, cluster: [5, .52] }, { asset: 'flower_gentian', density: 9, where: high, scale: [.8, 1.2], maxSlope: .7, cluster: [6, .55] }, { asset: 'alpine_cushion', density: 7, where: high, scale: [.7, 1.4], maxSlope: .8, cluster: [7, .5], flat: true },
  // stones
  { asset: 'stones_a', density: 2.2, where: c => land(c) * (.35 + .9 * c.arid + sst(24, 40, c.height)) * not(.7 * c.snow), scale: [.6, 1.4], maxSlope: .9, cluster: [7, .5], flat: true, sink: .015 }, { asset: 'stones_b', density: 1.8, where: c => land(c) * (.25 + .9 * c.arid + sst(24, 40, c.height)) * not(.7 * c.snow), scale: [.6, 1.3], maxSlope: .9, cluster: [7, .52], flat: true, sink: .01 }, { asset: 'stones_c', density: 1.1, where: c => land(c) * (.2 + .7 * c.arid + sst(24, 40, c.height)) * not(.5 * c.snow), scale: [.7, 1.6], maxSlope: .9, cluster: [10, .5], flat: true, sink: .03 },
  // beach
  { asset: 'pebbles_a', density: 13, where: c => c.band === 'berm' ? 1 : c.band === 'strandline' ? .8 : c.band === 'swash' ? .5 : 0, scale: [.7, 1.4], maxSlope: .6, cluster: [5, .46], flat: true }, { asset: 'pebbles_b', density: 10, where: c => c.band === 'berm' ? .9 : c.band === 'strandline' ? .8 : c.band === 'swash' ? .4 : 0, scale: [.7, 1.4], maxSlope: .6, cluster: [6, .48], flat: true },
  { asset: 'kelp_a', density: 9, where: band('strandline'), scale: [.6, 1.15], maxSlope: .4, cluster: [4, .42], flat: true }, { asset: 'kelp_b', density: 7, where: band('strandline'), scale: [.6, 1.1], maxSlope: .4, cluster: [5, .46], flat: true }, { asset: 'shells_a', density: 5, where: c => c.band === 'strandline' ? 1 : c.band === 'swash' ? .4 : c.band === 'berm' ? .2 : 0, scale: [.8, 1.2], maxSlope: .4, cluster: [6, .5], flat: true },
  { asset: 'twigs_b', density: 2, where: band('strandline', 'berm'), scale: [.6, 1.1], maxSlope: .4, cluster: [5, .5], flat: true },
];
export const LANDMARK_RULES: readonly DetailRule[] = [
  // rock ribs and blocks breaking up long mountain flanks
  ...(([['crag_a', .10, 1.6], ['crag_b', .08, 1.5], ['ledge_a', .10, 1.5], ['boulder_d', .22, 1], ['scree_a', .16, 1.2]] as const).map(([asset, density, foot]): DetailRule => ({ asset, density, where: c => c.band === 'inland' ? sst(15, 30, c.height) * sst(.32, .60, c.slope) : 0, scale: [.7, 1.35], maxSlope: 9, cluster: [38, .48], foot, sink: asset === 'scree_a' ? .05 : .5, big: true }))),
  { asset: 'driftwood_a', density: .22, where: c => c.band === 'berm' ? 1 : c.band === 'strandline' ? .5 : 0, scale: [.75, 1.15], maxSlope: .35, cluster: [30, .42], flat: true, foot: 1.2, sink: .03, big: true }, { asset: 'driftwood_b', density: .7, where: c => c.band === 'strandline' || c.band === 'berm' ? 1 : 0, scale: [.6, 1.2], maxSlope: .4, cluster: [16, .42], flat: true, foot: .7, sink: .02, big: true }, { asset: 'driftwood_c', density: .3, where: c => c.band === 'strandline' ? 1 : c.band === 'berm' ? .6 : 0, scale: [.7, 1.1], maxSlope: .35, cluster: [24, .45], flat: true, foot: 1.4, sink: .03, big: true },
  { asset: 'tide_boulders_a', density: .10, where: band('swash', 'strandline'), scale: [.6, 1.2], maxSlope: .7, cluster: [40, .55], foot: 1.6, sink: .25, big: true }, { asset: 'reef_a', density: .08, where: band('sea', 'swash'), scale: [.8, 1.5], maxSlope: .8, cluster: [46, .55], foot: 2.4, sink: .15, big: true },
  { asset: 'sea_stack_b', density: .035, where: c => c.band === 'sea' && c.height > -2.4 && c.height < -.4 ? 1 : 0, scale: [.7, 1.3], maxSlope: .8, cluster: [60, .58], foot: 2, sink: .3, big: true },
  { asset: 'boulder_b', density: .05, where: c => c.band === 'backshore' || c.band === 'berm' ? 1 : 0, scale: [.6, 1.2], maxSlope: .8, cluster: [40, .5], foot: 1, sink: .25, big: true },
  { asset: 'cliff_face_b', density: .55, where: c => c.band !== 'inland' && c.band !== 'sea' ? sst(.55, .85, c.slope) : 0, scale: [.7, 1.1], maxSlope: 9, cluster: [30, .35], foot: 3, sink: 1.1, big: true }, { asset: 'cliff_face_c', density: .5, where: c => c.band !== 'inland' && c.band !== 'sea' ? sst(.5, .8, c.slope) : 0, scale: [.7, 1.1], maxSlope: 9, cluster: [30, .35], foot: 3, sink: 1, big: true },
];
export interface Placement { asset: string; x: number; y: number; z: number; yaw: number; scale: number; flat: boolean }
export interface PlacementWorld { heightAt(x: number, z: number): number; slopeAt(x: number, z: number): number; biomeAt(x: number, z: number): string; climateAt(x: number, z: number): { arid: number; snow: number; forest: number; marsh: number }; free(x: number, z: number, radius: number): boolean }
/** Deterministic contents of one square cell. Independent of visiting order, so cells can be streamed or baked. */
export function placeCell(w: PlacementWorld, cx: number, cz: number, size: number, seed: number, rules: readonly DetailRule[]): Placement[] {
  const out: Placement[] = [], area = size * size / 100, X = cx * size, Z = cz * size, mid = w.heightAt(X + size / 2, Z + size / 2), dist = mid < 9 ? waterDistance(w.heightAt, X + size / 2, Z + size / 2) : Infinity;
  if (mid < -6) return out;
  rules.forEach((r, k) => { const want = r.density * area, n = Math.floor(want) + (hash2(cx, cz, seed + k * 7 + 1) < want % 1 ? 1 : 0); for (let i = 0; i < n; i++) {
    const h = (q: number) => hash2(cx * 131 + i, cz * 137 + k, seed + q), x = X + h(2) * size, z = Z + h(3) * size, ground = w.heightAt(x, z), cl = r.cluster; if (cl && patch(x, z, cl[0], seed + k * 31) < cl[1]) continue;
    const slope = w.slopeAt(x, z); if (slope > r.maxSlope) continue; const c: DetailContext = { biome: w.biomeAt(x, z), band: shoreBand(ground, mid < 9 ? Math.max(0, dist - size * .5) : Infinity), height: ground, slope, ...w.climateAt(x, z) }; if (h(4) >= r.where(c)) continue;
    const foot = r.foot ?? .25; if (!w.free(x, z, foot)) continue; let y = ground; if (r.foot) for (let q = 0; q < 6; q++) y = Math.min(y, w.heightAt(x + Math.cos(q * 1.047) * foot, z + Math.sin(q * 1.047) * foot)); if (r.flat && r.foot) y = (y + ground) / 2;
    out.push({ asset: r.asset, x, y: y - (r.sink ?? 0), z, yaw: h(5) * 6.2832, scale: r.scale[0] + h(6) * (r.scale[1] - r.scale[0]), flat: !!r.flat });
  } }); return out;
}
