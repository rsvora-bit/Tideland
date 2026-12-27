import * as THREE from 'three';

/** How many of the first trunks a pass draws. The list holds the trees in view that cast into the shadow map, then the others in view, then those out of view. */
export interface TrunkPasses{seen:number;cast:number}
export function trunkPasses(mesh:THREE.InstancedMesh):TrunkPasses{
  const passes:TrunkPasses={seen:Infinity,cast:Infinity};let all=-1;
  const only=(n:number)=>{all=mesh.count;mesh.count=Math.min(all,n);},back=()=>{if(all>=0)mesh.count=all;all=-1;};
  mesh.onBeforeRender=()=>only(passes.seen);mesh.onAfterRender=back;mesh.onBeforeShadow=()=>only(passes.cast);mesh.onAfterShadow=back;return passes;
}
const reach=new THREE.Frustum(),box=new THREE.Matrix4();
/** The space the shadow map of a light covers now. */
export function shadowReach(light:THREE.DirectionalLight):THREE.Frustum|null{
  if(!light.castShadow)return null;light.updateMatrixWorld();light.target.updateMatrixWorld();light.shadow.updateMatrices(light);
  const camera=light.shadow.camera;return reach.setFromProjectionMatrix(box.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
}
