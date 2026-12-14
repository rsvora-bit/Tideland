import * as THREE from 'three';
import {describe,expect,it,vi} from 'vitest';
import {disposeInstancedMeshes} from './disposeInstancedMeshes';

describe('disposeInstancedMeshes',()=>{
  it('disposes per-instance buffers without disposing shared geometry or materials',()=>{
    const root=new THREE.Group(),geometry=new THREE.BoxGeometry(),material=new THREE.MeshBasicMaterial(),a=new THREE.InstancedMesh(geometry,material,3),b=new THREE.InstancedMesh(geometry,material,2),aDispose=vi.fn(),bDispose=vi.fn(),geometryDispose=vi.fn(),materialDispose=vi.fn();
    a.addEventListener('dispose',aDispose);b.addEventListener('dispose',bDispose);geometry.addEventListener('dispose',geometryDispose);material.addEventListener('dispose',materialDispose);root.add(a,b);
    disposeInstancedMeshes(root);
    expect(aDispose).toHaveBeenCalledOnce();expect(bDispose).toHaveBeenCalledOnce();expect(geometryDispose).not.toHaveBeenCalled();expect(materialDispose).not.toHaveBeenCalled();
  });
});
