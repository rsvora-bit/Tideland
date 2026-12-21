import fs from 'node:fs';
import path from 'node:path';

const budgetBytes = 32 * 1024 * 1024;
const texRoot = path.resolve('assets-qa/env-art/textures');
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(webp|ktx2|png)$/i.test(entry.name)) {
      files.push({ file: path.relative(texRoot, full), bytes: fs.statSync(full).size });
    }
  }
}
walk(texRoot);
const totalDiskBytes = files.reduce((s, f) => s + f.bytes, 0);
console.log(JSON.stringify({
  files: files.length,
  totalDiskBytes,
  totalDiskMiB: Number((totalDiskBytes / 1048576).toFixed(2)),
  budgetMiB: Number((budgetBytes / 1048576).toFixed(2)),
}, null, 2));
