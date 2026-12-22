import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {NEAR_GRASS_METRES,NearGrass} from '../../../src/rendering/nearGrass';

const meadow=(spots:[number,number][])=>{const mesh=new THREE.InstancedMesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial(),spots.length);spots.forEach(([x,z],i)=>{mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,0,z));mesh.setColorAt(i,new THREE.Color(i/10,0,0));});return{mesh,center:new THREE.Vector3(),detail:'a'};};
const make=(capacity?:number)=>{const root=new THREE.Group(),near=new NearGrass(root,new Map([['a',new THREE.BufferGeometry()]]),new THREE.MeshBasicMaterial(),false,capacity);return{near,drawn:()=>root.children[0] as THREE.InstancedMesh};};

describe('detailed grass around the player',()=>{
  it('draws exactly the tufts inside the circle and follows the camera',()=>{
    const {near,drawn}=make(),source=meadow([[1,0],[0,NEAR_GRASS_METRES-1],[NEAR_GRASS_METRES+1,0]]);
    near.update(new THREE.Vector3(),[source],true);expect(drawn().count).toBe(2);
    near.update(new THREE.Vector3(NEAR_GRASS_METRES+1,0,0),[source],true);expect(drawn().count).toBe(1);
    expect(source.mesh.count).toBe(3);
  });
  it('follows buildings that cover tufts, and quality',()=>{
    const {near,drawn}=make(),source=meadow([[1,0],[2,0]]);near.update(new THREE.Vector3(),[source],true);
    source.mesh.count=1;near.update(new THREE.Vector3(),[source],true);expect(drawn().count).toBe(1);
    near.update(new THREE.Vector3(),[source],false);expect(drawn().visible).toBe(false);
  });
  it('keeps the whole light meadow when there is no room for every tuft',()=>{
    const {near,drawn}=make(1);near.update(new THREE.Vector3(),[meadow([[1,0],[2,0]])],true);expect(drawn().visible).toBe(false);
  });
});
