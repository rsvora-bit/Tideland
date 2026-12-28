import {describe,expect,it} from 'vitest';
import {runBreathing,type Steps} from '../../../src/core/steps';
import {IslandTerrain} from '../../../src/terrain/island';
import {transportSteps,planTransport} from '../../../src/world/transport';

function*busy():Steps<number>{for(let i=0;i<40;i++){const until=performance.now()+2;while(performance.now()<until);yield;}return 7;}
describe('the island in small pieces',()=>{
  it('lets others in between and gives the answer',async()=>{let turns=0,on=true;const tick=():void=>{if(on){turns++;setImmediateLike(tick);}};const setImmediateLike=(f:()=>void)=>setTimeout(f,0);tick();expect(await runBreathing(busy(),10)).toBe(7);on=false;expect(turns).toBeGreaterThan(0);});
  it('passes an error on',async()=>{function*bad():Steps{yield;throw new Error('no ground');}await expect(runBreathing(bad())).rejects.toThrow('no ground');});
  it('makes the same ground and the same railway as in one go',()=>{
    const once=new IslandTerrain(731942,5,14),slow=new IslandTerrain(731942,5,14,false,true);let pieces=0;while(!slow.steps.next().done)pieces++;expect(pieces).toBeGreaterThan(60);
    expect(slow.spawn).toEqual(once.spawn);expect(print(slow.heights)).toBe(print(once.heights));for(const name of ['normal','color','surfaceWeights','surfaceClimate'])expect(print(slow.geometry.getAttribute(name).array as Float32Array),name).toBe(print(once.geometry.getAttribute(name).array as Float32Array));
    const land={halfSize:once.halfSize,spawn:once.spawn,fresh:once.fresh,heightAt:(x:number,z:number)=>once.heightAt(x,z)},places=Array.from({length:12},(_,i)=>({id:`p${i}`,kind:i%4,x:Math.cos(i*.52)*330,z:Math.sin(i*.52)*330})),steps=transportSteps(land,places);let r=steps.next();while(!r.done)r=steps.next();
    expect(JSON.stringify(r.value)).toBe(JSON.stringify(planTransport(land,places)));
  });
});
/** A short sum of all numbers, exact to the bit. */
function print(values:Float32Array):number{const bits=new Uint32Array(values.buffer,values.byteOffset,values.length);let h=2166136261;for(const b of bits)h=Math.imul(h^b,16777619)>>>0;return h;}
