import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const FAMILY_TARGETS = [
  ['rock-face', 'src/rendering/approvedRockFamilySources.json'],
  ['coast-sand-01', 'src/rendering/approvedCoastFamilySources.json'],
  ['forrest-ground-01', 'src/rendering/approvedGrassFamilySources.json'],
  ['snow-03', 'src/rendering/approvedSnowFamilySources.json'],
  ['pine-bark', 'src/rendering/approvedBarkFamilySources.json'],
  ['wood-planks', 'src/rendering/approvedWoodFamilySources.json'],
  ['corrugated-iron', 'src/rendering/approvedMetalFamilySources.json'],
];
const RESOLUTIONS = [512, 1024];

const TOKTX =
  process.env.TOKTX_BIN ||
  '/tmp/ktx-package-2/KTX-Software-4.4.2-Darwin-arm64-tools.pkg/Payload/usr/local/bin/toktx';
const KTX_LIB =
  '/tmp/ktx-package-2/KTX-Software-4.4.2-Darwin-arm64-library.pkg/Payload/usr/local/lib:/tmp/ktx-package-2/KTX-Software-4.4.2-Darwin-arm64-tools.pkg/Payload/usr/local/lib';

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

async function indexTmpSources() {
  const bySha = new Map();
  const entries = await readdir('/tmp', { withFileTypes: true });
  async function walk(dir) {
    for (const ent of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) await walk(full);
      else if (/\.(jpg|jpeg|png|webp)$/i.test(ent.name)) {
        const bytes = await readFile(full);
        bySha.set(sha256Hex(bytes), full);
      }
    }
  }
  for (const ent of entries) {
    if (ent.isDirectory() && ent.name.startsWith('tideland-selected-')) {
      await walk(path.join('/tmp', ent.name));
    }
  }
  return bySha;
}

async function writeResizedSourcePng(srcPath, resolution, channel, outPng) {
  let pipeline = sharp(srcPath).resize(resolution, resolution, { kernel: 'lanczos3' });
  if (channel === 'normal') {
    const { data, info } = await pipeline.removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 3) {
      const nx = (data[i] / 255) * 2 - 1;
      const ny = (data[i + 1] / 255) * 2 - 1;
      const nz = Math.max(0.001, (data[i + 2] / 255) * 2 - 1);
      const len = Math.hypot(nx, ny, nz) || 1;
      data[i] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
    }
    await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toFile(outPng);
    return;
  }
  await pipeline.removeAlpha().png().toFile(outPng);
}

function encodeKtx2(srcPng, outKtx2, channel) {
  const args =
    channel === 'normal'
      ? ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '15', '--genmipmap', '--assign_oetf', 'linear', outKtx2, srcPng]
      : [
          '--t2',
          '--encode',
          'etc1s',
          '--clevel',
          '2',
          '--qlevel',
          channel === 'albedo' ? '192' : '160',
          '--genmipmap',
          '--assign_oetf',
          channel === 'albedo' ? 'srgb' : 'linear',
          outKtx2,
          srcPng,
        ];
  execFileSync(TOKTX, args, {
    env: { ...process.env, DYLD_LIBRARY_PATH: KTX_LIB },
    stdio: 'pipe',
  });
}

const bySha = await indexTmpSources();
const manifestPath = 'src/rendering/developmentKtx2Manifest.json';
const existing = JSON.parse(await readFile(manifestPath, 'utf8'));
const keptVariants = existing.variants.filter(v => v.id === 'rock-01' || v.id === 'ground-085');
const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'tideland-ktx2-family-'));

try {
  const added = [];
  for (const [id, srcManifestPath] of FAMILY_TARGETS) {
    const srcManifest = JSON.parse(await readFile(srcManifestPath, 'utf8'));
    const asset = srcManifest.assets.find(a => a.id.replaceAll('_', '-') === id || a.id === id);
    assert.ok(asset, `Missing approved source entry for ${id}`);
    const ktxDir = path.join('public/assets/development-island/materials', id, 'ktx2');
    await mkdir(ktxDir, { recursive: true });

    for (const resolution of RESOLUTIONS) {
      for (const channel of ['albedo', 'normal', 'roughness']) {
        const map = asset.maps[channel];
        assert.ok(map, `Missing map ${channel} on ${id}`);
        const srcPath = bySha.get(map.sourceSha256);
        assert.ok(srcPath, `Verified local source missing for ${id}/${channel} (${map.sourceSha256})`);
        const encoding = channel === 'normal' ? 'uastc' : 'etc1s';
        const outKtx2 = path.join(ktxDir, `${channel}-${resolution}-${encoding}.ktx2`);
        const tmpPng = path.join(tmpDir, `${id}-${channel}-${resolution}.png`);
        await writeResizedSourcePng(srcPath, resolution, channel, tmpPng);
        encodeKtx2(tmpPng, outKtx2, channel);
        const bytes = await readFile(outKtx2);
        const info = await stat(outKtx2);
        added.push({
          id,
          channel,
          resolution,
          encoding,
          colorSpace: channel === 'albedo' ? 'srgb' : 'linear',
          semantic: { albedo: 'color', normal: 'normal-rgb-gl', roughness: 'roughness-scalar' }[channel],
          sourceSha256: map.sourceSha256,
          sha256: sha256Hex(bytes),
          bytes: info.size,
          mipCount: Math.log2(resolution) + 1,
        });
      }
    }
  }
  const merged = { schemaVersion: 1, variants: [...keptVariants, ...added] };
  await writeFile(manifestPath, `${JSON.stringify(merged, null, 2)}\n`);
  console.log(`Generated ${added.length} family KTX2 variants across ${FAMILY_TARGETS.length} approved families; total variants=${merged.variants.length}`);
} finally {
  await rm(tmpDir, { recursive: true, force: true });
}
