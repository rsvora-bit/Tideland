/**
 * Generate and verify immutable SHA-256 manifests for shared CI dist/ artifacts.
 *
 * Usage:
 *   node scripts/dist-manifest.mjs write dist <manifest.json> --mode=prod|qa --commit=<sha>
 *   node scripts/dist-manifest.mjs verify dist <manifest.json> --mode=prod|qa --commit=<sha>
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

function walkFiles(rootDir) {
  const absRoot = path.resolve(rootDir);
  const results = [];
  const visit = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile()) results.push(path.relative(absRoot, full).replaceAll('\\', '/'));
    }
  };
  visit(absRoot);
  return results.sort();
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function parseFlag(argv, prefix) {
  const hit = argv.find(arg => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : '';
}

const [, , action, distDir, manifestPath, ...rest] = process.argv;
if (!['write', 'verify'].includes(action) || !distDir || !manifestPath) {
  throw new Error('Usage: node scripts/dist-manifest.mjs <write|verify> <distDir> <manifestPath> --mode=prod|qa --commit=<sha>');
}
const mode = parseFlag(rest, '--mode=');
const commit = parseFlag(rest, '--commit=');
if (!['prod', 'qa'].includes(mode)) throw new Error(`Invalid --mode=${mode}; expected prod or qa`);
if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error(`Invalid --commit=${commit}; expected 40-char SHA`);

const absDist = path.resolve(distDir);
if (!fs.existsSync(absDist)) throw new Error(`Missing dist directory: ${absDist}`);
const files = walkFiles(absDist);
if (!files.length) throw new Error(`Empty dist directory: ${absDist}`);

// Verify embedded commit marker exists inside JS bundle(s) for both prod and qa builds.
const jsFiles = files.filter(file => file.startsWith('assets/') && file.endsWith('.js'));
const hasEmbeddedCommit = jsFiles.some(file => fs.readFileSync(path.join(absDist, file), 'utf8').includes(commit));
assert.ok(hasEmbeddedCommit, `Embedded commit SHA ${commit} not found in ${distDir}/assets/*.js`);

if (action === 'write') {
  const entries = {};
  for (const rel of files) {
    const full = path.join(absDist, rel);
    entries[rel] = { bytes: fs.statSync(full).size, sha256: sha256File(full) };
  }
  const payload = { schemaVersion: 1, mode, commit, fileCount: files.length, files: entries };
  fs.mkdirSync(path.dirname(path.resolve(manifestPath)), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(payload, null, 2) + '\n');
  console.log(`PASS wrote ${mode} dist manifest (${files.length} files) for ${commit}`);
} else {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.schemaVersion, 1, 'Unsupported dist manifest schema');
  assert.equal(manifest.mode, mode, `Build artifact mode mismatch: expected ${mode}, got ${manifest.mode}`);
  assert.equal(manifest.commit, commit, `Build artifact commit mismatch: expected ${commit}, got ${manifest.commit}`);
  const expectedFiles = Object.keys(manifest.files).sort();
  assert.deepEqual(files, expectedFiles, `Build artifact file list mismatch (${files.length} vs ${expectedFiles.length})`);
  for (const rel of expectedFiles) {
    const full = path.join(absDist, rel);
    const expected = manifest.files[rel];
    assert.equal(fs.statSync(full).size, expected.bytes, `Byte size mismatch for ${rel}`);
    assert.equal(sha256File(full), expected.sha256, `SHA-256 mismatch for ${rel}`);
  }
  console.log(`PASS verified immutable ${mode} dist artifact (${files.length} files) for ${commit}`);
}
