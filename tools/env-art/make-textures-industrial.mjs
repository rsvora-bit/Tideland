// Tideland v0.19 industrial world-art textures. Original, procedural; no external sources.
// node tools/env-art/make-textures-industrial.mjs [outDir=assets-qa/env-art/textures-ind]
// Only surfaces the v3 library does not already have. Existing families are reused as they are (rust-metal,
// painted-metal, concrete, old-wood, plastic in textures-v3; gravel in textures-v2). Same format as v3:
// albedo-{1024,512}.webp (sRGB) + nr-{1024,512}.webp (RGB OpenGL normal, A linear roughness), manifest with sha256.
// The noise helpers and writer are copied verbatim from make-textures-v3.mjs (kept standalone so v3 stays untouched).
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const out = path.resolve(process.argv[2] ?? 'assets-qa/env-art/textures-ind');
const v1Dir = path.resolve(process.argv[3] ?? 'assets-qa/env-art/textures');
await fs.mkdir(out, { recursive: true });
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = t => t * t * (3 - 2 * t);
// periodic value noise: coordinates in [0,1), frequency f (integer) => tileable
function vnoise(u, v, f, s) { const x = u * f, y = v * f, xi = Math.floor(x), yi = Math.floor(y), tx = smooth(x - xi), ty = smooth(y - yi); const g = (a, b) => hash(((a % f) + f) % f, ((b % f) + f) % f, s); const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1); return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty; }
function fbm(u, v, f, oct, s, gain = .5) { let sum = 0, amp = 1, norm = 0; for (let o = 0; o < oct; o++) { sum += vnoise(u, v, f << o, s + o * 17) * amp; norm += amp; amp *= gain; } return sum / norm; }
// periodic voronoi (F1, F2, cell id)
function voronoi(u, v, f, s) { const x = u * f, y = v * f, xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = xi + i, cy = yi + j, wx = ((cx % f) + f) % f, wy = ((cy % f) + f) % f, px = cx + hash(wx, wy, s), py = cy + hash(wx, wy, s + 9), d = Math.hypot(px - x, py - y); if (d < f1) { f2 = f1; f1 = d; id = hash(wx, wy, s + 31); } else if (d < f2) f2 = d; } return { f1, f2, id }; }
const mix = (a, b, t) => a + (b - a) * t, clamp = t => Math.max(0, Math.min(1, t)), sst = (a, b, t) => smooth(clamp((t - a) / (b - a)));
const srgb = c => Math.round(clamp(c) * 255);


const only = process.env.ENV_ART_ONLY ? new Set(process.env.ENV_ART_ONLY.split(',')) : null;
const prev = JSON.parse(await fs.readFile(path.join(out, 'manifest.json'), 'utf8').catch(() => '{"materials":{}}'));
const manifest = { generator: 'tools/env-art/make-textures-industrial.mjs', license: 'Original work for Tideland (procedural, no external sources)', format: 'albedo sRGB WebP q90; nr = RGB OpenGL normal + A roughness, WebP q92 (alpha lossless-quality 100)', materials: {} };
const record = async (files, f) => { const b = await fs.readFile(f); files[path.relative(out, f)] = { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') }; };

async function write(name, meta, fn, { normalStrength = 2, size = 1024 } = {}) {
  if (only && !only.has(name)) { manifest.materials[name] = prev.materials[name]; return; }
  const H = new Float32Array(size * size), A = Buffer.alloc(size * size * 3), R = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const r = fn(x / size, y / size), i = y * size + x; H[i] = r.h; A[i * 3] = srgb(r.c[0]); A[i * 3 + 1] = srgb(r.c[1]); A[i * 3 + 2] = srgb(r.c[2]); R[i] = r.r; }
  const NR = Buffer.alloc(size * size * 4), at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * normalStrength * size / 256, dy = (at(x, y + 1) - at(x, y - 1)) * normalStrength * size / 256, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4; NR[i] = srgb((-dx / l) * .5 + .5); NR[i + 1] = srgb((dy / l) * .5 + .5); NR[i + 2] = srgb((1 / l) * .5 + .5); NR[i + 3] = srgb(R[y * size + x]); }
  const dir = path.join(out, name); await fs.mkdir(dir, { recursive: true }); const files = {};
  for (const s of [1024, 512]) {
    const a = path.join(dir, `albedo-${s}.webp`); await sharp(A, { raw: { width: size, height: size, channels: 3 } }).resize(s, s, { kernel: 'lanczos3' }).webp({ quality: 90 }).toFile(a); await record(files, a);
    const n = path.join(dir, `nr-${s}.webp`); await sharp(NR, { raw: { width: size, height: size, channels: 4 } }).resize(s, s, { kernel: 'lanczos3' }).webp({ quality: 92, alphaQuality: 100, smartSubsample: true }).toFile(n); await record(files, n);
  }
  manifest.materials[name] = { ...meta, files };
  console.log('  ', name);
}
const grey = (v, t) => [v * t[0], v * t[1], v * t[2]];

// Rusted steel sheet: corrugated/flat panel with run-off streaks, scale blisters and holes' rims.
await write('steel-sheet-rust', { group: 'industrial', tileMeters: 2.0 }, (u, v) => { const corr = Math.sin(u * Math.PI * 2 * 12) * .5 + .5, lap = sst(.012, 0, Math.min(v % .5, .5 - v % .5)), rust = sst(.35, .7, fbm(u, v, 5, 5, 700) + v * .25), streak = sst(.45, .9, fbm(u * 14 % 1, v * .5, 2, 4, 702)) * (1 - v * .4), blister = sst(.62, .7, fbm(u, v, 22, 3, 704)), grain = fbm(u, v, 80, 2, 706); const steel = [.38, .39, .40].map(x => x * (.85 + grain * .2)); const ox = [mix(.30, .46, blister), mix(.15, .22, blister), mix(.07, .09, blister)].map(x => x * (.8 + grain * .3)); let c = steel.map((x, k) => mix(x, ox[k], Math.max(rust, streak * .8))); c = c.map(x => x * (1 - lap * .5) * (.86 + corr * .18)); return { h: corr * .9 + blister * .15 * rust - lap * .4 + grain * .05, c, r: mix(.55, .93, Math.max(rust, streak * .7)) }; }, { normalStrength: 2.6 });
// Peeling painted metal: large flakes of a yellow-ochre industrial coat over primer and rust, curled edges.
await write('peeled-paint-metal', { group: 'industrial', tileMeters: 1.5 }, (u, v) => { const n = fbm(u, v, 12, 5, 720), cell = voronoi(u, v, 18, 722), flake = sst(.57, .6, n + (cell.id - .5) * .1), rim = sst(.53, .57, n + (cell.id - .5) * .1) - flake, primer = sst(.6, .64, fbm(u, v, 12, 4, 724)) * flake, grime = sst(.45, .85, fbm(u * 6 % 1, v, 2, 4, 726)) * v, grain = fbm(u, v, 90, 2, 728); const paint = [.62, .48, .17].map(x => x * (.8 + fbm(u, v, 3, 3, 730) * .3)); const under = primer > .5 ? [.42, .22, .12] : [.36, .17, .07]; let c = paint.map((x, k) => mix(x, under[k] * (.75 + grain * .35), flake)); c = c.map((x, k) => mix(x, [.80, .76, .62][k], rim * .6)); c = c.map(x => x * (1 - grime * .35)); return { h: (1 - flake) * .55 + rim * .35 + grain * .06, c, r: mix(.55, .9, flake) + grime * .05 }; }, { normalStrength: 2.4 });
// Old concrete: spalled edges, exposed aggregate, cracks with moss/soot, rain stains from the top.
await write('concrete-old', { group: 'industrial', tileMeters: 2.0 }, (u, v) => { const agg = voronoi(u, v, 55, 740), am = sst(.32, .12, agg.f1), spall = sst(.6, .68, fbm(u, v, 5, 5, 742)), cr = voronoi(u, v, 4, 744), crack = sst(.006, 0, cr.f2 - cr.f1) * sst(.55, .7, fbm(u, v, 6, 3, 746)) * .7, stain = sst(.4, .9, fbm(u * 5 % 1, v * .6, 2, 4, 748)) * (1 - v * .3), moss = sst(.62, .75, fbm(u, v, 7, 4, 750)) * (crack + spall * .5), grain = fbm(u, v, 70, 3, 752); let c = grey(.52, [1, .98, .93]).map(x => x * (.84 + grain * .2) * (1 - stain * .3)); c = c.map((x, k) => mix(x, [.46, .43, .38][k] * (.75 + agg.id * .4), Math.max(spall, am * .3) * .8)); c = c.map((x, k) => mix(x, [.16, .20, .09][k], Math.min(1, moss))); c = c.map(x => x * (1 - crack * .65)); return { h: grain * .25 - spall * .5 + am * spall * .3 - crack * .8, c, r: .93 - moss * .05 }; }, { normalStrength: 2.6 });
// Wet concrete: the same concrete look darkened, with glossy film and shallow puddles in low spots (roughness drives the wet read).
await write('concrete-wet', { group: 'industrial', tileMeters: 2.0 }, (u, v) => { const agg = voronoi(u, v, 70, 760), am = sst(.3, .1, agg.f1) * (agg.id > .55 ? 1 : 0), low = fbm(u, v, 3, 5, 762), puddle = sst(.6, .66, low), film = sst(.35, .6, low), grain = fbm(u, v, 60, 3, 764), stain = sst(.5, .8, fbm(u, v, 3, 5, 766)); let c = grey(.36, [1, .99, .96]).map(x => x * (.86 + grain * .16) * (1 - stain * .2)); c = c.map((x, k) => mix(x, [.40, .39, .37][k] * (.8 + agg.id * .3), am * .45)); c = c.map(x => x * (1 - puddle * .35)); return { h: grain * .28 * (1 - puddle) + am * .15 * (1 - puddle) - puddle * .1, c, r: mix(mix(.62, .38, film), .08, puddle) }; }, { normalStrength: 2.2 });
// Weathered wood: silver-grey, sun-bleached planks with raised grain, open checks and rust bleed under nail heads.
await write('wood-weathered', { group: 'industrial', tileMeters: 1.2 }, (u, v) => { const plank = Math.floor(u * 4), pu = (u * 4) % 1, seam = sst(.04, 0, Math.min(pu, 1 - pu)), id = hash(plank, 9, 780), wv = v + id * 5, grain = Math.pow(Math.abs(Math.sin((pu * 11 + fbm(pu, wv % 1, 3, 3, 782 + plank) * 2.6) * Math.PI)), .5), check = sst(.985, 1, Math.abs(Math.sin((pu * 3 + fbm(pu, wv % 1, 4, 2, 784) * 1.2) * Math.PI))) * sst(.5, .7, fbm(u, v, 3, 3, 786)), nail = (() => { const y = (v * 2) % 1; return sst(.03, .01, Math.hypot((pu - .5) * .25, Math.min(y, 1 - y) - .06)); })(), bleed = (() => { const y = (v * 2) % 1; return sst(.06, 0, Math.abs(pu - .5) * .25) * sst(.3, .06, y - .06) * (y > .06 ? 1 : 0); })(), lichen = sst(.7, .78, fbm(u, v, 9, 4, 788)); let c = [mix(.52, .60, id), mix(.50, .56, id), mix(.46, .50, id)].map(x => x * (.7 + grain * .32) * (1 - seam * .75) * (1 - check * .6)); c = c.map((x, k) => mix(x, [.34, .16, .07][k], Math.max(nail, bleed * .6))); c = c.map((x, k) => mix(x, [.55, .58, .40][k], lichen * .4)); return { h: grain * .45 - seam * .9 - check * .6 + nail * .2, c, r: .9 + (1 - grain) * .07 - nail * .3 }; }, { normalStrength: 3.2 });
// Wet wood: dark saturated planks, algae near the bottom edge, glossy film (dock planks and pilings near the water line).
await write('wood-wet', { group: 'industrial', tileMeters: 1.2 }, (u, v) => { const plank = Math.floor(u * 4), pu = (u * 4) % 1, seam = sst(.04, 0, Math.min(pu, 1 - pu)), id = hash(plank, 11, 800), wv = v + id * 5, grain = Math.pow(Math.abs(Math.sin((pu * 9 + fbm(pu, wv % 1, 3, 3, 802 + plank) * 2.2) * Math.PI)), .6), algae = sst(.45, .8, fbm(u, v, 6, 4, 804) + v * .35), film = sst(.4, .7, fbm(u, v, 4, 3, 806)); let c = [mix(.22, .27, id), mix(.17, .20, id), mix(.12, .14, id)].map(x => x * (.72 + grain * .3) * (1 - seam * .7)); c = c.map((x, k) => mix(x, [.10, .15, .07][k], algae * .7)); return { h: grain * .3 - seam * .8 + algae * .1, c, r: mix(.5, .26, film) + algae * .15 }; }, { normalStrength: 2.6 });
// Dark industrial plastic: near-black HDPE with mould lines, UV chalking, scuffs.
await write('plastic-dark', { group: 'industrial', tileMeters: 1.0 }, (u, v) => { const scuff = sst(.992, 1, Math.abs(Math.sin((u + v * .2) * 900 + fbm(u, v, 5, 2, 820) * 25))) * sst(.45, .7, fbm(u, v, 4, 3, 822)), chalk = sst(.4, .8, fbm(u, v, 3, 4, 824)), mould = sst(.006, 0, Math.abs(((v * 3) % 1) - .5)) * .6, grain = fbm(u, v, 140, 2, 826); let c = [.075, .08, .085].map(x => x * (.9 + grain * .2)); c = c.map((x, k) => mix(x, [.25, .25, .24][k], chalk * .3)); c = c.map(x => x + scuff * .12 - mould * .02); return { h: grain * .06 - scuff * .25 + mould * .3, c, r: .5 + chalk * .3 + scuff * .1 }; }, { normalStrength: 1.2 });
// Rubble: broken concrete and brick chunks with dust over gravel (scrapyard / collapsed ground).
await write('rubble', { group: 'terrain', tileMeters: 2.5 }, (u, v) => { const big = voronoi(u, v, 9, 840), small = voronoi(u, v, 26, 842), keep = big.id < .38 ? 1 : 0, chunk = sst(.02, .09, big.f2 - big.f1 - fbm(u, v, 14, 3, 848) * .05) * keep, pebble = sst(.5, .05, small.f1) * sst(0, .06, small.f2 - small.f1), brick = big.id < .05, dust = sst(.4, .8, fbm(u, v, 4, 4, 844)), grain = fbm(u, v, 80, 2, 846); const pf = (.62 + fbm(u, v, 24, 3, 850) * .5) * (.75 + sst(0, .12, big.f2 - big.f1) * .25), piece = (brick ? [.36, .22, .17] : [.47, .46, .43].map(x => x * (.8 + big.id * .5))).map(x => x * pf); const gravel = [.36, .34, .31].map(x => x * (.7 + small.id * .5)); let c = gravel.map((x, k) => mix(x * (.55 + pebble * .45), piece[k], chunk)).map(x => x * (.88 + grain * .18)); c = c.map((x, k) => mix(x, [.58, .55, .50][k], dust * .3)); return { h: chunk * (.6 + big.f1 * .3) + pebble * .2 * (1 - chunk) + grain * .05, c, r: .9 + dust * .05 }; }, { normalStrength: 3 });

await fs.writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
let total = 0, count = 0; for (const m of Object.values(manifest.materials)) for (const f of Object.values(m.files)) { total += f.bytes; count++; }
console.log('ENV_ART_TEXTURES_IND', Object.keys(manifest.materials).length, 'materials', count, 'files', total, 'bytes');
