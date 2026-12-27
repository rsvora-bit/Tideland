import {describe,expect,it} from 'vitest';
import {LYING_MOST,LYING_REACH,lying,markLying} from '../../../src/rendering/vegetationDistance';

const eye={x:0,y:2,z:0},at=(x:number)=>({x,y:0,z:0});
describe('grass round things on the ground',()=>{
  it('gives way to the nearest things only',()=>{markLying(eye,[at(9),at(1),at(5),at(LYING_REACH+1),at(3),at(7),at(2),at(8)]);expect(lying.count.value).toBe(LYING_MOST);expect(lying.places.value.map(p=>p.x)).toEqual([1,2,3,5,7,8]);});
  it('stands up again when nothing is left',()=>{markLying(eye,[at(1)]);markLying(eye,[]);expect(lying.count.value).toBe(0);});
});
