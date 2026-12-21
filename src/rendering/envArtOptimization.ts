import * as THREE from 'three';

export const ENV_ART_TEXTURE_BUDGET_BYTES = 32 * 1024 * 1024;

export type EnvArtQualityTier = 512 | 1024;

/** Select 512 or 1024 texture variant based on graphics preset. */
export function selectEnvArtQualityTier(preset: 'low' | 'medium' | 'high' | 'ultra'): EnvArtQualityTier {
  return preset === 'low' || preset === 'medium' ? 512 : 1024;
}

export interface LoadedTextureInventory {
  readonly uniqueTextures: number;
  readonly totalEstimatedBytes: number;
  readonly entries: readonly { uuid: string; width: number; height: number; compressed: boolean; estimatedBytes: number }[];
}

const TEXTURE_SLOTS = [
  'map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap', 'bumpMap',
] as const;

/** Measure actual unique textures bound on scene materials and estimate GPU bytes. */
export function measureLoadedTextures(root: THREE.Object3D): LoadedTextureInventory {
  const seen = new Map<string, { uuid: string; width: number; height: number; compressed: boolean; estimatedBytes: number }>();
  root.traverse(obj => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      for (const slot of TEXTURE_SLOTS) {
        const tex = (mat as unknown as Record<string, unknown>)[slot];
        if (!(tex instanceof THREE.Texture) || seen.has(tex.uuid)) continue;
        const img = tex.image as { width?: number; height?: number } | undefined;
        const w = img?.width ?? 0;
        const h = img?.height ?? 0;
        const compressed = tex instanceof THREE.CompressedTexture;
        const baseBytes = w * h * (compressed ? 1 : 4);
        const estimatedBytes = Math.round(baseBytes * 1.3333333);
        seen.set(tex.uuid, { uuid: tex.uuid, width: w, height: h, compressed, estimatedBytes });
      }
    }
  });
  const entries = [...seen.values()];
  const totalEstimatedBytes = entries.reduce((sum, e) => sum + e.estimatedBytes, 0);
  return { uniqueTextures: entries.length, totalEstimatedBytes, entries };
}

export interface BudgetCheckResult {
  readonly pass: boolean;
  readonly totalBytes: number;
  readonly budgetBytes: number;
  readonly totalMiB: number;
  readonly budgetMiB: number;
}

/** Check total texture cache against the 32 MiB budget. */
export function evaluateEnvArtCacheBudget(
  totalBytes: number,
  budgetBytes = ENV_ART_TEXTURE_BUDGET_BYTES,
): BudgetCheckResult {
  return {
    pass: totalBytes <= budgetBytes,
    totalBytes,
    budgetBytes,
    totalMiB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    budgetMiB: Number((budgetBytes / (1024 * 1024)).toFixed(2)),
  };
}

/** Reference-counted material sharing registry for env-art meshes. */
export class EnvArtMaterialRegistry {
  private readonly pool = new Map<string, { material: THREE.Material; refs: number }>();

  acquire<T extends THREE.Material>(key: string, factory: () => T): T {
    const hit = this.pool.get(key);
    if (hit) {
      hit.refs++;
      return hit.material as T;
    }
    const material = factory();
    this.pool.set(key, { material, refs: 1 });
    return material;
  }

  release(key: string): void {
    const hit = this.pool.get(key);
    if (!hit) return;
    hit.refs--;
    if (hit.refs <= 0) {
      hit.material.dispose();
      this.pool.delete(key);
    }
  }

  get size(): number {
    return this.pool.size;
  }

  disposeAll(): void {
    for (const entry of this.pool.values()) entry.material.dispose();
    this.pool.clear();
  }
}

/** Build instanced LOD meshes from a geometry+material pair. */
export function createEnvArtInstancedLod(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  transforms: readonly THREE.Matrix4[],
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  for (let i = 0; i < transforms.length; i++) mesh.setMatrixAt(i, transforms[i]!);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}
