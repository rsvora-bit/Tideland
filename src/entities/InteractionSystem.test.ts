import * as THREE from 'three';
import {describe,expect,it,vi} from 'vitest';
import {InteractionSystem,type Interactable} from './InteractionSystem';

function interactable(id:string,object:THREE.Object3D):Interactable{
  return {id,object,position:()=>({x:object.position.x,y:object.position.y,z:object.position.z}),enabled:()=>true,info:()=>({title:id,action:'open',key:'E'}),interact:vi.fn(),kind:'station'};
}

describe('InteractionSystem visibility',()=>{
  it('does not select a visible mesh below a hidden parent',()=>{
    const camera=new THREE.PerspectiveCamera(70,1,.1,50),system=new InteractionSystem(),root=new THREE.Group(),mesh=new THREE.Mesh(new THREE.SphereGeometry(.6),new THREE.MeshBasicMaterial());
    root.visible=false;mesh.position.set(0,0,-3);root.add(mesh);system.register(interactable('hidden-station',mesh));
    expect(system.update(camera,8,[])).toBeNull();
  });

  it('continues selecting a visible target and ignores a hidden nearer sibling',()=>{
    const camera=new THREE.PerspectiveCamera(70,1,.1,50),system=new InteractionSystem(),root=new THREE.Group(),hidden=new THREE.Mesh(new THREE.SphereGeometry(.6),new THREE.MeshBasicMaterial()),visible=new THREE.Mesh(new THREE.SphereGeometry(.6),new THREE.MeshBasicMaterial());
    hidden.position.set(0,0,-2);visible.position.set(0,0,-4);root.add(hidden,visible);root.updateMatrixWorld(true);hidden.visible=false;
    system.register(interactable('hidden',hidden));system.register(interactable('visible',visible));
    expect(system.update(camera,8,[])?.title).toBe('visible');
  });

  it('does not let a hidden occluder parent block a visible target',()=>{
    const camera=new THREE.PerspectiveCamera(70,1,.1,50),system=new InteractionSystem(),target=new THREE.Mesh(new THREE.SphereGeometry(.6),new THREE.MeshBasicMaterial()),occluderRoot=new THREE.Group(),occluder=new THREE.Mesh(new THREE.SphereGeometry(.6),new THREE.MeshBasicMaterial());
    target.position.set(0,0,-4);occluder.position.set(0,0,-2);occluderRoot.visible=false;occluderRoot.add(occluder);
    system.register(interactable('target',target));
    expect(system.update(camera,8,[occluderRoot])?.title).toBe('target');
  });
});
