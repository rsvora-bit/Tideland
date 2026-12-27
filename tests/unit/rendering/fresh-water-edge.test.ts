import {describe,expect,it} from 'vitest';
import {freshWaterGeometries} from '../../../src/rendering/FreshWaterSurface';
import {hangingWater} from '../../../src/qa/leakScan';
import * as THREE from 'three';
import type {FreshWaterPlan} from '../../../src/world/freshWater';
describe('edges of fresh water',()=>{
  const lake={x:20,z:20,rx:9,rz:9,level:12,deep:1.6},plan={lakes:[lake],streams:[]} as FreshWaterPlan;
  it('dips into a bank that was cut lower than the water',()=>{
    /* a road cut on the east side leaves the ground far below the level */const ground=(x:number,z:number)=>x>27?9:Math.hypot(x-20,z-20)<9?10.4:12.4,meshes=freshWaterGeometries(plan,ground,.8).map(g=>new THREE.Mesh(g));
    expect(meshes.length).toBeGreaterThan(0);expect(hangingWater(meshes,ground).metres).toBe(0);
  });
});
