import {describe,expect,it} from 'vitest';
import {TorchFlame} from '../../../src/rendering/torchFlame';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
const run=(flame:TorchFlame,seconds:number,step=1/60)=>{const levels:number[]=[];for(let t=0;t<seconds;t+=step){flame.update(step);levels.push(flame.level);}return levels;};
describe('hand torch',()=>{
  it('starts cold and stays cold until it is lit',()=>{const flame=new TorchFlame();expect(Math.max(...run(flame,1))).toBe(0);});
  it('catches after the strike, flares and settles',()=>{const flame=new TorchFlame();flame.set(true);const levels=run(flame,1);expect(levels[5]).toBe(0);expect(Math.max(...levels)).toBeGreaterThan(1.05);expect(Math.max(...levels)).toBeLessThan(1.4);expect(flame.level).toBe(1);expect(flame.gesture).toBe(0);});
  it('goes out quickly, also halfway through lighting, without a jump in size',()=>{const flame=new TorchFlame();flame.set(true);run(flame,.3);const before=flame.level;flame.set(false);flame.update(1/240);expect(flame.level).toBeLessThanOrEqual(before);expect(before-flame.level).toBeLessThan(.1);run(flame,.3);expect(flame.level).toBe(0);});
  it('looks the same at 30 and 240 frames per second',()=>{const slow=new TorchFlame(),fast=new TorchFlame();slow.set(true);fast.set(true);for(let i=0;i<12;i++)slow.update(1/30);for(let i=0;i<96;i++)fast.update(1/240);expect(slow.level).toBeCloseTo(fast.level,6);});
  it('takes over the saved state at once when a world loads',()=>{const flame=new TorchFlame();flame.set(true,true);expect(flame.level).toBe(1);});
  it('is unlit for a new player, is saved, and accepts saves from before it existed',()=>{
    const state=new GameSimulation(731942,{x:0,y:5,z:0}).state;expect(state.player.torchLit).toBeUndefined();expect(validateGameState(structuredClone(state))).toBe(true);
    state.player.torchLit=true;const copy=JSON.parse(JSON.stringify(state));expect(validateGameState(copy)).toBe(true);expect(copy.player.torchLit).toBe(true);
    copy.player.torchLit='yes';expect(validateGameState(copy)).toBe(false);
  });
});
