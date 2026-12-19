// @ts-nocheck — Node built-in module typings are not part of this browser-only project.
import {describe,expect,it} from 'vitest';
import {resolveAmbientCGScale} from '../../../scripts/ambientcg-scale.mjs';

describe('ambientCG physical and approved design scales',()=>{
  it('uses provider dimensions only when both physical axes are published',()=>{
    expect(resolveAmbientCGScale({width:200,height:350,depth:0},null,'1.0.0')).toEqual({
      providerPhysicalWidthMeters:2,
      providerPhysicalHeightMeters:3.5,
      designScaleMeters:{width:2,height:3.5},
      scaleSource:'ambientCG API provider dimensions',
      scaleOverrideVersion:null,
    });
  });

  it('preserves actual zero provider dimensions and uses the exact approved override',()=>{
    expect(resolveAmbientCGScale({width:0,height:0,depth:0},{designScaleMeters:{width:3,height:3}},'1.0.0')).toEqual({
      providerPhysicalWidthMeters:null,
      providerPhysicalHeightMeters:null,
      designScaleMeters:{width:3,height:3},
      scaleSource:'owner-approved 1.0.0 material-scale-overrides.json',
      scaleOverrideVersion:'1.0.0',
    });
  });

  it('never invents a square tile when only one provider axis is available',()=>{
    expect(resolveAmbientCGScale({width:250,height:0,depth:0},null,'1.0.0')).toEqual({
      providerPhysicalWidthMeters:2.5,
      providerPhysicalHeightMeters:null,
      designScaleMeters:null,
      scaleSource:null,
      scaleOverrideVersion:null,
    });
  });

  it('uses an explicit override when provider dimensions are incomplete, without hiding published metadata',()=>{
    expect(resolveAmbientCGScale({width:250,height:0,depth:0},{designScaleMeters:{width:.35,height:.35}},'1.0.0')).toMatchObject({
      providerPhysicalWidthMeters:2.5,
      providerPhysicalHeightMeters:null,
      designScaleMeters:{width:.35,height:.35},
      scaleOverrideVersion:'1.0.0',
    });
  });

  it('rejects invalid overrides instead of falling back to an arbitrary scale',()=>{
    expect(resolveAmbientCGScale({width:0,height:0},{designScaleMeters:{width:1,height:0}},'1.0.0').designScaleMeters).toBeNull();
  });
});
