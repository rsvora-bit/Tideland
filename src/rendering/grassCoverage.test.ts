import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {GrassCoverage} from './grassCoverage';

function fixture(){
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),4);
  const original=[-3,0,1,7].map((x,i)=>new THREE.Matrix4().compose(new THREE.Vector3(x,2,i===3?1:0),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),i*.25),new THREE.Vector3(.5,1.2,.7)));
  original.forEach((m,i)=>mesh.setMatrixAt(i,m));
  const read=(i:number)=>{const m=new THREE.Matrix4();mesh.getMatrixAt(i,m);return m.elements;};
  const before=original.map((_,i)=>read(i).slice()),hidden=new THREE.Matrix4().makeScale(0,0,0).elements;
  const coverage=new GrassCoverage(),chunks=[{mesh,center:{x:0,z:0},fullCount:4}];
  const cover=(id:string,x:number,width=3,depth=3,rotation=0)=>coverage.cover(id,{x,z:0},width,depth,rotation,chunks,40);
  return{mesh,coverage,cover,before,hidden,read};
}
describe('reversible grass footprints',()=>{
  it('restores exact original matrices on removal and releases coverage bookkeeping',()=>{
    const f=fixture();f.cover('foundation:a',0);
    expect(f.read(1)).toEqual(f.hidden);expect(f.read(2)).toEqual(f.hidden);
    expect(f.read(0)).toEqual(f.before[0]);expect(f.coverage.coveredBladeCount).toBe(2);
    f.coverage.remove('foundation:a');
    expect(f.before.map((_,i)=>f.read(i))).toEqual(f.before);
    expect(f.coverage.areaCount).toBe(0);expect(f.coverage.coveredBladeCount).toBe(0);
  });
  it('keeps overlapping blades hidden until the last owner is removed, even at the world origin',()=>{
    const f=fixture();f.cover('foundation:a',0);f.cover('station:b',1);
    f.coverage.remove('foundation:a');expect(f.read(1)).toEqual(f.hidden);expect(f.read(2)).toEqual(f.hidden);
    f.coverage.remove('station:b');expect(f.before.map((_,i)=>f.read(i))).toEqual(f.before);
  });
  it('does not re-hide or increase ownership on unchanged synchronization',()=>{
    const f=fixture();f.cover('a',0);const version=f.mesh.instanceMatrix.version;
    f.cover('a',0);expect(f.mesh.instanceMatrix.version).toBe(version);expect(f.coverage.areaCount).toBe(1);
    f.coverage.remove('a');f.coverage.remove('a');expect(f.read(1)).toEqual(f.before[1]);expect(f.coverage.coveredBladeCount).toBe(0);
  });
  it('updates moved and rotated footprints without altering instance count or other owners',()=>{
    const f=fixture();f.cover('a',0,1,8);expect(f.read(1)).toEqual(f.hidden);expect(f.read(2)).toEqual(f.before[2]);
    f.cover('a',0,1,8,Math.PI/2);expect(f.read(0)).toEqual(f.hidden);expect(f.read(2)).toEqual(f.hidden);
    f.cover('b',0);f.cover('a',7,3,3);
    expect(f.read(0)).toEqual(f.before[0]);expect(f.read(1)).toEqual(f.hidden);expect(f.read(3)).toEqual(f.hidden);
    expect(f.mesh.count).toBe(4);f.coverage.remove('a');f.coverage.remove('b');
    expect(f.before.map((_,i)=>f.read(i))).toEqual(f.before);
  });
  it('restores blades beyond the active density prefix',()=>{
    const f=fixture();f.mesh.count=1;f.cover('a',0);expect(f.read(2)).toEqual(f.hidden);
    f.coverage.remove('a');expect(f.read(2)).toEqual(f.before[2]);expect(f.mesh.count).toBe(1);
  });
});
