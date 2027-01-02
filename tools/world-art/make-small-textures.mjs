// 256 px versions for prop and skin materials: node tools/world-art/make-small-textures.mjs
// Families with a small tile (<= 0.5 m) need no more than 256 px; other prop families keep a 512 albedo and use a 256 normal/roughness.
// Output textures-v4/small/<family>/{albedo,nr}-256.webp + manifest.json. Sources are not modified.
import sharp from 'sharp'; import { createHash } from 'node:crypto'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const R = 'assets-qa/env-art/', BOTH = ['canvas', 'leather', 'hide', 'fur', 'suede', 'skin', 'ore-iron', 'ore-sulfur', 'ore-hq'].map(n => `textures-v4/${n}`);
const NR = ['textures-v4/plaster', 'textures-v4/brick', 'textures-v4/slab', 'textures-v4/granite', 'textures-v4/metal-worn', 'textures-v3/old-wood', 'textures-v3/building-wood', 'textures-v2/bark', 'textures-v3/conifer-bark', 'textures-v3/birch-bark', 'textures-v4/birch-bark-b', 'textures-v3/painted-metal', 'textures-v3/rust-metal', 'textures-ind/steel-sheet-rust', 'textures-ind/concrete-old', 'textures-ind/plastic-dark'];
const files = {}, note = p => { const d = readFileSync(R + p); files[p.replace('textures-v4/small/', '')] = { bytes: d.length, sha256: createHash('sha256').update(d).digest('hex') }; };
async function nr(src, dst) { // average normals and roughness separately (no alpha premultiplication), then renormalise
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), k = info.width / 256, o = Buffer.alloc(256 * 256 * 4);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { let v = [0, 0, 0, 0]; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = ((y * k + j) * info.width + x * k + i) * 4; for (let c = 0; c < 4; c++) v[c] += c < 3 ? data[p + c] / 127.5 - 1 : data[p + c]; } const l = Math.hypot(v[0], v[1], v[2]) || 1, q = (y * 256 + x) * 4; for (let c = 0; c < 3; c++) o[q + c] = Math.round((v[c] / l + 1) * 127.5); o[q + 3] = Math.round(v[3] / (k * k)); }
  await sharp(o, { raw: { width: 256, height: 256, channels: 4 } }).webp({ quality: 92, alphaQuality: 100, exact: true }).toFile(dst);
}
for (const f of [...BOTH, ...NR]) { const n = f.split('/')[1], d = `textures-v4/small/${n}`; mkdirSync(R + d, { recursive: true }); await nr(`${R}${f}/nr-512.webp`, `${R}${d}/nr-256.webp`); note(`${d}/nr-256.webp`);
  if (BOTH.includes(f)) { await sharp(`${R}${f}/albedo-512.webp`).resize(256, 256, { kernel: 'lanczos3' }).webp({ quality: 90 }).toFile(`${R}${d}/albedo-256.webp`); note(`${d}/albedo-256.webp`); } }
writeFileSync(`${R}textures-v4/small/manifest.json`, JSON.stringify({ purpose: '256 px maps for prop and skin materials', source: 'tools/world-art/make-small-textures.mjs', format: 'albedo sRGB; nr = RGB OpenGL normal + A linear roughness', files }, null, 1) + '\n'); console.log('SMALL', Object.keys(files).length, Object.values(files).reduce((a, f) => a + f.bytes, 0));
