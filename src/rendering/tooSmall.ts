import * as THREE from 'three';

/** Things smaller than this many pixels on the picture are not drawn; those that shine only below the second number, a far light is still seen. */
export const LEAST_PIXELS=1.5,LEAST_SHINING=.6;
const eye=new THREE.Vector3(),ball=new THREE.Sphere();let scale=0;
const shines=(material:THREE.Material|THREE.Material[]):boolean=>[material].flat().some(m=>{const s=m as THREE.MeshStandardMaterial;return m.blending!==THREE.NormalBlending||!s.isMeshStandardMaterial||s.emissiveIntensity>0&&s.emissive.r+s.emissive.g+s.emissive.b>0;});
/** Height of the picture in pixels a ball takes up. */
export const pixels=(radius:number,distance:number,perUnit:number):number=>2*radius*perUnit/Math.max(distance-radius,1e-3);
/**
 * Half of the single meshes three.js sends to the graphics card on a wide view are a pixel or two large: the eyes of a wolf 200 m away,
 * the drums of a machine at the other end of the island. The test for being in view leaves them out, for the picture and for its shadows.
 */
export function leaveOutTheSmall(scene:THREE.Scene):void{
  const before=scene.onBeforeRender,after=scene.onAfterRender,size=new THREE.Vector2();
  scene.onBeforeRender=(renderer,s,camera,geometry,material,group)=>{
    before.call(scene,renderer,s,camera,geometry,material,group);scale=0;if(!(camera as THREE.PerspectiveCamera).isPerspectiveCamera)return;
    const height=renderer.getRenderTarget()?.height??renderer.getDrawingBufferSize(size).y;eye.setFromMatrixPosition(camera.matrixWorld);scale=Math.abs(camera.projectionMatrix.elements[5]!)*height/2;
  };
  scene.onAfterRender=(...all)=>{scale=0;after.apply(scene,all);};
}
/** Meshes whose shaders the graphics driver is still making. Drawing one of them would hold the game until they are done, for seconds after the first start. */
export const notReady=new WeakSet<THREE.Object3D>();
const inView=THREE.Frustum.prototype.intersectsObject;
THREE.Frustum.prototype.intersectsObject=function(object:THREE.Object3D):boolean{
  if(notReady.has(object))return false;const mesh=object as THREE.Mesh;/* boxes that only catch the look of the player are never drawn */if(mesh.isMesh&&!Array.isArray(mesh.material)&&!mesh.material.visible)return false;
  if(!inView.call(this,object))return false;if(!scale)return true;if(!mesh.isMesh||(mesh as unknown as THREE.InstancedMesh).isInstancedMesh||(mesh as unknown as THREE.BatchedMesh).isBatchedMesh)return true;
  const own=(mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh?(mesh as unknown as THREE.SkinnedMesh).boundingSphere:mesh.geometry.boundingSphere;if(!own)return true;
  ball.copy(own).applyMatrix4(mesh.matrixWorld);const seen=pixels(ball.radius,ball.center.distanceTo(eye),scale);
  return seen>=LEAST_PIXELS||seen>=LEAST_SHINING&&shines(mesh.material);
};
