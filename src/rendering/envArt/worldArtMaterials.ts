import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addInstanceWindResponse } from '../materials';
import { reflectSky } from '../skyReflection';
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
/** `soaks`: rough wood and stone take water up and turn much darker, smooth or metal surfaces only shine.
 * It goes after the metalness step: surfaces with a packed texture replace the roughness step, and for a whole version none of them got wet. */
function wetness(m: THREE.Material, wet: { value: number }, darken: number, minRough: number, tag: string, soaks = false) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) {
    Reflect.apply(prev, this, [s, r]); s.uniforms.waWet = wet;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float waWet;').replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${soaks ? `diffuseColor.rgb*=1.-waWet*mix(${(darken * .4).toFixed(2)},${(darken * 1.9).toFixed(2)},smoothstep(.45,.92,roughnessFactor))*(1.-metalnessFactor*.8);` : `diffuseColor.rgb*=1.-waWet*${darken.toFixed(2)};`}roughnessFactor=mix(roughnessFactor,${minRough.toFixed(2)},waWet*.8);`);
  };
  m.customProgramCacheKey = () => `${key.call(m)}|${tag}`;
}
/** Scales dielectric specular: leaves, soil, bark and fur must not turn white against a low sun. */
export function matte<T extends THREE.Material>(m: T, k: number): T {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { Reflect.apply(prev, this, [s, r]); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.specularColor*=${k.toFixed(2)};material.specularF90*=${k.toFixed(2)};`); };
  m.customProgramCacheKey = () => `${key.call(m)}|matte${k}`; return m;
}
/**
 * Leaves keep the crown's outward normal on both faces, so on the far side it points away from the eye. The highlight formula then
 * divides by almost nothing and paints the crown silver against the sun. A side that faces away has no highlight at all.
 */
export const CROWN_HIGHLIGHT = 'smoothstep(0.,.45,dot(normal,normalize(vViewPosition)))';
/** COLOR_0.a stores data (sway, seating), never opacity: tint with rgb only. */
const TINT = '#ifdef USE_COLOR_ALPHA\ndiffuseColor.rgb*=vColor.rgb;\n#elif defined(USE_COLOR)\ndiffuseColor.rgb*=vColor;\n#endif';

/** Surface with packed normal/roughness. `gain` 2 for half-range COLOR_0 (props, bark, hands), 1 for animals. */
export function surfaceMaterial(name: string, pair: PackedPair | null, opts: { gain: number; metal?: number; normal?: number; double?: boolean; rough?: number; wet?: { value: number } }) {
  const m = new THREE.MeshStandardMaterial({ name: `world-art ${name}`, vertexColors: true, metalness: opts.metal ?? 0, roughness: opts.rough ?? 1 }); m.color.setScalar(opts.gain);
  if (pair) { m.map = pair.albedo; m.normalMap = m.roughnessMap = pair.nr; m.normalScale.setScalar(opts.normal ?? 1); }
  if (opts.double) m.side = THREE.DoubleSide;
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', TINT); if (pair) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*texture2D(roughnessMap,vRoughnessMapUv).a;'); };
  m.customProgramCacheKey = () => `world-art-surface-${!!pair}`;
  if (opts.wet) wetness(m, opts.wet, .25, .38, 'wet-soak', true);
  return m;
}
/** Wind limited by the authored sway in COLOR_0.a (1 = rigid), so trunk, branches and leaves move together. */
function sway(m: THREE.Material, wind: { time: { value: number }; strength: { value: number } }) {
  addInstanceWindResponse(m, wind.time, wind.strength, .16, .34); const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { Reflect.apply(prev, this, [s, r]); s.vertexShader = s.vertexShader.replace(/float windHeight=([^;]+);/, 'float windHeight=($1)*(1.-color.a);'); };
  m.customProgramCacheKey = () => `${key.call(m)}|sway`;
}
/** Bark of standing and falling instanced trunks: every tree reads it from its own offset, so neighbours never repeat the same marks. */
export function trunkBark(name: string, pair: PackedPair, wet: { value: number }): THREE.MeshStandardMaterial {
  const m = surfaceMaterial(`trunk ${name}`, pair, { gain: 2, normal: 1.3, wet }), prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { Reflect.apply(prev, this, [s, r]); s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_INSTANCING\n{vec2 q=floor(instanceMatrix[3].xz*8.+.5);vec2 o=fract(sin(vec2(dot(q,vec2(12.71,31.17)),dot(q,vec2(26.95,18.33))))*4375.85453);vMapUv+=o;vNormalMapUv+=o;vRoughnessMapUv+=o;}\n#endif'); };
  m.customProgramCacheKey = () => `${key.call(m)}|trunk`; return m;
}
export function barkV4(name: string, pair: PackedPair, host: { wind: { time: { value: number }; strength: { value: number } }; wetness: { value: number } }) { const m = surfaceMaterial(name, pair, { gain: 2, normal: 1.3, wet: host.wetness }); sway(m, host.wind); const prev = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = function (s, r) { Reflect.apply(prev, this, [s, r]); s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_INSTANCING\n{vec2 q=instanceMatrix[3].xz;vec2 o=fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453);vMapUv+=o;vNormalMapUv+=o;vRoughnessMapUv+=o;}\n#endif'); }; m.customProgramCacheKey = () => `${key.call(m)}|offset`; return matte(m, .3); }
export function foliageV4(atlas: THREE.Texture, host: { wind: { time: { value: number }; strength: { value: number } }; wetness: { value: number } }) {
  const m = new THREE.MeshStandardMaterial({ name: 'world-art foliage', map: atlas, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .8 }); m.color.setScalar(2);
  m.emissive.set(0x2a3a1c); m.emissiveMap = atlas; m.emissiveIntensity = .4;
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', TINT).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n{float crownShine=${CROWN_HIGHLIGHT};material.specularColor*=crownShine;material.specularF90*=crownShine;}`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);') // authored crown normals on both faces
      .replace('#include <alphatest_fragment>', '{vec3 cfN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));diffuseColor.a*=smoothstep(.05,.28,abs(dot(cfN,normalize(vViewPosition))));}\n#include <alphatest_fragment>');
  };
  m.customProgramCacheKey = () => 'world-art-foliage-v2'; sway(m, host.wind); wetness(m, host.wetness, .16, .45, 'wet'); return matte(m, .15);
}
/** Bark and leaves of one plant in one mesh: `leaf` is 1 on foliage-atlas vertices, 0 on bark. Halves the draw calls of every tree and shrub. */
export function mergePlant(foliage: THREE.BufferGeometry, bark: THREE.BufferGeometry): THREE.BufferGeometry {
  const flag = (g: THREE.BufferGeometry, v: number) => { g.setAttribute('leaf', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(v), 1)); return g; };
  const m = mergeGeometries([flag(bark, 0), flag(foliage, 1)]); if (!m) throw new Error('world art: plant parts have different vertex layouts'); return m;
}
/** Appends the LOD1 mesh of a plant to its LOD0 buffers. The view pass draws LOD0, the shadow pass only the LOD1 range: same draw calls, a fraction of the triangles. */
export function withShadowLod(lod0: THREE.BufferGeometry, lod1: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = lod0.index?.count ?? 0, same = Object.keys(lod0.attributes).sort().join() === Object.keys(lod1.attributes).sort().join(), m = n && lod1.index && same ? mergeGeometries([lod0, lod1]) : null; if (!m) return lod0;
  m.computeBoundingSphere(); m.setDrawRange(0, n); m.userData.shadowRange = { start: n, count: lod1.index!.count }; return m;
}
/**
 * One material for merged plants: leaves shade as `foliageV4`, bark as `barkV4`. Every trunk reads the bark from its own offset, and
 * `vary` (birch) also cross-fades to a second offset along the trunk, so neither neighbours nor one tall stem repeat the same marks.
 */
export function plantV4(name: string, atlas: THREE.Texture, bark: PackedPair, host: { wind: { time: { value: number }; strength: { value: number } }; wetness: { value: number } }, vary = false) {
  const m = new THREE.MeshStandardMaterial({ name: `world-art plant ${name}`, map: atlas, normalMap: bark.nr, roughnessMap: bark.nr, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: 1 }); m.color.setScalar(2); m.normalScale.setScalar(1.3);
  m.emissive.set(0x2a3a1c); m.emissiveMap = atlas; m.emissiveIntensity = .4;
  const pick = (sampler: string) => vary ? `mix(texture2D(${sampler},vNormalMapUv),texture2D(${sampler},vNormalMapUv+vec2(.43,.29)),plMix)` : `texture2D(${sampler},vNormalMapUv)`;
  m.onBeforeCompile = s => {
    s.uniforms.plBark = { value: bark.albedo }; s.uniforms.waWet = host.wetness;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float leaf;varying float vLeaf;').replace('#include <uv_vertex>', `#include <uv_vertex>
vLeaf=leaf;
#ifdef USE_INSTANCING
{vec2 q=instanceMatrix[3].xz;vec2 o=fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453);vNormalMapUv+=o*(1.-leaf);}
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLeaf;uniform sampler2D plBark;uniform float waWet;')
      .replace('#include <map_fragment>', `float plLeaf=step(.5,vLeaf);if(plLeaf<.5&&!gl_FrontFacing)discard;
${vary ? 'float plMix=smoothstep(.35,.65,.5+.5*sin(vNormalMapUv.y*4.1+sin(vNormalMapUv.x*6.2831853)*.6));' : ''}
vec4 plNr=${pick('normalMap')};diffuseColor*=mix(vec4(${pick('plBark')}.rgb,1.),texture2D(map,vMapUv),plLeaf);`)
      .replace('#include <color_fragment>', TINT)
      .replace('#include <alphatest_fragment>', '{vec3 cfN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));diffuseColor.a*=mix(1.,smoothstep(.05,.28,abs(dot(cfN,normalize(vViewPosition)))),plLeaf);}\n#include <alphatest_fragment>')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(plNr.a,.8,plLeaf);roughnessFactor=mix(roughnessFactor,mix(.35,.45,plLeaf),waWet*.8);diffuseColor.rgb*=1.-waWet*mix(.25,.16,plLeaf);')
      .replace('#include <normal_fragment_maps>', '{vec3 plN=plNr.xyz*2.-1.;plN.xy*=normalScale;normal=mix(normalize(tbn*plN),normalize(vNormal),plLeaf);}')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=plLeaf;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n{float plShine=mix(.3,.15*${CROWN_HIGHLIGHT},plLeaf);material.specularColor*=plShine;material.specularF90*=plShine;}`);
  };
  m.customProgramCacheKey = () => `world-art-plant-v2-${vary}`; sway(m, host.wind);
  // shadow pass: leaves cut out by the atlas, bark solid
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: .42, side: THREE.DoubleSide });
  d.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float leaf;varying float vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf=leaf;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLeaf;').replace('#include <alphatest_fragment>', 'diffuseColor.a=vLeaf<.5?1.:diffuseColor.a;\n#include <alphatest_fragment>'); };
  d.customProgramCacheKey = () => 'world-art-plant-depth'; m.userData.shadowDepth = d; m.addEventListener('dispose', () => d.dispose()); return m;
}
export function propMaterial(slot: string, pair: PackedPair | null, wet: { value: number }) {
  if (slot === 'glow') return new THREE.MeshStandardMaterial({ name: 'world-art glow', vertexColors: true, color: 0x222222, emissive: 0xffc98a, emissiveIntensity: 1.6 });
  if (slot === 'fire') return new THREE.MeshBasicMaterial({ name: 'world-art fire', color: 0xff7a26, side: THREE.DoubleSide });
  if (slot === 'glass') { const glass = new THREE.MeshStandardMaterial({ name: 'world-art glass', color: 0xbfd0c8, roughness: .12, transparent: true, opacity: .45 }); reflectSky(glass, 'glass', '1.');
    // A lying pane is looked through, not at: clear from above, milky only at a low angle. Upright glass (lamps, windows) stays as it was approved.
    const compile = glass.onBeforeCompile, key = glass.customProgramCacheKey; glass.onBeforeCompile = function (shader, renderer) { Reflect.apply(compile, this, [shader, renderer]); shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '{float gUp=abs(inverseTransformDirection(normal,viewMatrix).y),gSide=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);diffuseColor.a*=mix(1.,.38+.62*gSide*gSide,smoothstep(.45,.85,gUp));}\n#include <opaque_fragment>'); }; glass.customProgramCacheKey = () => `${key.call(glass)}|lying-clear`; return glass; }
  const metal = PROP_SLOT[slot]?.metal ?? 0, m = surfaceMaterial(slot, pair, { gain: PROP_SLOT[slot]?.metal ? 2.7 : 2, metal: PROP_SLOT[slot]?.metal, double: slot === 'canvas' || slot === 'leather' || slot === 'sheet', wet });
  // Metal has no colour of its own but what it mirrors: rough sheets show a blurred sky, or they would be black. Everything else mirrors only its film of rain.
  if (slot !== 'canvas' && slot !== 'leather') reflectSky(m, metal ? 'metal' : 'wet', metal ? 'mix(.55,.85,1.-roughnessFactor)+waWet*.3' : 'waWet*.75');
  return m;
}
/** Worn paint in any colour: the painted-metal texture gives only its scratches and dirt, the hue comes from COLOR_0. */
export function enamelMaterial(pair: PackedPair, wet: { value: number }): THREE.MeshStandardMaterial {
  const m = surfaceMaterial('enamel', pair, { gain: 1.1, wet }), prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { Reflect.apply(prev, this, [s, r]); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float enamelWear=dot(texture2D(map,vMapUv).rgb,vec3(.3,.59,.11));diffuseColor.rgb*=clamp(enamelWear*5.5,.42,1.18);'); };
  reflectSky(m, 'enamel', '(1.-roughnessFactor)*.35+waWet*.7');
  m.customProgramCacheKey = () => `${key.call(m)}|enamel`; return m;
}
/** Materials for fp_arms_v4.glb by authored name (V4_*). */
export async function handMaterials(cache: TextureCache): Promise<Map<string, THREE.MeshStandardMaterial>> {
  return new Map(await Promise.all(Object.entries(HAND_SLOT).map(async ([slot, family]) => [slot, surfaceMaterial(slot, await loadPair(cache, family), { gain: 2, metal: slot === 'V4_metal' ? .12 : 0 })] as const)));
}
