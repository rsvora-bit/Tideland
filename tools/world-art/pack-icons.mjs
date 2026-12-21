// PNG icon renders -> 256 px WebP: node tools/world-art/pack-icons.mjs <pngDir> <outDir>
import sharp from 'sharp'; import { readdirSync, mkdirSync } from 'node:fs'; const [a, b] = process.argv.slice(2); mkdirSync(b, { recursive: true }); let t = 0, n = 0;
for (const f of readdirSync(a).filter(f => f.endsWith('.png'))) { t += (await sharp(`${a}/${f}`).resize(256).webp({ quality: 86, alphaQuality: 90 }).toFile(`${b}/${f.replace('.png', '.webp')}`)).size; n++; } console.log('ICONS', n, t, 'bytes');
