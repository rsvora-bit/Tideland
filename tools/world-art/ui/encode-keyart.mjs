// Encode render_keyart.py output for the game: node tools/world-art/ui/encode-keyart.mjs <dir with key-<shot>.png and key-<shot>-mask.png>
import sharp from 'sharp';
const dir = process.argv[2], GRADE = { coast: [1.06, -4, 1.06], forest: [1.16, -9, 1.12] };
for (const [shot, [gain, lift, saturation]] of Object.entries(GRADE)) for (const root of ['public/assets/world-art/ui-v19', 'assets-qa/env-art/ui-v19']) {
  const a = await sharp(`${dir}/key-${shot}.png`).removeAlpha().linear(gain, lift).modulate({ saturation }).sharpen({ sigma: .7, m1: .4, m2: 1.4 }).webp({ quality: shot === "forest" ? 72 : 84, effort: 6, smartSubsample: true }).toFile(`${root}/${shot}.webp`);
  const m = await sharp(`${dir}/key-${shot}-mask.png`).removeAlpha().webp({ quality: 88, effort: 6 }).toFile(`${root}/${shot}-mask.webp`); console.log(root, shot, a.width, a.height, a.size, m.width, m.size);
}
