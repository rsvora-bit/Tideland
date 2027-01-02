import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {HorseTack,oneHand,reinPoint} from '../../../src/rendering/craft/horseTack';

/** Two boxes where the gloves of the bicycle rider are. */
function gloves():THREE.BufferGeometry{const a=new THREE.BoxGeometry(.08,.08,.08).toNonIndexed(),b=a.clone(),p:number[]=[],n:number[]=[];for(const [g,s] of [[a,-1],[b,1]] as const){g.translate(s*.296,1.0165,-.176);p.push(...g.getAttribute('position').array);n.push(...g.getAttribute('normal').array);}const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.Float32BufferAttribute(p,3));out.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));return out;}
describe('the reins of a horse',()=>{
  it('takes each hand apart from the pair with its grip in the origin',()=>{for(const s of [-1,1] as const){const g=oneHand(gloves(),s);g.computeBoundingBox();const c=g.boundingBox!.getCenter(new THREE.Vector3());expect(g.getAttribute('position').count).toBe(36);expect(c.length()).toBeLessThan(1e-6);}});
  it('runs from the bit to the hand and hangs between them',()=>{const a=new THREE.Vector3(0,1.5,-1.3),b=new THREE.Vector3(.1,1.9,-.4),out=new THREE.Vector3();expect(reinPoint(a,b,0,out).distanceTo(a)).toBeLessThan(1e-9);expect(reinPoint(a,b,1,out).distanceTo(b)).toBeLessThan(1e-9);expect(reinPoint(a,b,.5,out).y).toBeLessThan(1.7);});
  it('shows the hands only while somebody rides',()=>{const tack=new HorseTack([{geometry:gloves(),material:new THREE.MeshBasicMaterial()}]),head=new THREE.Object3D();head.position.set(0,1.9,-.8);expect(tack.hands.visible).toBe(false);tack.hold(new THREE.Vector3(5,2,3),new THREE.Quaternion(),head,.5,0);expect(tack.hands.visible).toBe(true);
    const reins=tack.hands.getObjectByName('Reins') as THREE.Mesh;expect([...reins.geometry.getAttribute('position').array].every(Number.isFinite)).toBe(true);tack.hide();expect(tack.hands.visible).toBe(false);tack.dispose();});
});
