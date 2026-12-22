import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {minedGeometry,ORE_STAGES,oreStage} from '../../../src/rendering/oreVisuals';
import {projectToSurface,surfaceMarkGeometry} from '../../../src/rendering/surfaceMark';
import {driftwoodGeometry,rainCollectorGeometry} from '../../../src/rendering/campProps';
import {GatheringFeedback} from '../../../src/rendering/GatheringFeedback';
import type {ResourceNode} from '../../../src/core/types';

function boulder():THREE.BufferGeometry{
  const geometry=new THREE.IcosahedronGeometry(1,5),count=geometry.getAttribute('position').count;
  geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(count*3).fill(1),3));geometry.setAttribute('ore',new THREE.BufferAttribute(new Float32Array(count),1));geometry.setAttribute('fresh',new THREE.BufferAttribute(new Float32Array(count),1));geometry.computeBoundingBox();return geometry;
}
const volume=(geometry:THREE.BufferGeometry)=>{const g=geometry.index?geometry.toNonIndexed():geometry,p=g.getAttribute('position'),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();let sum=0;for(let i=0;i<p.count;i+=3)sum+=a.fromBufferAttribute(p,i).dot(b.fromBufferAttribute(p,i+1).cross(c.fromBufferAttribute(p,i+2)))/6;return sum;};

describe('ores wear away while they are mined',()=>{
  it('derives the stage from the saved amount only',()=>{
    expect([240,239,181,180,120,60,1].map(left=>oreStage(left,240))).toEqual([0,0,0,1,2,3,3]);expect(oreStage(0,240)).toBe(ORE_STAGES-1);expect(oreStage(5,0)).toBe(0);
  });
  it('gets visibly smaller at every stage, stays inside its first shape and is the same after a reload',()=>{
    const source=boulder(),box=source.boundingBox!;
    for(const seed of [3,10,17,24]){
      let last=volume(source);
      for(let stage=1;stage<ORE_STAGES;stage++){
        const mined=minedGeometry(source,stage,seed,box),now=volume(mined);expect(now).toBeLessThan(last*.95);expect(now).toBeGreaterThan(.1*volume(source));last=now;
        const p=mined.getAttribute('position');for(let i=0;i<p.count;i++)expect(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))).toBeLessThan(1.35);
        expect(mined.boundingBox!.min.y).toBeLessThan(-.5);
        expect([...minedGeometry(source,stage,seed,box).getAttribute('position').array]).toEqual([...p.array]);
      }
    }
  });
});

describe('weak-spot cross lies on the surface',()=>{
  const mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(1,5),new THREE.MeshBasicMaterial());mesh.position.set(12,3,-8);mesh.rotation.set(.4,2.9,.2);mesh.updateMatrixWorld(true);
  it('keeps every corner of the mark on the rock, whatever way the surface faces',()=>{
    for(const n of [[1,0,0],[0,1,0],[0,-1,0],[-.6,.5,.6],[.1,.99,.05],[0,.2,-1]]){
      const normal=new THREE.Vector3(...n as [number,number,number]).normalize(),geometry=surfaceMarkGeometry(mesh.position.clone().add(normal),normal,.3,mesh),p=geometry.getAttribute('position');
      expect(p.count).toBeGreaterThan(5);let area=0;const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
      for(let i=0;i<p.count;i++)expect(Math.abs(a.fromBufferAttribute(p,i).distanceTo(mesh.position)-1)).toBeLessThan(.012);
      for(let i=0;i<p.count;i+=3)area+=a.fromBufferAttribute(p,i).sub(c.fromBufferAttribute(p,i+2)).cross(b.fromBufferAttribute(p,i+1).sub(c)).length()/2;
      expect(area).toBeGreaterThan(.3*.3*.97);expect(area).toBeLessThan(.3*.3*1.08);
    }
  });
  it('moves back onto the rock when the piece under it broke off, and is gone with the rock',()=>{
    const scene=new THREE.Scene(),fx=new GatheringFeedback(scene),node:ResourceNode={id:'ore',kind:'metal',position:{x:12,y:3,z:-8},capacity:180,remaining:90,rotation:0,scale:1},normal=new THREE.Vector3(0,0,1);
    fx.onHit(node,{x:12,y:3,z:-7},false,false,normal,mesh);expect(fx.spotPosition('ore')!.z).toBeCloseTo(-6.988,2);
    mesh.scale.setScalar(.7);mesh.updateMatrixWorld(true);fx.onHit(node,{x:12.4,y:3,z:-7.3},false,false,normal,mesh);expect(fx.spotPosition('ore')!.z).toBeCloseTo(-7.288,2);
    expect(projectToSurface(new THREE.Vector3(30,3,-8),normal,mesh)).toBeNull();
    fx.onHit(node,{x:12,y:3,z:-7.3},false,true,normal,mesh);expect(fx.spotPosition('ore')).toBeNull();mesh.scale.setScalar(1);fx.dispose();expect(scene.children).toHaveLength(0);
  });
});

describe('driftwood and rain barrel models',()=>{
  it('stay inside the boxes the game already uses and are light',()=>{
    const collector=rainCollectorGeometry(),solid=collector.wood.boundingBox!;expect(Math.max(solid.max.x,-solid.min.x,solid.max.z,-solid.min.z)).toBeLessThan(.44);expect(solid.max.y).toBeLessThanOrEqual(.881);expect(solid.min.y).toBeGreaterThanOrEqual(0);
    for(let i=0;i<3;i++){const log=driftwoodGeometry(i),size=log.boundingBox!.getSize(new THREE.Vector3());expect(size.x).toBeGreaterThan(1.4);expect(size.x).toBeLessThan(2.1);expect(log.boundingBox!.min.y).toBeLessThan(.02);expect(log.getAttribute('position').count/3).toBeLessThan(800);}
  });
});
