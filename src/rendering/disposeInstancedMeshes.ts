import * as THREE from 'three';

/**
 * Dispose only the per-object GPU buffers owned by InstancedMesh instances in
 * an exclusively-owned object subtree. Geometry and material ownership remains
 * with their existing scopes and is deliberately untouched here.
 */
export function disposeInstancedMeshes(root:THREE.Object3D):void{
  const meshes=new Set<THREE.InstancedMesh>();
  root.traverse(object=>{if(object instanceof THREE.InstancedMesh)meshes.add(object);});
  for(const mesh of meshes)mesh.dispose();
}
