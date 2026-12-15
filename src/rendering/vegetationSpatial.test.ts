import {describe,expect,it} from 'vitest';
import {
  buildVegetationCellIndex,
  grassChunkMayOverlap,
  queryVegetationCells,
  treeFallDirection,
  vegetationLodForDistance,
  worldTreeLodThresholds,
} from './vegetationSpatial';

describe('vegetation spatial helpers',()=>{
  it('keeps tree LOD hysteresis stable on both sides of each authored boundary',()=>{
    const thresholds=[60,154];
    expect(vegetationLodForDistance(66,0,thresholds)).toBe(0);
    expect(vegetationLodForDistance(66.01,0,thresholds)).toBe(1);
    expect(vegetationLodForDistance(54,1,thresholds)).toBe(1);
    expect(vegetationLodForDistance(53.99,1,thresholds)).toBe(0);
    expect(vegetationLodForDistance(169.4,1,thresholds)).toBe(1);
    expect(vegetationLodForDistance(169.41,1,thresholds)).toBe(2);
    expect(vegetationLodForDistance(138.6,2,thresholds)).toBe(2);
    expect(vegetationLodForDistance(138.59,2,thresholds)).toBe(1);
  });

  it('derives ordinary tree LOD thresholds from preset and clamped camera FOV',()=>{
    expect(worldTreeLodThresholds('high',90)).toEqual([60,154]);
    expect(worldTreeLodThresholds('low',90)).toEqual([34,88]);
    expect(worldTreeLodThresholds('ultra',45)).toEqual([156,396]);
    expect(worldTreeLodThresholds('medium',120)).toEqual([34.5,88.5]);
    expect(()=>worldTreeLodThresholds('high',Number.NaN)).toThrow('Camera FOV must be positive');
  });

  it('builds a deterministic index across negative and positive world coordinates',()=>{
    const points=[
      {x:-.1,y:2,z:0,value:'west'},
      {x:1,y:5,z:2,value:'center'},
      {x:20,y:-3,z:0,value:'east'},
    ];
    const index=buildVegetationCellIndex(points,10);
    expect([...index.keys()]).toEqual(['-1:0','0:0','2:0']);
    expect(index.get('0:0')).toMatchObject({minY:5,maxY:5,items:['center']});
    expect(queryVegetationCells(index,0,0,10,10)).toEqual(['west','center']);
    expect(queryVegetationCells(index,0,0,10,10,cell=>cell.x===0)).toEqual(['center']);
  });

  it('rejects invalid LOD and vegetation-cell input instead of silently corrupting batches',()=>{
    expect(()=>vegetationLodForDistance(-1,0,[60,154])).toThrow('Invalid vegetation LOD query');
    expect(()=>vegetationLodForDistance(10,0,[154,60])).toThrow('Vegetation LOD thresholds must increase');
    expect(()=>buildVegetationCellIndex([],0)).toThrow('Vegetation cell size must be positive');
    expect(()=>buildVegetationCellIndex([{x:Number.NaN,z:0,value:1}],10)).toThrow('Vegetation positions must be finite');
    expect(()=>queryVegetationCells(new Map(),0,0,-1,10)).toThrow('Invalid vegetation cell query');
  });

  it('normalizes falling-tree direction and handles coincident positions',()=>{
    expect(treeFallDirection({x:3,z:4},{x:0,z:0})).toEqual({x:.6,z:.8});
    expect(treeFallDirection({x:2,z:2},{x:2,z:2})).toEqual({x:0,z:0});
  });

  it('keeps rotated grass chunk overlap conservative at cell edges',()=>{
    expect(grassChunkMayOverlap({x:0,z:0},{x:8,z:0},10,8,2,1,0)).toBe(true);
    expect(grassChunkMayOverlap({x:0,z:0},{x:20,z:0},10,2,2,1,0)).toBe(false);
    expect(grassChunkMayOverlap({x:0,z:0},{x:0,z:7},10,2,8,Math.SQRT1_2,Math.SQRT1_2)).toBe(true);
  });
});
