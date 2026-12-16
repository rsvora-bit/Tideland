import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ClimateSample } from '../terrain/island';
import type { Vec3 } from '../core/types';
import { isInsideDevelopmentFernShowcase } from '../world/developmentIsland';
import { surfaceClimate } from '../world/climate';
import { randomSource } from '../world/noise';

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
  understoryInstances: number;
  landmarkInstances: number;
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
  mesh: THREE.InstancedMesh;
  kind: 'flora' | 'landmark';
  biome: DiversityBiomeKind;
  triangles: number;
}

function mergeCompatibleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!geometries.length) return null;
  if (geometries.length === 1) return geometries[0]!;
  const allIndexed = geometries.every(g => !!g.index);
  const normalized = allIndexed ? geometries : geometries.map(g => (g.index ? g.toNonIndexed() : g));
  const commonAttrs = Object.keys(normalized[0]!.attributes).filter(name =>
    normalized.every(g => !!g.attributes[name]),
  );
  for (const g of normalized) {
    for (const attr of Object.keys(g.attributes)) {
      if (!commonAttrs.includes(attr)) g.deleteAttribute(attr);
    }
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (allIndexed && normalized !== geometries) for (const g of geometries) g.dispose();
  return merged;
}

export class WorldDiversityLayer {
  readonly group = new THREE.Group();
  private mode: 'original' | 'candidate' = 'original';
  private readonly batches: DiversityBatchRecord[] = [];
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];

  constructor(private readonly plan: DiversityScatterPlan) {
    this.group.name = 'CP07 Reversible World Diversity Layer';
    this.group.visible = false;
  }

  private addInstancedGroups(
    name: string,
    kind: 'flora' | 'landmark',
    placements: readonly DiversityPlacement[],
    rootObject: THREE.Object3D,
    castShadow: boolean,
    prepareMaterial: (mat: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ): number {
    if (!placements.length) return 0;
    rootObject.updateMatrixWorld(true);
    const inverse = rootObject.matrixWorld.clone().invert();
    const groups = new Map<string, { source: THREE.MeshStandardMaterial; geometries: THREE.BufferGeometry[] }>();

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
    for (const bucket of groups.values()) {
      const merged = mergeCompatibleGeometries(bucket.geometries);
      if (!merged) continue;
      merged.computeBoundingSphere();
      const material = prepareMaterial(bucket.source.clone());
      this.ownedGeometries.push(merged);
      this.ownedMaterials.push(material);
      const mesh = new THREE.InstancedMesh(merged, material, placements.length);
      mesh.name = name;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      placements.forEach((p, idx) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotation, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
      const perInstanceTris = (merged.index?.count ?? merged.getAttribute('position')?.count ?? 0) / 3;
      this.batches.push({
        mesh,
        kind,
        biome: placements[0]!.biome,
        triangles: Math.round(perInstanceTris * placements.length),
      });
    }
    return placements.length;
  }

  addFloraAsset(
    id: DiversityFloraId,
    asset: THREE.Object3D,
    prepareMaterial: (mat: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ): number {
    const lod = asset.getObjectByName('LOD3') ?? asset.getObjectByName('LOD2') ?? asset;
    return this.addInstancedGroups(`CP07 Diversity Flora · ${id}`, 'flora', this.plan.flora[id], lod, false, prepareMaterial);
  }

  addLandmarkAsset(
    id: DiversityLandmarkId,
    asset: THREE.Object3D,
    prepareMaterial: (mat: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ): number {
    return this.addInstancedGroups(`CP07 Diversity Landmark · ${id}`, 'landmark', this.plan.landmarks[id], asset, true, prepareMaterial);
  }

  setMode(mode: 'original' | 'candidate'): WorldDiversityStats {
    this.mode = mode;
    this.group.visible = mode === 'candidate';
    return this.stats();
  }

  stats(): WorldDiversityStats {
    const biomes = new Set<DiversityBiomeKind>();
    let understoryInstances = 0;
    let landmarkInstances = 0;
    let triangles = 0;
    for (const batch of this.batches) {
      biomes.add(batch.biome);
      if (this.mode === 'candidate') {
        if (batch.kind === 'flora') understoryInstances += batch.mesh.count;
        else landmarkInstances += batch.mesh.count;
        triangles += batch.triangles;
      }
    }
    return {
      available: this.batches.length > 0,
      mode: this.mode,
      batches: this.batches.length,
      understoryInstances,
      landmarkInstances,
      biomesCovered: [...biomes].sort(),
      triangles,
      drawCalls: this.mode === 'candidate' ? this.batches.length : 0,
    };
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const g of this.ownedGeometries) g.dispose();
    for (const m of this.ownedMaterials) m.dispose();
  }
}
