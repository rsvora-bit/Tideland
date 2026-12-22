import * as THREE from 'three';
import profiles from './skyProfiles.json';

export type SkyRGB = readonly [number, number, number];

export interface SkyTone {
  zenith: SkyRGB;
  mid: SkyRGB;
  horizon: SkyRGB;
  glow: SkyRGB;
  sun: SkyRGB;
  cloudLit: SkyRGB;
  cloudShade: SkyRGB;
  fog: SkyRGB;
  fill: SkyRGB;
  ground: SkyRGB;
}

const FIELDS = ['zenith', 'mid', 'horizon', 'glow', 'sun', 'cloudLit', 'cloudShade', 'fog', 'fill', 'ground'] as const;

interface SkyKey extends SkyTone {
  id: string;
  elevation: number;
  side?: 'rise' | 'set';
}

const KEYS = profiles.keys as unknown as readonly SkyKey[];
const RISE_KEYS = KEYS.filter(key => !key.side || key.side === 'rise');
const SET_KEYS = KEYS.filter(key => !key.side || key.side === 'set');
const WEATHER = profiles.weather as unknown as Record<'overcast' | 'storm', SkyTone>;

const clamp01 = (value: number): number => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0);

const lerpRGB = (a: SkyRGB, b: SkyRGB, t: number): SkyRGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function blendTone(a: SkyTone, b: SkyTone, t: number): SkyTone {
  const result: Partial<Record<(typeof FIELDS)[number], SkyRGB>> = {};
  for (const field of FIELDS) result[field] = lerpRGB(a[field], b[field], t);
  return result as SkyTone;
}

function sampleElevationCurve(keys: readonly SkyKey[], elevation: number): SkyTone {
  if (elevation <= keys[0]!.elevation) return keys[0]!;
  for (let i = 1; i < keys.length; i++) {
    const prev = keys[i - 1]!;
    const curr = keys[i]!;
    if (elevation <= curr.elevation) {
      const span = Math.max(1e-4, curr.elevation - prev.elevation);
      const t = Math.max(0, Math.min(1, (elevation - prev.elevation) / span));
      const smooth = t * t * (3 - 2 * t);
      return blendTone(prev, curr, smooth);
    }
  }
  return keys[keys.length - 1]!;
}

/**
 * Evaluate coherent linear-space sky, cloud, sun, and fog tones from sun elevation
 * (`sin(h)`), rise/set progression (`0` morning .. `1` evening), weather overcast,
 * and storm intensity. Storms dim cleanly with solar elevation so night storms stay dark.
 */
export function evaluateSkyTone(elevation: number, setting: number, weather: number, storm: number): SkyTone {
  const elev = Number.isFinite(elevation) ? Math.max(-1, Math.min(1, elevation)) : 0;
  let tone = blendTone(sampleElevationCurve(RISE_KEYS, elev), sampleElevationCurve(SET_KEYS, elev), clamp01(setting));

  const dayFactor = 0.05 + 0.95 * THREE.MathUtils.smoothstep(elev, -0.16, 0.26);
  const dimWeather = (overlay: SkyTone): SkyTone => {
    const out: Partial<Record<(typeof FIELDS)[number], SkyRGB>> = {};
    for (const field of FIELDS) {
      if (field === 'sun' || field === 'fill' || field === 'ground') {
        out[field] = lerpRGB(tone[field], overlay[field], 0.7);
      } else {
        out[field] = [overlay[field][0] * dayFactor, overlay[field][1] * dayFactor, overlay[field][2] * dayFactor];
      }
    }
    return out as SkyTone;
  };

  tone = blendTone(tone, dimWeather(WEATHER.overcast), clamp01(weather) * 0.82);
  return blendTone(tone, dimWeather(WEATHER.storm), clamp01(storm) * 0.92);
}
