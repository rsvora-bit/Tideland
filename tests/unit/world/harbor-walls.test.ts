import {describe,expect,it} from 'vitest';
import {boxWalls} from '../../../src/rendering/lightPools';
import {harborWalls} from '../../../src/world/harborWalls';

describe('light on the walls of the Harbor',()=>{
  it('turns every side of a box away from its middle',()=>{for(const w of boxWalls(3,4,2,5,0,2)){const mx=(w.ax+w.bx)/2-3,mz=(w.az+w.bz)/2-4,nx=-(w.bz-w.az),nz=w.bx-w.ax;expect(mx*nx+mz*nz).toBeGreaterThan(0);}});
  it('leaves the gates of the warehouse open',()=>{for(const x of [-26.7,-17.3])expect(harborWalls().some(w=>w.az===w.bz&&Math.abs(w.az+7.68)<.01&&x>w.ax&&x<w.bx&&w.y0<4)).toBe(false);});
});
