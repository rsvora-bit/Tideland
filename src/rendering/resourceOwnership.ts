import * as THREE from 'three';
import { getSharedTextureRefCount } from './sharedTextureCache';

const textureSlots = [
  'map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'alphaMap', 'aoMap',
  'emissiveMap', 'lightMap', 'displacementMap', 'envMap', 'specularMap', 'clearcoatMap',
  'clearcoatNormalMap', 'clearcoatRoughnessMap', 'sheenColorMap', 'sheenRoughnessMap',
  'transmissionMap', 'thicknessMap', 'iridescenceMap', 'iridescenceThicknessMap', 'matcap',
] as const;

const disposedMaterials = new WeakSet<THREE.Material>();

export interface ResourceRetention {
  /** Textures owned by a still-live environment or transferred to another object. */
  retainedTextureUuids?: ReadonlySet<string>;
  /** Source-asset cleanup can leave explicitly shared environment coverage textures alone. */
  retainSharedEnvironmentTextures?: boolean;
  includeTextures?: boolean;
}

export interface OwnedThreeResources {
  roots?: readonly THREE.Object3D[];
  geometries?: readonly THREE.BufferGeometry[];
  materials?: readonly THREE.Material[];
  textures?: readonly THREE.Texture[];
}

function materialTextures(material: THREE.Material): Set<THREE.Texture> {
  const found = new Set<THREE.Texture>();
  const record = material as unknown as Record<string, unknown>;
  for (const slot of textureSlots) {
    const texture = record[slot];
    if (texture instanceof THREE.Texture) found.add(texture);
  }
  const metadata = material.userData.textures;
  if (Array.isArray(metadata)) {
    for (const texture of metadata) if (texture instanceof THREE.Texture) found.add(texture);
  }
  return found;
}

/**
 * Dispose a deduplicated ownership batch. Ordinary textures are released once
 * per batch. Cached textures are released once for each distinct material owner,
 * matching acquireSharedTexture's reference-count contract.
 */
export function disposeOwnedThreeResources(resources: OwnedThreeResources, retention: ResourceRetention = {}): void {
  const geometries = new Set(resources.geometries ?? []);
  const materials = new Set(resources.materials ?? []);
  const textures = new Set<THREE.Texture>();
  for (const root of resources.roots ?? []) {
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
    });
  }

  for (const geometry of geometries) geometry.dispose();
  const sharedReleases = new Map<THREE.Texture, number>();
  const releaseTexture = (texture: THREE.Texture) => {
    if (retention.retainedTextureUuids?.has(texture.uuid)) return;
    if (retention.retainSharedEnvironmentTextures && texture.userData?.tidelandSharedAlphaCoverage === true) return;
    const cachedOwners = getSharedTextureRefCount(texture);
    if (cachedOwners > 0) sharedReleases.set(texture, (sharedReleases.get(texture) ?? 0) + 1);
    else textures.add(texture);
  };
  if (retention.includeTextures !== false) {
    for (const texture of resources.textures ?? []) releaseTexture(texture);
  }
  for (const material of materials) {
    if (disposedMaterials.has(material)) continue;
    disposedMaterials.add(material);
    if (retention.includeTextures !== false) {
      for (const texture of materialTextures(material)) releaseTexture(texture);
    }
    material.dispose();
  }

  if (retention.includeTextures === false) return;
  for (const texture of textures) texture.dispose();
  for (const [texture, releases] of sharedReleases) {
    for (let index = 0; index < releases; index++) texture.dispose();
  }
}

/** Safely release one material and the textures it owns. Repeated calls are inert. */
export function disposeOwnedMaterial(material: THREE.Material): void {
  disposeOwnedThreeResources({ materials: [material] });
}

/**
 * Dispose loaded or generated scene resources. A retained-UUID set is used when
 * the caller transfers selected GLTF textures into a live environment.
 */
export function disposeObject3DResources(
  roots: THREE.Object3D | readonly THREE.Object3D[],
  includeOrRetained: boolean | ReadonlySet<string> = true,
): void {
  const rootList = Array.isArray(roots) ? roots : [roots as THREE.Object3D];
  const includeTextures = includeOrRetained !== false;
  const retainedTextureUuids = includeOrRetained instanceof Set ? includeOrRetained : undefined;
  disposeOwnedThreeResources({ roots: rootList }, { includeTextures, retainedTextureUuids, retainSharedEnvironmentTextures: true });
}
