import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {understoryGeometry} from '../../src/rendering/envArt/v4Understory';
import {COVER_RULES} from '../../src/rendering/nature/groundCover';

const plant=(name:string)=>{const root=new THREE.Group();for(const lod of [0,1,2]){const g=new THREE.PlaneGeometry(1,1),mesh=new THREE.Mesh(g);mesh.name=`${name}__lod${lod}__foliage`;root.add(mesh);}return root;};
describe('reeds',()=>{
  it('carry real seed heads that stay slim and get cheaper with distance',()=>{
    const count=([0,1,2] as const).map(lod=>understoryGeometry(plant('reed_a'),'reed_a',lod).index!.count/3);
    expect(count[0]).toBeGreaterThan(count[1]!);expect(count[1]).toBeGreaterThan(count[2]!);expect(count[0]).toBeLessThan(1200);
    expect(understoryGeometry(plant('grass_a'),'grass_a',0).index!.count/3).toBe(2);
  });
});
describe('snow',()=>{
  it('keeps every green plant and moss off white ground',()=>{
    const white={band:'inland',height:60,slope:.1,snow:.95,forest:.6,marsh:.6,arid:0,dry:.5} as unknown as Parameters<(typeof COVER_RULES)[number]['where']>[0];
    for(const rule of COVER_RULES)if(/moss|fern|grass|meadow|flower|bilberry|heather|reed|leaf/.test(rule.asset))expect(rule.where(white),rule.asset).toBeLessThan(.02);
  });
});
