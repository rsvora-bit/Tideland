import {describe,expect,it} from 'vitest';
import {UndergroundAir,type UnderLamp} from '../../../src/rendering/transport/undergroundAir';
import {below,flicker} from '../../../src/rendering/transport/underMaterial';

const lamps:UnderLamp[]=[{x:0,y:3,z:0,under:true,kind:'tube',flick:0},{x:4,y:3,z:0,under:true,kind:'emergency',flick:0},{x:1,y:3,z:0,under:true,kind:'dead',flick:0}];
const air=(sounds:string[]=[])=>new UndergroundAir(lamps,()=>[{x:2,z:0,top:4,floor:0}],{sound:cue=>void sounds.push(cue),ring:()=>undefined});
describe('light and air below the ground',()=>{
  it('lets a tired tube falter softly and rarely',()=>{
    let calm=0,changes=0,last=1;const step=1/60,n=60*240;for(let i=0;i<n;i++){const v=flicker(i*step,.31);expect(v).toBeGreaterThanOrEqual(.29);expect(v).toBeLessThanOrEqual(1);if(v===1)calm++;if(v!==last)changes++;last=v;}
    expect(calm/n).toBeGreaterThan(.6);expect(changes).toBeGreaterThan(2);expect(changes/240).toBeLessThan(6);
  });
  it('takes the light of the entrances from the sky',()=>{
    const a=air();a.update(.1,{x:0,y:1.6,z:0},20,1,0);const day=below.day.value.g;a.update(.1,{x:0,y:1.6,z:0},20,1,1);const storm=below.day.value.g;a.update(.1,{x:0,y:1.6,z:0},20,0,0);const night=below.day.value.g;
    expect(day).toBeGreaterThan(storm);expect(storm).toBeGreaterThan(night*5);expect(night).toBeLessThan(.05);a.dispose();
  });
  it('glints only from tubes that burn, and drops fall and sound',()=>{
    const sounds:string[]=[],a=air(sounds);for(let i=0;i<60*20;i++)a.update(1/60,{x:0,y:1.6,z:0},20,0,0);
    expect(below.lamps.value.filter(v=>v.w>0)).toHaveLength(2);expect(below.lamps.value.some(v=>v.x===1&&v.w>0)).toBe(false);expect(sounds.length).toBeGreaterThan(1);expect(new Set(sounds)).toEqual(new Set(['weather.drip']));
    expect(a.emitters().map(e=>e.kind).sort()).toEqual(['buzz','deep']);a.update(.1,{x:0,y:1.6,z:0},-1,1,0);expect(a.emitters()).toHaveLength(0);a.dispose();
  });
});
