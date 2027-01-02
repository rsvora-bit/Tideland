import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {CLOTH,dyeCloth} from '../../../src/combat/fauna/traderCloth';

const piece=(name:string,shape:THREE.BufferGeometry)=>{const mesh=new THREE.Mesh(shape);mesh.name=name;return mesh;};
const shape=()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array([60,60,50,255,30,30,25,255,60,60,50,128]),4,true));return g;};
describe('clothes of the traders',()=>{
  it('dyes only the canvas of one person and keeps shades and wear',()=>{
    const shared=shape(),canvas=piece('islandScavenger__lod0__canvas',shared),skin=piece('islandScavenger__lod0__skin',shared),made=dyeCloth([[canvas,skin]],CLOTH.trader1!),c=canvas.geometry.getAttribute('color');
    expect(made).toEqual([canvas.geometry]);expect(canvas.geometry).not.toBe(shared);expect(skin.geometry).toBe(shared);expect(shared.getAttribute('color').getX(0)).toBeCloseTo(60/255,3);
    expect(c.getZ(0)).toBeGreaterThan(c.getX(0)*1.5);expect(c.getZ(1)).toBeLessThan(c.getZ(0));expect(c.getW(2)).toBeCloseTo(128/255,2);
  });
  it('gives every keeper a colour of their own',()=>{expect(Object.keys(CLOTH)).toEqual(['trader0','trader1','trader2']);expect(new Set(Object.values(CLOTH).map(String)).size).toBe(3);});
});
