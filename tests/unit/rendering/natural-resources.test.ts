import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {berryClusterGeometry,fullerBush} from '../../../src/rendering/berryVisuals';
import {driftwoodGeometry,fallenTrunkGeometry,strandedBranchGeometry,WOOD_FAR,WOOD_NEAR} from '../../../src/rendering/woodVisuals';
import {minedGeometry,visibleBounds} from '../../../src/rendering/oreVisuals';
const triangles=(g:THREE.BufferGeometry)=>(g.index?.count??g.getAttribute('position').count)/3;
/** A rock whose foot continues below the ground, like the authored ores. */
function outcrop(){const g=new THREE.SphereGeometry(1,28,20);g.scale(1,1,1);g.deleteAttribute('uv');const n=g.getAttribute('position').count;g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3).fill(1),3));g.setAttribute('ore',new THREE.BufferAttribute(new Float32Array(n),1));g.setAttribute('fresh',new THREE.BufferAttribute(new Float32Array(n),1));return g;}
describe('natural resource models',()=>{
  it('wood keeps its size in every detail level, has closed pale breaks and no degenerate data',()=>{
    for(let i=0;i<3;i++){const near=driftwoodGeometry(i,WOOD_NEAR),far=driftwoodGeometry(i,WOOD_FAR),a=near.boundingBox!.getSize(new THREE.Vector3()),b=far.boundingBox!.getSize(new THREE.Vector3());expect(a.distanceTo(b)).toBeLessThan(.3);expect(triangles(near)).toBeLessThan(3200);expect(triangles(far)).toBeLessThan(400);
      const cut=near.getAttribute('cut').array as Float32Array;expect(cut.some(v=>v===1)).toBe(true);expect([...near.getAttribute('position').array].every(Number.isFinite)).toBe(true);expect([...near.getAttribute('normal').array].every(Number.isFinite)).toBe(true);}
    expect(fallenTrunkGeometry(WOOD_FAR).boundingBox!.getSize(new THREE.Vector3()).z).toBeGreaterThan(2.3);expect(strandedBranchGeometry(WOOD_FAR).boundingBox!.getSize(new THREE.Vector3()).x).toBeGreaterThan(1.8);
  });
  it('berries are small, plentiful and hang on the bush',()=>{
    const bush=fullerBush(new THREE.IcosahedronGeometry(.45,3).translate(0,.5,0)),fruit=berryClusterGeometry(bush,5);bush.computeBoundingBox();
    expect(bush.boundingBox!.clone().expandByScalar(.08).containsBox(fruit.boundingBox!)).toBe(true);expect(triangles(fruit)).toBeGreaterThan(60*70);expect(triangles(fruit)).toBeLessThan(14000);
    expect(triangles(berryClusterGeometry(bush,5,30,false))).toBeLessThan(1300);
  });
  it('a mined ore gets lower above the ground, keeps its buried foot and leaves rubble',()=>{
    const source=outcrop(),box=visibleBounds(source);expect(box.min.y).toBeGreaterThan(-.05);let height=box.max.y;
    for(const stage of [1,2,3]){const mined=minedGeometry(source,stage,7,box),now=visibleBounds(mined);expect(now.max.y).toBeLessThan(height);height=now.max.y;mined.computeBoundingBox();expect(mined.boundingBox!.min.y).toBeLessThan(-.7);expect((mined.getAttribute('fresh').array as Float32Array).some(v=>v===1)).toBe(true);}
  });
});
