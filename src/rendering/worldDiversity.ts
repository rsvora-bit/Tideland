import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ClimateSample } from '../terrain/island';
import type { Vec3 } from '../core/types';
import { isInsideDevelopmentFernShowcase } from '../world/developmentIsland';
import { surfaceClimate } from '../world/climate';
import { randomSource } from '../world/noise';
import {
  buildVegetationCellIndex,
  cameraNeedsVegetationRecull,
  cellIntersectsHorizontalRadius,
  queryVegetationCells,
  vegetationCellIntersectsFrustum,
  type VegetationCell,
} from './vegetationSpatial';

const DIVERSITY_CELL_SIZE = 64;

export type DiversityFloraId = 'celandine_01' | 'shrub_01' | 'shrub_02' | 'searsia_lucida' | 'grass_medium_01';
export type DiversityLandmarkId = 'coastal_boulder_a' | 'driftwood_a' | 'alpine_rock' | 'cliff_slab_a';
export type DiversityBiomeKind = 'forest' | 'meadow' | 'coast' | 'alpine';

export interface DiversityPlacement {
  x: number;
  y: number;
  z: number;
  rotation: number;
  scale: number;
  biome: DiversityBiomeKind;
}

export interface DiversityScatterPlan {
  flora: Record<DiversityFloraId, DiversityPlacement[]>;
  landmarks: Record<DiversityLandmarkId, DiversityPlacement[]>;
}

export interface DiversityTerrainQuery {
  seed: number;
  terrainSize: number;
  developmentIsland: boolean;
  spawn: Vec3;
  heightAt: (x: number, z: number) => number;
  slopeAt: (x: number, z: number) => number;
  noiseAt: (x: number, z: number) => number;
  climateAtSample: (x: number, z: number, height: number) => ClimateSample;
  roadClear: (x: number, z: number, margin: number) => boolean;
  poiPositions: readonly Vec3[];
}

export interface WorldDiversityStats {
  available: boolean;
  mode: 'original' | 'candidate';
  batches: number;
  materialBatches: number;
  understoryInstances: number;
  landmarkInstances: number;
  understorySubInstances: number;
  landmarkSubInstances: number;
  biomesCovered: DiversityBiomeKind[];
  triangles: number;
  drawCalls: number;
}

function clearOfPois(x: number, z: number, pois: readonly Vec3[], radius: number): boolean {
  for (const poi of pois) {
    if (Math.hypot(x - poi.x, z - poi.z) < radius) return false;
  }
  return true;
}

/** Generate deterministic, terrain-grounded visual diversity placements without
 * modifying resource nodes, colliders, seeds, or world save identities. */
export function buildDiversityScatterPlan(query: DiversityTerrainQuery): DiversityScatterPlan {
  const rand = randomSource(query.seed + 51827);
  const span = query.terrainSize * (query.developmentIsland ? 0.84 : 0.9);
  const flora: Record<DiversityFloraId, DiversityPlacement[]> = {
    celandine_01: [],
    shrub_01: [],
    shrub_02: [],
    searsia_lucida: [],
    grass_medium_01: [],
  };
  const landmarks: Record<DiversityLandmarkId, DiversityPlacement[]> = {
    coastal_boulder_a: [],
    driftwood_a: [],
    alpine_rock: [],
    cliff_slab_a: [],
  };

  const floraBudgets: Record<DiversityFloraId, number> = query.developmentIsland
    ? { celandine_01: 42, shrub_01: 28, shrub_02: 24, searsia_lucida: 22, grass_medium_01: 56 }
    : { celandine_01: 260, shrub_01: 180, shrub_02: 160, searsia_lucida: 140, grass_medium_01: 380 };

  const triesTotal = query.developmentIsland ? 1400 : 6000;
  for (let i = 0; i < triesTotal; i++) {
    const x = (rand() - 0.5) * span;
    const z = (rand() - 0.5) * span;
    if (Math.hypot(x - query.spawn.x, z - query.spawn.z) < 16) continue;
    if (query.developmentIsland && isInsideDevelopmentFernShowcase(x, z, 2.5)) continue;
    if (!query.roadClear(x, z, 4.5) || !clearOfPois(x, z, query.poiPositions, 13)) continue;

    const h = query.heightAt(x, z);
    const slope = query.slopeAt(x, z);
    if (h < 1.2 || h > 44 || slope > 0.58) continue;

    const climate = surfaceClimate(
      query.climateAtSample(x, z, h),
      h,
      slope,
      query.noiseAt(x * 0.0071 + 72, z * 0.0071 - 31),
    );

    if (
      flora.celandine_01.length < floraBudgets.celandine_01 &&
      h >= 3.2 &&
      h <= 26 &&
      slope <= 0.42 &&
      climate.forest > 0.42 &&
      climate.arid < 0.58 &&
      climate.snow < 0.35
    ) {
      flora.celandine_01.push({ x, y: h, z, rotation: rand() * Math.PI * 2, scale: 0.72 + rand() * 0.45, biome: 'forest' });
    } else if (
      flora.shrub_01.length < floraBudgets.shrub_01 &&
      h >= 3.5 &&
      h <= 29 &&
      slope <= 0.48 &&
      climate.forest > 0.5 &&
      climate.snow < 0.4
    ) {
      flora.shrub_01.push({ x, y: h, z, rotation: rand() * Math.PI * 2, scale: 0.6 + rand() * 0.35, biome: 'forest' });
    } else if (
      flora.shrub_02.length < floraBudgets.shrub_02 &&
      h >= 3.5 &&
      h <= 30 &&
      slope <= 0.48 &&
      climate.forest > 0.44 &&
      climate.marsh < 0.45
    ) {
      flora.shrub_02.push({ x, y: h, z, rotation: rand() * Math.PI * 2, scale: 0.58 + rand() * 0.36, biome: 'forest' });
    } else if (
      flora.searsia_lucida.length < floraBudgets.searsia_lucida &&
      h >= 2.2 &&
      h <= 18 &&
      slope <= 0.5 &&
      (climate.arid > 0.28 || h < 5.2)
    ) {
      flora.searsia_lucida.push({ x, y: h, z, rotation: rand() * Math.PI * 2, scale: 0.52 + rand() * 0.35, biome: 'coast' });
    } else if (
      flora.grass_medium_01.length < floraBudgets.grass_medium_01 &&
      h >= 2.0 &&
      h <= 32 &&
      slope <= 0.45 &&
      climate.snow < 0.45
    ) {
      flora.grass_medium_01.push({ x, y: h, z, rotation: rand() * Math.PI * 2, scale: 0.28 + rand() * 0.16, biome: 'meadow' });
    }
  }

  const landmarkBudgets: Record<DiversityLandmarkId, number> = query.developmentIsland
    ? { coastal_boulder_a: 10, driftwood_a: 8, alpine_rock: 8, cliff_slab_a: 6 }
    : { coastal_boulder_a: 34, driftwood_a: 26, alpine_rock: 32, cliff_slab_a: 22 };

  for (let i = 0; i < (query.developmentIsland ? 1200 : 4800); i++) {
    const x = (rand() - 0.5) * span;
    const z = (rand() - 0.5) * span;
    if (Math.hypot(x - query.spawn.x, z - query.spawn.z) < 22) continue;
    if (query.developmentIsland && isInsideDevelopmentFernShowcase(x, z, 3)) continue;
    if (!query.roadClear(x, z, 6) || !clearOfPois(x, z, query.poiPositions, 16)) continue;

    const h = query.heightAt(x, z);
    const slope = query.slopeAt(x, z);
    if (h >= 0.4 && h <= 3.1 && slope <= 0.34) {
      if (landmarks.coastal_boulder_a.length < landmarkBudgets.coastal_boulder_a && rand() < 0.5) {
        landmarks.coastal_boulder_a.push({ x, y: h - 0.12, z, rotation: rand() * Math.PI * 2, scale: 0.75 + rand() * 0.65, biome: 'coast' });
      } else if (landmarks.driftwood_a.length < landmarkBudgets.driftwood_a) {
        landmarks.driftwood_a.push({ x, y: h + 0.04, z, rotation: rand() * Math.PI * 2, scale: 0.72 + rand() * 0.55, biome: 'coast' });
      }
    } else if (h >= 15 && h <= 46 && slope >= 0.16 && slope <= 0.62) {
      if (landmarks.alpine_rock.length < landmarkBudgets.alpine_rock && rand() < 0.6) {
        landmarks.alpine_rock.push({ x, y: h - 0.16, z, rotation: rand() * Math.PI * 2, scale: 0.85 + rand() * 0.75, biome: 'alpine' });
      } else if (landmarks.cliff_slab_a.length < landmarkBudgets.cliff_slab_a) {
        landmarks.cliff_slab_a.push({ x, y: h - 0.2, z, rotation: rand() * Math.PI * 2, scale: 0.7 + rand() * 0.55, biome: 'alpine' });
      }
    }
  }

  return { flora, landmarks };
}

interface DiversityBatchRecord {
  assetId: string;
  mesh: THREE.InstancedMesh;
  kind: 'flora' | 'landmark';
  biome: DiversityBiomeKind;
  logicalCount: number;
  visibleCount: number;
  perInstanceTris: number;
  placements: readonly DiversityPlacement[];
  matrices: readonly THREE.Matrix4[];
  cells: Map<string, VegetationCell<number>>;
}

interface DiversityLogicalAsset {
  kind: 'flora' | 'landmark';
  biome: DiversityBiomeKind;
  placements: number;
}

function isSharedEnvironmentTexture(tex: THREE.Texture): boolean {
  return tex.userData?.tidelandSharedAlphaCoverage === true;
}

function collectMaterialTextures(mat: THREE.Material, out: Set<THREE.Texture>): void {
  const std = mat as THREE.MeshStandardMaterial;
  for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap'] as const) {
    const tex = std[key];
    if (tex instanceof THREE.Texture) out.add(tex);
  }
}

function disposeObject3DResources(
  root: THREE.Object3D,
  includeOrRetained: boolean | ReadonlySet<string> = true,
): void {
  const includeTextures = includeOrRetained !== false;
  const retainedUuids = includeOrRetained instanceof Set ? includeOrRetained : null;
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object.geometry instanceof THREE.BufferGeometry) geometries.add(object.geometry);
    for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!(mat instanceof THREE.Material)) continue;
      materials.add(mat);
      if (includeTextures) collectMaterialTextures(mat, textures);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) {
    if (isSharedEnvironmentTexture(texture)) continue;
    if (retainedUuids && retainedUuids.has(texture.uuid)) continue;
    texture.dispose();
  }
}

/** Select exactly one landmark LOD level; refuse ambiguous multi-LOD fallback. */
export function selectSingleLandmarkLod(asset: THREE.Object3D): THREE.Object3D {
  const lod1 = asset.getObjectByName('LOD1');
  if (lod1) return lod1;
  const lod0 = asset.getObjectByName('LOD0');
  if (lod0) return lod0;
  const namedLods: THREE.Object3D[] = [];
  asset.traverse(node => {
    if (node !== asset && /^LOD\d+$/i.test(node.name)) namedLods.push(node);
  });
  if (namedLods.length === 1) return namedLods[0]!;
  if (namedLods.length > 1) {
    const names = namedLods.map(node => node.name).join(', ');
    throw new Error(`Ambiguous landmark LOD hierarchy (${names}); refusing to render all LODs simultaneously.`);
  }
  return asset;
}

export { disposeObject3DResources };

function mergeCompatibleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!geometries.length) return null;
  if (geometries.length === 1) return geometries[0]!;
  const allIndexed = geometries.every(g => !!g.index);
  let normalized: THREE.BufferGeometry[] = geometries;
  let merged: THREE.BufferGeometry | null = null;
  try {
    normalized = allIndexed ? geometries : geometries.map(g => (g.index ? g.toNonIndexed() : g));
    const commonAttrs = Object.keys(normalized[0]!.attributes).filter(name =>
      normalized.every(g => !!g.attributes[name]),
    );
    for (const g of normalized) {
      for (const attr of Object.keys(g.attributes)) {
        if (!commonAttrs.includes(attr)) g.deleteAttribute(attr);
      }
    }
    merged = mergeGeometries(normalized, false);
    return merged;
  } finally {
    const disposable = new Set<THREE.BufferGeometry>([...geometries, ...normalized]);
    if (merged) disposable.delete(merged);
    for (const g of disposable) g.dispose();
  }
}

export class WorldDiversityLayer {
  readonly group = new THREE.Group();
  private mode: 'original' | 'candidate' = 'original';
  private disposed = false;
  private readonly batches: DiversityBatchRecord[] = [];
  private readonly logicalAssets = new Map<string, DiversityLogicalAsset>();
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly ownedTextures = new Set<THREE.Texture>();
  private readonly frustum = new THREE.Frustum();
  private readonly projMatrix = new THREE.Matrix4();
  private readonly boundingSphere = new THREE.Sphere();
  private readonly lastCullPos = new THREE.Vector3(Number.NaN, 0, 0);
  private readonly lastCullDir = new THREE.Vector3(0, 0, -1);
  private readonly cullDir = new THREE.Vector3();
  private lastCullFov = -1;
  private lastCullQuality: 'low' | 'medium' | 'high' | 'ultra' = 'high';
  private dirtyCull = true;

  constructor(private readonly plan: DiversityScatterPlan) {
    this.group.name = 'CP07 Reversible World Diversity Layer';
    this.group.visible = false;
  }

  invalidateCull(): void {
    this.dirtyCull = true;
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  ownedTextureUuids(): Set<string> {
    const uuids = new Set<string>();
    for (const tex of this.ownedTextures) uuids.add(tex.uuid);
    return uuids;
  }

  private addInstancedGroups(
    assetKey: string,
    name: string,
    kind: 'flora' | 'landmark',
    placements: readonly DiversityPlacement[],
    rootObject: THREE.Object3D,
    castShadow: boolean,
    prepareMaterial: (mat: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ): number {
    if (this.disposed || !placements.length) return 0;
    const existing = this.logicalAssets.get(assetKey);
    if (existing) return existing.placements;

    rootObject.updateMatrixWorld(true);
    const inverse = rootObject.matrixWorld.clone().invert();
    const groups = new Map<string, { source: THREE.MeshStandardMaterial; geometries: THREE.BufferGeometry[] }>();

    try {
      rootObject.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        const sourceMaterials = Array.isArray(node.material) ? node.material : [node.material];
        const firstStandard = sourceMaterials.find(
          (mat): mat is THREE.MeshStandardMaterial => mat instanceof THREE.MeshStandardMaterial,
        );
        if (!firstStandard) return;
        const geometry = node.geometry.clone();
        geometry.applyMatrix4(inverse.clone().multiply(node.matrixWorld));
        const key = firstStandard.uuid;
        const bucket = groups.get(key) ?? { source: firstStandard, geometries: [] };
        bucket.geometries.push(geometry);
        groups.set(key, bucket);
      });

      if (!groups.size) return 0;
      const dummy = new THREE.Object3D();
      const matrices = placements.map(p => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotation, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        return dummy.matrix.clone();
      });
      const cells = buildVegetationCellIndex(
        placements.map((p, idx) => ({ x: p.x, y: p.y, z: p.z, value: idx })),
        DIVERSITY_CELL_SIZE,
      );
      const pendingMeshes: DiversityBatchRecord[] = [];
      const pendingGeometries: THREE.BufferGeometry[] = [];
      const pendingMaterials: THREE.Material[] = [];

      try {
        for (const bucket of groups.values()) {
          const sourceGeometries = bucket.geometries;
          bucket.geometries = [];
          const merged = mergeCompatibleGeometries(sourceGeometries);
          if (!merged) continue;
          pendingGeometries.push(merged);
          merged.computeBoundingSphere();
          const clonedMaterial = bucket.source.clone();
          pendingMaterials.push(clonedMaterial);
          const material = prepareMaterial(clonedMaterial);
          if (material !== clonedMaterial) {
            pendingMaterials.pop();
            clonedMaterial.dispose();
            pendingMaterials.push(material);
          }
          const mesh = new THREE.InstancedMesh(merged, material, placements.length);
          mesh.name = name;
          mesh.castShadow = castShadow;
          mesh.receiveShadow = true;
          matrices.forEach((matrix, idx) => mesh.setMatrixAt(idx, matrix));
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
          const perInstanceTris = (merged.index?.count ?? merged.getAttribute('position')?.count ?? 0) / 3;
          pendingMeshes.push({
            assetId: assetKey,
            mesh,
            kind,
            biome: placements[0]!.biome,
            logicalCount: placements.length,
            visibleCount: placements.length,
            perInstanceTris,
            placements,
            matrices,
            cells,
          });
        }
      } catch (error) {
        const pendingTextures = new Set<THREE.Texture>();
        for (const material of pendingMaterials) collectMaterialTextures(material, pendingTextures);
        for (const meshRecord of pendingMeshes) meshRecord.mesh.dispose();
        for (const geometry of pendingGeometries) geometry.dispose();
        for (const material of pendingMaterials) material.dispose();
        for (const tex of pendingTextures) {
          if (!isSharedEnvironmentTexture(tex)) tex.dispose();
        }
        throw error;
      }

      if (!pendingMeshes.length) return 0;
      for (const geometry of pendingGeometries) this.ownedGeometries.add(geometry);
      for (const material of pendingMaterials) {
        this.ownedMaterials.add(material);
        const textures = new Set<THREE.Texture>();
        collectMaterialTextures(material, textures);
        for (const tex of textures) {
          if (!isSharedEnvironmentTexture(tex)) this.ownedTextures.add(tex);
        }
      }
      for (const record of pendingMeshes) {
        this.group.add(record.mesh);
        this.batches.push(record);
      }
      this.logicalAssets.set(assetKey, {
        kind,
        biome: placements[0]!.biome,
        placements: placements.length,
      });
      return placements.length;
    } finally {
      for (const bucket of groups.values()) {
        for (const leftover of bucket.geometries) leftover.dispose();
      }
    }
  }

  addFloraAsset(
    id: DiversityFloraId,
    asset: THREE.Object3D,
    prepareMaterial: (mat: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ): number {
    const lod = asset.getObjectByName('LOD3') ?? asset.getObjectByName('LOD2') ?? asset;
    return this.addInstancedGroups(`flora:${id}`, `CP07 Diversity Flora · ${id}`, 'flora', this.plan.flora[id], lod, false, prepareMaterial);
  }

  addLandmarkAsset(
    id: DiversityLandmarkId,
    asset: THREE.Object3D,
    prepareMaterial: (mat: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ): number {
    // Select exactly one intended LOD level so LOD0/LOD1/LOD2 do not stack or z-fight.
    const lod = selectSingleLandmarkLod(asset);
    return this.addInstancedGroups(`landmark:${id}`, `CP07 Diversity Landmark · ${id}`, 'landmark', this.plan.landmarks[id], lod, true, prepareMaterial);
  }

  setMode(mode: 'original' | 'candidate'): WorldDiversityStats {
    if (this.disposed) return this.stats();
    this.mode = mode;
    this.group.visible = mode === 'candidate';
    if (mode === 'candidate') this.dirtyCull = true;
    return this.stats();
  }

  update(
    cameraPosition: THREE.Vector3,
    cameraFov = 60,
    camera?: THREE.Camera,
    quality: 'low' | 'medium' | 'high' | 'ultra' = 'high',
  ): void {
    if (this.disposed || !this.group.visible || !this.batches.length) return;
    if (camera) {
      camera.updateMatrixWorld(true);
      camera.getWorldDirection(this.cullDir);
    } else {
      this.cullDir.set(0, 0, -1);
    }
    if (
      !this.dirtyCull &&
      this.lastCullQuality === quality &&
      !cameraNeedsVegetationRecull(
        cameraPosition,
        this.cullDir,
        cameraFov,
        this.lastCullPos,
        this.lastCullDir,
        this.lastCullFov,
        2.5,
        0.99,
      )
    ) {
      return;
    }
    this.dirtyCull = false;
    this.lastCullPos.copy(cameraPosition);
    this.lastCullDir.copy(this.cullDir);
    this.lastCullFov = cameraFov;
    this.lastCullQuality = quality;

    if (camera) {
      this.frustum.setFromProjectionMatrix(
        this.projMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
    }

    const floraDist = quality === 'low' ? 68 : quality === 'medium' ? 88 : quality === 'high' ? 112 : 140;
    const landmarkDist = quality === 'low' ? 110 : quality === 'medium' ? 140 : quality === 'high' ? 175 : 220;
    const nearKeepRadius = 24;
    const nearKeepSq = nearKeepRadius * nearKeepRadius;

    for (const batch of this.batches) {
      const maxDist = batch.kind === 'flora' ? floraDist : landmarkDist;
      const maxDistSq = maxDist * maxDist;
      const candidates = queryVegetationCells(
        batch.cells,
        cameraPosition.x,
        cameraPosition.z,
        maxDist,
        DIVERSITY_CELL_SIZE,
        camera
          ? cell =>
              cellIntersectsHorizontalRadius(cell, cameraPosition.x, cameraPosition.z, nearKeepRadius, DIVERSITY_CELL_SIZE) ||
              vegetationCellIntersectsFrustum(cell, this.frustum, DIVERSITY_CELL_SIZE, 10)
          : undefined,
      );
      candidates.sort((a, b) => a - b);

      let visibleCount = 0;
      for (const idx of candidates) {
        const p = batch.placements[idx]!;
        const dx = p.x - cameraPosition.x;
        const dz = p.z - cameraPosition.z;
        const distSq = dx * dx + dz * dz;
        if (distSq >= maxDistSq) continue;
        if (camera && distSq > nearKeepSq) {
          this.boundingSphere.center.set(p.x, p.y + 1.5 * p.scale, p.z);
          this.boundingSphere.radius = 4.5 * p.scale;
          if (!this.frustum.intersectsSphere(this.boundingSphere)) continue;
        }
        batch.mesh.setMatrixAt(visibleCount++, batch.matrices[idx]!);
      }

      batch.visibleCount = visibleCount;
      batch.mesh.count = visibleCount;
      batch.mesh.visible = visibleCount > 0;
      if (visibleCount > 0) batch.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  stats(): WorldDiversityStats {
    const biomes = new Set<DiversityBiomeKind>();
    let understoryInstances = 0;
    let landmarkInstances = 0;
    let understorySubInstances = 0;
    let landmarkSubInstances = 0;
    let triangles = 0;
    let drawCalls = 0;
    const visibleLogical = new Map<string, { kind: 'flora' | 'landmark'; count: number }>();

    for (const asset of this.logicalAssets.values()) biomes.add(asset.biome);

    for (const batch of this.batches) {
      if (this.mode === 'candidate') {
        const count = batch.visibleCount;
        if (batch.kind === 'flora') understorySubInstances += count;
        else landmarkSubInstances += count;
        triangles += Math.round(batch.perInstanceTris * count);
        if (count > 0 && batch.mesh.visible) drawCalls++;
        const prev = visibleLogical.get(batch.assetId);
        visibleLogical.set(batch.assetId, {
          kind: batch.kind,
          count: Math.max(prev?.count ?? 0, count),
        });
      }
    }
    for (const entry of visibleLogical.values()) {
      if (entry.kind === 'flora') understoryInstances += entry.count;
      else landmarkInstances += entry.count;
    }
    return {
      available: !this.disposed && this.batches.length > 0,
      mode: this.mode,
      batches: this.batches.length,
      materialBatches: this.batches.length,
      understoryInstances,
      landmarkInstances,
      understorySubInstances,
      landmarkSubInstances,
      biomesCovered: [...biomes].sort(),
      triangles,
      drawCalls,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.visible = false;
    this.group.removeFromParent();
    for (const batch of this.batches) batch.mesh.dispose();
    this.batches.length = 0;
    this.logicalAssets.clear();
    for (const g of this.ownedGeometries) g.dispose();
    this.ownedGeometries.clear();
    for (const m of this.ownedMaterials) m.dispose();
    this.ownedMaterials.clear();
    for (const t of this.ownedTextures) t.dispose();
    this.ownedTextures.clear();
  }
}
