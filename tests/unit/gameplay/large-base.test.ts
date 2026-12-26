import {describe,expect,it} from 'vitest';
import {findBuildCandidate,largeBase,supportOf} from '../../fixtures/largeBase';
import {supportValues} from '../../../src/building/support';

describe('a base of 400 pieces',()=>{
  const base=largeBase({x:0,y:1,z:0});
  it('is built by the rules and every piece is held',()=>{
    const kinds=new Set(base.map(p=>p.pieceType)),held=supportValues(base);
    expect(base.length).toBe(400);expect([...held.values()].filter(v=>v>=.12).length).toBe(400);
    for(const kind of ['foundation','wall','doorway','door','window','shutter','floor'])expect(kinds).toContain(kind);
  });
  it('checks a new piece quickly',()=>{
    const times:number[]=[];for(let i=0;i<240;i++){const target={x:(i%24)*1.1-1,y:3.6+(i%2)*2.8,z:(i%17)*.9},start=performance.now();const c=findBuildCandidate('wall',target,i%4*Math.PI/2,base,()=>1.1,()=>999,{x:target.x+2,y:target.y,z:target.z});supportOf(c,base);times.push(performance.now()-start);}
    times.sort((a,b)=>a-b);const median=times[120]!,p95=times[228]!;console.log(`placement check at 400 pieces: median ${median.toFixed(3)} ms, p95 ${p95.toFixed(3)} ms`);
    // The limit is 1 ms on the reference Mac; shared runners are slower and only show a check that grew out of hand.
    expect(median).toBeLessThan(5);
  });
});
