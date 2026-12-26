import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {LEAST_PIXELS,leaveOutTheSmall,pixels} from '../../../src/rendering/tooSmall';

describe('things too small to be seen',()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(90,1,.1,5000);camera.updateMatrixWorld();leaveOutTheSmall(scene);
  const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:(v:THREE.Vector2)=>v.set(1000,1000)};
  const drawn=(object:THREE.Mesh,z:number)=>{object.position.z=-z;object.updateMatrixWorld();scene.onBeforeRender(renderer as never,scene,camera,null as never,null as never,null as never);const seen=frustum.intersectsObject(object);scene.onAfterRender(renderer as never,scene,camera,null as never,null as never,null as never);return seen;};
  const ball=(material:THREE.Material)=>new THREE.Mesh(new THREE.SphereGeometry(.5,8,6),material);
  it('leaves out what is under the least number of pixels, a light later',()=>{
    const stone=ball(new THREE.MeshStandardMaterial()),lamp=ball(new THREE.MeshStandardMaterial({emissive:0xffaa55}));
    expect(pixels(.5,250,500)).toBeGreaterThan(LEAST_PIXELS);expect(drawn(stone,250)).toBe(true);expect(drawn(stone,400)).toBe(false);expect(drawn(lamp,400)).toBe(true);expect(drawn(lamp,1500)).toBe(false);
  });
  it('does not touch lists of many pieces, nor a test outside of the picture',()=>{
    const many=new THREE.InstancedMesh(new THREE.SphereGeometry(.5,8,6),new THREE.MeshStandardMaterial(),1);many.setMatrixAt(0,new THREE.Matrix4());expect(drawn(many,900)).toBe(true);
    const stone=ball(new THREE.MeshStandardMaterial());stone.position.z=-900;stone.updateMatrixWorld();expect(frustum.intersectsObject(stone)).toBe(true);
  });
});
