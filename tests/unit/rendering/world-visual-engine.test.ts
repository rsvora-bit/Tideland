import { describe, expect, it } from 'vitest';
import {
  computeOceanFilterHz,
  computeRainFilterHz,
  WORLD_WATER_SHALLOWS_RGB,
  WORLD_WATER_SHELF_RGB,
} from '../../../src/rendering/worldVisualEngine';

describe('worldVisualEngine helpers', () => {
  it('computes monotonic weather-driven rain and ocean lowpass frequencies', () => {
    expect(computeRainFilterHz(0, 0)).toBe(900);
    expect(computeRainFilterHz(1, 0)).toBe(2400);
    expect(computeRainFilterHz(1, 1)).toBe(3800);
    expect(computeOceanFilterHz(0, 0)).toBe(650);
    expect(computeOceanFilterHz(1, 0)).toBe(1600);
    expect(computeOceanFilterHz(1, 1)).toBe(2150);
  });

  it('keeps coastal water tint muted below saturated turquoise', () => {
    expect(WORLD_WATER_SHALLOWS_RGB[2]).toBeLessThan(0.2);
    expect(WORLD_WATER_SHELF_RGB[2]).toBeLessThan(0.22);
  });
});
