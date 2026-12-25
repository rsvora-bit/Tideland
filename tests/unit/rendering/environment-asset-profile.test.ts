// @ts-nocheck — Node filesystem APIs are available in the Vitest runner.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENVIRONMENT_ASSET_PROFILE as profile } from '../../../src/rendering/environmentAssetProfile';

describe('unified environment delivery profile', () => {
  it('references valid authored models and textures with the declared encoding', () => {
    const root = resolve('assets-qa/env-art');
    for (const model of Object.values(profile.models)) {
      expect(readFileSync(resolve(root, model)).subarray(0, 4).toString()).toBe('glTF');
    }
    const families = [profile.textures.rock, profile.textures.moss, profile.textures.bark];
    const paths = [...families.flatMap(f => [f.albedo, f.normal, ...(!profile.packedNormalRoughness ? [f.roughness!] : [])]), profile.textures.foliage];
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      const bytes = readFileSync(resolve(root, path));
      if (profile.encoding === 'ktx2') {
        expect(bytes.subarray(0, 12).toString('hex')).toBe('ab4b5458203230bb0d0a1a0a');
        expect(bytes.readUInt32LE(40)).toBeGreaterThan(1); // mip levels
      } else {
        expect(bytes.subarray(0, 4).toString()).toBe('RIFF');
      }
    }
  });
});
