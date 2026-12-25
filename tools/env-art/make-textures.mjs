// Original procedural PBR textures for the v0.19 environment-art showcase (no external sources).
// node tools/env-art/make-textures.mjs <outDir>
// Every map is seamlessly tileable (periodic lattice noise). Albedo is sRGB, normal is OpenGL (+Y),
// roughness is linear grey. Output: WebP (albedo/roughness q90, normal lossless) + manifest.json.
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const out = path.resolve(process.argv[2] ?? 'assets-qa/env-art/textures');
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

async function write(name, size, fn, { normalStrength = 2 } = {}) {
  const H = new Float32Array(size * size), A = Buffer.alloc(size * size * 3), R = Buffer.alloc(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const r = fn(x / size, y / size), i = y * size + x; H[i] = r.h; A[i * 3] = srgb(r.c[0]); A[i * 3 + 1] = srgb(r.c[1]); A[i * 3 + 2] = srgb(r.c[2]); R[i] = srgb(r.r); }
  const N = Buffer.alloc(size * size * 3), at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * normalStrength * size / 256, dy = (at(x, y + 1) - at(x, y - 1)) * normalStrength * size / 256, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 3; N[i] = srgb((-dx / l) * .5 + .5); N[i + 1] = srgb((dy / l) * .5 + .5); N[i + 2] = srgb((1 / l) * .5 + .5); }
  const dir = path.join(out, name); await fs.mkdir(dir, { recursive: true });
  const files = {};
  for (const [ch, buf, chans, opts] of [['albedo', A, 3, { quality: 90 }], ['normal', N, 3, { lossless: true }], ['roughness', R, 1, { quality: 90 }]]) {
    const file = path.join(dir, `${ch}-${size}.webp`); await sharp(buf, { raw: { width: size, height: size, channels: chans } }).webp(opts).toFile(file);
    const half = path.join(dir, `${ch}-${size / 2}.webp`); await sharp(file).resize(size / 2, size / 2, { kernel: 'lanczos3' }).webp(opts).toFile(half);
    for (const f of [file, half]) { const b = await fs.readFile(f); files[path.relative(out, f)] = { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') }; }
  }
  return files;
}

const T = 1024, manifest = { generator: 'tools/env-art/make-textures.mjs', license: 'Original work for Tideland (procedural, no external sources)', materials: {} };
// 1) coastal sand: fine grain, wind ripples, shell grit
const sand = (u, v, wet) => { const rip = Math.sin((v + fbm(u, v, 4, 3, 11) * .35) * Math.PI * 2 * 22) * .5 + .5, grain = fbm(u, v, 64, 3, 5), macro = fbm(u, v, 3, 4, 7), grit = voronoi(u, v, 48, 3); const shell = grit.f1 < .12 && grit.id > .86 ? 1 : 0; const h = rip * .35 * (wet ? .35 : 1) + grain * .45 + shell * .3; const base = wet ? [.36, .33, .28] : [.70, .64, .53]; const t = .86 + macro * .22 + (grain - .5) * .16; const c = base.map((b, k) => b * t * (shell ? [1.25, 1.22, 1.15][k] : 1)); return { h, c, r: wet ? .32 + grain * .18 + (1 - macro) * .12 : .86 + grain * .1 }; };
manifest.materials['coastal-sand'] = { tileMeters: 2.0, files: await write('coastal-sand', T, (u, v) => sand(u, v, false)) };
manifest.materials['wet-sand'] = { tileMeters: 2.0, files: await write('wet-sand', T, (u, v) => sand(u, v, true), { normalStrength: 1.2 }) };
// 2) forest soil: dark humus, leaf litter, needles, twigs
manifest.materials['forest-soil'] = { tileMeters: 2.4, files: await write('forest-soil', T, (u, v) => { const hum = fbm(u, v, 8, 5, 21), leaf = voronoi(u, v, 26, 4), leafMask = sst(.42, .30, leaf.f1) * (leaf.id > .35 ? 1 : 0), needle = Math.abs(Math.sin((u * 1.7 + v) * 900 + fbm(u, v, 16, 2, 9) * 40)), nMask = sst(.97, 1, needle) * sst(.5, .7, fbm(u, v, 6, 2, 33)), twig = sst(.985, 1, Math.abs(Math.sin((u - v * .6) * 140 + fbm(u, v, 8, 3, 41) * 9))); let c = [.20 + hum * .1, .15 + hum * .07, .10 + hum * .05]; const lc = leaf.id > .7 ? [.46, .30, .14] : leaf.id > .5 ? [.36, .26, .13] : [.28, .22, .12]; c = c.map((x, k) => mix(x, lc[k], leafMask)); c = c.map((x, k) => mix(x, [.45, .33, .19][k], nMask * .8)); c = c.map((x, k) => mix(x, [.30, .24, .17][k], twig)); const h = hum * .4 + leafMask * .35 * (1 - leaf.f1) + nMask * .15 + twig * .3; return { h, c, r: .78 + hum * .15 - leafMask * .1 }; }) };
// 3) bark: vertical plates and fissures (u wraps around trunk, v along length)
manifest.materials['bark'] = { tileMeters: 1.2, files: await write('bark', T, (u, v) => { const w = fbm(u, v, 4, 3, 51) * .3, cell = voronoi(u * 1, (v + w) * .25 % 1, 10, 7), fis = sst(.04, .16, cell.f2 - cell.f1), grain = fbm(u, v, 32, 3, 61), lich = sst(.62, .74, fbm(u, v, 6, 4, 71)); let c = [.30 + cell.id * .08, .25 + cell.id * .06, .20 + cell.id * .05].map(x => x * (.55 + .45 * fis) * (.9 + grain * .2)); c = c.map((x, k) => mix(x, [.52, .56, .44][k], lich * fis * .7)); return { h: fis * .7 + grain * .3, c, r: .82 + (1 - fis) * .12 }; }, { normalStrength: 3 }) };
// 4) coastal rock: strata + cracks + salt / lichen
manifest.materials['coastal-rock'] = { tileMeters: 3.0, files: await write('coastal-rock', T, (u, v) => { const warp = fbm(u, v, 3, 4, 81) * .25, strata = Math.sin((v + warp) * Math.PI * 2 * 9) * .5 + .5, cr = voronoi((u + fbm(u, v, 5, 3, 83) * .06) % 1, (v + fbm(u, v, 5, 3, 87) * .06) % 1, 5, 13), crack = sst(.035, .0, cr.f2 - cr.f1) * sst(.35, .6, fbm(u, v, 6, 3, 89)), grain = fbm(u, v, 48, 3, 91), macro = fbm(u, v, 4, 4, 101), lich = sst(.66, .8, fbm(u, v, 24, 4, 111)) * (1 - crack); let c = [.42, .41, .38].map(x => x * (.72 + strata * .18 + macro * .22 + (grain - .5) * .14) * (1 - crack * .6)); c = c.map((x, k) => mix(x, [.70, .66, .48][k], lich * .55)); return { h: strata * .25 + grain * .3 + macro * .3 - crack * .5, c, r: .80 + grain * .12 - lich * .05 }; }, { normalStrength: 3 }) };
// 5) moss: fibrous green cushion
manifest.materials['moss'] = { tileMeters: 1.0, files: await write('moss', T, (u, v) => { const cush = voronoi(u, v, 14, 17), body = 1 - clamp(cush.f1 * 1.4), fib = fbm(u, v, 96, 2, 121), tone = fbm(u, v, 5, 3, 131); const c = [.20 + tone * .10, .28 + tone * .12 + fib * .05, .10 + tone * .03].map(x => x * (.65 + body * .4)); return { h: body * .6 + fib * .4, c, r: .9 }; }) };
// 6) gravel: rounded pebbles over grit
manifest.materials['gravel'] = { tileMeters: 1.5, files: await write('gravel', T, (u, v) => { const p = voronoi(u, v, 13, 23), stone = sst(.36, .18, p.f1) * sst(.02, .09, p.f2 - p.f1), grit = fbm(u, v, 80, 2, 141); const tone = p.id; const sc = [.36 + tone * .16, .34 + tone * .15, .31 + tone * .12].map(x => x * (.92 + (1 - p.f1) * .1)); const gc = [.33, .31, .28].map(x => x * (.8 + grit * .4)); const c = sc.map((x, k) => mix(gc[k], x, stone)); return { h: stone * (1 - p.f1) * .9 + grit * .15, c, r: mix(.92, .62 + tone * .2, stone) }; }, { normalStrength: 3 }) };

// Foliage atlas 1024 RGBA, 2x2 cells: [0] conifer spray, [1] broadleaf cluster, [2] shrub leaves, [3] coastal grass blades.
{
  const S = 1024, C = S / 2, img = Buffer.alloc(S * S * 4);
  const put = (x, y, c, a) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= S || y >= S) return; const i = (y * S + x) * 4; if (a <= img[i + 3] / 255 * .99 && img[i + 3]) { return; } img[i] = srgb(c[0]); img[i + 1] = srgb(c[1]); img[i + 2] = srgb(c[2]); img[i + 3] = Math.max(img[i + 3], srgb(a)); };
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const line = (ox, oy, x0, y0, x1, y1, w, c0, c1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let s = 0; s <= n; s++) { const t = s / n, x = mix(x0, x1, t), y = mix(y0, y1, t), ww = w * (1 - t * .6); for (let dy = -ww; dy <= ww; dy++) for (let dx = -ww; dx <= ww; dx++) if (dx * dx + dy * dy <= ww * ww) put(ox + x + dx, oy + y + dy, c0.map((k, i) => mix(k, c1[i], t)), 1); } };
  const leaf = (ox, oy, x, y, ang, len, wid, col) => { const ca = Math.cos(ang), sa = Math.sin(ang); for (let a = 0; a <= len; a++) { const t = a / len, hw = wid * Math.sin(Math.PI * Math.pow(t, .8)); for (let b = -hw; b <= hw; b += .7) { const shade = 1 - Math.abs(b) / (hw + .01) * .25 + (Math.abs(b) < .9 ? -.15 : 0); put(ox + x + ca * a - sa * b, oy + y + sa * a + ca * b, col.map(c => c * shade), 1); } } };
  // conifer spray: twig with dense needles both sides, drooping
  seed = 11; { const ox = 0, oy = 0; for (let k = 0; k < 4; k++) { const y0 = 90 + k * 110, bend = (t) => y0 + t * t * 60; for (let t = 0; t <= 1; t += .004) { const x = 20 + t * 470, y = bend(t); for (const side of [-1, 1]) { if (rnd() > .8) continue; const L = 18 + rnd() * 26 * (1 - t * .4), a = side * (.9 + rnd() * .4) + .3; const g = .7 + rnd() * .5; line(ox, oy, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 1.2, [.10 * g, .20 * g, .11 * g], [.18 * g, .30 * g, .16 * g]); } } line(ox, oy, 20, y0, 490, bend(1), 2.4, [.22, .16, .10], [.25, .19, .12]); } }
  // broadleaf cluster: many oval leaves around twigs
  seed = 23; { const ox = C, oy = 0; for (let k = 0; k < 70; k++) { const x = 60 + rnd() * 390, y = 60 + rnd() * 390, a = rnd() * Math.PI * 2, g = .75 + rnd() * .45, yel = rnd() * .1; leaf(ox, oy, x, y, a, 46 + rnd() * 24, 15 + rnd() * 6, [(.17 + yel) * g, .30 * g, .09 * g]); } }
  // shrub: smaller rounded leaves, denser
  seed = 37; { const ox = 0, oy = C; for (let k = 0; k < 140; k++) { const x = 40 + rnd() * 430, y = 40 + rnd() * 430, a = rnd() * Math.PI * 2, g = .7 + rnd() * .45; leaf(ox, oy, x, y, a, 26 + rnd() * 12, 11 + rnd() * 4, [.13 * g, .24 * g, .10 * g]); } }
  // coastal grass: tall curved blades rising from bottom
  seed = 41; { const ox = C, oy = C; for (let k = 0; k < 60; k++) { const x0 = 120 + rnd() * 270, lean = (rnd() - .5) * 260, h = 300 + rnd() * 190, g = .75 + rnd() * .4, dry = rnd(); let px = x0, py = 505; for (let t = .02; t <= 1; t += .02) { const x = x0 + lean * t * t, y = 505 - h * t; line(ox, oy, px, py, x, y, 3.2 * (1 - t) + .8, [mix(.22, .45, dry) * g, mix(.30, .42, dry) * g, mix(.14, .26, dry) * g], [mix(.40, .66, dry) * g, mix(.44, .58, dry) * g, mix(.24, .38, dry) * g]); px = x; py = y; } } }
  // dilate colour into transparent texels (prevents dark fringes under mip filtering)
  for (let pass = 0; pass < 6; pass++) { const src = Buffer.from(img); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = (y * S + x) * 4; if (src[i + 3]) continue; let r = 0, g = 0, b = 0, n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = ((y + dy) * S + x + dx) * 4; if (src[j + 3] || src[j] + src[j + 1] + src[j + 2]) { r += src[j]; g += src[j + 1]; b += src[j + 2]; n++; } } if (n) { img[i] = r / n; img[i + 1] = g / n; img[i + 2] = b / n; } } }
  const dir = path.join(out, 'foliage-atlas'); await fs.mkdir(dir, { recursive: true }); const files = {};
  for (const size of [1024, 512]) { const f = path.join(dir, `albedo-alpha-${size}.webp`); await sharp(img, { raw: { width: S, height: S, channels: 4 } }).resize(size, size, { kernel: 'lanczos3' }).webp({ quality: 92, alphaQuality: 100 }).toFile(f); const b = await fs.readFile(f); files[path.relative(out, f)] = { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') }; }
  manifest.materials['foliage-atlas'] = { cells: ['conifer-spray', 'broadleaf-cluster', 'shrub-leaves', 'coastal-grass'], files };
}
await fs.writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
let total = 0; for (const m of Object.values(manifest.materials)) for (const f of Object.values(m.files)) total += f.bytes;
console.log('ENV_ART_TEXTURES', Object.keys(manifest.materials).length, 'materials', total, 'bytes');
