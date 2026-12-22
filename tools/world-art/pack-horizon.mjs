// Packs the raw atlas written by build_horizon.py into webp (RG = local normal xz, B = gully flow, A = ambient occlusion).
import sharp from 'sharp';import fs from 'node:fs/promises';
const f = 'assets-qa/env-art/models-land/horizon-atlas.raw', b = await fs.readFile(f), r = { raw: { width: 1024, height: 1024, channels: 4 } }, out = 'assets-qa/env-art/textures-land/horizon'; await fs.mkdir(out, { recursive: true });
for (const s of [1024, 512]) await sharp(b, r).resize(s, s).webp({ quality: 92, alphaQuality: 95, exact: true, smartSubsample: true }).toFile(`${out}/atlas-${s}.webp`);
await fs.rm(f); console.log('horizon atlas packed');
