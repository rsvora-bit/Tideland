import {describe,expect,it} from 'vitest';
import {drawnSeaAt,oceanSizeFor} from '../../../src/world/oceanSurface';
describe('sea under the land',()=>{
  it('no wave of the worst storm reaches the 4 m from which the picture leaves the sea out',()=>{
    let top=-Infinity;for(let clock=0;clock<240;clock+=7)for(let x=-900;x<=900;x+=45)for(let z=-900;z<=900;z+=45)top=Math.max(top,drawnSeaAt(x,z,oceanSizeFor(1800),{clock,weather:1,storm:1,revision6:1}));
    expect(top).toBeGreaterThan(0);expect(top).toBeLessThan(3);
  });
});
