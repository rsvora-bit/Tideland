import {describe,expect,it} from 'vitest';
import {WAKE,WakeUp} from '../../../src/player/wakeUp';
const run=(w:WakeUp,seconds:number)=>{const poses=[];for(let t=0;t<seconds;t+=1/60){const p=w.update(1/60);if(p)poses.push(p);}return poses;};
describe('waking up',()=>{
  it('starts dark, opens the eyes and waits for the player',()=>{const w=new WakeUp();w.start();expect(w.update(1/60)!.lid).toBe(1);run(w,20);expect(w.phase).toBe('lying');expect(w.update(1/60)).toMatchObject({lid:0,height:WAKE.LOW});});
  it('rises smoothly to the normal eye height after a key',()=>{const w=new WakeUp();w.start();run(w,5);w.press();const p=run(w,WAKE.RISE+.2);expect(w.active).toBe(false);for(let i=1;i<p.length;i++){expect(p[i]!.height).toBeGreaterThanOrEqual(p[i-1]!.height-1e-6);expect(p[i]!.height-p[i-1]!.height).toBeLessThan(.035);expect(Math.abs(p[i]!.pitch-p[i-1]!.pitch)).toBeLessThan(.03);expect(Math.abs(p[i]!.roll)).toBeLessThan(.2);}expect(p.at(-1)!.height).toBeCloseTo(WAKE.EYE,1);expect(p.at(-1)!.pitch).toBeCloseTo(0,1);});
  it('can be skipped at any time',()=>{const w=new WakeUp();w.start();run(w,.3);w.press();w.press();const p=run(w,WAKE.RISE/3+.1);expect(w.active).toBe(false);expect(p.length).toBeGreaterThan(20);w.start();w.stop();expect(w.active).toBe(false);});
  it('is short and needs no key after a death',()=>{const w=new WakeUp();w.start(true);run(w,WAKE.SHORT_DARK+WAKE.SHORT_EYES+WAKE.SHORT_RISE+.2);expect(w.active).toBe(false);});
  it('tells every phase once',()=>{const w=new WakeUp(),seen:string[]=[];w.onPhase=p=>seen.push(p);w.start();run(w,6);w.press();run(w,5);expect(seen).toEqual(['dark','eyes','lying','rising','off']);});
});
