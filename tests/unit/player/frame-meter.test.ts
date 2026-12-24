import {describe,expect,it} from 'vitest';
import {FrameMeter} from '../../../src/diagnostics/FrameMeter';
import {summarizeFrames} from '../../../src/benchmark/metrics';

describe('FrameMeter',()=>{
  it('follows a change of load within half a second, while the ten-second values keep their history',()=>{
    const m=new FrameMeter();let t=0;for(let i=0;i<300;i++){m.begin(t,t,true);m.end(t+4);t+=1000/60;}
    expect(m.recent().fps).toBeCloseTo(60,0);expect(m.recent().cpuMs).toBeCloseTo(4,5);
    for(let i=0;i<16;i++){m.begin(t,t,true);m.end(t+21);t+=1000/30;}
    const now=m.recent();expect(now.fps).toBeLessThan(32);expect(now.cpuMs).toBeGreaterThan(18);expect(now.budgetMs).toBeCloseTo(1000/60,0);
    const long=summarizeFrames(m.snapshot());expect(long.averageFps).toBeGreaterThan(50);expect(long.onePercentLow).toBeCloseTo(30,0);
  });
  it('counts spare frames that carry the stamp of the next refresh',()=>{
    // 60 Hz, three frames a refresh; the loop clamps both spare stamps to the coming refresh.
    const m=new FrameMeter(),step=1000/60;for(let r=0;r<120;r++){const at=r*step;m.begin(at,at,false);m.end(at+3);m.begin(at+step,at+step/3,false,true);m.end(at+step/3+3);m.begin(at+step,at+step*2/3,false,true);m.end(at+step*2/3+3);}
    const now=m.recent();expect(now.fps).toBeCloseTo(180,-1);expect(now.screenFps).toBeGreaterThan(55);expect(now.screenFps).toBeLessThan(66);expect(now.frameMs).toBeCloseTo(step/3,1);
    expect(m.snapshot().every(v=>v>0&&v<step)).toBe(true);
  });
  it('ignores the time of a hidden page and starts clean after a change of mode',()=>{
    const m=new FrameMeter();m.begin(0,0,true);m.begin(16,16,true);m.breakSequence();m.begin(9000,9000,true);m.begin(9016,9016,true);expect(m.snapshot()).toEqual([16,16]);m.reset();expect(m.recent().fps).toBe(0);
  });
  it('keeps the last ten seconds, not a number of frames',()=>{
    const m=new FrameMeter();for(let i=0;i<4000;i++)m.begin(i*5,i*5,true);expect(m.snapshot().length).toBeGreaterThan(1995);expect(m.snapshot().length).toBeLessThan(2005);
  });
});
