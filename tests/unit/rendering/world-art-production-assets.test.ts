import { describe, expect, it } from 'vitest';
import { envArtAssetUrl } from '../../../src/rendering/envArt/environmentArtShowcase';

describe('world-art production delivery',()=>{
  it('resolves production assets under an application subpath while keeping QA assets separate',()=>{
    expect(envArtAssetUrl('/Tideland/','world','models-v4/spruce.glb',false)).toBe('/Tideland/assets/world-art/models-v4/spruce.glb');
    expect(envArtAssetUrl('./','world','textures-v4/granite/albedo-1024.webp',false)).toBe('./assets/world-art/textures-v4/granite/albedo-1024.webp');
    expect(envArtAssetUrl('/Tideland/','v2','models-v2/trees.glb',false)).toBe('/Tideland/qa/env-art/models-v2/trees.glb');
    expect(envArtAssetUrl('/','world','models-v4/spruce.glb',true)).toBe('/assets-qa/env-art/models-v4/spruce.glb');
  });
});
