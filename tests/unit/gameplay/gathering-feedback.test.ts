import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {GatheringFeedback} from '../../../src/rendering/GatheringFeedback';
import type {ResourceNode} from '../../../src/core/types';

describe('gathering weak spots',()=>{
  it('creates a target after the first hit and recognizes a centered weak-spot strike',()=>{
    const scene=new THREE.Scene(),fx=new GatheringFeedback(scene),camera=new THREE.PerspectiveCamera();camera.position.set(0,2,5);
    const tree:ResourceNode={id:'tree-test',kind:'tree',position:{x:0,y:0,z:0},capacity:300,remaining:300,rotation:0,scale:1};
    const surfaceNormal=new THREE.Vector3(0,0,1);fx.onHit(tree,{x:0,y:1.6,z:0},false,false,surfaceNormal);const spot=fx.spotPosition(tree.id);expect(spot).not.toBeNull();
    expect(spot!.x).toBeCloseTo(0);expect(spot!.y).toBeCloseTo(1.6);expect(spot!.z).toBeCloseTo(.012);
    const origin=camera.position.clone(),target=new THREE.Vector3(spot!.x,spot!.y,spot!.z),ray=new THREE.Ray(origin,target.sub(origin).normalize());
    expect(fx.capture(tree,ray,new THREE.Vector3(0,1.6,0)).weakSpot).toBe(true);
    const nearerPoint=ray.at(2,new THREE.Vector3());
    expect(fx.capture(tree,ray,nearerPoint).weakSpot).toBe(false);
    const before={...spot!};fx.onHit(tree,{x:before.x,y:before.y,z:before.z},true,false,surfaceNormal);const moved=fx.spotPosition(tree.id)!;
    const continuity=Math.hypot(moved.x-before.x,moved.y-before.y,moved.z-before.z);
    expect(continuity).toBeGreaterThan(.06);expect(continuity).toBeLessThan(.12);expect(Math.abs(moved.y-before.y)).toBeLessThan(.001);fx.dispose();
  });

  it('never hangs a mark over the edge of a rock: the centre and the strokes can be struck from where the player stands',()=>{
    const scene=new THREE.Scene(),fx=new GatheringFeedback(scene),eye=new THREE.Vector3(.4,1.65,2.1);
    // An uneven rock with sharp shoulders, like a worn ore.
    const geometry=new THREE.IcosahedronGeometry(.75,2),p=geometry.getAttribute('position');for(let i=0;i<p.count;i++){const k=1+.22*Math.sin(p.getX(i)*9)*Math.cos(p.getY(i)*7+p.getZ(i)*5);p.setXYZ(i,p.getX(i)*k*.8,p.getY(i)*k,p.getZ(i)*k*.7);}geometry.computeVertexNormals();
    const rock=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());rock.position.y=.7;rock.updateMatrixWorld(true);let moves=0;
    for(let n=0;n<12;n++){const node:ResourceNode={id:`ore-${n}`,kind:'hqmetal',position:{x:0,y:0,z:0},capacity:300,remaining:300,rotation:0,scale:1};fx.offer(node,rock,eye,.016);
      for(let i=0;i<8;i++){const at=fx.markForTest(node.id)!,centre=new THREE.Vector3(...at.position as [number,number,number]),ray=new THREE.Raycaster(eye,centre.clone().sub(eye).normalize()),hit=ray.intersectObject(rock,false)[0];
        expect(hit,`${node.id} ${i}`).toBeTruthy();expect(fx.capture(node,ray.ray,hit!.point).weakSpot).toBe(true);
        const right=new THREE.Vector3().crossVectors(ray.ray.direction,new THREE.Vector3(0,1,0)).normalize();let ends=0;for(const side of [-.1,.1]){const look=new THREE.Raycaster(eye,centre.clone().addScaledVector(right,side).sub(eye).normalize());if(look.intersectObject(rock,false)[0])ends++;}expect(ends).toBe(2);
        const next=fx.onHit(node,hit!.point,true,false,hit!.face!.normal,rock);if(next)moves++;}}
    expect(moves).toBeGreaterThan(80);fx.dispose();
  });

  it('uses explicit tool yields and a 50 percent weak-spot bonus in simulation',()=>{
    // Behaviour is covered in simulation.test.ts; this test guards renderer lifecycle only.
    const scene=new THREE.Scene(),fx=new GatheringFeedback(scene);fx.clear();fx.dispose();expect(scene.children).toHaveLength(0);
  });
});
