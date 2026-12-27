import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {boardCell,gatherDevelopmentPieces} from '../../../src/rendering/developmentGather';

const scene=()=>{const root=new THREE.Group(),yards=new THREE.Group(),a=new THREE.MeshStandardMaterial(),b=new THREE.MeshStandardMaterial();yards.name='Development Island yards';root.add(yards);
  for(let i=0;i<9;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),i%2?a:b);m.position.set(i*4,1,0);m.rotation.y=i;m.castShadow=true;yards.add(m);}const sample=new THREE.Mesh(new THREE.SphereGeometry(1),a);sample.userData.materialSample={style:'metal'};yards.add(sample);return{root,yards,sample};};
describe('gathered pieces of the test yards',()=>{
  it('draws all pieces with one call for each material, in the same places, and leaves samples alone',()=>{
    const {root,yards,sample}=scene(),before=new THREE.Box3();for(const m of yards.children)if(m!==sample)before.expandByObject(m,true);const g=gatherDevelopmentPieces(root)!,after=new THREE.Box3().setFromObject(g.root,true);
    expect(g.root.children).toHaveLength(2);expect(g.pieces).toHaveLength(9);expect(sample.visible).toBe(true);expect(after.min.distanceTo(before.min)).toBeLessThan(1e-4);expect(after.max.distanceTo(before.max)).toBeLessThan(1e-4);expect(g.pieces.every(p=>!p.visible)).toBe(true);
    let triangles=0;g.root.traverse(o=>{if(o instanceof THREE.Mesh)triangles+=o.geometry.getAttribute('position').count/3;});expect(triangles).toBe(9*12);g.dispose();expect(g.pieces.every(p=>p.visible)).toBe(true);expect(g.root.parent).toBeNull();
  });
  it('gives every board a cell of its own on the sheet',()=>{const seen=new Set<string>();for(let i=0;i<10;i++){const c=boardCell(i,3);expect(c.x+c.w).toBeLessThanOrEqual(1);expect(c.y).toBeGreaterThanOrEqual(-1e-9);seen.add(`${c.x},${c.y.toFixed(3)}`);}expect(seen.size).toBe(10);});
});
