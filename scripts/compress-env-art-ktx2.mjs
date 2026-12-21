import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const dryRun = process.argv.includes('--dry-run');
const toktx = process.env.TOKTX_BIN || (fs.existsSync('T:\\tools\\ktx\\bin\\toktx.exe') ? 'T:\\tools\\ktx\\bin\\toktx.exe' : 'toktx');
const rootArg = process.argv.find(a => a.startsWith('--root='));
const texRoot = path.resolve(rootArg ? rootArg.slice(7) : (fs.existsSync('assets-qa/env-art/textures-v2') ? 'assets-qa/env-art/textures-v2' : 'assets-qa/env-art/textures'));

if (!fs.existsSync(texRoot)) {
  console.error(`Missing texture directory: ${texRoot}`);
  process.exit(1);
}

const families = fs.readdirSync(texRoot, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
const plan = [];
for (const family of families) {
  const dir = path.join(texRoot, family);
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.webp') || f.endsWith('.png'));
  for (const file of files) {
    const src = path.join(dir, file);
    const dst = src.replace(/\.(webp|png)$/i, '.ktx2');
    const isNormal = file.startsWith('normal') || file.startsWith('nr-');
    const isAlbedo = file.startsWith('albedo');
    plan.push({ family, file, src, dst, isNormal, isAlbedo });
  }
}

if (dryRun) {
  console.log(JSON.stringify({ dryRun: true, toktx, families: families.length, files: plan.length }, null, 2));
  process.exit(0);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tideland-ktx2-'));
const browser = await chromium.launch({ headless: true });
let converted = 0;
let totalWebpBytes = 0;
let totalKtx2Bytes = 0;

try {
  const page = await browser.newPage();
  for (const item of plan) {
    let pngPath = item.src;
    if (item.src.toLowerCase().endsWith('.webp')) {
      const b64 = fs.readFileSync(item.src).toString('base64');
      const pngDataUrl = await page.evaluate(async srcUrl => {
        const img = new Image();
        img.src = srcUrl;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return canvas.toDataURL('image/png');
      }, `data:image/webp;base64,${b64}`);
      pngPath = path.join(tmpDir, `${item.family}-${item.file}.png`);
      fs.writeFileSync(pngPath, Buffer.from(pngDataUrl.split(',')[1], 'base64'));
    }

    const args = item.isNormal
      ? ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18', '--genmipmap', '--assign_oetf', 'linear', item.dst, pngPath]
      : ['--t2', '--bcmp', '--clevel', '2', '--qlevel', '160', '--genmipmap', '--assign_oetf', item.isAlbedo ? 'srgb' : 'linear', item.dst, pngPath];
    execFileSync(toktx, args, { stdio: 'pipe' });
    converted++;
    totalWebpBytes += fs.statSync(item.src).size;
    totalKtx2Bytes += fs.statSync(item.dst).size;
  }
} finally {
  await browser.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log(JSON.stringify({
  converted,
  totalWebpBytes,
  totalKtx2Bytes,
  totalWebpMiB: Number((totalWebpBytes / 1048576).toFixed(2)),
  totalKtx2MiB: Number((totalKtx2Bytes / 1048576).toFixed(2)),
}, null, 2));
