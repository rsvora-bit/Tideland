import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {batched} from '../../../src/rendering/batched';
import {shareSkeletons} from '../../../src/rendering/shareSkeletons';
import {shadowReach,trunkPasses} from '../../../src/rendering/trunkPasses';

const none=null as never;
describe('what is sent to the graphics card in every frame',()=>{
  it('one skeleton serves all parts on the same bones, another pose keeps its own',()=>{
    const root=new THREE.Group(),bone=new THREE.Bone();root.add(bone);
    const part=(rest=new THREE.Matrix4())=>{const mesh=new THREE.SkinnedMesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial());mesh.bind(new THREE.Skeleton([bone],[rest]),new THREE.Matrix4());root.add(mesh);return mesh;};
    const a=part(),b=part(),c=part(new THREE.Matrix4().makeTranslation(1,0,0));
    expect(shareSkeletons(root)).toBe(2);expect(b.skeleton).toBe(a.skeleton);expect(c.skeleton).not.toBe(a.skeleton);
  });
  it('a batch draws the pieces in view and leaves its texture alone',()=>{
    const material=new THREE.MeshBasicMaterial(),box=new THREE.BoxGeometry(),mesh=batched(3,24,36,material),shape=mesh.addGeometry(box);
    for(const [i,z] of [-5,5,-9].entries())mesh.setMatrixAt(mesh.addInstance(shape),new THREE.Matrix4().makeTranslation(i*.1,0,z));
    const camera=new THREE.PerspectiveCamera(60,1,.1,50);camera.updateMatrixWorld();
    const own=mesh as unknown as {_multiDrawCount:number;_multiDrawCounts:Int32Array;_indirectTexture:THREE.DataTexture};
    const draw=()=>{mesh.onBeforeRender(none,none,camera,mesh.geometry,material,none);return [...own._multiDrawCounts].slice(0,own._multiDrawCount);};
    expect(draw()).toEqual([36,0,36]);expect([...own._indirectTexture.image.data as Uint32Array].slice(0,3)).toEqual([0,1,2]);
    const version=own._indirectTexture.version;camera.rotation.y=Math.PI;camera.updateMatrixWorld();expect(draw()).toEqual([0,36]);expect(own._indirectTexture.version).toBe(version);
    mesh.setVisibleAt(1,false);expect(draw()).toEqual([]);
  });
  it('a batch of one piece sends its texture once as well',()=>{
    const material=new THREE.MeshBasicMaterial(),mesh=batched(1,24,36,material);mesh.setMatrixAt(mesh.addInstance(mesh.addGeometry(new THREE.BoxGeometry())),new THREE.Matrix4().makeTranslation(0,0,-5));
    const camera=new THREE.PerspectiveCamera(60,1,.1,50),texture=(mesh as unknown as {_indirectTexture:THREE.DataTexture})._indirectTexture,draw=()=>mesh.onBeforeRender(none,none,camera,mesh.geometry,material,none);camera.updateMatrixWorld();
    draw();expect(texture.version).toBe(1);draw();expect(texture.version).toBe(1);
  });
  it('trunks: the picture takes those in view, the shadow map those it reaches, and the count comes back',()=>{
    const mesh=new THREE.InstancedMesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial(),10),passes=trunkPasses(mesh);mesh.count=8;passes.seen=6;passes.cast=2;
    mesh.onBeforeRender(none,none,none,none,none,none);expect(mesh.count).toBe(6);mesh.onAfterRender(none,none,none,none,none,none);expect(mesh.count).toBe(8);
    mesh.onBeforeShadow(none,none,none,none,none,none,none);expect(mesh.count).toBe(2);mesh.onAfterShadow(none,none,none,none,none,none,none);expect(mesh.count).toBe(8);
  });
  it('the reach of the shadow map follows the light',()=>{
    const light=new THREE.DirectionalLight();light.castShadow=true;light.position.set(100,50,0);light.target.position.set(100,0,0);const camera=light.shadow.camera;camera.left=camera.bottom=-20;camera.right=camera.top=20;camera.far=100;
    const holds=(x:number)=>shadowReach(light)!.intersectsSphere(new THREE.Sphere(new THREE.Vector3(x,0,0),1));expect(holds(100)).toBe(true);expect(holds(60)).toBe(false);light.castShadow=false;expect(shadowReach(light)).toBeNull();
  });
});
