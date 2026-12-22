import * as THREE from 'three';
import profiles from './skyProfiles.json';

export type RGB = [number, number, number];
export type SkyTone = Record<'zenith' | 'mid' | 'horizon' | 'glow' | 'sun' | 'cloudLit' | 'cloudShade' | 'fog' | 'fill' | 'ground', RGB>;
const FIELDS = ['zenith', 'mid', 'horizon', 'glow', 'sun', 'cloudLit', 'cloudShade', 'fog', 'fill', 'ground'] as const;
interface Key extends SkyTone { id: string; elevation: number; side?: string }
const KEYS = profiles.keys as unknown as Key[], WEATHER = profiles.weather as unknown as Record<'overcast' | 'storm', SkyTone>;
const lerp = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const blend = (a: SkyTone, b: SkyTone, t: number) => Object.fromEntries(FIELDS.map(f => [f, lerp(a[f], b[f], t)])) as SkyTone;

/** Interpolated proposal palette, evaluated into the existing atmosphere shader rather than replacing it. */
export function skyTone(elevation: number, setting: number, weather: number, storm: number): SkyTone {
  const e = Number.isFinite(elevation) ? elevation : 0;
  const line = (side: string) => {
    const keys = KEYS.filter(x => !x.side || x.side === side);
    if (e <= keys[0]!.elevation) return keys[0]!;
    for (let i = 1; i < keys.length; i++) if (e <= keys[i]!.elevation) {
      const t = (e - keys[i - 1]!.elevation) / (keys[i]!.elevation - keys[i - 1]!.elevation);
      return blend(keys[i - 1]!, keys[i]!, t * t * (3 - 2 * t));
    }
    return keys[keys.length - 1]!;
  };
  let tone = blend(line('rise'), line('set'), clamp(setting));
  const day = .05 + .95 * THREE.MathUtils.smoothstep(e, -.16, .26);
  const dim = (target: SkyTone) => Object.fromEntries(FIELDS.map(f => [f, f === 'sun' || f === 'fill' || f === 'ground' ? lerp(tone[f], target[f], .7) : target[f].map(v => v * day)])) as SkyTone;
  tone = blend(tone, dim(WEATHER.overcast), clamp(weather) * .82);
  return blend(tone, dim(WEATHER.storm), clamp(storm) * .92);
}
