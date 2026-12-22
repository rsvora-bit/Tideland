import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {buildVegetationCellIndex,grassChunkMayOverlap,queryVegetationCells,treeFallDirection,vegetationCellIntersectsFrustum,vegetationLodForDistance,vegetationLodThresholds,worldTreeLodThresholds} from '../../../src/rendering/vegetationSpatial';

describe('vegetation spatial updates',()=>{
  it('uses the source Z as well as X for a falling tree',()=>{
    expect(treeFallDirection({x:10,z:500},{x:10,z:502})).toEqual({x:0,z:-1});
    expect(treeFallDirection({x:13,z:504},{x:10,z:500})).toEqual({x:.6,z:.8});
  });
  it('is translation invariant and finite for coincident positions',()=>{
    expect(treeFallDirection({x:3,z:4},{x:0,z:0})).toEqual(treeFallDirection({x:103,z:-96},{x:100,z:-100}));
    expect(treeFallDirection({x:1,z:1},{x:1,z:1})).toEqual({x:0,z:0});
  });
  it('includes revision 6 grass at chunk edges and excludes distant chunks',()=>{
    const center={x:0,z:0};
    expect(grassChunkMayOverlap(center,{x:29,z:0},64,3.16,3.16,1,0)).toBe(true);
    expect(grassChunkMayOverlap(center,{x:35,z:0},64,3.16,3.16,1,0)).toBe(false);
    expect(grassChunkMayOverlap(center,{x:21,z:0},40,3.16,3.16,1,0)).toBe(true);
  });
  it('includes the rotated footprint AABB for non-square structures',()=>{
    const center={x:0,z:0};
    expect(grassChunkMayOverlap(center,{x:0,z:35},64,8,2,0,1)).toBe(true);
    expect(grassChunkMayOverlap(center,{x:35,z:0},64,8,2,0,1)).toBe(false);
  });
  it('keeps stable tree identity and position coverage in 64, 128 and 256 metre cells',()=>{
    const points=[{id:'negative',x:-.01,z:-64.01},{id:'origin',x:0,z:0},{id:'edge',x:128,z:256},{id:'far',x:900,z:900}];
    for(const size of [64,128,256]){
      const cells=buildVegetationCellIndex(points.map(value=>({x:value.x,z:value.z,value})),size);
      expect([...cells.values()].flatMap(cell=>cell.items)).toEqual(points);
      expect(queryVegetationCells(cells,0,0,300,size).map(value=>value.id).sort()).toEqual(['edge','negative','origin']);
    }
  });
  it('rejects invalid cell sizes and non-finite positions',()=>{
    expect(()=>buildVegetationCellIndex([],0)).toThrow(/positive/);
    expect(()=>buildVegetationCellIndex([{x:Infinity,z:0,value:1}],64)).toThrow(/finite/);
  });
  it('filters whole tree cells against the camera frustum while retaining intersecting cells',()=>{
    const camera=new THREE.PerspectiveCamera(60,1,1,100);camera.updateMatrixWorld(true);
    const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const points=[{id:'front',x:0,y:0,z:-20},{id:'behind',x:0,y:0,z:20},{id:'edge',x:7,y:0,z:-20}];
    const cells=buildVegetationCellIndex(points.map(value=>({x:value.x,y:value.y,z:value.z,value})),10);
    const visible=queryVegetationCells(cells,0,0,40,10,cell=>vegetationCellIntersectsFrustum(cell,frustum,10));
    expect(visible.map(tree=>tree.id)).toContain('front');
    expect(visible.map(tree=>tree.id)).not.toContain('behind');
    expect(vegetationCellIntersectsFrustum([...cells.values()].find(cell=>cell.items[0]?.id==='front')!,frustum,10,0)).toBe(true);
  });
  it('uses 10 percent hysteresis at each vegetation LOD boundary',()=>{
    expect(vegetationLodForDistance(12,0,[12,24,38])).toBe(0);
    expect(vegetationLodForDistance(13.3,0,[12,24,38])).toBe(1);
    expect(vegetationLodForDistance(10.5,1,[12,24,38])).toBe(0);
    expect(vegetationLodForDistance(25,1,[12,24,38])).toBe(1);
    expect(vegetationLodForDistance(26.5,1,[12,24,38])).toBe(2);
    expect(vegetationLodForDistance(20,2,[12,24,38])).toBe(1);
    expect(vegetationLodForDistance(50,0,[12,24,38])).toBe(3);
  });
  it('scales preview LOD distances with model quality and field of view',()=>{
    expect(vegetationLodThresholds('low',90)).toEqual([9.600000000000001,19.200000000000003,30.400000000000002]);
    expect(vegetationLodThresholds('ultra',90)[0]).toBeCloseTo(13.8);
    expect(vegetationLodThresholds('high',60)[0]).toBe(18);
    expect(()=>vegetationLodThresholds('high',0)).toThrow(/FOV/);
  });
  it('uses separate deterministic ordinary-world tree LOD thresholds per preset and camera FOV',()=>{
    expect(worldTreeLodThresholds('low',90)).toEqual([34,88]);
    expect(worldTreeLodThresholds('medium',90)).toEqual([46,118]);
    expect(worldTreeLodThresholds('high',90)).toEqual([60,154]);
    expect(worldTreeLodThresholds('ultra',90)).toEqual([110,260]);
    expect(worldTreeLodThresholds('high',60)).toEqual([90,231]);
    expect(()=>worldTreeLodThresholds('high',0)).toThrow(/FOV/);
  });
});
