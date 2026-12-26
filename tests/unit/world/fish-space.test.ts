import {describe,expect,it} from 'vitest';
import {FishLife,type FishSpace} from '../../../src/world/fishLife';
import {LAB,labClear,labHalf,labLocal,layLab} from '../../../src/world/labPlan';
import {rockTop,seaCell,SEA_CELL} from '../../../src/world/seaLife';
import {Noise} from '../../../src/world/noise';

const bed=()=>-21,lab=layLab('lab-0',4,10,-20,.7,bed);
const space:FishSpace={blocked:(x,z,reach)=>!labClear([lab],x,z,reach+.2),top:()=>-Infinity};
/** Inside the walls of a room or in a neck, at any height: the legs stand there too. */
const within=(p:{x:number;y:number;z:number})=>{const q=labLocal(lab,p);return lab.rooms.some(r=>Math.abs(q.x-r.gx*LAB.PITCH)<labHalf(r.kind)+.3&&Math.abs(q.z-r.gz*LAB.PITCH)<labHalf(r.kind)+.3);};

describe('fish and what stands in the water',()=>{
  it('never swim through a laboratory, even chased by a diver, and still live round it',()=>{
    let seen=0,inside=0,near=0,before=0;
    for(let seed=1;seed<=24;seed++){const life=new FishLife(seed,bed,null,true,true,space),old=new FishLife(seed,bed,null,true,true);
      for(let i=0;i<260;i++){const a=i*.09,r=4+(i%40)*.7,eye={x:lab.x+Math.cos(a)*r,y:-15+Math.sin(i*.2)*4,z:lab.z+Math.sin(a)*r};life.update(.1,eye);old.update(.1,eye);
        for(const f of life.frames.slice(0,life.count)){seen++;if(within(f))inside++;if(Math.hypot(f.x-lab.x,f.z-lab.z)<45)near++;}
        for(const f of old.frames.slice(0,old.count))if(within(f))before++;}}
    expect(before).toBeGreaterThan(100);expect(inside).toBe(0);expect(near).toBeGreaterThan(2000);expect(seen).toBeGreaterThan(near);
  });
  it('schools near the bed keep above its rocks',()=>{
    const noise=new Noise(731942),ground={noise,heightAt:bed};let rocks=0;
    for(let i=-12;i<12;i++)for(let k=-12;k<12;k++){const all=seaCell(ground,i,k).filter(t=>t.kind.startsWith('boulder'));expect(seaCell(ground,i,k,'rocks')).toEqual(all);for(const r of all){rocks++;expect(rockTop(ground,r.x,r.z,1)).toBeGreaterThanOrEqual(r.y+r.tall);}}
    expect(rocks).toBeGreaterThan(20);expect(SEA_CELL).toBe(8);
    const life=new FishLife(731942,bed,null,true,true,{blocked:()=>false,top:(x,z,r)=>rockTop(ground,x,z,r)});let schools=0;
    for(let x=-300;x<300;x+=60)for(let z=-300;z<300;z+=60)for(const s of life.near(x,z)){schools++;expect(s.low).toBeGreaterThan(rockTop(ground,s.x,s.z,s.radius));}
    expect(schools).toBeGreaterThan(30);
  });
});
