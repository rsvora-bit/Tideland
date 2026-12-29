import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {cloudState,cloudUniforms,installClouds,moveClouds,pauseClouds} from '../../../src/rendering/cloudShade';
import {heatOnScreen,HEAT_REACH} from '../../../src/rendering/heatHaze';
import {CHIPS,StoneChips} from '../../../src/rendering/StoneChips';
import {foamUniforms,PILES,setPiles} from '../../../src/world/atmosphere';

describe('shadows of clouds',()=>{
  it('go into the sunlight of every lit material once',()=>{installClouds();installClouds();const c=THREE.ShaderChunk as Record<string,string>;expect(c.lights_fragment_begin!.split('tideSun(').length).toBe(2);expect(c.lights_pars_begin!.split('uniform vec4 tideCloud').length).toBe(2);for(const k of ['standard','physical','lambert'] as const)expect(THREE.ShaderLib[k].uniforms.tideCloud).toBe(cloudUniforms.tideCloud);
    // A copy of the uniforms still reads the same numbers.
    expect(THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms).tideCloud.value).toBe(cloudUniforms.tideCloud.value);});
  it('fade at night, under a closed sky and in a storm',()=>{expect(cloudState(0,0,.8).strength).toBeCloseTo(.58,5);expect(cloudState(0,0,-.1).strength).toBe(0);expect(cloudState(1,0,.8).strength).toBeLessThan(.2);expect(cloudState(1,1,.8).strength).toBeLessThan(.06);expect(cloudState(.35,0,.8).free).toBeLessThan(cloudState(0,0,.8).free);for(let b=0;b<=1;b+=.05)expect(cloudState(b,0,1).strength).toBeGreaterThanOrEqual(0);});
  it('drift faster in more wind and rest without time',()=>{const v=cloudUniforms.tideCloud.value,x=()=>v.x;moveClouds(0,.2,0,0,1);const a=x();moveClouds(0,.4,0,0,1);expect(x()).toBe(a);moveClouds(1,.12,0,0,1);const slow=x()-a,b=x();moveClouds(1,.42,0,0,1);expect(x()-b).toBeGreaterThan(slow);const was=v.z;expect(pauseClouds(()=>v.z)).toBe(0);expect(v.z).toBe(was);});
});
describe('hot air',()=>{
  const camera=new THREE.PerspectiveCamera(60,1.6,.1,500);camera.position.set(0,1.6,5);camera.lookAt(0,1.6,0);camera.updateMatrixWorld();
  it('stands where the furnace is seen and nowhere behind the eye',()=>{const v=new THREE.Vector4();heatOnScreen(camera,{x:0,y:1.6,z:0},.5,v);expect(v.x).toBeCloseTo(.5,5);expect(v.y).toBeCloseTo(.5,5);expect(v.w).toBe(1);expect(v.z).toBeCloseTo(.5/(2*5*Math.tan(Math.PI/6)),5);heatOnScreen(camera,{x:0,y:1.6,z:9},.5,v);expect(v.w).toBe(0);heatOnScreen(camera,{x:0,y:1.6,z:5-HEAT_REACH-1},.5,v);expect(v.w).toBe(0);});
});
describe('chips of stone',()=>{
  it('break off two or three, land on the ground and vanish',()=>{const scene=new THREE.Scene(),chips=new StoneChips(scene,()=>0);expect(chips.mesh.visible).toBe(false);const n=chips.strike({x:0,y:1,z:0},'stone',{x:1,z:0});expect(n===2||n===3).toBe(true);expect(chips.flying).toBe(n);expect(chips.strike({x:0,y:1,z:0},'metal',{x:0,z:0},true)).toBe(3);
    const m=new THREE.Matrix4(),p=new THREE.Vector3(),low:number[]=[];for(let i=0;i<90;i++)chips.update(1/60);for(let i=0;i<n;i++){chips.mesh.getMatrixAt(i,m);p.setFromMatrixPosition(m);low.push(p.y);expect(p.x).toBeGreaterThan(0);}for(const y of low){expect(y).toBeGreaterThan(0);expect(y).toBeLessThan(.12);}
    for(let i=0;i<200;i++)chips.update(1/30);expect(chips.flying).toBe(0);expect(chips.mesh.visible).toBe(false);for(let i=0;i<60;i++)chips.strike({x:0,y:1,z:0},'stone',{x:1,z:0},true);expect(chips.flying).toBe(CHIPS);chips.dispose();expect(scene.children).toHaveLength(0);});
});
describe('foam round piles',()=>{it('keeps to the nearest that fit',()=>{setPiles(Array.from({length:40},(_,i)=>({x:i,z:0,r:.2})));expect(foamUniforms.pileCount.value).toBe(PILES);setPiles([{x:3,z:4,r:.8}]);expect(foamUniforms.pileCount.value).toBe(1);expect(foamUniforms.pileAt.value[0]!.toArray()).toEqual([3,4,.8]);setPiles([]);expect(foamUniforms.pileCount.value).toBe(0);});});
