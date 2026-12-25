import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {EyeView} from '../../../src/rendering/eyeView';
import {GatheringFeedback} from '../../../src/rendering/GatheringFeedback';
import {weldEqual} from '../../../src/rendering/oreVisuals';
import type {ResourceNode} from '../../../src/core/types';

const rock=(detail:number)=>{const geometry=new THREE.IcosahedronGeometry(1,detail),p=geometry.getAttribute('position');for(let i=0;i<p.count;i++){const w=1+.12*Math.sin(p.getX(i)*7)+.1*Math.sin(p.getZ(i)*9+p.getY(i)*5);p.setXYZ(i,p.getX(i)*w,p.getY(i)*w*.8,p.getZ(i)*w);}geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());mesh.position.set(12,3,-8);mesh.rotation.set(.2,1.4,.1);mesh.updateMatrixWorld(true);return mesh;};

describe('what one eye sees of a rock',()=>{
  it('finds the same places as an ordinary ray cast',()=>{
    const mesh=rock(12);
    for(const eye of [new THREE.Vector3(12.3,4.4,-5.6),new THREE.Vector3(10.6,3.2,-8.4),new THREE.Vector3(12,5.6,-8)]){
      const view=new EyeView(mesh,eye,4.2),ray=new THREE.Raycaster();ray.far=3.6;let hits=0;
      for(let i=0;i<500;i++){
        const direction=new THREE.Vector3(12+Math.sin(i*1.7)*1.6,3+Math.sin(i*2.9)*1.3,-8+Math.sin(i*4.3)*1.6).sub(eye).normalize();ray.set(eye,direction);const plain=ray.intersectObject(mesh,false)[0]??null,fast=view.cast(direction,3.6);
        expect(!!fast,`ray ${i}`).toBe(!!plain);if(!plain||!fast)continue;hits++;expect(fast.point.distanceTo(plain.point)).toBeLessThan(1e-3);
        expect(fast.normal.dot(plain.face!.normal.clone().transformDirection(mesh.matrixWorld))).toBeGreaterThan(.999);
      }
      expect(hits).toBeGreaterThan(100);
    }
  });
  it('sees nothing behind the eye or out of reach',()=>{
    const mesh=rock(4),view=new EyeView(mesh,new THREE.Vector3(12,3,-5),4.2);expect(view.cast(new THREE.Vector3(0,0,1),3.6)).toBeNull();expect(view.cast(new THREE.Vector3(0,0,-1),3.6)).not.toBeNull();expect(view.cast(new THREE.Vector3(0,0,-1),.5)).toBeNull();
  });
});
describe('a precise strike stays cheap',()=>{
  const node:ResourceNode={id:'ore',kind:'metal',position:{x:12,y:2.2,z:-8},capacity:900,remaining:900,rotation:0,scale:1};
  it('walks through the triangles of the rock once, not once for every ray',()=>{
    const mesh=rock(20),fx=new GatheringFeedback(new THREE.Scene()),eye=new THREE.Vector3(12.2,4.1,-5.4);let casts=0;const real=mesh.raycast.bind(mesh);mesh.raycast=(ray,out)=>{casts++;real(ray,out);};
    fx.offer(node,mesh,eye,.016);const first=fx.spotPosition('ore')!;expect(first).not.toBeNull();const next=fx.onHit(node,first,true,false,new THREE.Vector3(0,0,1),mesh);expect(next).not.toBeNull();expect(casts).toBe(0);fx.dispose();
  });
  it('uses the materials of faded scuffs again and leaves nothing behind',()=>{
    const scene=new THREE.Scene(),fx=new GatheringFeedback(scene),mesh=rock(6),camera=new THREE.PerspectiveCamera(),used=new Set<THREE.Material>();
    for(let i=0;i<8;i++){fx.onHit(node,{x:12,y:3,z:-7},false,false,new THREE.Vector3(0,0,1),mesh);const scuff=scene.children.find(o=>o.name==='Gathering hit mark') as THREE.Mesh;used.add(scuff.material as THREE.Material);fx.update(.6,camera);}
    expect(used.size).toBe(1);fx.warm(true);expect(scene.children.filter(o=>o.name==='Strike mark warm-up')).toHaveLength(2);fx.dispose();expect(scene.children).toHaveLength(0);
  });
});
it('welds equal corners only and keeps every triangle',()=>{
  const loose=new THREE.BoxGeometry(1,1,1,3,3,3).toNonIndexed();loose.deleteAttribute('uv');const welded=weldEqual(loose);
  expect(welded.index!.count).toBe(loose.getAttribute('position').count);expect(welded.getAttribute('position').count).toBe(6*16);
  const again=welded.toNonIndexed().getAttribute('position').array,before=loose.getAttribute('position').array;for(let i=0;i<before.length;i++)expect(again[i]).toBeCloseTo(before[i]!,5);
});
