import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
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

function parseCliArgs(argv) {
  const opts = { toktx: '', ktxLib: '', sourcesDir: '', dryRun: false };
  for (const arg of argv) {
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg.startsWith('--toktx=')) opts.toktx = arg.slice('--toktx='.length);
    else if (arg.startsWith('--ktx-lib=')) opts.ktxLib = arg.slice('--ktx-lib='.length);
    else if (arg.startsWith('--sources-dir=')) opts.sourcesDir = arg.slice('--sources-dir='.length);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return opts;
}

function findExecutableOnPath(names) {
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    for (const name of names) {
      const full = path.join(dir, name);
      if (existsSync(full)) return full;
    }
  }
  return '';
}

function resolveToktxEnvironment(cli) {
  const toktxBin =
    cli.toktx ||
    process.env.TOKTX_BIN ||
    findExecutableOnPath(process.platform === 'win32' ? ['toktx.exe', 'toktx'] : ['toktx']);
  if (!toktxBin) {
    throw new Error(
      'Unable to locate toktx binary. Set --toktx=<path> or TOKTX_BIN=/path/to/toktx, or add toktx to PATH.',
    );
  }
  const ktxLib = cli.ktxLib || process.env.KTX_LIB || '';
  const env = { ...process.env };
  if (ktxLib) {
    env.DYLD_LIBRARY_PATH = [ktxLib, env.DYLD_LIBRARY_PATH].filter(Boolean).join(path.delimiter);
    env.LD_LIBRARY_PATH = [ktxLib, env.LD_LIBRARY_PATH].filter(Boolean).join(path.delimiter);
  }
  return { toktxBin, env };
}

function verifyToktxCapabilities(toktxBin, env) {
  const ver = spawnSync(toktxBin, ['--version'], { env, encoding: 'utf8' });
  const versionOut = `${ver.stdout || ''}\n${ver.stderr || ''}`.trim();
  const help = spawnSync(toktxBin, ['--help'], { env, encoding: 'utf8' });
  const helpOut = `${help.stdout || ''}\n${help.stderr || ''}`;
  const requiredFlags = ['--t2', '--encode', '--uastc_quality', '--zcmp', '--clevel', '--qlevel', '--genmipmap', '--assign_oetf'];
  for (const flag of requiredFlags) {
    if (!helpOut.includes(flag)) {
      throw new Error(`Installed toktx (${versionOut || 'unknown'}) does not report required flag ${flag}`);
    }
  }
  const supportsNormalize = helpOut.includes('--normalize');
  const supportsThreads = helpOut.includes('--threads');
  return { version: versionOut || 'toktx (unknown version)', supportsNormalize, supportsThreads };
}

const cli = parseCliArgs(process.argv.slice(2));
const { toktxBin: TOKTX, env: TOKTX_ENV } = resolveToktxEnvironment(cli);
const toktxCaps = verifyToktxCapabilities(TOKTX, TOKTX_ENV);
console.log(
  `Verified ${toktxCaps.version} (normalize=${toktxCaps.supportsNormalize}, threads=${toktxCaps.supportsThreads}) at ${TOKTX}`,
);
if (cli.dryRun) {
  process.exit(0);
}

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

async function indexSourceFiles(explicitDir) {
  const bySha = new Map();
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
  if (explicitDir) {
    await walk(explicitDir);
    return bySha;
  }
  const tmpBase = os.tmpdir();
  for (const ent of await readdir(tmpBase, { withFileTypes: true })) {
    if (ent.isDirectory() && ent.name.startsWith('tideland-selected-')) {
      await walk(path.join(tmpBase, ent.name));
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
  const threadFlags = toktxCaps.supportsThreads ? ['--threads', '1'] : [];
  const normalizeFlags = channel === 'normal' && toktxCaps.supportsNormalize ? ['--normalize'] : [];
  const args =
    channel === 'normal'
      ? [
          '--t2',
          '--encode',
          'uastc',
          '--uastc_quality',
          '2',
          '--zcmp',
          '15',
          '--genmipmap',
          '--assign_oetf',
          'linear',
          ...normalizeFlags,
          ...threadFlags,
          outKtx2,
          srcPng,
        ]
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
          ...threadFlags,
          outKtx2,
          srcPng,
        ];
  execFileSync(TOKTX, args, {
    env: TOKTX_ENV,
    stdio: 'pipe',
  });
}

const sourceRoot = cli.sourcesDir || process.env.TIDELAND_KTX2_SOURCES_DIR || '';
const bySha = await indexSourceFiles(sourceRoot);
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
