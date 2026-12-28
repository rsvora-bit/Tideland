import {describe,expect,it} from 'vitest';
import {liveSign,nameAtSea} from '../../../src/ui/v19/mapLabs';
import type {Lab} from '../../../src/world/labPlan';
import type {Rig} from '../../../src/world/rigPlan';

const sea={rigs:[{id:'rig-0',size:'small',x:100,z:0},{id:'rig-1',size:'large',x:-300,z:0}] as unknown as Rig[],labs:[{id:'lab-1',x:0,z:400}] as unknown as Lab[]};
describe('targets at sea',()=>{
  it('carry the name of the rig or laboratory in both languages',()=>{
    expect(nameAtSea({x:110,z:20},sea,false)).toBe('Oil rig');expect(nameAtSea({x:-290,z:5},sea,true)).toBe('Velká ropná plošina');expect(nameAtSea({x:5,z:395},sea,true)).toBe('Podvodní laboratoř 2');
    expect(nameAtSea({x:0,z:0},sea,true)).toBe('');expect(nameAtSea({x:0,z:0},{},true)).toBe('');
  });
  it('the sign of lights changes when one goes out as another goes on',()=>{
    const a=[{x:1,z:2,kind:'lamp'}],b=[{x:1,z:3,kind:'lamp'}],c=[{x:1,z:2,kind:'fire'}];expect(liveSign(a)).toBe(liveSign([{...a[0]!}]));expect(new Set([a,b,c,[]].map(liveSign)).size).toBe(4);
    expect(liveSign([{a:{x:1,z:1},b:{x:2,z:2}}])).not.toBe(liveSign([{a:{x:1,z:1},b:{x:2,z:3}}]));
  });
});
