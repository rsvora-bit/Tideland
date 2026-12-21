// Integration texture set (iteration 2) for the v0.19 environment art. Original, procedural; no external sources.
// node tools/env-art/make-textures-v2.mjs [srcDir=assets-qa/env-art/textures] [outDir=assets-qa/env-art/textures-v2]
// * <material>/albedo-512.webp  sRGB colour (from the v1 1024 master, Lanczos down-sample)
// * <material>/nr-512.webp      packed: RGB = OpenGL normal, A = linear roughness (one fetch, one texture less per material)
// * foliage-atlas/albedo-alpha-{512,256}.webp  redrawn atlas: clusters with round, feathered outlines and leaf gradients,
//   so card rectangles do not read; colour dilated into transparent texels.
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const src = path.resolve(process.argv[2] ?? 'assets-qa/env-art/textures');
const out = path.resolve(process.argv[3] ?? 'assets-qa/env-art/textures-v2');
await fs.mkdir(out, { recursive: true });
const manifest = { generator: 'tools/env-art/make-textures-v2.mjs', derivedFrom: 'tools/env-art/make-textures.mjs (1024 masters)', license: 'Original work for Tideland (procedural, no external sources)', materials: {} };
const record = async (files, f) => { const b = await fs.readFile(f); files[path.relative(out, f)] = { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') }; };
const v1 = JSON.parse(await fs.readFile(path.join(src, 'manifest.json'), 'utf8'));
for (const [name, m] of Object.entries(v1.materials)) {
  if (name === 'foliage-atlas') continue;
  const dir = path.join(out, name); await fs.mkdir(dir, { recursive: true }); const files = {};
  const al = path.join(dir, 'albedo-512.webp');
  await sharp(path.join(src, name, 'albedo-1024.webp')).resize(512, 512, { kernel: 'lanczos3' }).webp({ quality: 88 }).toFile(al); await record(files, al);
  const n = await sharp(path.join(src, name, 'normal-1024.webp')).resize(512, 512, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  const r = await sharp(path.join(src, name, 'roughness-1024.webp')).resize(512, 512, { kernel: 'lanczos3' }).greyscale().raw().toBuffer();
  const rgba = Buffer.alloc(512 * 512 * 4);
  for (let i = 0; i < 512 * 512; i++) { rgba[i * 4] = n[i * 3]; rgba[i * 4 + 1] = n[i * 3 + 1]; rgba[i * 4 + 2] = n[i * 3 + 2]; rgba[i * 4 + 3] = r[i * (r.length / (512 * 512))]; }
  const nr = path.join(dir, 'nr-512.webp'); await sharp(rgba, { raw: { width: 512, height: 512, channels: 4 } }).webp({ lossless: true }).toFile(nr); await record(files, nr);
  manifest.materials[name] = { tileMeters: m.tileMeters, files };
}

// ---- foliage atlas v2 (drawn at 1024, shipped at 512 and 256) ----
{
  const S = 1024, C = S / 2, img = Buffer.alloc(S * S * 4);
  const mix = (a, b, t) => a + (b - a) * t, clamp = t => Math.max(0, Math.min(1, t)), srgb = c => Math.round(clamp(c) * 255);
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const put = (x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= S || y >= S) return; const i = (y * S + x) * 4; img[i] = srgb(c[0]); img[i + 1] = srgb(c[1]); img[i + 2] = srgb(c[2]); img[i + 3] = 255; };
  // inside(cell, x, y): feathered round envelope so clusters never fill the cell rectangle
  const env = (x, y, cx, cy, rx, ry) => Math.hypot((x - cx) / rx, (y - cy) / ry);
  const leaf = (ox, oy, x, y, ang, len, wid, col, vein = true) => { const ca = Math.cos(ang), sa = Math.sin(ang); x -= ca * len * .5; y -= sa * len * .5; for (let a = 0; a <= len; a += .7) { const t = a / len, hw = wid * Math.sin(Math.PI * Math.pow(t, .75)); for (let b = -hw; b <= hw; b += .6) { const edge = Math.abs(b) / (hw + .01), shade = (1.08 - edge * .28) * (.86 + t * .22) - (vein && Math.abs(b) < .8 ? .12 : 0); put(ox + x + ca * a - sa * b, oy + y + sa * a + ca * b, col.map(c => c * shade)); } } };
  const line = (ox, oy, x0, y0, x1, y1, w, c0, c1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let s = 0; s <= n; s++) { const t = s / n, x = mix(x0, x1, t), y = mix(y0, y1, t), ww = Math.max(1.05, w * (1 - t * .6)); for (let dy = -ww; dy <= ww; dy++) for (let dx = -ww; dx <= ww; dx++) if (dx * dx + dy * dy <= ww * ww) put(ox + x + dx, oy + y + dy, c0.map((k, i) => mix(k, c1[i], t))); } };
  // [0] conifer spray: fan of drooping twigs, envelope = ellipse, needles get lighter toward tips
  seed = 11; { const ox = 0, oy = 0; for (let k = 0; k < 7; k++) { const a0 = -.55 + k * .18, len = 300 + rnd() * 150; let px = 40, py = 256 + (k - 3) * 22; for (let t = 0; t <= 1; t += .005) { const a = a0 + t * t * .5, x = 40 + Math.cos(a) * len * t, y = 256 + (k - 3) * 22 + Math.sin(a) * len * t; if (env(x, y, 270, 260, 245, 205) > 1) break; for (const side of [-1, 1]) { if (rnd() > .85) continue; const L = (14 + rnd() * 20) * (1 - t * .35), na = a + side * (1.0 + rnd() * .35) + .35, g = .72 + rnd() * .45 + t * .15; line(ox, oy, x, y, x + Math.cos(na) * L, y + Math.sin(na) * L, 1.3, [.10 * g, .21 * g, .11 * g], [.17 * g, .32 * g, .15 * g]); } px = x; py = y; } } }
  // [1] broadleaf cluster: leaves on twigs, round envelope, darker core
  seed = 23; { const ox = C, oy = 0; for (let k = 0; k < 95; k++) { const r = Math.sqrt(rnd()) * .92, a = rnd() * Math.PI * 2, x = 256 + Math.cos(a) * r * 215, y = 256 + Math.sin(a) * r * 200, g = (.68 + rnd() * .4) * (.82 + r * .28), yel = rnd() * .09; leaf(ox, oy, x, y, a + (rnd() - .5) * 1.3, 40 + rnd() * 20, 14 + rnd() * 5, [(.16 + yel) * g, .31 * g, .09 * g]); } }
  // [2] shrub leaves: smaller, denser, round envelope
  seed = 37; { const ox = 0, oy = C; for (let k = 0; k < 170; k++) { const r = Math.sqrt(rnd()) * .93, a = rnd() * Math.PI * 2, x = 256 + Math.cos(a) * r * 220, y = 256 + Math.sin(a) * r * 210, g = (.66 + rnd() * .42) * (.82 + r * .3); leaf(ox, oy, x, y, a + (rnd() - .5), 24 + rnd() * 12, 10 + rnd() * 4, [.13 * g, .25 * g, .10 * g]); } }
  // [3] coastal grass blades (unchanged design, fewer and finer)
  seed = 41; { const ox = C, oy = C; for (let k = 0; k < 52; k++) { const x0 = 140 + rnd() * 230, lean = (rnd() - .5) * 240, h = 300 + rnd() * 190, g = .75 + rnd() * .4, dry = rnd(); let px = x0, py = 505; for (let t = .02; t <= 1; t += .02) { const x = x0 + lean * t * t, y = 505 - h * t; line(ox, oy, px, py, x, y, 2.8 * (1 - t) + .7, [mix(.22, .45, dry) * g, mix(.30, .42, dry) * g, mix(.14, .26, dry) * g], [mix(.40, .66, dry) * g, mix(.44, .58, dry) * g, mix(.24, .38, dry) * g]); px = x; py = y; } } }
  for (let pass = 0; pass < 12; pass++) { const s = Buffer.from(img); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = (y * S + x) * 4; if (s[i + 3] || s[i] + s[i + 1] + s[i + 2]) continue; let r = 0, g = 0, b = 0, n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = ((y + dy) * S + x + dx) * 4; if (s[j + 3] || s[j] + s[j + 1] + s[j + 2]) { r += s[j]; g += s[j + 1]; b += s[j + 2]; n++; } } if (n) { img[i] = r / n; img[i + 1] = g / n; img[i + 2] = b / n; } } }
  const dir = path.join(out, 'foliage-atlas'); await fs.mkdir(dir, { recursive: true }); const files = {};
  for (const size of [512, 256]) { const f = path.join(dir, `albedo-alpha-${size}.webp`); await sharp(img, { raw: { width: S, height: S, channels: 4 } }).resize(size, size, { kernel: 'lanczos3' }).webp({ quality: 92, alphaQuality: 100 }).toFile(f); await record(files, f); }
  manifest.materials['foliage-atlas'] = { cells: ['conifer-spray', 'broadleaf-cluster', 'shrub-leaves', 'coastal-grass'], files };
}
await fs.writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
let total = 0, count = 0; for (const m of Object.values(manifest.materials)) for (const f of Object.values(m.files)) { total += f.bytes; count++; }
console.log('ENV_ART_TEXTURES_V2', count, 'files', total, 'bytes');
