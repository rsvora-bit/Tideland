import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const dryRun = process.argv.includes('--dry-run');
const toktx = process.env.TOKTX_BIN || 'toktx';
const texRoot = path.resolve('assets-qa/env-art/textures');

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
    const isNormal = file.startsWith('normal');
    const args = isNormal
      ? ['--t2', '--bcmp', '--uastc', '2', '--zcmp', '18', '--genmipmap', '--assign_oetf', 'linear', dst, src]
      : ['--t2', '--bcmp', '--clevel', '2', '--qlevel', '160', '--genmipmap', '--assign_oetf', file.startsWith('albedo') ? 'srgb' : 'linear', dst, src];
    plan.push({ family, file, src, dst, args });
  }
}

if (dryRun) {
  console.log(JSON.stringify({ dryRun: true, toktx, families: families.length, files: plan.length, sample: plan[0]?.args }, null, 2));
  process.exit(0);
}

let converted = 0;
for (const item of plan) {
  execFileSync(toktx, item.args, { stdio: 'inherit' });
  converted++;
}
console.log(`Converted ${converted} textures to KTX2.`);
