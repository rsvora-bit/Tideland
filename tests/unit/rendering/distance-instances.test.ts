import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {plantView} from '../../../src/rendering/vegetationDistance';
import {DistanceInstances} from '../../../src/rendering/distanceInstances';

const build=(distances:number[])=>{const parent=new THREE.Group(),mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),distances.length);distances.forEach((x,i)=>{mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,0,0));mesh.setColorAt(i,new THREE.Color(i/10,0,0));});mesh.castShadow=true;parent.add(mesh);return {parent,mesh};};
const xs=(mesh:THREE.InstancedMesh)=>Array.from({length:mesh.count},(_,i)=>mesh.instanceMatrix.array[i*16+12]);

describe('distance instances',()=>{
  it('splits instances by distance, casts shadows only nearby and keeps the source intact',()=>{
    const {mesh}=build([5,50,200]),distant=new THREE.PlaneGeometry(),view=new DistanceInstances(mesh,{near:85,distant});view.update(new THREE.Vector3());
    expect(xs(view.near)).toEqual([5,50]);expect(xs(view.distant!)).toEqual([200]);expect(view.near.castShadow).toBe(true);expect(view.distant!.castShadow).toBe(false);expect(view.distant!.geometry).toBe(distant);
    expect(mesh.count).toBe(3);expect(mesh.visible).toBe(true);expect(mesh.layers.mask).toBe(0);const color=new THREE.Color();view.distant!.getColorAt(0,color);expect(color.r).toBeCloseTo(.2);
    view.update(new THREE.Vector3(200,0,0));expect(xs(view.near)).toEqual([200]);expect(xs(view.distant!)).toEqual([5,50]);
  });
  it('does not flicker at the boundary',()=>{const {mesh}=build([85]),view=new DistanceInstances(mesh,{near:85,distant:new THREE.PlaneGeometry()});view.update(new THREE.Vector3(3,0,0));expect(view.near.count).toBe(1);view.update(new THREE.Vector3(-3.5,0,0));expect(view.near.count).toBe(1);view.update(new THREE.Vector3(-12,0,0));expect(view.near.count).toBe(0);view.update(new THREE.Vector3(-1,0,0));expect(view.near.count).toBe(0);});
  it('follows the count, geometry and visibility chosen by quality settings, and shrinks scatter before dropping it',()=>{
    const {mesh}:{mesh:THREE.InstancedMesh}=build([10,130,300]),view=new DistanceInstances(mesh,{near:140,fade:true});view.update(new THREE.Vector3());expect(xs(view.near)).toEqual([10,130]);expect(view.near.instanceMatrix.array[0]).toBe(1);expect(view.near.instanceMatrix.array[16]).toBeLessThan(1);
    mesh.count=1;mesh.visible=false;mesh.geometry=new THREE.SphereGeometry();view.update(new THREE.Vector3());expect(view.near.count).toBe(1);expect(view.near.visible).toBe(false);expect(view.near.geometry).toBe(mesh.geometry);
  });
  it('rests when everything is behind the back, but keeps what casts shadows',()=>{
    const {mesh}=build([10,130]),view=new DistanceInstances(mesh,{near:140}),camera=new THREE.PerspectiveCamera(75,1.6,.1,500),at=new THREE.Vector3(),look=(x:number)=>{camera.lookAt(x,0,0);camera.updateMatrixWorld();view.update(at,plantView(camera,{quarters:[]}));return view.near.visible;};
    view.near.castShadow=false;expect(look(5)).toBe(true);expect(look(-5)).toBe(false);expect(look(5)).toBe(true);view.near.castShadow=true;expect(look(-5)).toBe(true);
  });
});
