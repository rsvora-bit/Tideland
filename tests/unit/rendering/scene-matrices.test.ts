import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {thriftyMatrices} from '../../../src/rendering/sceneMatrices';

const place=(o:THREE.Object3D)=>o.matrixWorld.elements.slice(12,15);
describe('thrifty matrices of the scene',()=>{
  it('gives every visible object the matrix three.js would, whatever moves',()=>{
    let seed=3;const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};const make=()=>{const scene=new THREE.Scene(),all:THREE.Object3D[]=[];for(let i=0;i<120;i++){const o=new THREE.Group();(i%4?all[Math.floor(i*.618)%all.length]!:scene).add(o);all.push(o);if(i%11===0)o.matrixAutoUpdate=false;}return{scene,all};};
    const a=make(),b=make();thriftyMatrices(a.scene);
    for(let frame=0;frame<60;frame++){for(let k=0;k<12;k++){const i=Math.floor(random()*120),what=Math.floor(random()*5),v=random()*9;for(const {all} of [a,b]){const o=all[i]!;if(what===0)o.position.x=v;else if(what===1)o.rotation.y=v;else if(what===2)o.scale.setScalar(.5+v);else if(what===3)o.visible=!o.visible;else{o.position.z=v;o.updateMatrix();}}}
      a.scene.updateMatrixWorld();b.scene.updateMatrixWorld();a.all.forEach((o,i)=>{let seen=true;for(let p:THREE.Object3D|null=o;p;p=p.parent)seen&&=p.visible;if(seen)o.matrixWorld.elements.forEach((v,k)=>expect(v).toBeCloseTo(b.all[i]!.matrixWorld.elements[k]!,9));});}
  });
  it('catches up when a hidden object is shown again',()=>{const scene=new THREE.Scene(),p=new THREE.Group(),c=new THREE.Group();c.matrixAutoUpdate=false;p.add(c);scene.add(p);thriftyMatrices(scene);scene.updateMatrixWorld();c.visible=false;p.position.x=5;scene.updateMatrixWorld();c.visible=true;scene.updateMatrixWorld();expect(place(c)).toEqual([5,0,0]);});
  it('keeps hidden objects right from the start and at most a few frames behind',()=>{const scene=new THREE.Scene(),p=new THREE.Group(),c=new THREE.Group();p.position.x=3;c.position.y=2;p.visible=false;p.add(c);scene.add(p);thriftyMatrices(scene);scene.updateMatrixWorld();expect(place(c)).toEqual([3,2,0]);p.position.x=8;for(let i=0;i<16;i++)scene.updateMatrixWorld();expect(place(c)).toEqual([8,2,0]);});
  it('leaves kinds with their own update alone',()=>{const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();scene.add(camera);thriftyMatrices(scene);camera.position.z=7;scene.updateMatrixWorld();expect(camera.matrixWorldInverse.elements[14]).toBeCloseTo(-7);});
});
