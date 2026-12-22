import {describe,expect,it} from 'vitest';
import {buildAtlasCoverageMipmaps} from '../../../src/rendering/alphaCoverageMipmaps';

/** Two by two cells of 32 texels: thin needles, a solid leaf, an empty cell and sparse dots. */
const atlas=()=>{const data=new Uint8Array(64*64*4).fill(90);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const cell=(x>>5)+(y>>5)*2,on=cell===0?x%6===0:cell===1?(x-48)**2+(y-16)**2<150:cell===3?x%5===0&&y%3===0:false;data[(y*64+x)*4+3]=on?255:0;}return data;};
const cover=(mip:{data:Uint8Array;width:number},column:number,row:number)=>{const cell=mip.width/2;let covered=0;for(let y=0;y<cell;y++)for(let x=0;x<cell;x++)if(mip.data[((row*cell+y)*mip.width+column*cell+x)*4+3]!>=108)covered++;return covered/cell/cell;};

describe('plant atlas mips',()=>{
  const source=atlas(),before=source.slice(),mips=buildAtlasCoverageMipmaps(source,64,2,.42);
  it('has a complete chain and leaves the image itself alone',()=>{expect(mips.map(mip=>mip.width)).toEqual([64,32,16,8,4,2,1]);expect(mips[0]!.data).toEqual(before);});
  it('never loses the leaves of a thin plant, and keeps an empty cell empty',()=>{
    for(const mip of mips.slice(1,6)){expect(cover(mip,0,0),`needles at ${mip.width}`).toBeGreaterThanOrEqual(cover(mips[0]!,0,0)*.9);expect(cover(mip,1,1),`dots at ${mip.width}`).toBeGreaterThanOrEqual(cover(mips[0]!,1,1)*.9);expect(cover(mip,0,1)).toBe(0);}
  });
});
