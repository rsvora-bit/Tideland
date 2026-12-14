import * as THREE from 'three';

type DepthMaterialLike = (THREE.MeshDepthMaterial | THREE.MeshDistanceMaterial) & {
  isMeshDepthMaterial?: boolean;
  isMeshDistanceMaterial?: boolean;
};

type MaterialPropertiesLike = {
  uniforms?: Record<string, { value: unknown } | undefined>;
};

const guardedObjects = new WeakSet<THREE.Object3D>();
const trackedDepthMaterials = new WeakMap<THREE.WebGLRenderer, Set<DepthMaterialLike>>();

function clearDepthMaterialTextureRefs(
  renderer: THREE.WebGLRenderer,
  depth: DepthMaterialLike,
): boolean {
  let cleared = false;
  if (depth.map !== null) {
    depth.map = null;
    cleared = true;
  }
  if (depth.alphaMap !== null) {
    depth.alphaMap = null;
    cleared = true;
  }
  if (depth.displacementMap !== null) {
    depth.displacementMap = null;
    cleared = true;
  }
  const properties = renderer.properties?.get(depth) as MaterialPropertiesLike | undefined;
  const uniforms = properties?.uniforms;
  if (uniforms) {
    for (const key of ['map', 'alphaMap', 'displacementMap'] as const) {
      const uniform = uniforms[key];
      if (uniform && uniform.value !== null) {
        uniform.value = null;
        cleared = true;
      }
    }
  }
  return cleared;
}

function sourceMaterialRequiresTextureInDepth(
  source: THREE.Material | THREE.Material[],
  group: unknown,
): boolean {
  const index =
    typeof group === 'object' && group !== null && 'materialIndex' in group
      ? Number((group as { materialIndex?: number }).materialIndex ?? 0)
      : 0;
  const material = (Array.isArray(source) ? source[index] : source) as
    | (THREE.MeshStandardMaterial & { alphaToCoverage?: boolean })
    | undefined;
  if (!material) return false;
  const needsMap = Boolean(material.map && (material.alphaTest > 0 || material.alphaToCoverage));
  const needsAlphaMap = Boolean(material.alphaMap && material.alphaTest > 0);
  const needsDisplacement = Boolean(material.displacementMap && material.displacementScale !== 0);
  return needsMap || needsAlphaMap || needsDisplacement;
}

function trackDepthMaterial(renderer: THREE.WebGLRenderer, depth: DepthMaterialLike): void {
  let set = trackedDepthMaterials.get(renderer);
  if (!set) {
    set = new Set();
    trackedDepthMaterials.set(renderer, set);
  }
  set.add(depth);
}

/**
 * Work around Three.js 0.180.0 WebGLShadowMap retaining disposed opaque `map`
 * textures on its shared internal `_depthMaterial` / `_distanceMaterial`
 * (`getDepthMaterial` copies `result.map = material.map` without bumping
 * `version`, and `refreshUniformsCommon` never resets `uniforms.map.value`
 * when `material.map` becomes `null`). Without this guard, an untextured
 * shadow caster rendered after world disposal re-uploads the deleted texture
 * as a permanent zombie WebGLTexture.
 */
export function attachOpaqueShadowDepthGuard(object: THREE.Object3D): void {
  if (!(object instanceof THREE.Mesh) || guardedObjects.has(object)) return;
  guardedObjects.add(object);
  const previous = object.onBeforeShadow;
  object.onBeforeShadow = function onBeforeShadowGuard(
    renderer,
    scene,
    camera,
    shadowCamera,
    geometry,
    depthMaterial,
    group,
  ): void {
    if (previous) {
      previous.call(this, renderer, scene, camera, shadowCamera, geometry, depthMaterial, group);
    }
    const depth = depthMaterial as DepthMaterialLike;
    if (!depth.isMeshDepthMaterial && !depth.isMeshDistanceMaterial) return;
    if (depth === object.customDepthMaterial || depth === object.customDistanceMaterial) return;
    if (sourceMaterialRequiresTextureInDepth(object.material, group)) {
      return;
    }
    trackDepthMaterial(renderer, depth);
    clearDepthMaterialTextureRefs(renderer, depth);
  };
}

export function attachShadowDepthGuards(root: THREE.Object3D): number {
  let attached = 0;
  root.traverse((object) => {
    if (object instanceof THREE.Mesh && !guardedObjects.has(object)) {
      attachOpaqueShadowDepthGuard(object);
      attached++;
    }
  });
  return attached;
}

/**
 * Clear stale texture references from all shared opaque shadow depth/distance
 * materials previously observed on `renderer`. Safe to call immediately after
 * disposing a world or development material texture set.
 */
export function releaseShadowDepthTextures(renderer: THREE.WebGLRenderer): number {
  const set = trackedDepthMaterials.get(renderer);
  if (!set) return 0;
  let clearedCount = 0;
  for (const depth of set) {
    if (clearDepthMaterialTextureRefs(renderer, depth)) clearedCount++;
  }
  return clearedCount;
}
