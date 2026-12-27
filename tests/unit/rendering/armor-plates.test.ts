import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {armoredModels,armoredPiece} from '../../../src/building/armorPlates';
import {solidBoxes,opens,isTriangle} from '../../../src/building/shapes';
import {PIECES} from '../../../src/building/rules';
import type {PieceType} from '../../../src/core/types';

const pieces=Object.keys(PIECES) as PieceType[];
describe('armoured building pieces',()=>{
  it('has both surfaces of every piece under the names the renderer looks for',()=>{const names=new Set(armoredModels().children.map(o=>o.name));for(const piece of pieces)for(const slot of ['enamel','steel'])expect(names.has(`${piece}_armored__lod0__${slot}`),`${piece} ${slot}`).toBe(true);expect(names.size).toBe(pieces.length*2);});
  it('has clean attributes and stays within a modest number of triangles',()=>{for(const piece of pieces){let triangles=0;for(const g of Object.values(armoredPiece(piece))){const n=g.getAttribute('position').count;for(const name of ['normal','uv','color'])expect(g.getAttribute(name).count,`${piece} ${name}`).toBe(n);for(const name of ['position','normal','uv'])expect([...g.getAttribute(name).array].every(Number.isFinite),`${piece} ${name}`).toBe(true);triangles+=g.index!.count/3;}expect(triangles,piece).toBeLessThan(3200);}});
  it('does not stand out of the collision boxes by more than a bolt',()=>{for(const piece of pieces){if(opens(piece)||isTriangle(piece))continue;const solid=new THREE.Box3(),box=new THREE.Box3();for(const [x,y,z,w,h,d] of solidBoxes(piece))solid.union(new THREE.Box3(new THREE.Vector3(x-w/2,y-h/2,z-d/2),new THREE.Vector3(x+w/2,y+h/2,z+d/2)));for(const g of Object.values(armoredPiece(piece))){g.computeBoundingBox();box.union(g.boundingBox!);}solid.expandByScalar(.05);expect(solid.containsBox(box),`${piece} ${JSON.stringify(box)}`).toBe(true);}});
  it('turns its faces outward: a closed core has a positive volume',()=>{for(const piece of pieces){const g=armoredPiece(piece).steel,p=g.getAttribute('position'),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();let volume=0;for(let i=0;i<g.index!.count;i+=3){a.fromBufferAttribute(p,g.index!.getX(i));b.fromBufferAttribute(p,g.index!.getX(i+1));c.fromBufferAttribute(p,g.index!.getX(i+2));volume+=a.dot(b.cross(c))/6;}expect(volume,piece).toBeGreaterThan(0);}});
});
