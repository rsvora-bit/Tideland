import * as THREE from 'three';
import {
  DEVELOPMENT_MATERIAL_VARIANTS,
  candidateMaterial,
  type ApprovedDevelopmentMaterial,
  type DevelopmentTextureSet,
  type DevelopmentWaterFoamSet,
  type MaterialVariantCache,
} from './developmentMaterialVariants';
import type { Settings } from '../core/types';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addInstanceWindResponse } from './materials';
import type { CollisionBox } from '../physics/PhysicsWorld';
import industrialAssetUrl from './assets/coast_industrial_a.glb?url';
import { disposeObject3DResources, disposeOwnedThreeResources } from './resourceOwnership';
import { planCoastalComposition, type CoastalSite } from '../world/coastalComposition';
import { CoastalCompositionAssets, coastalAccessGeometry } from './coastalCompositionAssets';
import { planCoastalDock, buildCoastalDock } from './coastalDock';

/**
 * v0.19 graphics overhaul — opt-in coastal showcase.
 *
 * A reversible, QA/DEV-only material and atmosphere profile for the ordinary
 * generated world. It reuses the owner-approved CC0 PBR families that were
 * previously only reachable on the Development Island or in the null-slot Test
 * World, and adds world-projected surfaces for the island road and the
 * industrial points of interest. It never writes saves and is not reachable from a production build (the only entry point
 * is the QA bridge installed when `import.meta.env.DEV` or `VITE_TIDELAND_QA=1`).
 */

export type CoastShowcaseSlot = 'road' | 'metal' | 'rust' | 'paint' | 'wood';
/** Extra families used only by the showcase dressing (Blender industrial set). */
export type CoastShowcaseDressingSlot = 'concrete';

/** Optional QA asset packs use the same material slots and world-owned lifecycle as the industrial set.
 * Mesh names follow "group__slot". Placements are explicit world coordinates and never saved.
 */
export interface CoastShowcaseAssetPack {
  id: string;
  url: string;
  assets: readonly { group: string; collision: 'bounds' | 'none'; placements: readonly { x: number; z: number; yaw: number }[] }[];
}

export interface CoastShowcaseProfile {
  assetPacks?: readonly CoastShowcaseAssetPack[];
  /** Two terrain layers blended into the biome-aware terrain shader. */
  terrain: readonly [ApprovedDevelopmentMaterial, ApprovedDevelopmentMaterial];
  /** Resolution of the two ground layers seen at the player's feet. */
  terrainQuality: 512 | 1024;
  rocks: readonly ApprovedDevelopmentMaterial[];
  bark: ApprovedDevelopmentMaterial;
  surfaces: Readonly<Record<CoastShowcaseSlot, { id: ApprovedDevelopmentMaterial; tint: number; tileMeters?: number }>>;
  /** Resolution of every other family (rocks, bark, road, POI surfaces). */
  propQuality: 512 | 1024;
  dressing: Readonly<Record<CoastShowcaseDressingSlot, { id: ApprovedDevelopmentMaterial; tint: number }>>;
}

/** The art-directed default. Every id is an existing approved CC0 family. */
export const COAST_SHOWCASE_PROFILE: CoastShowcaseProfile = {
  terrain: ['forrest-ground-01', 'coast-sand-01'],
  terrainQuality: 512,
  rocks: ['seaside-rock', 'rock-face', 'rock-face', 'seaside-rock', 'rock-face'],
  bark: 'pine-bark',
  surfaces: {
    road: { id: 'gravel-ground-01', tint: 0xd8cfc0 },
    metal: { id: 'rusty-metal-sheet', tint: 0xb9bcb6 },
    rust: { id: 'rust-coarse-01', tint: 0xd2c3b4 },
    paint: { id: 'green-metal-rust', tint: 0xc4cbc2 },
    wood: { id: 'worn-planks', tint: 0xc9bfae },
  },
  propQuality: 512,
  dressing: { concrete: { id: 'damaged-concrete-floor', tint: 0xcfcac0 } },
};

export interface CoastShowcaseTargets {
  readonly seed: number;
  readonly colliders: readonly CollisionBox[];
  setCoastalTerrainPreview(enabled:boolean):void;
  setTestWorldMaterialCandidates(candidates: ReadonlyMap<ApprovedDevelopmentMaterial, THREE.Material>, pair: readonly [ApprovedDevelopmentMaterial, ApprovedDevelopmentMaterial]): { rockMeshes: number; trunkInstances: number; terrainMeshes: number; terrainCandidateLayers: { id: string; blend: string }[] };
  prepareTestWorldPreviewMaterial(material: THREE.Material): void;
  readonly root: THREE.Group;
  heightAt(x: number, z: number): number;
  biomeAt(x: number, z: number): string;
  windUniformsForShowcase(): { time: { value: number }; strength: { value: number } };
  atmosphere: {
    setTemporaryWorldPreviewAllowed(allowed: boolean): void;
    setAtmospherePreview(profile: 'original' | 'candidate'): boolean;
    setWaterPreview(profile: 'original' | 'candidate'): boolean;
    setLightingPreview(profile: 'original' | 'candidate'): boolean;
    setHorizonShowcase(enabled: boolean): void;
    setDevelopmentWaterFoam(a: THREE.Texture | null, b: THREE.Texture | null, c: THREE.Texture | null, d: THREE.Texture | null): boolean;
  };
}
export interface CoastShowcasePhysics {
  setStructure(id: string, boxes: CollisionBox[]): void;
  removeStructure(id: string): void;
}
const COLLIDER_ID = 'qa-coast-showcase-industrial';

/** Transform a local asset bound into a yaw-oriented world collider. */
export function coastCollider(bounds: THREE.Box3, position: THREE.Vector3, yaw: number): CollisionBox {
  const center = bounds.getCenter(new THREE.Vector3()).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(position);
  const half = bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
  return { position: { x: center.x, y: center.y, z: center.z }, halfExtents: { x: half.x, y: half.y, z: half.z }, rotation: yaw };
}

export interface CoastShowcaseSurfaceTarget {
  showcaseMaterialSlots(): Readonly<Record<CoastShowcaseSlot, THREE.Material>>;
  setShowcaseMaterials(map: ReadonlyMap<THREE.Material, THREE.Material> | null): number;
  readonly pois: readonly { kind: number; position: { x: number; y: number; z: number } }[];
  readonly trails: readonly (readonly { x: number; z: number }[])[];
  collisionBoxes(): CollisionBox[];
}

export interface CoastShowcaseState {
  active: boolean;
  materials: string[];
  rockMeshes: number;
  trunkInstances: number;
  terrainLayers: string[];
  surfaceMeshes: number;
  dressing: { industrialProps: number; duneGrassInstances: number; triangles: number };
  /** Sum of the cache's decoded/compressed size estimates; not a driver-reported allocation. */
  memoryEstimateBytes: number;
}

const tileOf = (id: ApprovedDevelopmentMaterial) => DEVELOPMENT_MATERIAL_VARIANTS[id].tileWidthMeters;

/**
 * Replace UV sampling with world-space triplanar albedo, roughness and normal
 * (whiteout blend). Procedural POI boxes and the road ribbon carry stretched or
 * per-face UVs; projecting by world position keeps every surface at the
 * material's physical tile size. `road` keeps the ribbon's soft edge alpha.
 */
export function applyWorldProjection(material: THREE.MeshStandardMaterial, textures: DevelopmentTextureSet, tileMeters: number, mode: 'triplanar' | 'road'): void {
  const albedo = textures.albedo, normal = textures.normal, roughness = textures.roughness;
  material.map = null; material.normalMap = null; material.roughnessMap = null; material.aoMap = null;
  const previousCompile = material.onBeforeCompile, previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = function (shader, renderer) {
    Reflect.apply(previousCompile, this, [shader, renderer]);
    shader.uniforms.showcaseAlbedo = { value: albedo };
    shader.uniforms.showcaseNormal = { value: normal };
    shader.uniforms.showcaseRoughness = { value: roughness };
    shader.uniforms.showcaseTile = { value: tileMeters };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShowcaseWorld;varying vec3 vShowcaseWorldNormal;varying vec2 vShowcaseUv;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 showcaseWorld=modelMatrix*vec4(transformed,1.);\n#ifdef USE_INSTANCING\nshowcaseWorld=modelMatrix*instanceMatrix*vec4(transformed,1.);\n#endif\nvShowcaseWorld=showcaseWorld.xyz;vShowcaseWorldNormal=normalize(mat3(modelMatrix)*objectNormal);vShowcaseUv=uv;');
    const common = `#include <common>
uniform sampler2D showcaseAlbedo;uniform sampler2D showcaseNormal;uniform sampler2D showcaseRoughness;uniform float showcaseTile;varying vec3 vShowcaseWorld;varying vec3 vShowcaseWorldNormal;varying vec2 vShowcaseUv;
vec3 showcaseWeights(vec3 n){vec3 b=pow(abs(n),vec3(4.));return b/max(.0001,b.x+b.y+b.z);}`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', common);
    const p = '(vShowcaseWorld/showcaseTile)';
    const color = mode === 'road'
      ? `vec4 showcaseColor=texture2D(showcaseAlbedo,${p}.xz);float showcaseEdge=min(vShowcaseUv.x,1.-vShowcaseUv.x);diffuseColor*=showcaseColor;diffuseColor.a*=smoothstep(0.,.17,showcaseEdge);`
      : `vec3 showcaseB=showcaseWeights(vShowcaseWorldNormal);vec4 showcaseColor=texture2D(showcaseAlbedo,${p}.zy)*showcaseB.x+texture2D(showcaseAlbedo,${p}.xz)*showcaseB.y+texture2D(showcaseAlbedo,${p}.xy)*showcaseB.z;diffuseColor*=showcaseColor;`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', color);
    const rough = mode === 'road'
      ? `roughnessFactor*=texture2D(showcaseRoughness,${p}.xz).g;`
      : `{vec3 rb=showcaseWeights(vShowcaseWorldNormal);roughnessFactor*=texture2D(showcaseRoughness,${p}.zy).g*rb.x+texture2D(showcaseRoughness,${p}.xz).g*rb.y+texture2D(showcaseRoughness,${p}.xy).g*rb.z;}`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`);
    const normalBlend = `{vec3 n=normalize(vShowcaseWorldNormal);vec3 b=showcaseWeights(n);vec3 tx=texture2D(showcaseNormal,${p}.zy).xyz*2.-1.;vec3 ty=texture2D(showcaseNormal,${p}.xz).xyz*2.-1.;vec3 tz=texture2D(showcaseNormal,${p}.xy).xyz*2.-1.;tx.xy*=.8;ty.xy*=.8;tz.xy*=.8;tx=vec3(tx.xy+n.zy,abs(tx.z)*n.x);ty=vec3(ty.xy+n.xz,abs(ty.z)*n.y);tz=vec3(tz.xy+n.xy,abs(tz.z)*n.z);vec3 wn=normalize(tx.zyx*b.x+ty.xzy*b.y+tz.xyz*b.z);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normalBlend}`);
  };
  material.customProgramCacheKey = () => `${previousKey()}|tideland-coast-showcase-${mode}`;
  material.needsUpdate = true;
}

/** Owns every texture reference and material of one active showcase. */
export class CoastShowcase {
  private sets: DevelopmentTextureSet[] = [];
  private foam: DevelopmentWaterFoamSet[] = [];
  private owned: THREE.Material[] = [];
  private ownedGeometry: THREE.BufferGeometry[] = [];
  private dressingRoot?: THREE.Group;
  private token = 0;
  private applied = false;
  private physics?: CoastShowcasePhysics;
  private instances: THREE.InstancedMesh[] = [];
  private collisionBoxes: CollisionBox[] = [];
  private nature?: Pick<CoastalCompositionAssets, 'load' | 'addSite' | 'dispose'>;
  private unified?: import('./unifiedEnvironmentAssets').UnifiedEnvironmentAssets;
  private sites: CoastalSite[] = [];
  get compositionDiagnostics(): CoastalSite[] { return structuredClone(this.sites); }
  get colliderDiagnostics(): CollisionBox[] { return structuredClone(this.collisionBoxes); }
  private state: CoastShowcaseState = { active: false, materials: [], rockMeshes: 0, trunkInstances: 0, terrainLayers: [], surfaceMeshes: 0, dressing: { industrialProps: 0, duneGrassInstances: 0, triangles: 0 }, memoryEstimateBytes: 0 };

  constructor(private readonly cache: MaterialVariantCache, private readonly filtering: () => Settings['textureFiltering']) {}

  get snapshot(): CoastShowcaseState { return { ...this.state, materials: [...this.state.materials], terrainLayers: [...this.state.terrainLayers] }; }

  async enable(env: CoastShowcaseTargets, survival: CoastShowcaseSurfaceTarget, profile: CoastShowcaseProfile = COAST_SHOWCASE_PROFILE, physics?: CoastShowcasePhysics, unified = false, renderer?: THREE.WebGLRenderer): Promise<CoastShowcaseState> {
    this.release(env, survival);
    const token = ++this.token, filtering = this.filtering();
    const groundIds = [...profile.terrain], propIds = [...profile.rocks, profile.bark, ...Object.values(profile.surfaces).map(s => s.id), ...Object.values(profile.dressing).map(s => s.id)];
    const unique = (ids: ApprovedDevelopmentMaterial[]) => [...new Set(ids)];
    const results = await Promise.allSettled([
      ...unique(groundIds).map(id => this.cache.acquire(id, profile.terrainQuality as Settings['textureQuality'], filtering, 'prefer-ktx2')),
      ...unique(propIds.filter(id => !groundIds.includes(id))).map(id => this.cache.acquire(id, profile.propQuality as Settings['textureQuality'], filtering, 'prefer-ktx2')),
    ]);
    const foamResults = await Promise.allSettled([this.cache.acquireWaterFoam('foam-001', 512, filtering), this.cache.acquireWaterFoam('foam-003', 512, filtering)]);
    const sets = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : []), foam = foamResults.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
    const failure = [...results, ...foamResults].find(r => r.status === 'rejected') as PromiseRejectedResult | undefined;
    if (failure || token !== this.token) { sets.forEach(s => s.dispose()); foam.forEach(s => s.dispose()); if (failure) throw failure.reason; return this.snapshot; }
    this.sets = sets; this.foam = foam; this.applied = true; this.physics = physics;
    const byId = new Map(sets.map(s => [s.id, s]));

    // Terrain, rocks and bark: the shared Test World candidate path.
    const environmentMaterials = new Map<ApprovedDevelopmentMaterial, THREE.Material>();
    for (const id of [...profile.terrain, ...profile.rocks, profile.bark]) {
      const set = byId.get(id)!, material = candidateMaterial(set);
      material.name = `Coast showcase · ${material.name}`; if (id === profile.terrain[0]) material.userData.coastShowcaseBlend = 'meadow'; else if (id === profile.terrain[1]) material.userData.coastShowcaseBlend = 'beach'; this.owned.push(material); environmentMaterials.set(id, material);
    }
    env.setCoastalTerrainPreview(true);
    const applied = env.setTestWorldMaterialCandidates(environmentMaterials, profile.terrain);

    // Road and industrial POI surfaces: world-projected copies of the original slots.
    const slots = survival.showcaseMaterialSlots(), swaps = new Map<THREE.Material, THREE.Material>();
    for (const [slot, spec] of Object.entries(profile.surfaces) as [CoastShowcaseSlot, CoastShowcaseProfile['surfaces'][CoastShowcaseSlot]][]) {
      const original = slots[slot], set = byId.get(spec.id)!;
      if (!(original instanceof THREE.MeshStandardMaterial)) continue;
      const material = new THREE.MeshStandardMaterial({
        name: `Coast showcase · ${slot} · ${DEVELOPMENT_MATERIAL_VARIANTS[spec.id].label}`,
        color: spec.tint, roughness: 1, // No environment map in the world: keep metalness low so painted/rusted steel does not render black at night.
        metalness: slot === 'wood' || slot === 'road' ? 0 : slot === 'metal' ? .3 : .15,
        vertexColors: slot === 'road', transparent: slot === 'road', depthWrite: slot !== 'road', side: original.side,
      });
      if (slot === 'road') { material.polygonOffset = true; material.polygonOffsetFactor = -1; material.polygonOffsetUnits = -2; }
      env.prepareTestWorldPreviewMaterial(material);
      applyWorldProjection(material, set, spec.tileMeters ?? tileOf(spec.id), slot === 'road' ? 'road' : 'triplanar');
      this.owned.push(material); swaps.set(original, material);
    }
    const surfaceMeshes = survival.setShowcaseMaterials(swaps);

    // Atmosphere, natural coastal light and the shore-foam water candidate.
    const a = env.atmosphere; a.setTemporaryWorldPreviewAllowed(true);
    a.setAtmospherePreview('candidate'); a.setLightingPreview('candidate'); a.setHorizonShowcase(true);
    if (a.setWaterPreview('candidate') && foam.length === 2) a.setDevelopmentWaterFoam(foam[0]!.albedo, foam[0]!.mask, foam[1]!.albedo, foam[1]!.mask);

    let dressing: CoastShowcaseState['dressing'];
    try { dressing = await this.dress(env, survival, byId, swaps, slots, profile, token, unified, renderer); }
    catch (error) { if (token === this.token) this.release(env, survival); throw error; }
    if (token !== this.token) return this.snapshot;
    const memory = sets.reduce((sum, s) => sum + s.memoryEstimateBytes, 0) + foam.reduce((sum, s) => sum + s.memoryEstimateBytes, 0);
    this.state = { active: true, materials: sets.map(s => `${s.id}@${s.quality}${s.encoding === 'ktx2' ? ':ktx2' : ''}`), rockMeshes: applied.rockMeshes, trunkInstances: applied.trunkInstances, terrainLayers: applied.terrainCandidateLayers.map(l => `${l.id}:${l.blend}`), surfaceMeshes, dressing, memoryEstimateBytes: memory };
    return this.snapshot;
  }

  /**
   * Showcase dressing around the coastal points of interest (pier kind 6 and wreck kind 5):
   * the original Blender industrial set (tools/coast-showcase/build_coast_industrial.py) and
   * instanced dune grass on the beach. Colliders are transient and never saved.
   */
  private async dress(env: CoastShowcaseTargets, survival: CoastShowcaseSurfaceTarget, byId: Map<ApprovedDevelopmentMaterial, DevelopmentTextureSet>, swaps: Map<THREE.Material, THREE.Material>, slots: Readonly<Record<CoastShowcaseSlot, THREE.Material>>, profile: CoastShowcaseProfile, token: number, unified: boolean, renderer?: THREE.WebGLRenderer): Promise<CoastShowcaseState['dressing']> {
    const root = new THREE.Group(); root.name = 'Coast showcase dressing';
    const packs = profile.assetPacks ?? [];
    const loaded = await Promise.allSettled([industrialAssetUrl, ...packs.map(pack => pack.url)].map(url => new GLTFLoader().loadAsync(url)));
    const scenes = loaded.flatMap(result => result.status === 'fulfilled' ? [result.value.scene] : []);
    const failed = loaded.find(result => result.status === 'rejected') as PromiseRejectedResult | undefined;
    if (failed || token !== this.token) {
      disposeObject3DResources(scenes);
      if (failed) throw failed.reason;
      return { industrialProps: 0, duneGrassInstances: 0, triangles: 0 };
    }
    const slotMaterial = new Map<string, THREE.Material>();
    for (const slot of ['paint', 'rust', 'metal', 'wood'] as const) slotMaterial.set(slot, swaps.get(slots[slot]) ?? slots[slot]);
    for (const [slot, spec] of Object.entries(profile.dressing)) {
      const material = new THREE.MeshStandardMaterial({ name: `Coast showcase · ${slot}`, color: spec.tint, roughness: 1, metalness: 0 });
      env.prepareTestWorldPreviewMaterial(material); applyWorldProjection(material, byId.get(spec.id)!, tileOf(spec.id), 'triplanar'); this.owned.push(material); slotMaterial.set(slot, material);
    }
    const kinds = new Map<string, THREE.Group>();
    const sourceMaterials = new Set<THREE.Material>();
    const sourceGeometries = new Set<THREE.BufferGeometry>();
    scenes.forEach((scene, index) => {
      scene.updateMatrixWorld(true);
      scene.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return;
        const [kind, slot] = o.name.split('__');
        for (const material of Array.isArray(o.material) ? o.material : [o.material]) sourceMaterials.add(material);
        if (!kind || !slot) { sourceGeometries.add(o.geometry); return; }
        const base = (index === 0 ? '' : packs[index - 1]!.id + ':') + kind.replace(/_saddles$/, '');
        let group = kinds.get(base);
        if (!group) { group = new THREE.Group(); group.name = base; kinds.set(base, group); }
        // Bake authored node transforms for imported packs into an owned geometry.
        const geometry = index === 0 ? o.geometry : o.geometry.clone().applyMatrix4(o.matrixWorld);
        const mesh = new THREE.Mesh(geometry, slotMaterial.get(slot) ?? slotMaterial.get('metal')!);
        mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
        sourceGeometries.add(geometry);
        if (index !== 0) sourceGeometries.add(o.geometry);
        for (const material of Array.isArray(o.material) ? o.material : [o.material]) sourceMaterials.add(material);
      });
    });
    disposeOwnedThreeResources({ materials: [...sourceMaterials] }); this.ownedGeometry.push(...sourceGeometries);
    let triangles = 0, props = 0;
    const colliders: CollisionBox[] = [];
    const terrain = { seed: env.seed, colliders: env.colliders, heightAt: (x: number, z: number) => env.heightAt(x, z), biomeAt: (x: number, z: number) => env.biomeAt(x, z) };
    const sites = planCoastalComposition(terrain, survival.pois, survival.trails, survival.collisionBoxes());
    const nature = unified
      ? new (await import('./unifiedEnvironmentAssets')).UnifiedEnvironmentAssets(env, renderer)
      : new CoastalCompositionAssets();
    try { await nature.load(); } catch (error) { nature.dispose(); throw error; }
    if (token !== this.token) { nature.dispose(); return { industrialProps: 0, duneGrassInstances: 0, triangles: 0 }; }
    this.nature = nature; this.sites = sites;
    if ('addLandscape' in nature) this.unified = nature as import('./unifiedEnvironmentAssets').UnifiedEnvironmentAssets;
    const rockMaterials = (['seaside-rock', 'rock-face'] as const).map(id => {
      const material = new THREE.MeshStandardMaterial({ name: 'Coastal formation · ' + id, color: 0xffffff, roughness: 1 });
      env.prepareTestWorldPreviewMaterial(material);
      applyWorldProjection(material, byId.get(id)!, tileOf(id), 'triplanar');
      this.owned.push(material);
      return material;
    });
    const naturalMaterials = { rock: rockMaterials[1]!, boulder: rockMaterials[0]!, driftwood: swaps.get(slots.wood) ?? slots.wood };
    const placements = new Map<string, THREE.Matrix4[]>();
    for (const [siteIndex, site] of sites.entries()) {
      const natural = nature.addSite(site, root, naturalMaterials);
      colliders.push(...natural.boxes); triangles += natural.triangles;
      if (site.access.length > 1) {
        const geometry = coastalAccessGeometry(site.access, terrain);
        const source = swaps.get(slots.road) ?? slots.road, roadMaterial = source.clone();
        roadMaterial.onBeforeCompile = source.onBeforeCompile;
        roadMaterial.customProgramCacheKey = () => source.customProgramCacheKey() + ':coastal-connector';
        roadMaterial.polygonOffset = true; roadMaterial.polygonOffsetFactor = -1; roadMaterial.polygonOffsetUnits = -2;
        this.owned.push(roadMaterial);
        const road = new THREE.Mesh(geometry, roadMaterial);
        road.name = 'Coastal access · ' + site.kind; road.receiveShadow = true;
        this.ownedGeometry.push(geometry); root.add(road);
      }
      for (const p of site.placements) {
        const source = kinds.get(p.kind);
        if (!source) continue;
        const position = new THREE.Vector3(p.x, p.y, p.z);
        const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw);
        const matrix = new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(p.scale, p.scale, p.scale));
        const key = siteIndex + ':' + p.kind, transforms = placements.get(key) ?? [];
        transforms.push(matrix); placements.set(key, transforms); props++;
        if (p.kind === 'container' || p.kind === 'fueltank' || p.kind === 'barriers') {
          const bounds = new THREE.Box3().setFromObject(source).applyMatrix4(new THREE.Matrix4().makeScale(p.scale, p.scale, p.scale));
          if (!bounds.isEmpty()) colliders.push(coastCollider(bounds, position, p.yaw));
        }
      }
    }
    for (const pack of packs) for (const asset of pack.assets) {
      const kind = pack.id + ':' + asset.group;
      const source = kinds.get(kind);
      if (!source) continue;
      for (const p of asset.placements) {
        const y = env.heightAt(p.x, p.z);
        const position = new THREE.Vector3(p.x, y - .04, p.z);
        const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw);
        const key = 'pack:' + kind, transforms = placements.get(key) ?? [];
        transforms.push(new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(1, 1, 1)));
        placements.set(key, transforms); props++;
        if (asset.collision === 'bounds') {
          const bounds = new THREE.Box3().setFromObject(source);
          if (!bounds.isEmpty()) colliders.push(coastCollider(bounds, position, p.yaw));
        }
      }
    }
    for (const [kind, transforms] of placements) {
      const assetKind = kind.slice(kind.indexOf(':') + 1);
      if (!kinds.has(assetKind)) continue;
      kinds.get(assetKind)!.traverse(part => {
        if (!(part instanceof THREE.Mesh)) return;
        const batch = new THREE.InstancedMesh(part.geometry, part.material, transforms.length);
        transforms.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
        batch.instanceMatrix.needsUpdate = true; batch.castShadow = batch.receiveShadow = true;
        batch.name = 'Coast showcase · ' + kind; batch.computeBoundingSphere();
        root.add(batch); this.instances.push(batch);
        triangles += ((part.geometry.index?.count ?? part.geometry.getAttribute('position').count) / 3) * transforms.length;
      });
    }
    if (this.unified) {
      const pier = sites.find(site => site.kind === 'industrial-pier');
      const plan = pier && planCoastalDock(pier, terrain, [...env.colliders, ...survival.collisionBoxes(), ...colliders]);
      if (plan) {
        const dock = buildCoastalDock(plan, terrain, root, swaps.get(slots.wood) ?? slots.wood);
        this.ownedGeometry.push(dock.geometry); this.instances.push(...dock.meshes); colliders.push(...dock.boxes);
      }
      colliders.push(...this.unified.addLandscape(root, survival, sites, colliders));
    }
    this.physics?.setStructure(COLLIDER_ID, colliders); this.collisionBoxes = colliders;

    // Instanced dune grass (original procedural clump: 14 bent blades, 2 tris each).
    const blades = 14, positions: number[] = [], colors: number[] = [], rand = mulberry(9127);
    for (let b = 0; b < blades; b++) {
      const a = rand() * Math.PI * 2, r = rand() * .22, h = .32 + rand() * .42, lean = .14 + rand() * .32, w = .016 + rand() * .012, bx = Math.cos(a) * r, bz = Math.sin(a) * r, dx = Math.cos(a + .4) * lean, dz = Math.sin(a + .4) * lean, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      positions.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + dx * .45, h * .55, bz + dz * .45, bx - px, 0, bz - pz, bx + dx * .45, h * .55, bz + dz * .45, bx + dx, h, bz + dz);
      const shade = .85 + rand() * .3, base = [.17 * shade, .21 * shade, .11 * shade], tip = [.50 * shade, .52 * shade, .32 * shade]; for (const t of [0, 0, .55, 0, .55, 1]) colors.push(base[0]! + (tip[0]! - base[0]!) * t, base[1]! + (tip[1]! - base[1]!) * t, base[2]! + (tip[2]! - base[2]!) * t);
    }
    const grass = new THREE.BufferGeometry(); grass.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); grass.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); grass.computeVertexNormals();
    // Blades are lit as upright cards so both faces read the same.
    const normals = grass.getAttribute('normal') as THREE.BufferAttribute; for (let i = 0; i < normals.count; i++) normals.setXYZ(i, normals.getX(i) * .35, .94, normals.getZ(i) * .35);
    this.ownedGeometry.push(grass);
    const grassMaterial = new THREE.MeshStandardMaterial({ name: 'Coast showcase · dune grass', vertexColors: true, side: THREE.DoubleSide, roughness: .92, metalness: 0 });
    const wind = env.windUniformsForShowcase(); addInstanceWindResponse(grassMaterial, wind.time, wind.strength, 1.1, .26); env.prepareTestWorldPreviewMaterial(grassMaterial); this.owned.push(grassMaterial);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    let grassCount = 0;
    for (const anchor of unified ? [] : sites) {
      const matrices: THREE.Matrix4[] = [];
      for (let i = 0; i < 2400 && matrices.length < 420; i++) {
        const a = rand() * Math.PI * 2, r = 5 + Math.sqrt(rand()) * 40, x = anchor.x + Math.cos(a) * r, z = anchor.z + Math.sin(a) * r, y = env.heightAt(x, z);
        if (y < 1.25 || y > 9 || env.biomeAt(x, z) !== 'COAST') continue;
        if (sites.some(site => site.placements.some(p => Math.hypot(p.x - x, p.z - z) < p.radius + 1))) continue;
        if (sites.some(site => site.access.some(p => Math.hypot(p.x - x, p.z - z) < 2.5))) continue;
        const patch = Math.sin(x * .071 + Math.sin(z * .043) * 2.1) * Math.cos(z * .058 - Math.sin(x * .037) * 1.7);
        if (patch < .05 - Math.min(1, (y - 1.25) / 4) * .35 || rand() > .85) continue;
        const k = .7 + rand() * .75; pos.set(x, y - .03, z); q.setFromEuler(e.set((rand() - .5) * .14, rand() * Math.PI * 2, (rand() - .5) * .14)); sc.set(k, k * (.8 + rand() * .45), k);
        matrices.push(new THREE.Matrix4().compose(pos, q, sc));
      }
      if (!matrices.length) continue;
      const dune = new THREE.InstancedMesh(grass, grassMaterial, matrices.length);
      matrices.forEach((m, i) => dune.setMatrixAt(i, m)); dune.instanceMatrix.needsUpdate = true;
      dune.receiveShadow = true; dune.name = 'Coast grass · ' + anchor.kind;
      dune.computeBoundingSphere(); root.add(dune); this.instances.push(dune);
      grassCount += matrices.length;
    }
    triangles += blades * 2 * grassCount;
    env.root.add(root); this.dressingRoot = root;
    return { industrialProps: props, duneGrassInstances: grassCount, triangles: Math.round(triangles) };
  }

  update(camera: THREE.Vector3): void { this.unified?.update(camera); }
  get unifiedDiagnostics() { return this.unified?.diagnostics ?? null; }

  release(env?: CoastShowcaseTargets, survival?: CoastShowcaseSurfaceTarget, temporaryWorldPreview = false): void {
    this.token++;
    if (this.applied && env) {
      env.setTestWorldMaterialCandidates(new Map(), COAST_SHOWCASE_PROFILE.terrain);
      env.setCoastalTerrainPreview(false);
      const a = env.atmosphere; a.setDevelopmentWaterFoam(null, null, null, null); a.setWaterPreview('original'); a.setAtmospherePreview('original'); a.setLightingPreview('original'); a.setHorizonShowcase(false); a.setTemporaryWorldPreviewAllowed(temporaryWorldPreview);
    }
    if (this.applied) survival?.setShowcaseMaterials(null);
    this.applied = false;
    this.physics?.removeStructure(COLLIDER_ID); this.physics = undefined; this.collisionBoxes = [];
    this.nature?.dispose(); this.nature = undefined; this.unified = undefined; this.sites = [];
    this.instances.forEach(mesh => mesh.dispose()); this.instances = [];
    if (this.dressingRoot) { this.dressingRoot.removeFromParent(); this.dressingRoot = undefined; }
    this.ownedGeometry.forEach(g => g.dispose()); this.ownedGeometry = [];
    this.owned.forEach(m => m.dispose()); this.owned = [];
    this.sets.forEach(s => s.dispose()); this.sets = [];
    this.foam.forEach(s => s.dispose()); this.foam = [];
    this.state = { active: false, materials: [], rockMeshes: 0, trunkInstances: 0, terrainLayers: [], surfaceMeshes: 0, dressing: { industrialProps: 0, duneGrassInstances: 0, triangles: 0 }, memoryEstimateBytes: 0 };
  }
}

function mulberry(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
