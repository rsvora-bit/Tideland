// Copies the KTX2 files the shipped game asks for from assets-qa/env-art/ktx2 to public/assets/world-art/ktx2 and writes their list for the loader.
//   node tools/world-art/publish-ktx2.mjs [--check]      --check only verifies that sources, copies and the list belong together
import crypto from 'node:crypto'; import fs from 'node:fs';
const FROM = 'assets-qa/env-art/ktx2/', TO = 'public/assets/world-art/ktx2/', LIST = 'src/rendering/envArt/ktx2Files.json', check = process.argv.includes('--check'), sha = b => crypto.createHash('sha256').update(b).digest('hex');
const { files } = JSON.parse(fs.readFileSync(`${FROM}manifest.json`, 'utf8'));
// Not published: flipped copies and coarse terrain families only the QA showcases load.
const skip = k => /^flip\/|^textures-v3\/(cliff-rock|snow|dirt|green-grass|dry-grass)\//.test(k), out = {};
for (const [key, f] of Object.entries(files)) {
  if (skip(key)) continue; const source = key.replace('flip/', '').replace('.ktx2', '.webp'), data = fs.readFileSync(FROM + key);
  if (sha(data) !== f.sha256) throw new Error(`${key} differs from its manifest entry`);
  if (!/ground-/.test(key) && !fs.readFileSync(`public/assets/world-art/${source}`).equals(fs.readFileSync(`assets-qa/env-art/${source}`))) throw new Error(`${source}: the WebP fallback and the encoded source are different pictures`);
  if (check) { if (!fs.readFileSync(TO + key).equals(data)) throw new Error(`${key} was not published`); } else { fs.mkdirSync((TO + key).replace(/\/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(TO + key, data); }
  out[key] = f.bytes;
}
const text = JSON.stringify(out, null, 1) + '\n'; if (check) { if (fs.readFileSync(LIST, 'utf8') !== text) throw new Error(`${LIST} is out of date`); } else fs.writeFileSync(LIST, text);
console.log(`${Object.keys(out).length} files, ${Object.values(out).reduce((a, b) => a + b, 0)} bytes${check ? ' verified' : ''}`);
