import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {RepeatedProps,REPEATED_LAYER,seesRepeated} from '../../../src/rendering/repeatedProps';

const wood=new THREE.MeshStandardMaterial(),iron=new THREE.MeshStandardMaterial();
function crate(x:number,z:number){const group=new THREE.Group();group.position.set(x,0,z);const body=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),wood),lid=new THREE.Mesh(new THREE.BoxGeometry(1,.1,1),iron);body.name='body';lid.name='lid';lid.position.y=.55;body.castShadow=lid.castShadow=true;group.add(body,lid);return group;}
function world(at:[number,number][]){const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,2000),repeats=new RepeatedProps(scene),crates=at.map(([x,z])=>{const c=crate(x,z);scene.add(c);repeats.add(c,'crate');return c;});camera.updateMatrixWorld();scene.updateMatrixWorld();const drawn=()=>{scene.updateMatrixWorld();repeats.update(camera);return (repeats.group.children as THREE.InstancedMesh[]).map(m=>m.visible?m.count:0);};return {scene,camera,repeats,crates,drawn};}

describe('equal models drawn together',()=>{
  it('needs one mesh for each part, however many crates stand there, and grows past its first size',()=>{
    const w=world(Array.from({length:30},(_,i)=>[i-15,-40] as [number,number]));expect(w.drawn()).toEqual([30,30]);expect(w.repeats.stats).toEqual({models:30,parts:60,batches:2,drawn:2});
  });
  it('leaves out what is far behind the player and what is too small to see, and keeps near shadows',()=>{
    const w=world([[0,-10],[0,30],[0,200],[0,-1500]]);expect(w.drawn()).toEqual([2,2]);
  });
  it('follows a moving lid and a hidden model',()=>{
    const w=world([[0,-10],[2,-10]]),lid=w.crates[0]!.children[1]!;lid.position.y=3;w.drawn();const m=new THREE.Matrix4();(w.repeats.group.children[1] as THREE.InstancedMesh).getMatrixAt(0,m);expect(m.elements[13]).toBeCloseTo(3);
    w.crates[1]!.visible=false;expect(w.drawn()).toEqual([1,1]);
  });
  it('is still hit by the rays of the game, and only drawn once',()=>{
    const w=world([[0,-10]]),ray=seesRepeated(new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1)));expect(ray.intersectObject(w.crates[0]!,true)[0]?.object.name).toBe('body');
    expect(w.crates[0]!.children[0]!.layers.isEnabled(REPEATED_LAYER)).toBe(true);expect(w.crates[0]!.children[0]!.layers.test(w.camera.layers)).toBe(false);
  });
  it('gives a model back before it falls apart and leaves nothing behind',()=>{
    const w=world([[0,-10],[2,-10]]);w.repeats.remove(w.crates[0]!);expect(w.crates[0]!.children[0]!.layers.test(w.camera.layers)).toBe(true);expect(w.drawn()).toEqual([1,1]);
    w.repeats.remove(w.crates[1]!);expect(w.repeats.group.children).toHaveLength(0);w.repeats.dispose();expect(w.scene.children.includes(w.repeats.group)).toBe(false);
  });
});
