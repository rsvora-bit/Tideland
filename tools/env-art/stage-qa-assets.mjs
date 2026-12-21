// Copy the QA-only environment-art assets into a QA build's dist (never into production).
// VITE_TIDELAND_QA=1 npm run build && node tools/env-art/stage-qa-assets.mjs [distDir]
import fs from 'node:fs/promises';
import path from 'node:path';
const dist = path.resolve(process.argv[2] ?? 'dist');
const html = await fs.readFile(path.join(dist, 'index.html'), 'utf8').catch(() => '');
if (!html) throw new Error(`no build at ${dist}`);
const target = path.join(dist, 'qa', 'env-art');
await fs.rm(target, { recursive: true, force: true });
await fs.cp(path.resolve('assets-qa/env-art'), target, { recursive: true, filter: src => !src.endsWith('.json') || src.endsWith('manifest.json') || src.endsWith('triangles.json') });
console.log('[env-art] staged QA assets into', path.relative(process.cwd(), target));
