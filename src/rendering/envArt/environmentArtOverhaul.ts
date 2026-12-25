import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addInstanceWindResponse } from '../materials';
import { StructureRenderer } from '../../building/StructureRenderer';
import type { PieceType, StructureGrade } from '../../core/types';
import type { EnvArtHost, EnvArtStats, EnvArtView } from './environmentArtShowcase';
import { compressedSource } from './compressedTextures';
import { VegetationSuppressor, type SuppressionStats, type VegetationSuppressionZone } from './vegetationSuppression';
import {envArtAssetUrl} from './envArtAssetPath';

/**
 * v0.19 visual overhaul showcase (environment art v3, QA/DEV only).
 *
 * Five deterministic scenes in the ordinary generated world: coast with an industrial pier, a dense forest,
 * a forest path, a rocky slope and a building-material yard (current building pieces next to the same pieces
 * with the new materials). One shared texture cache and one material per surface family; geometry is
 * LOD-instanced. Assets live in assets-qa/env-art (models-v3, textures-v3, plus the v1/v2 files it reuses)
 * and are staged only into QA builds. Purely visual: no colliders, simulation or save state.
 */

export const asset = (rel: string) => {
  return envArtAssetUrl(import.meta.env.BASE_URL,(globalThis as {__tidelandEnvArtSet?:'v1'|'v2'|'v3'|'industrial'|'world'}).__tidelandEnvArtSet??'v2',rel,import.meta.env.DEV);
};

export type OverhaulSiteId = 'coast-pier' | 'dense-forest' | 'forest-path' | 'rocky-slope' | 'building-yard';
export interface OverhaulSite { id: OverhaulSiteId; center: { x: number; y: number; z: number }; views: EnvArtView[] }
export interface OverhaulStats extends EnvArtStats {
  set: 'v3';
  quality: number;
  /** Unique textures held by the shared cache (each loaded once, shared by every material that uses it). */
  textureCache: { entries: number; bytes: number; files: string[] };
  /** Texture memory each scene needs on its own (unique textures of the materials it uses). */
  sceneTextures: Record<string, { materials: string[]; textures: number; bytes: number }>;
  structures: { current: number; overhaul: number };
  /** Per asset: visible instances [LOD0, LOD1, LOD2] and triangles drawn (main pass) at the last LOD update. */
  batches: Record<string, { lod: number[]; triangles: number }>;
  /** Base-game scenery hidden inside the demonstration zones while the showcase is enabled. */
  suppression: SuppressionStats & { zoneList: VegetationSuppressionZone[] };
}

// ---------- texture library ----------
/** Material families of the overhaul. v1 materials are not redrawn: their 512 pair lives in textures-v2,
 * their 1024 albedo in textures/ and the packed 1024 nr in textures-v3. */
const V1_FAMILY = new Set(['coastal-sand', 'wet-sand', 'forest-soil', 'bark', 'coastal-rock', 'moss', 'gravel']);
export const OVERHAUL_QUALITY = 512 as 512 | 1024;
/** Families of the industrial world-art set (textures-ind, same format as v3). */
const IND_FAMILY = new Set(['steel-sheet-rust', 'peeled-paint-metal', 'concrete-old', 'concrete-wet', 'wood-weathered', 'wood-wet', 'plastic-dark', 'rubble']);
export function materialFiles(name: string, q: 512 | 1024): { albedo: string; nr: string } {
  if (IND_FAMILY.has(name)) return { albedo: `textures-ind/${name}/albedo-${q}.webp`, nr: `textures-ind/${name}/nr-${q}.webp` };
  if (V1_FAMILY.has(name)) return q === 512 ? { albedo: `textures-v2/${name}/albedo-512.webp`, nr: `textures-v2/${name}/nr-512.webp` } : { albedo: `textures/${name}/albedo-1024.webp`, nr: `textures-v3/${name}/nr-1024.webp` };
  return { albedo: `textures-v3/${name}/albedo-${q}.webp`, nr: `textures-v3/${name}/nr-${q}.webp` };
}
export const TILE: Record<string, number> = { 'steel-sheet-rust': 2, 'peeled-paint-metal': 1.5, 'concrete-old': 2, 'concrete-wet': 2, 'wood-weathered': 1.2, 'wood-wet': 1.2, 'plastic-dark': 1, rubble: 2.5, 'coastal-sand': 2, 'wet-sand': 2, 'forest-soil': 2.4, bark: 1.2, 'coastal-rock': 3, moss: 1, gravel: 1.5, dirt: 2.5, 'dry-grass': 1.6, 'green-grass': 1.6, snow: 3, ice: 3, 'cliff-rock': 4, 'conifer-bark': 1.2, 'birch-bark': 1, 'rust-metal': 1.5, 'painted-metal': 1.5, concrete: 2, 'old-wood': 1.2, plastic: 1, 'building-wood': 1.2, 'building-stone': 1.6, 'building-metal': 1.6 };

export type Pbr = { name: string; albedo: THREE.Texture; nr: THREE.Texture };
/** Base-aware WebP route shared by QA showcases and the shipped world-art package. */
export function textureAssetPath(assetBase: string | undefined, rel: string): string {
  return assetBase ? `${assetBase.replace(/\/$/, '')}/${rel}` : asset(rel);
}
export class TextureCache {
  readonly entries = new Map<string, { texture: Promise<THREE.Texture>; bytes: number }>();
  private readonly loader = new THREE.TextureLoader();
  constructor(private readonly anisotropy: number, private readonly assetBase?: string) {}
  get(rel: string, srgb: boolean, flipY = true): Promise<THREE.Texture> {
    const key = `${rel}|${flipY}`; const hit = this.entries.get(key); if (hit) return hit.texture;
    const size = Number(/-(\d+)\.webp$/.exec(rel)?.[1] ?? 512);
    (globalThis as { __tidelandTextureLog?: Set<string> }).__tidelandTextureLog?.add(key);
    const entry = { texture: undefined as unknown as Promise<THREE.Texture>, bytes: Math.round(size * size * 4 * 4 / 3) }; // RGBA8 + full mip chain
    const setup = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = this.anisotropy; t.needsUpdate = true; return t; };
    const texture = entry.texture = compressedSource().then(c => c?.load(rel, flipY)).then(async c => { if (c) { entry.bytes = c.bytes; return setup(c.texture); } const t = await this.loader.loadAsync(textureAssetPath(this.assetBase,rel)); t.flipY = flipY; return setup(t); });
    this.entries.set(key, entry);
    return texture;
  }
  bytesOf(rels: string[]) { let b = 0; for (const r of new Set(rels)) b += this.entries.get(`${r}|true`)?.bytes ?? this.entries.get(`${r}|false`)?.bytes ?? 0; return b; }
  get bytes() { let b = 0; for (const e of this.entries.values()) b += e.bytes; return b; }
  async dispose() { for (const e of this.entries.values()) (await e.texture).dispose(); this.entries.clear(); }
}

// ---------- shader helpers ----------
const NOISE_GLSL = 'float ovh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ovn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ovh(i),ovh(i+vec2(1,0)),f.x),mix(ovh(i+vec2(0,1)),ovh(i+1.),f.x),f.y);}';
function chainKey(m: THREE.Material, tag: string) { const prev = m.customProgramCacheKey; m.customProgramCacheKey = () => `${prev.call(m)}|${tag}`; }
function wetResponse(m: THREE.Material, wet: { value: number }, darken: number, minRough: number) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = function (shader, r) {
    Reflect.apply(prev, this, [shader, r]); shader.uniforms.ovWet = wet;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float ovWet;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb*=1.-ovWet*${darken.toFixed(3)};`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,${minRough.toFixed(3)},ovWet*.8);`);
  };
}

/**
 * World-space triplanar PBR (packed nr: RGB normal, A roughness) with two-scale anti-tiling and macro tone.
 * Optional: moss on up-facing areas (COLOR_0.g), cavity (COLOR_0.r), seating blend to a ground material near the
 * buried base (COLOR_0.a: 0 at base -> 1 at 0.5 m).
 */
export function triplanar(name: string, base: Pbr, opts: { tint?: THREE.ColorRepresentation; moss?: Pbr; seat?: Pbr; wet: { value: number }; metal?: number; cavity?: number }) {
  const m = new THREE.MeshStandardMaterial({ name: `overhaul ${name}`, vertexColors: true, roughness: 1, metalness: opts.metal ?? 0, color: opts.tint ?? 0xffffff });
  const tile = TILE[base.name] ?? 2, mossOn = !!opts.moss, seatOn = !!opts.seat;
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { tA: { value: base.albedo }, tN: { value: base.nr }, tTile: { value: tile }, tMA: { value: opts.moss?.albedo ?? base.albedo }, tMN: { value: opts.moss?.nr ?? base.nr }, tSA: { value: opts.seat?.albedo ?? base.albedo }, tSN: { value: opts.seat?.nr ?? base.nr }, tSTile: { value: TILE[opts.seat?.name ?? ''] ?? 2 } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTW;varying vec3 vTN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nmat4 tM=modelMatrix;\n#ifdef USE_INSTANCING\ntM=modelMatrix*instanceMatrix;\n#endif\nvTW=(tM*vec4(transformed,1.)).xyz;vTN=normalize(mat3(tM)*objectNormal);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tA;uniform sampler2D tN;uniform float tTile;uniform sampler2D tMA;uniform sampler2D tMN;uniform sampler2D tSA;uniform sampler2D tSN;uniform float tSTile;varying vec3 vTW;varying vec3 vTN;${NOISE_GLSL}
vec3 tw3(vec3 n){vec3 b=pow(abs(n),vec3(4.));return b/(b.x+b.y+b.z);}
vec4 tri(sampler2D t,vec3 p,vec3 b){return texture2D(t,p.zy)*b.x+texture2D(t,p.xz)*b.y+texture2D(t,p.xy)*b.z;}
vec4 tri2(sampler2D t,vec3 p,vec3 b){return mix(tri(t,p,b),tri(t,p*.31+.17,b),.32);}`)
      .replace('#include <map_fragment>', `vec3 oN=normalize(vTN)*(gl_FrontFacing?1.:-1.);vec3 oB=tw3(oN);vec3 oP=vTW/tTile;
float oMacro=.9+.2*ovn(vTW.xz*.07+vTW.y*.05);
float oMoss=${mossOn ? 'clamp(vColor.g*1.6*smoothstep(.35,.85,oN.y),0.,1.)' : '0.'};
float oSeat=${seatOn ? '(1.-smoothstep(.0,1.,vColor.a))*(.55+.45*ovn(vTW.xz*1.3))' : '0.'};
vec3 oCol=tri2(tA,oP,oB).rgb*oMacro*mix(.86,1.1,vColor.b);
${mossOn ? 'oCol=mix(oCol,texture2D(tMA,vTW.xz).rgb,oMoss);' : ''}
${seatOn ? 'oCol=mix(oCol,texture2D(tSA,vTW.xz/tSTile).rgb*.85,oSeat);' : ''}
diffuseColor.rgb*=oCol*mix(${(opts.cavity ?? .6).toFixed(2)},1.05,vColor.r);`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=tri2(tN,oP,oB).a;${mossOn ? 'roughnessFactor=mix(roughnessFactor,texture2D(tMN,vTW.xz).a,oMoss);' : ''}${seatOn ? 'roughnessFactor=mix(roughnessFactor,texture2D(tSN,vTW.xz/tSTile).a,oSeat);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 n=oN;vec3 tx=texture2D(tN,oP.zy).xyz*2.-1.;vec3 ty=texture2D(tN,oP.xz).xyz*2.-1.;vec3 tz=texture2D(tN,oP.xy).xyz*2.-1.;
tx=vec3(tx.xy+n.zy,abs(tx.z)*n.x);ty=vec3(ty.xy+n.xz,abs(ty.z)*n.y);tz=vec3(tz.xy+n.xy,abs(tz.z)*n.z);
vec3 wn=normalize(tx.zyx*oB.x+ty.xzy*oB.y+tz.xyz*oB.z);wn=normalize(mix(wn,n,oMoss*.6+oSeat*.4));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`);
  };
  m.customProgramCacheKey = () => `overhaul-tri-${mossOn}-${seatOn}`;
  wetResponse(m, opts.wet, .26, .3);
  return m;
}

/** UV bark (u around, v along metres/tile) with packed nr; vertex colour tint. */
export function barkMaterial(name: string, p: Pbr, wet: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ name: `overhaul ${name}`, map: p.albedo, normalMap: p.nr, roughnessMap: p.nr, vertexColors: true, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.3, 1.3) });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=texture2D(roughnessMap,vRoughnessMapUv).a;'); };
  m.customProgramCacheKey = () => 'overhaul-bark-packed';
  wetResponse(m, wet, .3, .4);
  return m;
}

/**
 * Foliage: atlas alpha cut, wind, outward crown normals kept on both faces (no inward flip -> no black clusters),
 * transmitted-light lift, and edge-on fade: a card seen at a grazing angle is cut away instead of showing a hard line.
 */
export function foliageMaterial(atlas: THREE.Texture, host: EnvArtHost) {
  const m = new THREE.MeshStandardMaterial({ name: 'overhaul foliage', map: atlas, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .8, metalness: 0 });
  m.emissive.set(0x2a3a1c); m.emissiveMap = atlas; m.emissiveIntensity = .42;
  addInstanceWindResponse(m, host.wind.time, host.wind.strength, .09, .32);
  wetResponse(m, host.wetness, .16, .45);
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = function (sh, r) {
    Reflect.apply(prev, this, [sh, r]);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <alphatest_fragment>', `{vec3 cfN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));float edgeOn=abs(dot(cfN,normalize(vViewPosition)));diffuseColor.a*=smoothstep(.06,.32,edgeOn);}
#include <alphatest_fragment>`);
  };
  chainKey(m, 'overhaul-foliage-v3');
  return m;
}

export type GroundMode = 'coast' | 'forest' | 'path' | 'slope' | 'yard';
/** Conforming ground patch: two layers blended by mode (noise, height, lane), detail re-sampling, feathered rim. */
export function groundMaterial(mode: GroundMode, a: Pbr, b: Pbr, wet: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ name: `overhaul ground ${mode}`, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const mask = { coast: '1.-smoothstep(.55,1.45,vGW.y+(n1-.5)*.9)', forest: 'smoothstep(.52,.70,n1)', path: '1.-smoothstep(.32,.78,vLane+(n1-.5)*.35)', slope: 'smoothstep(.55,.72,n1)', yard: '1.-smoothstep(.25,.85,vLane+(n1-.5)*.4)' }[mode];
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { gA: { value: a.albedo }, gAN: { value: a.nr }, gB: { value: b.albedo }, gBN: { value: b.nr }, tA: { value: TILE[a.name] ?? 2 }, tB: { value: TILE[b.name] ?? 2 }, gWet: wet });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float rim;attribute float lane;varying float vRim;varying float vLane;varying vec3 vGW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW=(modelMatrix*vec4(transformed,1.)).xyz;vRim=rim;vLane=lane;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D gA;uniform sampler2D gAN;uniform sampler2D gB;uniform sampler2D gBN;uniform float tA;uniform float tB;uniform float gWet;varying float vRim;varying float vLane;varying vec3 vGW;${NOISE_GLSL}
vec4 at2(sampler2D t,vec2 uv){return mix(texture2D(t,uv),texture2D(t,mat2(.8,.6,-.6,.8)*uv*.37+.29),.35);}`)
      .replace('#include <map_fragment>', `vec2 q=vGW.xz;float n1=ovn(q*.11)*.65+ovn(q*.37)*.35;float gm=clamp(${mask},0.,1.);${mode === 'coast' ? 'gm=max(gm,gWet*.9);' : ''}
${mode === 'path' ? 'float rut=smoothstep(.12,.02,abs(vLane-.35))*.18;' : 'float rut=0.;'}
vec2 uA=q/tA,uB=q/tB;vec3 cA=at2(gA,uA).rgb;vec3 cB=at2(gB,uB).rgb*(1.-rut);
diffuseColor.rgb*=mix(${mode === 'forest' ? 'mix(vec3(dot(cA,vec3(.3,.59,.11))),cA,.62)*vec3(.86,.84,.8)' : 'cA'},cB,gm)*(.9+.2*ovn(q*.05));diffuseColor.a*=smoothstep(0.,1.,vRim)*smoothstep(.0,.25,n1+vRim*.6);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(at2(gAN,uA).a,at2(gBN,uB).a,gm);roughnessFactor=mix(roughnessFactor,.3,gWet*.75);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 t=normalize(mix(texture2D(gAN,uA).xyz*2.-1.,texture2D(gBN,uB).xyz*2.-1.,gm));vec3 wn=normalize(vec3(t.x,t.z,-t.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=1.-gWet*.3;');
  };
  m.customProgramCacheKey = () => `overhaul-ground-${mode}`;
  return m;
}

// ---------- LOD instancing ----------
export type Part = { geometry: THREE.BufferGeometry; slot: string };
/** LOD0 < 18 m, LOD1 < 58 m (the lobe-shell impostor reads as a volume beyond that), cull 220 m (scenes are 90+ m apart: a far scene's impostors would only add draw calls). Tuned so every
 * capture view stays inside the CP02 draw-call and triangle budgets (see the worklog). */
const LOD_DISTANCE = [18, 58, 220];
/** Ground-hugging detail adds shadow-pass draws and triangles without a readable shadow. */
const NO_SHADOW = new Set(['pebbles', 'twigs', 'fern', 'bilberry', 'seagrass', 'marram']);
const SMALL_CULL: Record<string, number> = { pebbles: 38, twigs: 30, fern: 42, bilberry: 36, seagrass: 45, marram: 70, juniper: 90, bush: 80, stump: 90, log: 110, plastic_crate: 90, plastic_barrel: 90 };
export class LodBatch {
  readonly meshes: THREE.InstancedMesh[][] = [];
  private readonly items: THREE.Matrix4[] = [];
  private readonly centers: THREE.Vector3[] = [];
  constructor(readonly name: string, readonly lods: Part[][], private readonly materialFor: (slot: string, asset: string) => THREE.Material, private readonly maxDistance: number, private readonly lodDistance: readonly number[] = LOD_DISTANCE, private readonly shadowLods = 1) {}
  /** Radius and height of the bounding sphere for a unit-scale instance (view culling). */
  private bound = { r: 0, y: 0 };
  private readonly scales: number[] = [];
  add(m: THREE.Matrix4) { this.scales.push(m.getMaxScaleOnAxis()); this.items.push(m); this.centers.push(new THREE.Vector3().setFromMatrixPosition(m)); }
  get size() { return this.items.length; }
  build(root: THREE.Group) {
    for (const p of this.lods[0] ?? []) { if (!p.geometry.boundingSphere) p.geometry.computeBoundingSphere(); const s = p.geometry.boundingSphere!, r = s.radius + Math.hypot(s.center.x, s.center.z); if (r > this.bound.r) this.bound = { r, y: s.center.y }; }
    this.lods.forEach((parts, lod) => { this.meshes[lod] = parts.map(p => { const mesh = new THREE.InstancedMesh(p.geometry, this.materialFor(p.slot, this.name), Math.max(1, this.items.length)); mesh.name = `overhaul ${this.name} lod${lod} ${p.slot}`; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.customDepthMaterial = (mesh.material as THREE.Material).userData.shadowDepth as THREE.Material | undefined; mesh.castShadow = lod < this.shadowLods && !NO_SHADOW.has(this.name); mesh.receiveShadow = true; const range = p.geometry.userData.shadowRange as { start: number; count: number } | undefined, full = p.geometry.drawRange.count; if (range) { mesh.onBeforeShadow = () => p.geometry.setDrawRange(range.start, range.count); mesh.onAfterShadow = () => p.geometry.setDrawRange(0, full); } root.add(mesh); return mesh; }); });
  }
  /** `visible` optionally skips instances outside the view (instanced meshes are not frustum culled per instance). */
  update(cam: THREE.Vector3, counts: number[], visible?: (origin: THREE.Vector3, distance: number, radius: number, height: number, caster: boolean) => boolean) {
    const n = [0, 0, 0];
    for (let i = 0; i < this.items.length; i++) { const d = this.centers[i]!.distanceTo(cam); if (d > this.maxDistance || visible && !visible(this.centers[i]!, d, this.bound.r * this.scales[i]!, this.bound.y * this.scales[i]!, this.shadowLods > 0)) continue; const lod = d < this.lodDistance[0]! ? 0 : d < this.lodDistance[1]! ? 1 : 2; for (const mesh of this.meshes[lod]!) mesh.setMatrixAt(n[lod]!, this.items[i]!); n[lod]!++; }
    this.meshes.forEach((parts, lod) => parts.forEach(m => { m.count = n[lod]!; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }));
    for (let k = 0; k < 3; k++) counts[k]! += n[k]!;
  }
}
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Which material families each scene uses (for the per-scene texture accounting). */
const SCENE_MATERIALS: Record<OverhaulSiteId, string[]> = {
  'coast-pier': ['coastal-sand', 'wet-sand', 'coastal-rock', 'cliff-rock', 'moss', 'old-wood', 'rust-metal', 'painted-metal', 'concrete', 'plastic', 'conifer-bark', 'foliage-atlas'],
  'dense-forest': ['forest-soil', 'moss', 'conifer-bark', 'bark', 'birch-bark', 'coastal-rock', 'foliage-atlas'],
  'forest-path': ['green-grass', 'dirt', 'forest-soil', 'conifer-bark', 'bark', 'birch-bark', 'coastal-rock', 'moss', 'foliage-atlas'],
  'rocky-slope': ['gravel', 'dry-grass', 'cliff-rock', 'coastal-rock', 'moss', 'dirt', 'conifer-bark', 'foliage-atlas'],
  'building-yard': ['green-grass', 'dirt', 'building-wood', 'building-stone', 'building-metal'],
};

export class EnvironmentArtOverhaul {
  private root?: THREE.Group;
  private suppressor?: VegetationSuppressor;
  private batches: LodBatch[] = [];
  private disposables: { dispose(): void }[] = [];
  private cache?: TextureCache;
  private structures?: StructureRenderer;
  private structureCounts = { current: 0, overhaul: 0 };
  private lodCounts: [number, number, number] = [0, 0, 0];
  private lastUpdate = -1;
  private sitesCache?: OverhaulSite[];
  private matFiles = new Map<string, string[]>();
  constructor(private readonly host: EnvArtHost) {}

  sites(): OverhaulSite[] {
    if (this.sitesCache) return this.sitesCache;
    const h = this.host, sites: OverhaulSite[] = [];
    const g = (x: number, z: number) => Math.max(h.heightAt(x, z), 0);
    const pt = (x: number, z: number, lift = 1.7) => ({ x, y: g(x, z) + lift, z });
    const search = (ok: (x: number, z: number) => boolean, from: { x: number; z: number }, maxR = 520, minR = 20) => { for (let r = minR; r < maxR; r += 6) for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2 + r * .013, x = from.x + Math.cos(a) * r, z = from.z + Math.sin(a) * r; if (ok(x, z)) return { x, z }; } return null; };
    const seaDir = (x: number, z: number, r = 30) => { let best = 0, low = Infinity; for (let i = 0; i < 32; i++) { const t = i / 32 * Math.PI * 2, y = h.heightAt(x + Math.cos(t) * r, z + Math.sin(t) * r); if (y < low) { low = y; best = t; } } return best; };
    const downhill = (x: number, z: number) => { const gx = h.heightAt(x + 2, z) - h.heightAt(x - 2, z), gz = h.heightAt(x, z + 2) - h.heightAt(x, z - 2), l = Math.hypot(gx, gz) || 1; return { ux: gx / l, uz: gz / l }; };
    // 1) coast + industrial pier: shore 70 m along from the pier POI, clear of the coast-showcase props
    const pier = h.pois.find(p => p.kind === 6)?.position ?? h.pois.find(p => p.kind === 5)?.position;
    if (pier) {
      const along = seaDir(pier.x, pier.z, 40) + Math.PI / 2;
      const c = search((x, z) => { const y = h.heightAt(x, z); return y > .9 && y < 3 && h.biomeAt(x, z) === 'COAST' && Math.hypot(x - pier.x, z - pier.z) > 55; }, { x: pier.x + Math.cos(along) * 70, z: pier.z + Math.sin(along) * 70 }, 200);
      if (c) {
        const sea = seaDir(c.x, c.z), sx = Math.cos(sea), sz = Math.sin(sea), ax = -sz, az = sx, y = h.heightAt(c.x, c.z);
        sites.push({ id: 'coast-pier', center: { x: c.x, y, z: c.z }, views: [
          { id: 'coast-wide', from: pt(c.x - sx * 16 + ax * 10, c.z - sz * 16 + az * 10, 2.2), to: { x: c.x + sx * 10 - ax * 4, y: .8, z: c.z + sz * 10 - az * 4 } },
          { id: 'pier-close', from: pt(c.x - sx * 4 - ax * 9, c.z - sz * 4 - az * 9, 1.8), to: { x: c.x + sx * 6 + ax * 2, y: y + .8, z: c.z + sz * 6 + az * 2 } },
        ] });
      }
    }
    // 2) dense forest, 3) forest path: flat temperate forest
    const flatForest = (x: number, z: number) => h.biomeAt(x, z) === 'TEMPERATE FOREST' && h.slopeAt(x, z) < .12 && h.heightAt(x, z) > 4 && h.slopeAt(x + 14, z) < .2 && h.slopeAt(x - 14, z) < .2 && h.slopeAt(x, z + 14) < .2;
    const f = search(flatForest, h.spawn);
    if (f) {
      const y = h.heightAt(f.x, f.z);
      sites.push({ id: 'dense-forest', center: { x: f.x, y, z: f.z }, views: [
        { id: 'forest-wide', from: pt(f.x - 14, f.z - 9, 1.8), to: { x: f.x + 10, y: y + 4, z: f.z + 6 } },
        { id: 'forest-floor', from: pt(f.x + 3, f.z - 4, 1.6), to: { x: f.x + 8, y: g(f.x + 8, f.z + 3) + .4, z: f.z + 3 } },
      ] });
      const p = search((x, z) => flatForest(x, z) && Math.hypot(x - f.x, z - f.z) > 90, f, 600, 90);
      if (p) {
        const py = h.heightAt(p.x, p.z);
        sites.push({ id: 'forest-path', center: { x: p.x, y: py, z: p.z }, views: [{ id: 'path-along', from: pt(p.x - 18, p.z + .5, 1.75), to: { x: p.x + 12, y: g(p.x + 12, p.z) + 1.2, z: p.z + 1.5 } }] });
      }
    }
    // 4) rocky slope
    const r = search((x, z) => { const b = h.biomeAt(x, z), s = h.slopeAt(x, z); return (b === 'ROCKY MOUNTAIN' || b === 'TEMPERATE GRASSLAND' || b === 'ARID') && s > .22 && s < .5 && h.heightAt(x, z) > 10; }, h.spawn, 700);
    if (r) {
      const { ux, uz } = downhill(r.x, r.z), y = h.heightAt(r.x, r.z);
      sites.push({ id: 'rocky-slope', center: { x: r.x, y, z: r.z }, views: [
        { id: 'slope-wide', from: pt(r.x - ux * 24 + uz * 6, r.z - uz * 24 - ux * 6, 2.2), to: { x: r.x + ux * 4, y: y + 3, z: r.z + uz * 4 } },
        { id: 'slope-rocks', from: pt(r.x - ux * 10 - uz * 4, r.z - uz * 10 + ux * 4, 1.7), to: { x: r.x + ux * 2, y: y + 1.4, z: r.z + uz * 2 } },
      ] });
    }
    // 5) building yard: flat open ground near spawn
    const b = search((x, z) => { const bm = h.biomeAt(x, z); return (bm === 'TEMPERATE GRASSLAND' || bm === 'TEMPERATE FOREST') && h.heightAt(x, z) > 3 && [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]].every(([dx, dz]) => h.slopeAt(x + dx!, z + dz!) < .08); }, h.spawn, 600, 30);
    if (b) { const y = h.heightAt(b.x, b.z); sites.push({ id: 'building-yard', center: { x: b.x, y, z: b.z }, views: [{ id: 'building-yard', from: pt(b.x, b.z - 11.5, 2.3), to: { x: b.x, y: y + 1.3, z: b.z + 1 } }, { id: 'building-close', from: pt(b.x + 6.5, b.z - 4.2, 1.7), to: { x: b.x + 6.5, y: y + 1.5, z: b.z + 1.5 } }] }); }
    return this.sitesCache = sites;
  }

  /** Areas where the base game's vegetation is replaced by the overhaul set (same footprint as each scene). */
  suppressionZones(): VegetationSuppressionZone[] {
    const R: Record<OverhaulSiteId, number> = { 'coast-pier': 42, 'dense-forest': 52, 'forest-path': 0, 'rocky-slope': 44, 'building-yard': 24 };
    return this.sites().flatMap(s => s.id === 'forest-path'
      ? [-24, 0, 24].map((dx, i) => ({ id: `forest-path-${i}`, x: s.center.x + dx, z: s.center.z, radius: 30 }))
      : [{ id: s.id, x: s.center.x, z: s.center.z, radius: R[s.id] }]);
  }

  async enable(): Promise<OverhaulStats> {
    if (this.root) return this.stats();
    const h = this.host, cache = this.cache = new TextureCache(h.anisotropy), Q = OVERHAUL_QUALITY;
    const pbr = async (name: string, flipY = true): Promise<Pbr> => { const f = materialFiles(name, Q); this.matFiles.set(name, [f.albedo, f.nr]); const [albedo, nr] = await Promise.all([cache.get(f.albedo, true, flipY), cache.get(f.nr, false, flipY)]); return { name, albedo, nr }; };
    const atlasRel = 'textures-v2/foliage-atlas/albedo-alpha-512.webp'; this.matFiles.set('foliage-atlas', [atlasRel]);
    const names = ['coastal-sand', 'wet-sand', 'forest-soil', 'coastal-rock', 'moss', 'gravel', 'dirt', 'dry-grass', 'green-grass', 'cliff-rock', 'rust-metal', 'painted-metal', 'concrete', 'old-wood', 'plastic', 'building-wood', 'building-stone', 'building-metal'];
    const [P, barkP, cbarkP, birchP, atlas, veg, rocks, ind, coastProps] = await Promise.all([
      Promise.all(names.map(n => pbr(n))).then(list => Object.fromEntries(list.map(p => [p.name, p])) as Record<string, Pbr>),
      pbr('bark', false), pbr('conifer-bark', false), pbr('birch-bark', false),
      cache.get(atlasRel, true, false),
      new GLTFLoader().loadAsync(asset('models-v3/vegetation.glb')), new GLTFLoader().loadAsync(asset('models-v3/rocks.glb')), new GLTFLoader().loadAsync(asset('models-v3/industrial.glb')),
      new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}assets/world/showcase/coast_industrial_a.glb`).catch(() => null),
    ]);
    atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
    const wet = h.wetness, own = <T extends { dispose(): void }>(x: T) => { this.disposables.push(x); return x; };
    // One material per surface family, shared by every instance and scene.
    const M = {
      bark: own(barkMaterial('oak bark', barkP, wet)), cbark: own(barkMaterial('conifer bark', cbarkP, wet)), birchbark: own(barkMaterial('birch bark', birchP, wet)),
      foliage: own(foliageMaterial(atlas, h)),
      rock: own(triplanar('rock', P['coastal-rock']!, { moss: P.moss, seat: P['forest-soil'], wet })),
      cliff: own(triplanar('cliff', P['cliff-rock']!, { moss: P.moss, seat: P.dirt, wet })),
      wood: own(triplanar('old wood', P['old-wood']!, { wet, cavity: .8 })), plastic: own(triplanar('plastic', P.plastic!, { wet, cavity: .85 })),
      concrete: own(triplanar('concrete', P.concrete!, { wet, cavity: .8 })), paint: own(triplanar('painted metal', P['painted-metal']!, { wet, metal: .05, cavity: .85 })),
      rust: own(triplanar('rust', P['rust-metal']!, { wet, metal: .05, cavity: .8 })), metal: own(triplanar('galvanised', P['building-metal']!, { wet, metal: .12, cavity: .85 })),
    } as Record<string, THREE.Material>;
    const CLIFF = new Set(['sea_cliff', 'strata']);
    const materialFor = (slot: string, assetName: string) => slot === 'rock' && CLIFF.has(assetName) ? M.cliff! : M[slot] ?? M.rock!;

    const lib = new Map<string, Part[][]>();
    for (const gl of [veg, rocks, ind]) gl.scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return; const [name, lodTag, slot] = o.name.split('__'); if (!name || !lodTag || !slot) return;
      let e = lib.get(name); if (!e) { e = [[], [], []]; lib.set(name, e); }
      const geo = (o.geometry as THREE.BufferGeometry); geo.applyMatrix4(o.matrixWorld); e[Number(lodTag.slice(3))]!.push({ geometry: geo, slot }); own(geo); (o.material as THREE.Material).dispose();
    });
    const root = new THREE.Group(); root.name = 'Environment art overhaul';
    const batch = (name: string) => { let b = this.batches.find(x => x.name === name); if (!b) { b = new LodBatch(name, lib.get(name)!, materialFor, SMALL_CULL[name] ?? LOD_DISTANCE[2]!); this.batches.push(b); } return b; };
    // Large assets keep out of the first metres of every capture view (no camera inside a crown or a boulder).
    const BIG = new Set(['spruce', 'pine', 'fir', 'oak', 'birch', 'boulder_a', 'boulder_b', 'sea_cliff', 'strata', 'container_short', 'bush', 'juniper']);
    const corridors = this.sites().flatMap(s => s.views.map(v => { const dx = v.to.x - v.from.x, dz = v.to.z - v.from.z, l = Math.hypot(dx, dz) || 1; return { x: v.from.x, z: v.from.z, ux: dx / l, uz: dz / l, len: Math.min(14, l) }; }));
    const blocked = (x: number, z: number, clear: number) => corridors.some(c => { const t = Math.max(0, Math.min(c.len, (x - c.x) * c.ux + (z - c.z) * c.uz)); return Math.hypot(x - (c.x + c.ux * t), z - (c.z + c.uz * t)) < clear + 1.5 + t * .15; });
    const place = (name: string, x: number, z: number, scale: number, yaw: number, sink = .05, tilt = 0, y?: number) => {
      if (BIG.has(name) && blocked(x, z, ['spruce', 'fir', 'oak'].includes(name) ? 4.5 * scale : 2.2 * scale)) return;
      const yy = (y ?? h.heightAt(x, z)) - sink * scale;
      batch(name).add(new THREE.Matrix4().compose(new THREE.Vector3(x, yy, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, tilt * .6, 'YXZ')), new THREE.Vector3(scale, scale, scale)));
    };
    const patchMesh = (pts: { x: number; z: number; rim: number; lane: number }[], idx: number[], material: THREE.Material) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(p => [p.x, h.heightAt(p.x, p.z) + .04, p.z]), 3));
      g.setAttribute('rim', new THREE.Float32BufferAttribute(pts.map(p => p.rim), 1)); g.setAttribute('lane', new THREE.Float32BufferAttribute(pts.map(p => p.lane), 1)); g.setIndex(idx); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, material); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'overhaul ground'; root.add(mesh); own(g);
    };
    const disc = (cx: number, cz: number, R: number, material: THREE.Material, laneFn: (x: number, z: number) => number = () => 1) => {
      const seg = 56, pts = [], idx: number[] = [];
      for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) { const x = cx + (i / seg * 2 - 1) * R, z = cz + (j / seg * 2 - 1) * R, d = Math.hypot(x - cx, z - cz) / R; pts.push({ x, z, rim: Math.max(0, Math.min(1, (1 - d) * 3.5)), lane: laneFn(x, z) }); }
      for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i; idx.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); }
      patchMesh(pts, idx, material);
    };
    const gmat = (mode: GroundMode, a: string, b: string) => own(groundMaterial(mode, P[a]!, P[b]!, wet));

    for (const site of this.sites()) {
      const r = rng(site.id.length * 7919 + Math.round(site.center.x) * 31 + Math.round(site.center.z)), c = site.center;
      const ring = (n: number, r0: number, r1: number, fn: (x: number, z: number) => void) => { for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = r0 + Math.sqrt(r()) * (r1 - r0); fn(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d); } };
      const clump = (n: number, cx: number, cz: number, spread: number, fn: (x: number, z: number) => void) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread; fn(cx + Math.cos(a) * d, cz + Math.sin(a) * d); } };
      /** Boulder seated in the terrain: buried 35-45 %, tilted with the slope, with pebbles and grass at its foot. */
      const seated = (name: string, x: number, z: number, s: number, grass = 'seagrass') => { place(name, x, z, s, r() * 6.28, .38 + r() * .1, (r() - .5) * .3); clump(3, x, z, 1.6 * s, (px, pz) => place('pebbles', px, pz, .6 + r() * .5, r() * 6.28, 0)); clump(4, x, z, 1.9 * s, (px, pz) => place(grass, px, pz, .8 + r() * .5, r() * 6.28, .02)); };
      if (site.id === 'coast-pier') {
        disc(c.x, c.z, 36, gmat('coast', 'coastal-sand', 'wet-sand'));
        let sea = 0, low = Infinity; for (let i = 0; i < 32; i++) { const t = i / 32 * Math.PI * 2, y = h.heightAt(c.x + Math.cos(t) * 30, c.z + Math.sin(t) * 30); if (y < low) { low = y; sea = t; } }
        const sx = Math.cos(sea), sz = Math.sin(sea), ax = -sz, az = sx, yawSea = -sea + Math.PI / 2;
        // pier: deck runs from the dry sand out over the water
        const deckY = Math.max(h.heightAt(c.x, c.z), .4) + .05;
        place('pier_deck', c.x + sx * 6, c.z + sz * 6, 1, yawSea, 0, 0, deckY - 1.62);
        place('railing', c.x + sx * 9 + ax * 2.05, c.z + sz * 9 + az * 2.05, 1, yawSea + Math.PI / 2, 0, 0, deckY);
        place('railing', c.x + sx * 9 - ax * 2.05, c.z + sz * 9 - az * 2.05, 1, yawSea + Math.PI / 2, 0, 0, deckY);
        for (let i = 0; i < 3; i++) place('plastic_barrel', c.x + sx * (3 + i * .7) + ax * 1.2, c.z + sz * (3 + i * .7) + az * 1.2, 1, r() * 6.28, 0, 0, deckY);
        place('plastic_crate', c.x + sx * 5 - ax * 1.1, c.z + sz * 5 - az * 1.1, 1, yawSea + .2, 0, 0, deckY); place('plastic_crate', c.x + sx * 5 - ax * 1.1, c.z + sz * 5 - az * 1.1, 1, yawSea - .1, 0, 0, deckY + .32);
        place('container_short', c.x - sx * 7 + ax * 7, c.z - sz * 7 + az * 7, 1, yawSea + .1, .05);
        place('jersey_barrier', c.x - sx * 4 - ax * 5, c.z - sz * 4 - az * 5, 1, yawSea + Math.PI / 2 + .15, .05); place('jersey_barrier', c.x - sx * 4.4 - ax * 8.2, c.z - sz * 4.4 - az * 8.2, 1, yawSea + Math.PI / 2 - .1, .05);
        for (let i = 0; i < 5; i++) place('plastic_crate', c.x - sx * (5 + r() * 2) + ax * (3 + r() * 3), c.z - sz * (5 + r() * 2) + az * (3 + r() * 3), 1, r() * 6.28, 0);
        if (coastProps) { const g = coastProps.scene.clone(true); g.position.set(c.x - sx * 10 - ax * 2, h.heightAt(c.x - sx * 10 - ax * 2, c.z - sz * 10 - az * 2), c.z - sz * 10 - az * 2); g.rotation.y = yawSea; g.traverse(o => { if (o instanceof THREE.Mesh) { const slot = o.name.split('__')[1] ?? ''; o.material = M[{ concrete: 'concrete', paint: 'paint', metal: 'metal', rust: 'rust', wood: 'wood' }[slot] ?? 'concrete']!; o.castShadow = o.receiveShadow = true; } }); root.add(g); }
        place('sea_cliff', c.x + sx * 22 + ax * 20, c.z + sz * 22 + az * 20, 1.15, yawSea, .25);
        for (let i = 0; i < 7; i++) { const t = r() * 2 - 1; seated(r() < .5 ? 'boulder_a' : 'boulder_b', c.x + sx * (11 + r() * 9) + ax * (8 + t * 14), c.z + sz * (11 + r() * 9) + az * (8 + t * 14), .45 + r() * .7); }
        ring(380, 4, 36, (x, z) => { if (h.heightAt(x, z) > 1.15) place(r() < .62 ? 'marram' : 'seagrass', x, z, .75 + r() * .6, r() * 6.28, .02); });
        ring(10, 14, 40, (x, z) => { if (h.heightAt(x, z) > 2) place('juniper', x, z, .8 + r() * .5, r() * 6.28, .05); });
        place('log', c.x + sx * 2 - ax * 9, c.z + sz * 2 - az * 9, .85, r() * 6.28, .12, .03);
        for (let i = 0; i < 8; i++) { const d = 28 + r() * 24, t = (r() * 2 - 1) * 40, x = c.x - sx * d + ax * t, z = c.z - sz * d + az * t; if (h.heightAt(x, z) > 2.5) place('pine', x, z, .75 + r() * .35, r() * 6.28, .1); }
      } else if (site.id === 'dense-forest') {
        disc(c.x, c.z, 44, gmat('forest', 'forest-soil', 'moss'));
        ring(78, 7, 48, (x, z) => { const k = r(); place(k < .42 ? 'spruce' : k < .62 ? 'fir' : k < .82 ? 'oak' : 'birch', x, z, .8 + r() * .45, r() * 6.28, .1); });
        ring(18, 5, 38, (x, z) => { const k = r(); clump(k < .5 ? 10 : 7, x, z, 2.8, (fx, fz) => place(k < .5 ? 'fern' : 'bilberry', fx, fz, (k < .5 ? .7 : 1) + r() * .5, r() * 6.28, .02)); });
        ring(12, 8, 34, (x, z) => place('bush', x, z, .8 + r() * .5, r() * 6.28, .05));
        ring(6, 4, 26, (x, z) => { place('stump', x, z, .8 + r() * .5, r() * 6.28, .05); clump(4, x, z, 1.5, (fx, fz) => place('fern', fx, fz, .6 + r() * .3, r() * 6.28, .02)); });
        ring(5, 5, 28, (x, z) => { place('log', x, z, .8 + r() * .3, r() * 6.28, .12, .02); clump(3, x, z, 2.5, (fx, fz) => place('twigs', fx, fz, 1, r() * 6.28, 0)); });
        ring(14, 2, 30, (x, z) => place('twigs', x, z, .8 + r() * .5, r() * 6.28, 0));
        ring(5, 6, 26, (x, z) => seated(r() < .5 ? 'boulder_a' : 'boulder_b', x, z, .4 + r() * .4, 'fern'));
      } else if (site.id === 'forest-path') {
        // path: 64 m curving strip (dirt lane, ruts, grass verges)
        const N = 64, W = 4.2, pts: { x: number; z: number; rim: number; lane: number }[] = [], idx: number[] = [], across = 8;
        const centre = (t: number) => ({ x: c.x - 30 + t * 60, z: c.z + Math.sin(t * 3.1) * 4 });
        for (let i = 0; i <= N; i++) { const t = i / N, p = centre(t), q = centre(Math.min(1, t + .01)), dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; for (let j = 0; j <= across; j++) { const s = j / across * 2 - 1; pts.push({ x: p.x + nx * s * W, z: p.z + nz * s * W, rim: Math.min(1, (1 - Math.abs(s)) * 3) * Math.min(1, Math.min(t, 1 - t) * 8), lane: Math.abs(s) }); } }
        for (let i = 0; i < N; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j; idx.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2); }
        patchMesh(pts, idx, gmat('path', 'green-grass', 'dirt'));
        disc(c.x, c.z + 14, 24, gmat('forest', 'forest-soil', 'moss')); disc(c.x, c.z - 14, 24, gmat('forest', 'forest-soil', 'moss'));
        // the path sits in the heaviest base-game spot of the five scenes: two tree species, no boulders, to stay in budget
        for (let i = 0; i < 34; i++) { const t = r(), p = centre(t), side = r() < .5 ? -1 : 1, k = r(), spruce = k < .62, d = (spruce ? 10 : 4.5) + r() * (spruce ? 16 : 14); place(spruce ? 'spruce' : 'birch', p.x + r() * 2 - 1, p.z + side * d, .8 + r() * .4, r() * 6.28, .1); }
        for (let i = 0; i < 18; i++) { const t = r(), p = centre(t), side = r() < .5 ? -1 : 1, k = r(); clump(6, p.x, p.z + side * (4 + r() * 6), 2, (fx, fz) => place(k < .5 ? 'fern' : 'bilberry', fx, fz, .8 + r() * .4, r() * 6.28, .02)); }
        for (const t of [.2, .55, .8]) { const p = centre(t); place('log', p.x, p.z + 5.5, .9, .2 + r() * .4, .12, .02); place('stump', p.x + 3, p.z - 5, .9, r() * 6.28, .05); }
      } else if (site.id === 'rocky-slope') {
        disc(c.x, c.z, 34, gmat('slope', 'gravel', 'dry-grass'));
        ring(6, 10, 30, (x, z) => place('strata', x, z, .7 + r() * .7, r() * 6.28, .4, (r() - .5) * .2));
        ring(1, 14, 22, (x, z) => place('sea_cliff', x, z, .75, r() * 6.28, .45));
        ring(14, 3, 30, (x, z) => seated(r() < .5 ? 'boulder_a' : 'boulder_b', x, z, .4 + r() * .9));
        ring(40, 1, 30, (x, z) => place('pebbles', x, z, .8 + r() * 1.1, r() * 6.28, 0));
        ring(9, 10, 40, (x, z) => place(r() < .6 ? 'pine' : 'fir', x, z, .6 + r() * .35, r() * 6.28, .1));
        ring(16, 4, 34, (x, z) => place('juniper', x, z, .7 + r() * .6, r() * 6.28, .05));
        ring(30, 3, 32, (x, z) => place('seagrass', x, z, .8 + r() * .5, r() * 6.28, .02));
      } else if (site.id === 'building-yard') {
        disc(c.x, c.z, 16, gmat('yard', 'green-grass', 'dirt'), (x, z) => Math.min(1, Math.hypot((x - c.x) / 9, (z - c.z) / 4)));
        this.buildYard(root, c, P, wet, own);
      }
    }
    for (const b of this.batches) b.build(root);
    const driverGeo = own(new THREE.BufferGeometry()); driverGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    const driver = new THREE.Mesh(driverGeo, own(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); driver.frustumCulled = false; driver.name = 'overhaul lod driver';
    driver.onBeforeRender = (_r, _s, cam) => { const now = performance.now(); if (now - this.lastUpdate < 200) return; this.lastUpdate = now; this.updateLod(cam.position); };
    root.add(driver); h.scene.add(root); this.root = root;
    this.suppressor = new VegetationSuppressor(h.scene, this.suppressionZones(), root);
    return this.stats();
  }

  /** Two rows of the real building pieces (StructureRenderer.make): current materials in front, overhaul materials behind. */
  private buildYard(root: THREE.Group, c: { x: number; y: number; z: number }, P: Record<string, Pbr>, wet: { value: number }, own: <T extends { dispose(): void }>(x: T) => T) {
    const sr = this.structures = new StructureRenderer(new THREE.Scene(), (x, z) => this.host.heightAt(x, z));
    const priv = sr as unknown as Record<'wood' | 'darkWood' | 'stone' | 'stoneTrim' | 'metal' | 'metalTrim', THREE.Material>;
    const swap = new Map<THREE.Material, THREE.Material>([
      [priv.wood, own(triplanar('building wood', P['building-wood']!, { wet, cavity: .85 }))],
      [priv.darkWood, own(triplanar('building wood dark', P['building-wood']!, { wet, cavity: .85, tint: 0x9c8c7a }))],
      [priv.stone, own(triplanar('building stone', P['building-stone']!, { wet, cavity: .85 }))],
      [priv.stoneTrim, own(triplanar('building stone trim', P['building-stone']!, { wet, cavity: .85, tint: 0x8a8680 }))],
      [priv.metal, own(triplanar('building metal', P['building-metal']!, { wet, metal: .12, cavity: .85 }))],
      [priv.metalTrim, own(triplanar('building metal trim', P['rust-metal']!, { wet, metal: .08, cavity: .85 }))],
    ]);
    const grades: StructureGrade[] = ['wood', 'stone', 'metal'], pieces: PieceType[] = ['foundation', 'wall'];
    for (const overhaul of [false, true]) {
      grades.forEach((grade, gi) => pieces.forEach(piece => {
        const g = sr.make(piece, false, grade); const x = c.x + (overhaul ? 1.4 : -1.4) + (overhaul ? gi : gi - 2) * 3.25 + (overhaul ? 1.6 : -1.6), z = c.z + (piece === 'wall' ? 1.5 : 0);
        g.position.set(x, this.host.heightAt(c.x, c.z) - (piece === 'foundation' ? .05 : 0) + (piece === 'wall' ? .48 : 0), z);
        g.traverse(o => { if (o instanceof THREE.Mesh) { if (overhaul) o.material = swap.get(o.material as THREE.Material) ?? o.material; o.castShadow = o.receiveShadow = true; } });
        root.add(g); if (overhaul) this.structureCounts.overhaul++; else this.structureCounts.current++;
      }));
    }
  }

  updateLod(cam: THREE.Vector3) { const c = [0, 0, 0]; for (const b of this.batches) b.update(cam, c); this.lodCounts = [c[0]!, c[1]!, c[2]!]; }

  stats(): OverhaulStats {
    const instances: Record<string, number> = {}, batches: OverhaulStats['batches'] = {}; let draw = 0, tris = 0;
    for (const b of this.batches) { instances[b.name] = b.size; const e = batches[b.name] = { lod: b.meshes.map(p => p[0]?.count ?? 0), triangles: 0 }; b.meshes.forEach(parts => parts.forEach(m => { if (m.count) { draw++; const t = (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3 * m.count; tris += t; e.triangles += t; } })); }
    this.root?.traverse(o => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o.name !== 'overhaul lod driver') { draw++; tris += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3; } });
    const cache = this.cache, sceneTextures: OverhaulStats['sceneTextures'] = {};
    for (const s of this.sites()) { const mats = SCENE_MATERIALS[s.id], files = mats.flatMap(m => this.matFiles.get(m) ?? []); sceneTextures[s.id] = { materials: mats, textures: new Set(files).size, bytes: cache?.bytesOf(files) ?? 0 }; }
    const files = cache ? [...cache.entries.keys()].map(k => k.split('|')[0]!) : [];
    return { set: 'v3', quality: OVERHAUL_QUALITY, active: !!this.root, sites: this.sites() as unknown as EnvArtStats['sites'], instances, drawCalls: draw, lodCounts: this.lodCounts, textures: files.length, textureBytesEstimate: cache?.bytes ?? 0, geometryTriangles: Math.round(tris), textureCache: { entries: files.length, bytes: cache?.bytes ?? 0, files }, sceneTextures, structures: { ...this.structureCounts }, batches, suppression: { ...(this.suppressor?.stats() ?? { zones: 0, meshes: 0, hiddenInstances: 0, hiddenMeshes: 0 }), zoneList: this.suppressionZones() } };
  }

  disable(): OverhaulStats {
    this.suppressor?.dispose(); this.suppressor = undefined;
    this.root?.traverse(o => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) o.geometry.dispose(); });
    this.root?.removeFromParent(); this.root = undefined; this.batches = [];
    for (const d of this.disposables) d.dispose(); this.disposables = [];
    this.structures?.dispose(); this.structures = undefined; this.structureCounts = { current: 0, overhaul: 0 };
    void this.cache?.dispose(); this.cache = undefined; this.matFiles.clear(); this.lodCounts = [0, 0, 0];
    return this.stats();
  }
}
