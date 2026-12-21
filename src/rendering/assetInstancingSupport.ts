import * as THREE from 'three';

/**
 * Reference-counted material pool for sharing authored PBR materials across
 * instanced vegetation, rocks, and props without duplicate GPU programs or
 * premature texture disposal.
 */
export class SharedMaterialPool {
  private readonly entries = new Map<string, { material: THREE.Material; refs: number }>();

  acquire<T extends THREE.Material>(key: string, create: () => T): T {
    const existing = this.entries.get(key);
    if (existing) {
      existing.refs++;
      return existing.material as T;
    }
    const material = create();
    this.entries.set(key, { material, refs: 1 });
    return material;
  }

  release(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    entry.refs--;
    if (entry.refs <= 0) {
      entry.material.dispose();
      this.entries.delete(key);
    }
  }

  get size(): number {
    return this.entries.size;
  }

  disposeAll(): void {
    for (const entry of this.entries.values()) {
      entry.material.dispose();
    }
    this.entries.clear();
  }
}

export interface InstancedLodBatch {
  readonly lod: number;
  readonly mesh: THREE.InstancedMesh;
}

/**
 * Build instanced LOD batches for a single geometry+material pair and
 * populate transforms/colors cleanly.
 */
export function createInstancedLodBatch(
  lod: number,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  matrices: readonly THREE.Matrix4[],
  colors?: readonly THREE.Color[],
): InstancedLodBatch {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  for (let i = 0; i < matrices.length; i++) {
    mesh.setMatrixAt(i, matrices[i]!);
    if (colors?.[i]) mesh.setColorAt(i, colors[i]!);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return { lod, mesh };
}
