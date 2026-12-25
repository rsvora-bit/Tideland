import {describe,expect,it} from 'vitest';
import {planMenuPreview} from '../../../src/app/menuPreview';
import type {GameState} from '../../../src/core/types';

const state={seed:42,day:3} as unknown as GameState;
const base={fixed:false,previousAttemptFailed:false,latestSlot:null as number|null,load:()=>state as GameState|null,randomSeed:()=>777,defaultSeed:731942};

describe('menu preview island',()=>{
  it('prepares the latest save with a fingerprint of its untouched state',()=>{
    const plan=planMenuPreview({...base,latestSlot:2});expect(plan).toMatchObject({kind:'save',slot:2,state});
    expect(plan.kind==='save'&&plan.fingerprint).toBe(JSON.stringify(state));
  });
  it('prepares the random island of the first new game when nothing is saved',()=>{expect(planMenuPreview(base)).toEqual({kind:'new',seed:777});});
  it('keeps the fixed island for QA and benchmark builds',()=>{expect(planMenuPreview({...base,fixed:true,latestSlot:2})).toEqual({kind:'default',seed:731942});});
  it('falls back after a save broke the previous load or cannot be read',()=>{
    expect(planMenuPreview({...base,previousAttemptFailed:true,latestSlot:2})).toEqual({kind:'default',seed:731942});
    expect(planMenuPreview({...base,latestSlot:2,load:()=>null})).toEqual({kind:'default',seed:731942});
  });
});
