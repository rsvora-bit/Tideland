// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { artBiome, BIOME_VEGETATION, pickRock, pickTree, pickUnderstory } from '../../../src/rendering/envArt/worldArtCatalog';

const R = 'assets-qa/env-art/', map = JSON.parse(readFileSync(`${R}biome-map.json`, 'utf8'));
describe('biome map', () => {
  it('is up to date and complete (every model, material, KTX2 file and rock collider)', () => { expect(execFileSync(process.execPath, ['tools/world-art/make-biome-map.mjs', '--check'], { encoding: 'utf8' })).toContain(' 0 problems'); }, 60_000);
  it('covers every biome and accepts every terrain name', () => { expect(Object.keys(map.biomes)).toEqual(Object.keys(BIOME_VEGETATION)); for (const [b, x] of Object.entries(map.biomes)) { expect(x.terrainNames.length).toBeGreaterThan(0); for (const t of x.terrainNames) expect(artBiome(t)).toBe(b); expect(Object.values(x.ground).reduce((a, c) => a + c, 0)).toBeGreaterThan(.97); } });
  it('lists everything the placement functions can return', () => {
    for (const [b, x] of Object.entries(map.biomes)) for (let i = 0; i < 1500; i++) for (const a of [pickTree(i * 3.7, i % 41 * 6.1, b, 7).asset, pickRock(i * 3.7, i % 41 * 6.1, b, 7), pickUnderstory(i * 3.7, i % 41 * 6.1, b, 7)]) if (!map.assets[a]?.biomes.includes(b)) throw new Error(`${b}: ${a} is missing`);
  });
  it('points only at files that exist', () => { const files = [...JSON.stringify(map).matchAll(/"((?:textures[^"]*|ktx2\/[^"]*|models[^"]*|collision\/[^"]*)\.(?:webp|ktx2|glb|json))"/g)].map(m => m[1]); expect(files.length).toBeGreaterThan(300); expect([...new Set(files)].filter(f => !existsSync(R + f))).toEqual([]); });
});
