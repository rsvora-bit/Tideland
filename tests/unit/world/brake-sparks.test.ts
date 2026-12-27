import {describe,expect,it} from 'vitest';
import {BrakeSparks,SPARKS} from '../../../src/rendering/transport/brakeSparks';
describe('sparks of a train that brakes',()=>{
  const wheel=[{x:0,y:0,z:0}],run=(s:BrakeSparks,seconds:number,speed:number,hard:number)=>{for(let i=0;i<seconds*60;i++)s.update(1/60,wheel,{x:0,y:0,z:speed},hard);};
  it('fly only at speed and under the brake, never more than the draw holds, and go out by themselves',()=>{
    let seed=7;const s=new BrakeSparks(()=>(seed=(seed*16807)%2147483647)/2147483647);run(s,1,12,0);expect(s.flying).toBe(0);expect(s.mesh.visible).toBe(false);run(s,1,SPARKS.FROM-.5,1);expect(s.flying).toBe(0);
    run(s,1.5,14,1);expect(s.flying).toBeGreaterThan(8);expect(s.flying).toBeLessThanOrEqual(SPARKS.MOST);expect(s.mesh.count).toBe(s.flying);run(s,1,0,0);expect(s.flying).toBe(0);expect(s.mesh.visible).toBe(false);s.dispose();
  });
});
