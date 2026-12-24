import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {describe,expect,it} from 'vitest';
import {placePieces,woodPieces} from '../../../src/world/solids';
const box=(piece:Float32Array)=>new THREE.Box3().setFromArray(piece);
describe('solid pieces of lying wood',()=>{
  const trunk=new THREE.CylinderGeometry(.2,.25,6,12,1);trunk.rotateZ(Math.PI/2);const stub=new THREE.CylinderGeometry(.06,.08,.5,8);stub.translate(1,.45,0);const twig=new THREE.CylinderGeometry(.008,.012,.6,5);twig.translate(-1,.5,0);
  const pieces=woodPieces(mergeGeometries([trunk,stub,twig])!);
  it('cuts the trunk along its length, keeps the branch stub and leaves the twig out',()=>{
    const all=new THREE.Box3();for(const p of pieces)all.union(box(p));expect(all.max.x-all.min.x).toBeCloseTo(6,2);expect(all.max.y).toBeCloseTo(.7,2);
    expect(pieces.length).toBeGreaterThanOrEqual(7);expect(pieces.length).toBeLessThanOrEqual(9);expect(pieces.some(p=>box(p).min.x<-.9&&box(p).max.x>-1.1&&box(p).max.y>.3)).toBe(false);});
  it('has no gap between neighbouring pieces',()=>{const spans=pieces.map(box).filter(b=>b.max.x-b.min.x>.5).sort((a,b)=>a.min.x-b.min.x);for(let i=1;i<spans.length;i++)expect(spans[i]!.min.x-spans[i-1]!.max.x).toBeLessThan(.001);});
  it('follows turn, scale and slope, and drops what lies in the ground',()=>{
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(10,2,5),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2),new THREE.Vector3(2,2,2)),solid=placePieces(pieces,matrix,()=>2)!;expect(solid.halfExtents.z).toBeCloseTo(6,1);expect(solid.position.x).toBeCloseTo(10,1);
    expect(placePieces(pieces,matrix,()=>5)).toBeNull();});
});
