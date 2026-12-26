import * as THREE from 'three';

/**
 * A batch whose pieces have no colours of their own. three.js 0.180 asks such a mesh for `colorTexture`, a field it never sets, takes the
 * missing answer for "colours were added" and works the shader out anew at every draw. Saying plainly that there is none stops that.
 */
export function batched(count:number,vertices:number,indices:number,material:THREE.Material):THREE.BatchedMesh{
  const mesh=new THREE.BatchedMesh(count,vertices,indices,material);(mesh as THREE.BatchedMesh&{colorTexture:null}).colorTexture=null;return mesh;
}
