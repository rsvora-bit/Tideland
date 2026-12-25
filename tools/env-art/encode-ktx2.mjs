// Encode the environment-art integration textures to KTX2 (Basis) with Khronos toktx.
// node tools/env-art/encode-ktx2.mjs [--toktx=/path/to/toktx] [--dry-run]
// Inputs: textures-v3 (new families, 512 + 1024), textures-v2 (v1 families at 512, atlas) and textures-v4
// (world-art families at 512 + 1024). Outputs next to the
// WebP masters under assets-qa/env-art/ktx2/<same path>.ktx2 plus ktx2/manifest.json.
// Encoding: albedo -> ETC1S sRGB (BC1/ETC1 class after transcoding); nr (normal + roughness) and the foliage atlas
// (alpha) -> UASTC linear with RDO + Zstd. Matches the project's KTX2 choice for development materials
// (scripts/prepare-development-ktx2-family.mjs) and loads with src/rendering/developmentKtx2Loader.ts.
// toktx is not installed on the Mac used for this package; run this where it is (it was used on Windows for v0.17).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const args = process.argv.slice(2), dry = args.includes('--dry-run');
const toktx = args.find(a => a.startsWith('--toktx='))?.slice(8) || (process.env.PATH || '').split(path.delimiter).map(d => path.join(d, process.platform === 'win32' ? 'toktx.exe' : 'toktx')).find(existsSync);
const root = path.resolve('assets-qa/env-art'), out = path.join(root, 'ktx2');
const inputs = [];
for (const dir of ['textures-v3', 'textures-v2', 'textures-v4']) {
  const m = JSON.parse(await fs.readFile(path.join(root, dir, 'manifest.json'), 'utf8'));
  for (const mat of Object.values(m.materials)) for (const rel of Object.keys(mat.files)) inputs.push(path.join(dir, rel));
}
console.log(`[ktx2] ${inputs.length} WebP inputs; toktx: ${toktx ?? 'NOT FOUND'}`);
if (!toktx || dry) { if (!toktx) console.log('[ktx2] nothing encoded: install KTX-Software (toktx) or pass --toktx=...'); process.exit(dry ? 0 : 2); }
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'env-art-ktx2-')), manifest = { encoder: 'toktx', files: {} };
for (const rel of inputs) {
  const png = path.join(tmp, rel.replace(/[\\/]/g, '_').replace('.webp', '.png')); await sharp(path.join(root, rel)).png().toFile(png);
  const dst = path.join(out, rel.replace('.webp', '.ktx2')); await fs.mkdir(path.dirname(dst), { recursive: true });
  const albedo = /albedo-\d+\.webp$/.test(rel) && !rel.includes('foliage-atlas');
  const opts = albedo ? ['--t2', '--encode', 'etc1s', '--clevel', '2', '--qlevel', '160', '--assign_oetf', 'srgb', '--genmipmap']
    : ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--uastc_rdo_l', '1.0', '--zcmp', '18', '--assign_oetf', rel.includes('foliage-atlas') ? 'srgb' : 'linear', '--genmipmap'];
  const r = spawnSync(toktx, [...opts, dst, png], { stdio: 'inherit' }); if (r.status !== 0) throw new Error(`toktx failed for ${rel}`);
  const b = await fs.readFile(dst); manifest.files[path.relative(out, dst)] = { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex'), encoding: albedo ? 'etc1s' : 'uastc' };
}
await fs.writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n'); await fs.rm(tmp, { recursive: true, force: true });
console.log(`[ktx2] encoded ${Object.keys(manifest.files).length} files`);
