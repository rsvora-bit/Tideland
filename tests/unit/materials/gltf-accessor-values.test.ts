import {describe,expect,it} from 'vitest';
import {readGltfAccessorValues} from '../../../scripts/lib/gltf-accessor-values.mjs';

describe('glTF accessor decoding',()=>{
  it('preserves unsigned 32-bit vegetation indices above Float32 integer precision',()=>{
    const source=new Uint8Array(12),view=new DataView(source.buffer);
    view.setUint32(0,16_777_217,true);
    view.setUint32(4,32_000_001,true);
    view.setUint32(8,0xffff_fffe,true);
    const {values,componentBytes}=readGltfAccessorValues(source,{count:3,componentType:5125,components:1});
    expect(values).toBeInstanceOf(Uint32Array);
    expect(componentBytes).toBe(4);
    expect([...values]).toEqual([16_777_217,32_000_001,0xffff_fffe]);
  });

  it('respects byte stride when decoding interleaved float vertex attributes',()=>{
    const source=new Uint8Array(32),view=new DataView(source.buffer);
    [1,2,3,9,4,5,6,9].forEach((value,index)=>view.setFloat32(index*4,value,true));
    const {values}=readGltfAccessorValues(source,{count:2,componentType:5126,components:3,stride:16});
    expect([...values]).toEqual([1,2,3,4,5,6]);
  });

  it('rejects accessors that exceed their buffer',()=>{
    expect(()=>readGltfAccessorValues(new Uint8Array(4),{count:2,componentType:5125,components:1})).toThrow(/beyond its buffer/);
  });
});
