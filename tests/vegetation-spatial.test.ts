import {describe,expect,it} from 'vitest';
import {grassChunkMayOverlap,treeFallDirection} from '../src/rendering/vegetationSpatial';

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
});
