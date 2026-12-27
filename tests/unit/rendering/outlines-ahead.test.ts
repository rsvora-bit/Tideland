import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {OutlinesAhead} from '../../../src/rendering/outlinesAhead';

describe('shapes measured ahead of the first ray',()=>{
  it('measures every shape once, the largest first, within its time',()=>{
    const root=new THREE.Group(),small=new THREE.BoxGeometry(),large=new THREE.SphereGeometry(1,40,40);root.add(new THREE.Mesh(small),new THREE.Mesh(small),new THREE.Mesh(large));const many=new THREE.InstancedMesh(small,new THREE.MeshBasicMaterial(),3);for(let i=0;i<3;i++)many.setMatrixAt(i,new THREE.Matrix4().makeTranslation(i*9,0,0));root.add(many);
    const ahead=new OutlinesAhead();ahead.add(root);ahead.add(root);expect(ahead.left).toBe(3);let t=0;ahead.step(1,()=>t+=1);expect(large.boundingSphere).not.toBeNull();expect(small.boundingSphere).toBeNull();expect(ahead.left).toBe(2);
    ahead.step(50,()=>t+=1);expect(ahead.left).toBe(0);expect(small.boundingSphere).not.toBeNull();expect(many.boundingSphere!.radius).toBeGreaterThan(9);
  });
});
