import { describe, expect, it } from 'vitest';
import { textureAssetPath } from '../../../src/rendering/envArt/environmentArtOverhaul';

describe('world-art texture fallback URLs', () => {
  it('resolves shipped maps from a relative Vite base under the game directory', () => {
    expect(textureAssetPath('./assets/world-art/', 'textures-v4/leather/albedo-512.webp'))
      .toBe('./assets/world-art/textures-v4/leather/albedo-512.webp');
  });

  it('retains the configured QA showcase route when no shipped asset base is supplied', () => {
    expect(textureAssetPath(undefined, 'textures-v4/leather/albedo-512.webp'))
      .toContain('/assets-qa/env-art/');
  });
});
