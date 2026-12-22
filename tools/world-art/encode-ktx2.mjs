// KTX2 (UASTC + Zstandard) versions of the environment-art textures, with the official Khronos `ktx` tool (KTX-Software 4.4 or newer, macOS / Windows / Linux).
//   node tools/world-art/encode-ktx2.mjs --ktx=/path/to/ktx [--only=text] [--force=1] [--list=1] [--high=1 adds the 1024/512 ground arrays]
// Writes assets-qa/env-art/ktx2/<rel>.ktx2 and ktx2/manifest.json. A file is encoded again only when its source or the options changed.
// UASTC becomes BC7 on Windows (D3D11) and ASTC 4x4 on Apple GPUs: 8 bits per texel instead of 32. Files under flip/ hold the image upside down, for
// materials that use flipY = true (compressed data cannot be flipped while uploading). The ground files are 12-layer arrays packed as landscapeGround.ts does.
import { spawn } from 'node:child_process'; import crypto from 'node:crypto'; import fs from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path'; import sharp from 'sharp'; import { build } from 'esbuild';
const A = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=')]; })), ROOT = path.resolve('assets-qa/env-art'), OUT = path.join(ROOT, 'ktx2');
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'tideland-ktx2-')), bundle = async (f, n) => { await build({ entryPoints: [f], bundle: true, format: 'esm', platform: 'node', outfile: path.join(tmp, n), logLevel: 'error' }); return import(path.join(tmp, n)); };
const C = await bundle('src/rendering/envArt/worldArtCatalog.ts', 'world.mjs'), L = await bundle('src/rendering/envArt/landscape/landscapeCatalog.ts', 'land.mjs');
const SMALL_TILE = new Set(['canvas', 'leather', 'hide', 'fur', 'suede', 'skin', 'ore-iron', 'ore-sulfur', 'ore-hq']); // same rule as surfaceFiles() in worldArtMaterials.ts
/** key -> { src, srgb, flip, wrap, layers? } */
const jobs = new Map(), add = (rel, srgb, flip, wrap = true) => jobs.set(`${flip ? 'flip/' : ''}${rel.replace('.webp', '.ktx2')}`, { src: [rel], srgb, flip, wrap });
const uv = f => { const n = f.split('/')[1]; add(SMALL_TILE.has(n) ? `textures-v4/small/${n}/albedo-256.webp` : `${f}/albedo-512.webp`, true, false); add(`textures-v4/small/${n}/nr-256.webp`, false, false); }, tri = f => { add(`${f}/albedo-512.webp`, true, true); add(`${f}/nr-512.webp`, false, true); };
for (const f of new Set([...Object.values(C.TREE_SLOT), ...Object.values(C.PROP_SLOT).map(s => s.family), ...Object.values(C.SKIN_SLOT), ...Object.values(C.HAND_SLOT)])) uv(f);
for (const f of [...Object.values(C.ORE_FAMILY), ...['granite', 'sandstone', 'moss'].map(n => `textures-v4/${n}`), ...['cliff-rock', 'snow', 'dirt', 'green-grass', 'dry-grass'].map(n => `textures-v3/${n}`), ...['forest-soil', 'gravel', 'coastal-sand', 'wet-sand'].map(n => `textures-v2/${n}`), 'textures-ind/wood-weathered']) tri(f);
add('textures-v4/foliage-atlas/albedo-alpha-1024.webp', true, false, false); add('textures-land/horizon/atlas-1024.webp', false, false, false); add('textures-land/sky/clouds-512.webp', false, true); add('textures-land/sky/moon-256.webp', false, true, false);
for (const s of A.high ? [512, 1024] : [512]) jobs.set(`textures-land/ground-albedo-${s}.ktx2`, { ground: 'albedo', size: s, src: L.GROUND_LAYERS.flatMap(n => [`textures-land/${n}/albedo-${s}.webp`, `textures-land/${n}/ha-${s}.webp`]), srgb: true, wrap: true });
for (const s of A.high ? [256, 512] : [256]) jobs.set(`textures-land/ground-surface-${s}.ktx2`, { ground: 'surface', size: s, src: L.GROUND_LAYERS.flatMap(n => [`textures-land/${n}/nrm-512.webp`, `textures-land/${n}/ha-512.webp`]), srgb: false, wrap: true });
if (A.list) { console.log([...jobs.keys()].join('\n')); console.log(jobs.size); process.exit(0); }
const ktx = A.ktx ?? 'ktx', run = args => new Promise((ok, no) => { const p = spawn(ktx, args, { stdio: ['ignore', 'pipe', 'pipe'] }); let o = ''; p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d); p.on('error', no); p.on('close', c => c ? no(new Error(`ktx ${args[0]} failed (${c}): ${o}`)) : ok(o.trim())); }), version = await run(['--version']);
const png = (data, w, h, f) => sharp(data, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 3 }).toFile(f), raw = async (rel, size) => { let s = sharp(path.join(ROOT, rel)).ensureAlpha(); if (size) s = s.resize(size, size, { kernel: 'cubic' }); return s.raw().toBuffer({ resolveWithObject: true }); };
/** Lossless PNG inputs, exactly the texels the WebP path uploads. */
async function inputs(key, j) {
  const base = path.join(tmp, key.replace(/[\\/]/g, '_')), files = [];
  if (!j.ground) { const { data, info } = await raw(j.src[0]), w = info.width, h = info.height, o = j.flip ? Buffer.concat(Array.from({ length: h }, (_, y) => data.subarray((h - 1 - y) * w * 4, (h - y) * w * 4))) : data; await png(o, w, h, `${base}.png`); return [`${base}.png`]; }
  for (let i = 0; i < j.src.length; i += 2) { const s = j.size, [a, b] = await Promise.all([raw(j.src[i], s), raw(j.src[i + 1], s)]), o = Buffer.from(a.data); for (let p = 0; p < o.length; p += 4) o[p + 3] = b.data[p + (j.ground === 'albedo' ? 0 : 1)]; const f = `${base}-${i / 2}.png`; await png(o, s, s, f); files.push(f); } return files;
}
const old = JSON.parse(await fs.readFile(path.join(OUT, 'manifest.json'), 'utf8').catch(() => '{"files":{}}')).files, files = {}, todo = [...jobs].filter(([k]) => !A.only || k.includes(A.only)), t0 = Date.now(); let encoded = 0, cursor = 0;
for (const [k] of jobs) if (old[k]) files[k] = old[k];
await Promise.all(Array.from({ length: Math.max(2, Math.floor(os.cpus().length / 2)) }, async () => { while (cursor < todo.length) {
  const [key, j] = todo[cursor++], dst = path.join(OUT, key), opts = ['create', '--format', j.srgb ? 'R8G8B8A8_SRGB' : 'R8G8B8A8_UNORM', '--assign-tf', j.srgb ? 'srgb' : 'linear', ...(j.ground ? ['--layers', String(j.src.length / 2)] : []), '--generate-mipmap', '--mipmap-filter', 'box', '--mipmap-wrap', j.wrap ? 'wrap' : 'clamp', '--encode', 'uastc', '--uastc-quality', '2', '--uastc-rdo', '--uastc-rdo-l', j.srgb ? '0.75' : '0.5', '--uastc-rdo-m', '--zstd', '18', '--threads', '2', '--testrun'];
  const h = crypto.createHash('sha256').update(opts.join(' ')); for (const s of j.src) h.update(await fs.readFile(path.join(ROOT, s))); const sourceHash = h.digest('hex');
  if (!A.force && old[key]?.sourceHash === sourceHash && await fs.stat(dst).catch(() => null)) continue;
  await fs.mkdir(path.dirname(dst), { recursive: true }); const psnr = await run([...opts, '--compare-psnr', ...await inputs(key, j), dst]), b = await fs.readFile(dst); encoded++;
  files[key] = { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex'), sourceHash, colour: j.srgb ? 'srgb' : 'linear', ...(j.ground ? { layers: j.src.length / 2 } : {}), psnr: Math.min(...[...psnr.matchAll(/(?:PSNR)[^\d]*(\d+(?:\.\d+)?)/gi)].map(m => +m[1])) };
} }));
for (const k of Object.keys(files)) if (!Number.isFinite(files[k].psnr)) delete files[k].psnr;
await fs.mkdir(OUT, { recursive: true }); await fs.writeFile(path.join(OUT, 'manifest.json'), JSON.stringify({ generator: 'tools/world-art/encode-ktx2.mjs', encoder: `Khronos ${version}`, encoding: 'UASTC, RDO, Zstandard; full mip chain; box filter', files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => a < b ? -1 : 1)) }, null, 1) + '\n');
await fs.rm(tmp, { recursive: true, force: true }); console.log(`KTX2 ${encoded} encoded, ${Object.keys(files).length}/${jobs.size} files, ${Object.values(files).reduce((a, f) => a + f.bytes, 0)} bytes, ${((Date.now() - t0) / 1000).toFixed(0)} s, ${version}`);
