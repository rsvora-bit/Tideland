import * as THREE from 'three';
import {beforeEach,describe,expect,it} from 'vitest';
import {MARKS,StepMarks,stepRings} from '../../../src/rendering/StepMarks';

const flat=()=>2,feet={x:5,y:2,z:5};let marks:StepMarks,scene:THREE.Scene;
beforeEach(()=>{scene=new THREE.Scene();marks=new StepMarks(scene);marks.reset();});
const run=(seconds:number,cold=false)=>{for(let t=0;t<seconds;t+=.1)marks.update(.1,1,cold,0,()=>marks.breathe({x:0,y:3,z:0},{x:0,y:0,z:-1},{x:0,y:0,z:0}));};
describe('prints, rings and breath',()=>{
  it('keeps a fixed number of prints, however long the way is',()=>{for(let i=0;i<500;i++)marks.step('snow',feet,0,flat);expect(marks.stats.prints).toBe(MARKS.PRINTS);expect(marks.stats.places).toBe(MARKS.PRINTS+MARKS.PUFFS);expect(scene.children).toHaveLength(1);});
  it('prints are gone after half a minute, and then nothing is drawn',()=>{marks.step('mud',feet,0,flat);expect(marks.stats).toMatchObject({prints:1,visible:true});run(MARKS.PRINT_LIFE-1);expect(marks.stats.prints).toBe(1);run(2);expect(marks.stats).toMatchObject({prints:0,visible:false});});
  it('left and right take turns, on the slope of the ground and never in the air',()=>{
    marks.step('snow',{...feet,z:7},0,(x)=>2+(x-5)*.2);marks.step('snow',feet,0,(x)=>2+(x-5)*.2);expect(marks.stats.prints).toBe(3);const at=marks.mesh.geometry.getAttribute('markAt'),lean=marks.mesh.geometry.getAttribute('markLean');
    expect((at.getX(0)-5)*(at.getX(1)-5)).toBeLessThan(0);expect(lean.getX(0)).toBeLessThan(-.1);expect(Math.hypot(lean.getX(0),lean.getY(0),lean.getZ(0))).toBeCloseTo(1);
    marks.step('snow',feet,0,()=>0);expect(marks.stats.prints).toBe(3);
  });
  it('breath shows only in the cold',()=>{run(8);expect(marks.stats.puffs).toBe(0);run(8,true);expect(marks.stats.puffs).toBeGreaterThan(0);});
  it('rings last about a second and use the same few places',()=>{for(let i=0;i<9;i++)marks.wet(feet,4);expect(marks.stats.rings).toBe(MARKS.RINGS);expect(stepRings.value).toHaveLength(MARKS.RINGS);run(1.4);expect(marks.stats.rings).toBe(0);});
});
