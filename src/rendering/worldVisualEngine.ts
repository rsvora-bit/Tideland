import * as THREE from 'three';

/**
 * Shared visual & audio-weather tuning helpers for Tideland v0.19.0 World Visual Engine.
 * Designed for clean Codex integration into production and QA/DEV paths.
 */

export const WORLD_WATER_SHALLOWS_RGB = [0.055, 0.175, 0.170] as const;
export const WORLD_WATER_SHELF_RGB = [0.085, 0.215, 0.195] as const;

export function computeRainFilterHz(rain01: number, storm01: number): number {
  const rain = THREE.MathUtils.clamp(rain01, 0, 1);
  const storm = THREE.MathUtils.clamp(storm01, 0, 1);
  return 900 + rain * 1500 + storm * 1400;
}

export function computeOceanFilterHz(shoreProximity01: number, storm01: number): number {
  const near = THREE.MathUtils.clamp(shoreProximity01, 0, 1);
  const storm = THREE.MathUtils.clamp(storm01, 0, 1);
  return 650 + near * 950 + storm * 550;
}
