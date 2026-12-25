import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Environment } from '../../environment';
import { surfaceClimate } from '../../../world/climate';
import { DEVELOPMENT_FERN_SHOWCASE } from '../../../world/developmentIsland';
import { addInstanceWindResponse } from '../../materials';
import { asset, TextureCache, triplanar, type Part, type Pbr } from '../environmentArtOverhaul';
import { familyFiles, foliageV4, matte } from '../worldArtMaterials';
import { DETAIL_RULES, GROUND_LAYERS, LANDMARK_RULES, type PlacementWorld } from './landscapeCatalog';
import { LandscapeField } from './landscapeField';
import { landscapeGroundMaterial, loadGroundTextures, type GroundMaterialHandle, type GroundTextures } from './landscapeGround';
import { createHorizon, type HorizonHandle } from './landscapeHorizon';
import { createSky, type SkyHandle } from './skyIdentity';
import { IslandGallery } from './islandGallery';

export interface LandscapeOptions { ground: boolean; horizon: boolean; sky: boolean; details: boolean; gallery: boolean; horizonLod: 0 | 1 | 2; colour: 512 | 1024; surface: 256 | 512; /** multiplies LOD distances, for LOD comparisons */ lodScale: number }
export const LANDSCAPE_DEFAULTS: LandscapeOptions = { ground: true, horizon: true, sky: true, details: true, gallery: true, horizonLod: 1, colour: 512, surface: 256, lodScale: 1 };
export interface LandscapeHost { scene: THREE.Scene; env: Environment; pois: readonly { position: { x: number; z: number } }[]; anisotropy: number }
/** v0.19 landscape art over the real world, ordinary or Development Island (QA/DEV only). Swaps materials and adds meshes; heights, map, colliders,
 * simulation and saves are not touched, and disable() restores the original objects. */
export class LandscapeShowcase {
  private options: LandscapeOptions = LANDSCAPE_DEFAULTS; private on = false; private readonly undo: (() => void)[] = []; private tex?: GroundTextures; private ground?: GroundMaterialHandle; private horizon?: HorizonHandle; private sky?: SkyHandle; private fields: LandscapeField[] = []; private cache?: TextureCache; private gallery?: IslandGallery; private lastField = 0;
  constructor(private readonly host: LandscapeHost) {}
  get active() { return this.on; }
  belongsTo(env: Environment) { return this.host.env === env; }
  async enable(partial: Partial<LandscapeOptions> = {}) {
    if (this.on) this.disable(); this.options = { ...LANDSCAPE_DEFAULTS, ...partial }; const { scene, env, anisotropy } = this.host, o = this.options, at = env.atmosphere, meshes: THREE.Mesh[] = []; env.root.traverse(x => { if (x instanceof THREE.Mesh && x.name.startsWith('Island ground')) meshes.push(x); });
    const wet = ((meshes[0]!.material as THREE.Material).userData.surfaceWetness as { value: number } | undefined) ?? { value: 0 }, dev = env.developmentIsland; this.on = true;
    const [tex, horizon, sky, lib] = await Promise.all([o.ground || o.gallery && dev ? loadGroundTextures(anisotropy, o.colour, o.surface) : undefined, o.horizon ? createHorizon(env.seed, o.horizonLod) : undefined, o.sky ? createSky(at.sky.material) : undefined, o.details || o.gallery && dev ? this.library(wet) : undefined]);
    this.tex = tex; if (tex && o.ground) { const g = this.ground = landscapeGroundMaterial(tex, wet), old = meshes.map(m => m.material); meshes.forEach(m => { m.material = g.material; }); this.undo.push(() => { meshes.forEach((m, i) => { m.material = old[i]!; }); g.material.dispose(); }); }
    if (o.ground) { const discs: THREE.Object3D[] = []; scene.traverse(x => { if (x.name.startsWith('world art ground') && x.visible) discs.push(x); }); discs.forEach(x => { x.visible = false; }); this.undo.push(() => discs.forEach(x => { x.visible = true; })); } // the v4 sites bring their own ground discs
    if (o.ground) { const seen = new Set<THREE.MeshStandardMaterial>(); env.root.traverse(x => { if (x instanceof THREE.Mesh && /granite outcrops|cliff slabs|broken-stone/.test(x.name)) for (const m of [x.material].flat()) if (m instanceof THREE.MeshStandardMaterial) seen.add(m); }); seen.forEach(m => { const c = m.color.clone(); m.color.multiply(new THREE.Color(.56, .60, .64)); this.undo.push(() => m.color.copy(c)); }); } // pale base-game rock would glow against the new ground
    if (horizon) { this.horizon = horizon; scene.add(horizon.group); const was = at.horizon.visible; at.horizon.visible = false; this.undo.push(() => { at.horizon.visible = was; horizon.dispose(); }); }
    if (sky) { this.sky = sky; const old = at.sky.material; at.sky.material = sky.material as typeof old; this.undo.push(() => { at.sky.material = old; sky.dispose(); }); }
    if (lib && o.details) {
      const world = this.world(); const near = new LandscapeField('Landscape details', world, DETAIL_RULES, lib.parts, lib.material, { cell: 8, radius: 34, lod: [6 * o.lodScale, 14 * o.lodScale], seed: env.seed, shadowLods: 0, capacity: 420, reach: a => /^(leaf_pile|twigs|cones|mushroom|flower|shells|pebbles)/.test(a) ? 24 : 34 }), far = new LandscapeField('Landscape coast pieces', world, LANDMARK_RULES, lib.parts, lib.material, { cell: 32, radius: 190, lod: [26 * o.lodScale, 80 * o.lodScale], seed: env.seed + 911, shadowLods: 2, capacity: 120 });
      this.fields = [near, far]; this.fields.forEach(f => { scene.add(f.root); this.undo.push(() => f.dispose()); });
    }
    if (dev && o.gallery && lib && tex) { const g = this.gallery = new IslandGallery(env, tex, lib.parts, lib.material, wet, scene); scene.add(g.root); this.undo.push(() => g.dispose()); }
    const prev = scene.onBeforeRender, frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sphere = new THREE.Sphere(), fogC = new THREE.Color(), sunC = new THREE.Color(), skyC = new THREE.Color(), dir = new THREE.Vector3(), eye = new THREE.Vector3();
    const self = this; scene.onBeforeRender = function (this: THREE.Scene, ...a: Parameters<THREE.Scene['onBeforeRender']>) {
      prev.apply(this, a); const cam = a[2]; if (!(cam as THREE.PerspectiveCamera).isPerspectiveCamera) return; eye.setFromMatrixPosition(cam.matrixWorld); if (at.sky.position.distanceToSquared(eye) > 400) return; // skip the separate viewmodel and preview cameras
      const lift = at.sunDirection.y, under = eye.y < -.2; if (self.sky) { const t = self.sky.update(at.sunDirection); if (!under) at.fog.color.setRGB(...t.fog); at.sun.color.setRGB(...t.sun); at.fill.color.setRGB(...t.fill); at.fill.groundColor.setRGB(...t.ground); }
      if (self.horizon) { self.horizon.group.position.set(eye.x, eye.y - 28, eye.z); dir.copy(at.sunDirection); if (dir.y < -.02) dir.negate(); fogC.copy(at.fog.color); sunC.copy(at.sun.color).multiplyScalar(at.sun.intensity * .85); skyC.copy(at.fill.color).multiplyScalar(at.fill.intensity * .42); const w = at.sky.material.uniforms; self.horizon.update(fogC, dir, sunC, skyC, at.daylightAmount, Math.min(1, (w.weather?.value as number ?? 0) * .45 + (w.storm?.value as number ?? 0) * .35)); }
      void lift; const now = performance.now(); if ((self.fields.length || self.gallery) && now - self.lastField > 70) { self.lastField = now; frustum.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const seen = (x: number, y: number, z: number, r: number) => { sphere.center.set(x, y, z); sphere.radius = r; return frustum.intersectsSphere(sphere); }; for (const f of self.fields) f.update(eye, seen); self.gallery?.update(eye, seen); }
    } as THREE.Scene['onBeforeRender']; this.undo.push(() => { scene.onBeforeRender = prev; });
    return this.stats();
  }
  private world(): PlacementWorld {
    const { env, pois } = this.host, t = env.terrain, dev = env.developmentIsland, s = env.spawn; return { heightAt: (x, z) => env.heightAt(x, z), slopeAt: (x, z) => t.slopeAt(x, z), biomeAt: (x, z) => env.biomeAt(x, z), climateAt: (x, z) => { const h = env.heightAt(x, z); return surfaceClimate(t.climateAtSample(x, z, h), h, t.slopeAt(x, z)); },
      free: (x, z, r) => pois.every(p => Math.hypot(p.position.x - x, p.position.z - z) > 11 + r) && Math.hypot(s.x - x, s.z - z) > (r > .5 ? 14 : 2) && !(dev && (Math.hypot(DEVELOPMENT_FERN_SHOWCASE.x - x, DEVELOPMENT_FERN_SHOWCASE.z - z) < 8 || Math.abs(x - 64) < 9 && Math.abs(z - 61) < 5 || r > .5 && Math.hypot(x - 10, z - 12) < 26 || IslandGallery.covers(x, z, r))) };
  }
  private async library(wet: { value: number }) {
    const { env, anisotropy } = this.host, cache = this.cache = new TextureCache(anisotropy), files = ['models-land/details_forest', 'models-land/details_meadow', 'models-land/details_stone', 'models-land/details_shore', 'models-land/coastal_b', 'models-v4/coastal', 'models-v4/boulders', 'models-v4/mountain', ...(env.developmentIsland ? ['models-v4/understory'] : [])], own: { dispose(): void }[] = [], pbr = async (f: string): Promise<Pbr> => { const p = familyFiles(f), [albedo, nr] = await Promise.all([cache.get(p.albedo, true), cache.get(p.nr, false)]); return { name: f.split('/')[1]!, albedo, nr }; };
    const [granite, moss, wood, ...glbs] = await Promise.all([pbr('textures-v4/granite'), pbr('textures-v4/moss'), pbr('textures-ind/wood-weathered'), ...files.map(f => new GLTFLoader().loadAsync(asset(`${f}.glb`)))] as const), parts = new Map<string, Part[][]>();
    for (const g of glbs) g.scene.traverse(x => { if (!(x instanceof THREE.Mesh)) return; const [n, tag, slot] = x.name.split('__'); if (!n || !tag || !slot) return; let e = parts.get(n); if (!e) parts.set(n, e = [[], [], []]); e[Number(tag.slice(3))]!.push({ geometry: x.geometry as THREE.BufferGeometry, slot }); own.push(x.geometry as THREE.BufferGeometry); (x.material as THREE.Material).dispose(); });
    const wind = env.windUniformsForShowcase(), rgb = (m: THREE.MeshStandardMaterial, k = '') => { const prev = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = function (s, r) { Reflect.apply(prev, this, [s, r]); s.uniforms.ldWet = wet; s.vertexShader = s.vertexShader.replace(/float windHeight=([^;]+);/, 'float windHeight=($1)*(1.-color.a);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float ldWet;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.rgb*(1.-ldWet*.28);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.4,ldWet*.6);'); }; m.customProgramCacheKey = () => `${key.call(m)}|land${k}`; own.push(m); return m; };
    const plain = new THREE.MeshStandardMaterial({ name: 'landscape plain', vertexColors: true, roughness: .82, side: THREE.DoubleSide }); addInstanceWindResponse(plain, wind.time, wind.strength, .10, .22);
    const mossM = triplanarMoss(moss), drift = new THREE.MeshStandardMaterial({ name: 'landscape driftwood', vertexColors: true, map: wood.albedo, normalMap: wood.nr, roughness: .9, color: 0xc9c2b4 }); const rock = triplanar('landscape rock', granite, { wet, moss, cavity: .55, tint: new THREE.Color().setScalar(1.35) }); own.push(rock); const mats: Record<string, THREE.Material> = { plain: matte(rgb(plain, 'p'), .3), moss: matte(rgb(mossM, 'm'), .15), drift: matte(rgb(drift, 'd'), .4), rock: matte(rock, .5) };
    if (env.developmentIsland) { const f = foliageV4(await cache.get('textures-v4/foliage-atlas/albedo-alpha-1024.webp', true, false), { wind, wetness: wet }); own.push(f); mats.foliage = f; }
    this.undo.push(() => { own.forEach(x => x.dispose()); void cache.dispose(); }); return { parts, material: (slot: string) => mats[slot] ?? mats.rock! };
  }
  debugLayers(on: boolean) { if (this.ground) this.ground.debug.value = on ? 1 : 0; }
  stats() { const f = this.fields.map(x => ({ name: x.root.name, ...x.stats() })), ground = this.tex?.bytes ?? 0, props = this.cache?.bytes ?? 0; return { active: this.on, options: this.options, layers: GROUND_LAYERS.length, textures: { ground, horizon: this.horizon?.bytes ?? 0, sky: this.sky?.bytes ?? 0, props, total: ground + props + (this.horizon?.bytes ?? 0) + (this.sky?.bytes ?? 0) }, horizon: this.horizon ? { triangles: this.horizon.triangles, draws: this.horizon.group.children.length } : null, fields: f, gallery: this.gallery?.stats() ?? null, tone: this.sky?.tone ?? null }; }
  /** Seating audit of what is currently streamed in: gap between the asset base and the lowest ground under it. */
  seating() { const h = (x: number, z: number) => this.host.env.heightAt(x, z); let floating = 0, submergedPlants = 0, worst = 0, n = 0; for (const f of this.fields) for (const p of f.placements()) { n++; const gap = p.y - h(p.x, p.z); worst = Math.max(worst, gap); if (gap > .06) floating++; if (/flower|leaf|moss|cushion|mushroom|cones/.test(p.asset) && h(p.x, p.z) < .6) submergedPlants++; } return { checked: n, floating, worstGap: +worst.toFixed(3), plantsNearWater: submergedPlants }; }
  disable() { while (this.undo.length) this.undo.pop()!(); this.tex?.dispose(); this.tex = undefined; this.ground = undefined; this.horizon = undefined; this.sky = undefined; this.fields = []; this.cache = undefined; this.gallery = undefined; this.on = false; return this.stats(); }
}
/** Moss cushions have no UVs: planar mapping from the instance position is enough for a 20 cm object. */
function triplanarMoss(moss: Pbr) { const m = new THREE.MeshStandardMaterial({ name: 'landscape moss', vertexColors: true, roughness: .96 }); m.onBeforeCompile = s => { s.uniforms.lmA = { value: moss.albedo }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMo=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D lmA;varying vec3 vMo;').replace('#include <map_fragment>', 'vec3 mo=texture2D(lmA,vMo.xz*2.2+vMo.y).rgb;diffuseColor.rgb=mix(vec3(dot(mo,vec3(.3,.59,.11))),mo,.72)*vec3(1.15,1.,.9);'); }; m.customProgramCacheKey = () => 'landscape-moss'; return m; }
