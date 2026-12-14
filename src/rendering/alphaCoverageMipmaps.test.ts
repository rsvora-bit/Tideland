import {describe,expect,it} from 'vitest';
import {buildAlphaCoverageMipmaps} from './alphaCoverageMipmaps';

describe('alpha-coverage-preserving mipmaps',()=>{
  it('creates a complete non-upscaled mip chain and tracks cutoff coverage',()=>{
    const width=8,height=8,pixels=new Uint8Array(width*height*4);
    for(let i=0;i<width*height;i++){pixels[i*4]=i*3;pixels[i*4+1]=i*2;pixels[i*4+2]=i;pixels[i*4+3]=i<32?0:255;}
    const mips=buildAlphaCoverageMipmaps(pixels,width,height,.5);
    expect(mips.map(({width,height})=>[width,height])).toEqual([[8,8],[4,4],[2,2],[1,1]]);
    expect(mips[0]?.coverage).toBe(.5);expect(mips[0]?.alphaScale).toBe(1);
    for(const mip of mips.slice(1))expect(Math.abs(mip.coverage-.5)).toBeLessThanOrEqual(Math.max(.005,1/(mip.width*mip.height)));
  });
  it('keeps coverage within one texel for a graduated source alpha atlas',()=>{
    const width=64,height=64,pixels=new Uint8Array(width*height*4);let seed=731942;
    for(let i=0;i<width*height;i++){seed=(1664525*seed+1013904223)>>>0;const alpha=seed>>>24;pixels.set([48,112,38,alpha],i*4);}
    const mips=buildAlphaCoverageMipmaps(pixels,width,height,.5),base=mips[0]!.coverage;
    expect(mips).toHaveLength(7);
    for(const mip of mips.slice(1))expect(Math.abs(mip.coverage-base)).toBeLessThanOrEqual(1/(mip.width*mip.height));
  });
  it('preserves transparent-edge color without dark premultiplied fringes',()=>{
    const pixels=new Uint8Array([255,40,20,255,255,40,20,255,20,220,40,0,20,220,40,0]);
    const mip=buildAlphaCoverageMipmaps(pixels,2,2,.5)[1]!;
    expect(mip.width).toBe(1);expect(mip.height).toBe(1);expect(mip.coverage).toBe(1);
    expect(mip.data[0]).toBeGreaterThan(240);expect(mip.data[1]).toBeLessThan(80);expect(mip.data[2]).toBeLessThan(40);
  });
  it('rejects invalid source layout and cutoff values',()=>{
    expect(()=>buildAlphaCoverageMipmaps(new Uint8Array(8),2,2)).toThrow('RGBA');
    expect(()=>buildAlphaCoverageMipmaps(new Uint8Array(16),2,2,1)).toThrow('threshold');
  });
});
