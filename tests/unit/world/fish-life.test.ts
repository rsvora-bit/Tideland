import {describe,expect,it} from 'vitest';
import {FISH_LIMIT,FishLife,schoolIn} from '../../../src/world/fishLife';

const sea=(x:number,z:number)=>-4-Math.sin(x*.05)*2-Math.cos(z*.04)*1.5;
describe('schools of fish',()=>{
  it('live in the same places for the same seed',()=>{
    const list=(seed:number)=>{const out=[];for(let x=-6;x<6;x++)for(let z=-6;z<6;z++)out.push(schoolIn(seed,x,z,sea));return out;};
    expect(list(731942)).toEqual(list(731942));expect(list(731942)).not.toEqual(list(88));expect(list(731942).filter(Boolean).length).toBeGreaterThan(10);
  });
  it('never live on land or in water that is too shallow',()=>{for(let x=-6;x<6;x++)for(let z=-6;z<6;z++){expect(schoolIn(1,x,z,()=>1)).toBeNull();expect(schoolIn(1,x,z,()=>-1.2)).toBeNull();}});
  it('stay in the water, above the bottom and out of the swimmer',()=>{
    const life=new FishLife(731942,sea);let seen=0;
    for(let t=0;t<2400;t++){const eye={x:t*.05-60,y:-2.5,z:Math.sin(t*.01)*20};life.update(1/30,eye);expect(life.count).toBeLessThanOrEqual(FISH_LIMIT);seen+=life.count;
      for(let i=0;i<life.count;i++){const f=life.frames[i]!;expect(f.y).toBeLessThan(-.9);expect(f.y).toBeGreaterThan(sea(f.x,f.z));expect(Math.hypot(f.x-eye.x,f.y-eye.y,f.z-eye.z)).toBeGreaterThan(.9);}}
    expect(seen).toBeGreaterThan(0);
  });
  it('forgets far parts of the sea',()=>{const life=new FishLife(5,sea);for(let i=0;i<3000;i++)life.near(i*20,0);expect(life.schools.size).toBeLessThan(300);});
});
