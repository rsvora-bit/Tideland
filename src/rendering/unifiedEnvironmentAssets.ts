import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CollisionBox } from '../physics/PhysicsWorld';
import { coastalClearOfBox, type CoastalSite, type CoastalProp } from '../world/coastalComposition';
import { randomSource } from '../world/noise';
import { addInstanceWindResponse } from './materials';
import { envArtAsset, rockMaterial, wetResponse, packedBarkResponse, foliageResponseV2 } from './envArt/environmentArtShowcase';
import type { CoastShowcaseTargets, CoastShowcaseSurfaceTarget } from './coastShowcase';
import { disposeObject3DResources } from './resourceOwnership';
import { ENVIRONMENT_ASSET_PROFILE as profile } from './environmentAssetProfile';
import { DevelopmentKtx2Loader } from './developmentKtx2Loader';

type Slot = 'bark' | 'foliage' | 'rock';
type Part = { geometry: THREE.BufferGeometry; slot: Slot };
type Library = Map<string, Part[][]>;
type Batch = { name: string; matrices: THREE.Matrix4[]; meshes: THREE.InstancedMesh[][]; bounds: THREE.Sphere };
type Host = CoastShowcaseTargets & {
  coverArea(id: string, p: { x: number; z: number }, width: number, depth: number, rotation?: number): void;
  uncoverArea(id: string): void;
};
const coastalNames: Partial<Record<CoastalProp, string>> = {
  rock: 'boulder_b', boulder: 'boulder_a', tree: 'pine', driftwood: 'log',
};
const SMALL_CULL: Record<string, number> = { pebbles: 70, twigs: 55, fern: 70, bilberry: 60, seagrass: 80, marram: 120 };

/** One owner for Claude's authored meshes, maps and spatial batches in the QA showcase. */
export class UnifiedEnvironmentAssets {
  private readonly library: Library = new Map();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly batches: Batch[] = [];
  private readonly coverage: string[] = [];
  private readonly landmarks: { id: string; x: number; z: number; yaw?: number }[] = [];
  private slots?: Record<Slot, THREE.Material>;
  private lastUpdate = -Infinity;
  private serial = 0;
  private textureBytes = 0;
  private textureFallbacks = 0;
  private readonly host: Host;

  constructor(host: CoastShowcaseTargets, private readonly renderer?: THREE.WebGLRenderer) { this.host = host as Host; }

  async load(): Promise<void> {
    const loader = new THREE.TextureLoader(), gltf = new GLTFLoader();
    if (profile.encoding === 'ktx2' && !this.renderer) throw new Error('KTX2 requires a WebGL renderer');
    const compressed = profile.encoding === 'ktx2' ? new DevelopmentKtx2Loader(this.renderer!) : undefined;
    const loadTexture = async (path: string, srgb: boolean, atlas = false) => {
      const url = envArtAsset(path);
      const request = compressed ? compressed.load(url).catch(async () => {
        // Keep the matching authored WebP as a recoverable QA fallback.
        this.textureFallbacks++;
        return loader.loadAsync(envArtAsset(path.replace(/\.ktx2$/i, '.webp')));
      }) : loader.loadAsync(url);
      const t = await request.catch(() => { throw new Error('Unable to load environment texture ' + url); });
      this.textures.push(t);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = atlas ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      t.flipY = false; t.anisotropy = 4;
      return t;
    };
    const families = [profile.textures.rock, profile.textures.moss, profile.textures.bark];
    if (!profile.packedNormalRoughness && families.some(family => !family.roughness)) throw new Error('Separate roughness map required');
    const jobs = families.flatMap(family => [loadTexture(family.albedo, true), loadTexture(family.normal, false),
      ...(!profile.packedNormalRoughness ? [loadTexture(family.roughness!, false)] : [])]);
    jobs.push(loadTexture(profile.textures.foliage, true, true));
    const results = await Promise.allSettled(jobs).finally(() => compressed?.dispose());
    const failed = results.find(r => r.status === 'rejected') as PromiseRejectedResult | undefined;
    if (failed) throw failed.reason;
    const maps = results.map(r => (r as PromiseFulfilledResult<THREE.Texture>).value);
    const stride = profile.packedNormalRoughness ? 2 : 3;
    const pbr = (i: number) => ({ albedo: maps[i * stride]!, normal: maps[i * stride + 1]!, roughness: maps[i * stride + (profile.packedNormalRoughness ? 1 : 2)]!, packed: profile.packedNormalRoughness });
    const foliageMap = maps[maps.length - 1]!;
    const wind = this.host.windUniformsForShowcase();
    // The existing environment-art shader is the sole rock surface implementation.
    const ground = this.host.root.getObjectByName('Island ground') as THREE.Mesh | undefined;
    const wet = (ground?.material as THREE.Material | undefined)?.userData.surfaceWetness as { value: number } | undefined;
    const wetness = wet ?? { value: 0 };
    const rock = rockMaterial(pbr(0), pbr(1), 3, wetness);
    // The scene estimator can now see maps sampled only by onBeforeCompile.
    rock.userData.sceneTextureDependencies = maps.slice(0, 4);
    const bark = new THREE.MeshStandardMaterial({ name: 'Unified bark', map: pbr(2).albedo, normalMap: pbr(2).normal, roughnessMap: pbr(2).roughness, vertexColors: true, roughness: 1 });
    if (profile.packedNormalRoughness) packedBarkResponse(bark);
    wetResponse(bark, wetness, .3, .4);
    const foliage = new THREE.MeshStandardMaterial({ name: 'Unified foliage', map: foliageMap, alphaTest: .45, side: THREE.DoubleSide, vertexColors: true, roughness: .82 });
    addInstanceWindResponse(foliage, wind.time, wind.strength, .09, .32);
    wetResponse(foliage, wetness, .18, .45);
    foliageResponseV2(foliage, foliageMap);
    this.slots = { rock, bark, foliage }; this.materials.push(rock, bark, foliage);
    this.textureBytes = maps.reduce((sum, t) => sum + (t instanceof THREE.CompressedTexture
      ? t.mipmaps.reduce((n, m) => n + m.data.byteLength, 0)
      : (t.image as { width: number }).width * (t.image as { height: number }).height * 4 * 4 / 3), 0);
    const models = await Promise.allSettled([profile.models.vegetation, profile.models.rocks].map(path => gltf.loadAsync(envArtAsset(path))));
    const scenes = models.flatMap(r => r.status === 'fulfilled' ? [r.value.scene] : []);
    const error = models.find(r => r.status === 'rejected') as PromiseRejectedResult | undefined;
    if (error) { disposeObject3DResources(scenes); throw error.reason; }
    // Copy transforms once, then release the imported GLTF resources. Batches share the copies.
    for (const scene of scenes) {
      scene.updateMatrixWorld(true);
      scene.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return;
        const [name, lod, slot] = o.name.split('__');
        if (!name || !lod || !['bark', 'foliage', 'rock'].includes(slot ?? '')) return;
        const levels = this.library.get(name) ?? [[], [], []], level = Number(lod.slice(3));
        if (!levels[level]) throw new Error('Invalid authored LOD ' + o.name);
        const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld);
        geometry.computeBoundingBox(); this.geometries.push(geometry);
        levels[level]!.push({ geometry, slot: slot as Slot }); this.library.set(name, levels);
      });
    }
    disposeObject3DResources(scenes);
  }

  private place(name: string, x: number, z: number, y: number, yaw: number, scale: number, zone: string): void {
    const key = zone + ':' + name;
    let batch = this.batches.find(b => b.name === key);
    if (!batch) { batch = { name: key, matrices: [], meshes: [], bounds: new THREE.Sphere() }; this.batches.push(batch); }
    batch.matrices.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(scale, scale, scale)));
  }

  private collider(name: string, x: number, z: number, y: number, yaw: number, scale: number): CollisionBox | undefined {
    if (['log', 'twigs', 'fern', 'bush', 'marram', 'seagrass', 'pebbles'].includes(name)) return;
    if (['pine', 'fir', 'spruce', 'oak', 'birch', 'juniper'].includes(name)) {
      return { position: { x, y: y + 2.2 * scale, z }, halfExtents: { x: .38 * scale, y: 1.8 * scale, z: .38 * scale }, shape: 'capsule' };
    }
    const bounds = new THREE.Box3();
    for (const part of this.library.get(name)?.[0] ?? []) if (part.geometry.boundingBox) bounds.union(part.geometry.boundingBox);
    if (bounds.isEmpty()) return;
    bounds.min.multiplyScalar(scale); bounds.max.multiplyScalar(scale);
    const center = bounds.getCenter(new THREE.Vector3()).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(x, y, z));
    const half = bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
    return { position: { x: center.x, y: center.y, z: center.z }, halfExtents: { x: half.x, y: half.y, z: half.z }, rotation: yaw };
  }

  private cover(x: number, z: number, radius: number, yaw = 0): void {
    const id = 'unified-env:' + this.serial++;
    this.host.coverArea(id, { x, z }, radius * 2, radius * 2, yaw); this.coverage.push(id);
  }

  addSite(site: CoastalSite, root: THREE.Group, _overrides?: unknown): { boxes: CollisionBox[]; triangles: number } {
    this.landmarks.push({ id: site.kind, x: site.x, z: site.z, yaw: site.yaw });
    const boxes: CollisionBox[] = [];
    for (const p of site.placements) {
      const name = coastalNames[p.kind]; if (!name || !this.library.has(name)) continue;
      this.place(name, p.x, p.z, p.y, p.yaw, p.scale, site.kind);
      const box = this.collider(name, p.x, p.z, p.y, p.yaw, p.scale); if (box) boxes.push(box);
      this.cover(p.x, p.z, Math.min(p.radius, 4), p.yaw);
    }
    // The curated industrial corridors have no original grass through their surfaces.
    this.cover(site.x, site.z, 7, site.yaw);
    this.buildPending(root);
    return { boxes, triangles: 0 };
  }

  /** Add forest and slope compositions in gaps, preserving harvestable world nodes. */
  addLandscape(root: THREE.Group, survival: CoastShowcaseSurfaceTarget, sites: readonly CoastalSite[], extra: readonly CollisionBox[]): CollisionBox[] {
    const h = this.host, random = randomSource(h.seed ^ 0x7f54a1), boxes: CollisionBox[] = [];
    const obstacles = [...h.colliders, ...survival.collisionBoxes(), ...extra];
    type Segment = { a: { x: number; z: number }; b: { x: number; z: number } };
    const trails = new Map<string, Segment[]>(), cell = 32;
    for (const trail of survival.trails) for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1]!, b = trail[i]!;
      for (let x = Math.floor((Math.min(a.x, b.x) - 8) / cell); x <= Math.floor((Math.max(a.x, b.x) + 8) / cell); x++)
        for (let z = Math.floor((Math.min(a.z, b.z) - 8) / cell); z <= Math.floor((Math.max(a.z, b.z) + 8) / cell); z++) {
          const key = x + ':' + z, list = trails.get(key) ?? []; list.push({ a, b }); trails.set(key, list);
        }
    }
    const clearOfTrail = (x: number, z: number, radius: number) => {
      for (const { a, b } of trails.get(Math.floor(x / cell) + ':' + Math.floor(z / cell)) ?? []) {
        const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - a.x - t * dx, z - a.z - t * dz) < radius + 2.5) return false;
      }
      return true;
    };
    const clear = (x: number, z: number, r: number) => clearOfTrail(x, z, r)
      && !survival.pois.some(p => Math.hypot(p.position.x - x, p.position.z - z) < r + 8) && !obstacles.some(b =>
      Math.abs(b.position.x - x) < b.halfExtents.x + b.halfExtents.z + r &&
      Math.abs(b.position.z - z) < b.halfExtents.x + b.halfExtents.z + r &&
      !coastalClearOfBox({ x, z }, r, b));
    for (const zone of ['forest', 'slope'] as const) {
      let center: { x: number; z: number } | undefined;
      for (let i = 0; i < 1800; i++) {
        const anchor = sites[0] ?? h.root.position, a = random() * Math.PI * 2, d = 80 + random() * 650;
        const x = anchor.x + Math.cos(a) * d, z = anchor.z + Math.sin(a) * d;
        const biome = h.biomeAt(x, z), y = h.heightAt(x, z);
        const slope = Math.hypot(h.heightAt(x + 2, z) - h.heightAt(x - 2, z), h.heightAt(x, z + 2) - h.heightAt(x, z - 2)) / 4;
        if (y < 3 || (zone === 'forest' ? biome !== 'TEMPERATE FOREST' || slope > .18
          : !['ROCKY MOUNTAIN', 'TEMPERATE GRASSLAND'].includes(biome) || y < 10 || slope < .22 || slope > .5)) continue;
        if (sites.some(s => Math.hypot(s.x - x, s.z - z) < 70) || !clear(x, z, 2)) continue;
        center = { x, z }; break;
      }
      if (!center) continue;
      this.landmarks.push({ id: zone, ...center });
      for (let i = 0; i < (zone === 'forest' ? 100 : 55); i++) {
        const a = random() * Math.PI * 2, d = 3 + Math.sqrt(random()) * 27;
        const x = center.x + Math.cos(a) * d, z = center.z + Math.sin(a) * d, y = h.heightAt(x, z) - .08;
        const name = zone === 'forest' ? (i < 25 ? (random() < .6 ? 'spruce' : 'oak') : random() < .55 ? 'fern' : random() < .5 ? 'bilberry' : 'bush')
          : (i < 15 ? (random() < .24 ? 'strata' : random() < .5 ? 'boulder_a' : 'boulder_b') : 'juniper');
        const scale = .7 + random() * .5, radius = ['spruce', 'oak'].includes(name) ? 2 * scale : name === 'strata' ? 3 * scale : 1 * scale;
        if (!this.library.has(name) || !clear(x, z, radius)) continue;
        const yaw = random() * Math.PI * 2;
        const base = zone === 'slope' && i < 15
          ? Math.min(y, ...[0, 1, 2, 3].map(j => h.heightAt(x + Math.cos(j * Math.PI / 2) * radius * .7, z + Math.sin(j * Math.PI / 2) * radius * .7))) - .12
          : y;
        this.place(name, x, z, base, yaw, scale, zone);
        const box = this.collider(name, x, z, base, yaw, scale);
        if (box) { boxes.push(box); obstacles.push(box); }
        this.cover(x, z, Math.min(radius, 3));
      }
    }
    this.buildPending(root); return boxes;
  }

  private buildPending(root: THREE.Group): void {
    if (!this.slots) return;
    for (const batch of this.batches) {
      if (batch.meshes.length) continue;
      const name = batch.name.slice(batch.name.indexOf(':') + 1), levels = this.library.get(name);
      if (!levels?.length) continue;
      const points = batch.matrices.map(m => new THREE.Vector3().setFromMatrixPosition(m));
      batch.bounds.setFromPoints(points); batch.bounds.radius += 18;
      batch.meshes = levels.map(parts => parts.map(part => {
        const mesh = new THREE.InstancedMesh(part.geometry, this.slots![part.slot], batch.matrices.length);
        mesh.name = 'Unified ' + batch.name; mesh.count = 0; mesh.boundingSphere = batch.bounds.clone();
        mesh.castShadow = part.slot !== 'foliage'; mesh.receiveShadow = true; root.add(mesh); return mesh;
      }));
    }
  }

  update(camera: THREE.Vector3): void {
    const now = performance.now(); if (now - this.lastUpdate < 250) return; this.lastUpdate = now;
    for (const batch of this.batches) {
      const counts = [0, 0, 0];
      for (const matrix of batch.matrices) {
        const e = matrix.elements, d = Math.hypot(e[12]! - camera.x, e[13]! - camera.y, e[14]! - camera.z);
        const name = batch.name.slice(batch.name.indexOf(':') + 1);
        if (d > (SMALL_CULL[name] ?? 480)) continue;
        const lod = d < 26 ? 0 : d < 100 ? 1 : 2, index = counts[lod]!++;
        for (const mesh of batch.meshes[lod] ?? []) mesh.setMatrixAt(index, matrix);
      }
      batch.meshes.forEach((parts, lod) => parts.forEach(mesh => { mesh.count = counts[lod]!; mesh.instanceMatrix.needsUpdate = true; }));
    }
  }

  get diagnostics() { return { profile: profile.id, textureFallbacks: this.textureFallbacks, compressedTextures: this.textures.filter(t => t instanceof THREE.CompressedTexture).length, textureCount: this.textures.length, textureBytesEstimate: Math.round(this.textureBytes), batches: this.batches.length, placements: this.batches.reduce((n, b) => n + b.matrices.length, 0), landmarks: structuredClone(this.landmarks) }; }

  dispose(): void {
    for (const id of this.coverage) this.host.uncoverArea(id);
    for (const batch of this.batches) for (const parts of batch.meshes) for (const mesh of parts) mesh.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.coverage.length = this.batches.length = this.geometries.length = this.materials.length = this.textures.length = 0;
    this.library.clear(); this.landmarks.length = 0; this.slots = undefined;
  }
}
