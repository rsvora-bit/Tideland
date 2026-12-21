import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CollisionBox } from '../physics/PhysicsWorld';
import type { CoastalProp, CoastalSite, CoastalTerrain } from '../world/coastalComposition';
import { disposeObject3DResources, disposeOwnedThreeResources } from './resourceOwnership';

export type NaturalKind = Extract<CoastalProp, 'rock' | 'boulder' | 'driftwood' | 'tree'>;
const files: Record<NaturalKind, string> = {
  rock: 'coastal_rock', boulder: 'large_boulder_a', driftwood: 'driftwood_a', tree: 'coastal_tree',
};

/** Owns the loaded natural prototypes, their material references and spatial batches. */
export class CoastalCompositionAssets {
  private readonly geometry = new Map<NaturalKind, THREE.Mesh[]>();
  private readonly ownedGeometry: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly batches: THREE.InstancedMesh[] = [];

  async load(): Promise<void> {
    const kinds = Object.keys(files) as NaturalKind[];
    const results = await Promise.allSettled(kinds.map(kind =>
      new GLTFLoader().loadAsync(new URL('assets/world/' + files[kind] + '.glb', document.baseURI).href)));
    const scenes = results.flatMap(r => r.status === 'fulfilled' ? [r.value.scene] : []);
    const failure = results.find(r => r.status === 'rejected') as PromiseRejectedResult | undefined;
    if (failure) { disposeObject3DResources(scenes); throw failure.reason; }
    results.forEach((result, index) => {
      if (result.status !== 'fulfilled') return;
      const scene = result.value.scene, meshes: THREE.Mesh[] = [], sourceGeometry = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.updateMatrixWorld(true);
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        sourceGeometry.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
        // Hero boulders retain the detailed mesh; smaller dressing shares LOD1.
        const lod = kinds[index] === 'boulder' ? /(^|_)LOD0$/ : /(^|_)LOD1$/;
        if (!lod.test(object.parent?.name ?? '') && !lod.test(object.name)) return;
        const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
        this.ownedGeometry.push(geometry);
        meshes.push(new THREE.Mesh(geometry, object.material));
      });
      disposeOwnedThreeResources({ geometries: [...sourceGeometry] });
      this.ownedMaterials.push(...materials);
      if (!meshes.length) throw new Error('Missing authored LOD for ' + kinds[index]);
      this.geometry.set(kinds[index]!, meshes);
    });
  }

  addSite(site: CoastalSite, root: THREE.Group, overrides: Partial<Record<NaturalKind, THREE.Material>>): { boxes: CollisionBox[]; triangles: number } {
    const boxes: CollisionBox[] = [];
    let triangles = 0;
    for (const kind of Object.keys(files) as NaturalKind[]) {
      const placements = site.placements.filter(p => p.kind === kind), parts = this.geometry.get(kind) ?? [];
      if (!placements.length || !parts.length) continue;
      const bounds = new THREE.Box3();
      for (const part of parts) { part.geometry.computeBoundingBox(); if (part.geometry.boundingBox) bounds.union(part.geometry.boundingBox); }
      const matrices = placements.map(p => new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw),
        new THREE.Vector3(p.scale, p.scale, p.scale)));
      for (const part of parts) {
        const batch = new THREE.InstancedMesh(part.geometry, overrides[kind] ?? part.material, matrices.length);
        matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
        batch.instanceMatrix.needsUpdate = true; batch.computeBoundingSphere();
        batch.name = 'Coastal ' + site.kind + ' · ' + kind; batch.castShadow = batch.receiveShadow = true;
        root.add(batch); this.batches.push(batch);
        triangles += (part.geometry.index?.count ?? part.geometry.getAttribute('position').count) / 3 * matrices.length;
      }
      for (const p of placements) {
        if (kind === 'driftwood') continue;
        if (kind === 'tree') {
          boxes.push({ position: { x: p.x, y: p.y + 2.2 * p.scale, z: p.z }, halfExtents: { x: .38 * p.scale, y: 1.8 * p.scale, z: .38 * p.scale }, shape: 'capsule' });
        } else if (!bounds.isEmpty()) {
          const scaled = bounds.clone().applyMatrix4(new THREE.Matrix4().makeScale(p.scale, p.scale, p.scale));
          const center = scaled.getCenter(new THREE.Vector3()).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw).add(new THREE.Vector3(p.x, p.y, p.z));
          const half = scaled.getSize(new THREE.Vector3()).multiplyScalar(.5);
          boxes.push({ position: { x: center.x, y: center.y, z: center.z }, halfExtents: { x: half.x, y: half.y, z: half.z }, rotation: p.yaw });
        }
      }
    }
    return { boxes, triangles };
  }

  dispose(): void {
    this.batches.forEach(b => b.dispose()); this.batches.length = 0;
    disposeOwnedThreeResources({ geometries: this.ownedGeometry, materials: this.ownedMaterials });
    this.ownedGeometry.length = this.ownedMaterials.length = 0; this.geometry.clear();
  }
}

/** Terrain-following connector with the same soft-edge UVs as the island roads. */
export function coastalAccessGeometry(path: readonly { x: number; z: number }[], terrain: CoastalTerrain): THREE.BufferGeometry {
  const positions: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)]!, b = path[Math.min(path.length - 1, i + 1)]!;
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    for (const side of [-1, 0, 1]) {
      const x = p.x - dz / len * side * 1.65, z = p.z + dx / len * side * 1.65;
      positions.push(x, terrain.heightAt(x, z) + .065, z); uv.push((side + 1) / 2, i / 2); colors.push(1, 1, 1);
    }
    if (i) for (let j = 0; j < 2; j++) { const k = (i - 1) * 3 + j; indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals(); return geometry;
}
