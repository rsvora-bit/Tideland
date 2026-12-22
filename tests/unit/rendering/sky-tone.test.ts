import { describe, expect, it } from 'vitest';
import { skyTone } from '../../../src/rendering/envArt/landscape/skyTone';

describe('approved landscape sky tone profiles', () => {
  it('returns finite night, daylight, dawn and storm colours', () => {
    for (const [elevation, setting, weather, storm] of [[-.34, .2, 0, 0], [.62, .2, 0, 0], [.04, 0, 0, 0], [.18, .8, .7, .8]]) {
      const tone = skyTone(elevation, setting, weather, storm);
      for (const value of Object.values(tone).flat()) expect(Number.isFinite(value)).toBe(true);
    }
  });

  it('keeps bounded interpolation when weather inputs are out of range', () => {
    const tone = skyTone(.30, 2, 4, -2);
    expect(tone.zenith.every(value => Number.isFinite(value) && value >= 0)).toBe(true);
  });
});
