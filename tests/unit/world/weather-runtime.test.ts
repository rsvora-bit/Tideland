import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {Weather} from '../../../src/survival/Weather';
import {ensureProgression} from '../../../src/survival/progression';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {environmentalIndicators} from '../../../src/ui/hudStatus';
import type {Atmosphere} from '../../../src/world/atmosphere';

function harness(coastal=true){
  const scene=new THREE.Scene(),weather=new Weather(scene);
  const state=new GameSimulation(731942,{x:0,y:2,z:0}).state;
  const w=ensureProgression(state).weather;
  Object.assign(w,{kind:'storm',remaining:300,blend:0,rain:0,storm:0,mist:0});
  const sun=new THREE.DirectionalLight(0xffffff,3),fill=new THREE.HemisphereLight(0xffffff,0x444444,1.5);
  const a={usesCoastalLighting:coastal,daylightAmount:1,sun,fill,fog:new THREE.FogExp2(0x89989a,.001),setMist:()=>{},
    sky:{material:{uniforms:{lightning:{value:0},weather:{value:0},storm:{value:0}}}},
    ocean:{material:{uniforms:{weather:{value:0}}}}};
  const p=new THREE.Vector3(0,2,0);
  const step=(dt:number)=>{sun.intensity=3;fill.intensity=1.5;a.fog.density=.001;return weather.update(dt,state,a as unknown as Atmosphere,p,'low');};
  return {weather,w,step,sun,fill};
}
describe('weather runtime and HUD contract',()=>{
  it('crosses the actual HUD wetness threshold in simulated storm time and dries in clear weather',()=>{
    const h=harness();
    try{
      expect(environmentalIndicators({wetness:h.step(0).surfaceWetness,cold:0,toxic:0})).toEqual([]);
      let result=h.step(0);
      // a storm builds up for most of a minute: clouds, then rain, then the gale
      for(let i=0;i<600;i++)result=h.step(.1);
      expect(result.surfaceWetness).toBeGreaterThan(.2);
      expect(environmentalIndicators({wetness:result.surfaceWetness,cold:0,toxic:0}).find(x=>x.kind==='wet')?.intensity).toBe(result.surfaceWetness);
      const wet=result.surfaceWetness;
      expect(h.step(0).surfaceWetness).toBe(wet);
      h.w.kind='clear';for(let i=0;i<1200;i++)result=h.step(.1);
      expect(result.surfaceWetness).toBe(0);
    }finally{h.weather.dispose();}
  });
  it('brings a storm in order and never in a jump: clouds, rain, gale, and back the other way',()=>{
    const h=harness();
    try{
      const reach:Record<string,number>={};let last={blend:0,rain:0,storm:0};
      const run=(seconds:number,mark:string,done:(v:{blend:number;rain:number;storm:number})=>Record<string,boolean>)=>{for(let i=0;i<seconds*10;i++){const r=h.step(.1),v={blend:r.blend,rain:r.rain,storm:r.storm};for(const k of ['blend','rain','storm'] as const)expect(Math.abs(v[k]-last[k])).toBeLessThan(.025);last=v;for(const [k,on] of Object.entries(done(v)))if(on)reach[mark+k]??=i/10;}};
      run(90,'in-',v=>({blend:v.blend>.5,rain:v.rain>.5,storm:v.storm>.5,full:v.storm>.9}));
      expect(reach['in-rain']!).toBeGreaterThan(reach['in-blend']!+2);expect(reach['in-storm']!).toBeGreaterThan(reach['in-rain']!+2);expect(reach['in-full']!).toBeLessThan(75);expect(reach['in-storm']!).toBeGreaterThan(15);
      h.w.kind='clear';h.w.remaining=300;run(90,'out-',v=>({storm:v.storm<.5,rain:v.rain<.5,blend:v.blend<.5}));
      expect(reach['out-rain']!).toBeGreaterThan(reach['out-storm']!);expect(reach['out-blend']!).toBeGreaterThan(reach['out-rain']!);expect(last.blend).toBeLessThan(.05);
    }finally{h.weather.dispose();}
  });
  it('keeps coastal direct and ambient light from receiving the legacy weather multiplier twice',()=>{
    const coastal=harness(true),legacy=harness(false);
    try{
      for(const h of [coastal,legacy])Object.assign(h.w,{blend:1,rain:1,storm:1});
      const c=coastal.step(0),l=legacy.step(0);
      expect(coastal.sun.intensity).toBeCloseTo(3+c.lightning*1.8);
      expect(coastal.fill.intensity).toBeCloseTo(1.5+c.lightning*.22);
      expect(legacy.sun.intensity).toBeCloseTo(3*(1-.65-.18)+l.lightning*1.8);
      expect(legacy.fill.intensity).toBeCloseTo(1.5*(1-.23-.30)+l.lightning*.22);
    }finally{coastal.weather.dispose();legacy.weather.dispose();}
  });
});
