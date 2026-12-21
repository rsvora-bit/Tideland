import * as THREE from 'three';
import { addInstanceWindResponse } from '../materials';
import { HAND_SLOT, PROP_SLOT } from './worldArtCatalog';
import type { TextureCache } from './environmentArtOverhaul';

/** Runtime materials of the v4 world art (QA/DEV until approved). COLOR_0 conventions are listed in the worklog. */
export interface PackedPair { albedo: THREE.Texture; nr: THREE.Texture }
export const familyFiles = (family: string, q: 512 | 1024 = 512) => ({ albedo: `${family}/albedo-${q}.webp`, nr: `${family}/nr-${q}.webp` });
/** Terrain uses world-space UVs and the full-resolution family pair, shared through the same cache as other V4 art. */
export async function loadTerrainPair(cache: TextureCache, family: string, quality: 512 | 1024 = 512): Promise<PackedPair> {
  const files = familyFiles(family, quality), [albedo, nr] = await Promise.all([
    cache.get(files.albedo, true, false), cache.get(files.nr, false, false),
  ]);
  return { albedo, nr };
}
/** Families whose tile is 0.5 m or less: 256 px already gives more than 500 px per metre. */
const SMALL_TILE = new Set(['canvas', 'leather', 'hide', 'fur', 'suede', 'skin', 'ore-iron', 'ore-sulfur', 'ore-hq']);
/** Files of UV-mapped (prop, bark, skin) materials: 256 px normal/roughness, and a 256 px albedo for small tiles. */
export const surfaceFiles = (family: string) => { const n = family.split('/')[1]!, d = `textures-v4/small/${n}`; return { albedo: SMALL_TILE.has(n) ? `${d}/albedo-256.webp` : `${family}/albedo-512.webp`, nr: `${d}/nr-256.webp` }; };
/** UV-mapped pair (glTF orientation). Clones share the image, so a second tile size costs no texture memory. */
export async function loadPair(cache: TextureCache, family: string, tile = 1): Promise<PackedPair> {
  const f = surfaceFiles(family), [a, n] = await Promise.all([cache.get(f.albedo, true, false), cache.get(f.nr, false, false)]);
  if (tile === 1) return { albedo: a, nr: n };
  const c = (t: THREE.Texture) => { const x = t.clone(); x.repeat.setScalar(1 / tile); x.needsUpdate = true; return x; };
  return { albedo: c(a), nr: c(n) };
}
function wetness(m: THREE.Material, wet: { value: number }, darken: number, minRough: number, tag: string) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) {
    Reflect.apply(prev, this, [s, r]); s.uniforms.waWet = wet;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float waWet;').replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,${minRough.toFixed(2)},waWet*.8);diffuseColor.rgb*=1.-waWet*${darken.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `${key.call(m)}|${tag}`;
}
/** Scales dielectric specular: leaves, soil, bark and fur must not turn white against a low sun. */
export function matte<T extends THREE.Material>(m: T, k: number): T {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { Reflect.apply(prev, this, [s, r]); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.specularColor*=${k.toFixed(2)};material.specularF90*=${k.toFixed(2)};`); };
  m.customProgramCacheKey = () => `${key.call(m)}|matte${k}`; return m;
}
/** COLOR_0.a stores data (sway, seating), never opacity: tint with rgb only. */
const TINT = '#ifdef USE_COLOR_ALPHA\ndiffuseColor.rgb*=vColor.rgb;\n#elif defined(USE_COLOR)\ndiffuseColor.rgb*=vColor;\n#endif';

/** Surface with packed normal/roughness. `gain` 2 for half-range COLOR_0 (props, bark, hands), 1 for animals. */
export function surfaceMaterial(name: string, pair: PackedPair | null, opts: { gain: number; metal?: number; normal?: number; double?: boolean; rough?: number; wet?: { value: number } }) {
  const m = new THREE.MeshStandardMaterial({ name: `world-art ${name}`, vertexColors: true, metalness: opts.metal ?? 0, roughness: opts.rough ?? 1 }); m.color.setScalar(opts.gain);
  if (pair) { m.map = pair.albedo; m.normalMap = m.roughnessMap = pair.nr; m.normalScale.setScalar(opts.normal ?? 1); }
  if (opts.double) m.side = THREE.DoubleSide;
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', TINT); if (pair) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*texture2D(roughnessMap,vRoughnessMapUv).a;'); };
  m.customProgramCacheKey = () => `world-art-surface-${!!pair}`;
  if (opts.wet) wetness(m, opts.wet, .25, .35, 'wet');
  return m;
}
/** Wind limited by the authored sway in COLOR_0.a (1 = rigid), so trunk, branches and leaves move together. */
function sway(m: THREE.Material, wind: { time: { value: number }; strength: { value: number } }) {
  addInstanceWindResponse(m, wind.time, wind.strength, .16, .34); const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { Reflect.apply(prev, this, [s, r]); s.vertexShader = s.vertexShader.replace(/float windHeight=([^;]+);/, 'float windHeight=($1)*(1.-color.a);'); };
  m.customProgramCacheKey = () => `${key.call(m)}|sway`;
}
export function barkV4(name: string, pair: PackedPair, host: { wind: { time: { value: number }; strength: { value: number } }; wetness: { value: number } }) { const m = surfaceMaterial(name, pair, { gain: 2, normal: 1.3, wet: host.wetness }); sway(m, host.wind); return matte(m, .3); }
export function foliageV4(atlas: THREE.Texture, host: { wind: { time: { value: number }; strength: { value: number } }; wetness: { value: number } }) {
  const m = new THREE.MeshStandardMaterial({ name: 'world-art foliage', map: atlas, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .8 }); m.color.setScalar(2);
  m.emissive.set(0x2a3a1c); m.emissiveMap = atlas; m.emissiveIntensity = .4;
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', TINT).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);') // authored crown normals on both faces
      .replace('#include <alphatest_fragment>', '{vec3 cfN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));diffuseColor.a*=smoothstep(.05,.28,abs(dot(cfN,normalize(vViewPosition))));}\n#include <alphatest_fragment>');
  };
  m.customProgramCacheKey = () => 'world-art-foliage'; sway(m, host.wind); wetness(m, host.wetness, .16, .45, 'wet'); return matte(m, .15);
}
export function propMaterial(slot: string, pair: PackedPair | null, wet: { value: number }) {
  if (slot === 'glow') return new THREE.MeshStandardMaterial({ name: 'world-art glow', vertexColors: true, color: 0x222222, emissive: 0xffc98a, emissiveIntensity: 1.6 });
  if (slot === 'fire') return new THREE.MeshBasicMaterial({ name: 'world-art fire', color: 0xff7a26, side: THREE.DoubleSide });
  if (slot === 'glass') return new THREE.MeshStandardMaterial({ name: 'world-art glass', color: 0xbfd0c8, roughness: .12, transparent: true, opacity: .45 });
  return surfaceMaterial(slot, pair, { gain: PROP_SLOT[slot]?.metal ? 2.7 : 2, metal: PROP_SLOT[slot]?.metal, double: slot === 'canvas' || slot === 'leather' || slot === 'sheet', wet });
}
/** Materials for fp_arms_v4.glb by authored name (V4_*). */
export async function handMaterials(cache: TextureCache): Promise<Map<string, THREE.MeshStandardMaterial>> {
  return new Map(await Promise.all(Object.entries(HAND_SLOT).map(async ([slot, family]) => [slot, surfaceMaterial(slot, await loadPair(cache, family), { gain: 2, metal: slot === 'V4_metal' ? .12 : 0 })] as const)));
}
