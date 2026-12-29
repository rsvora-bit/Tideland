import {describe,expect,it} from 'vitest';
import {freshIce,ICE,iceAt,icing,lakeIcing,stepIce} from '../../../src/world/ice';
import {bandTemperature,coverAt,freshCover,placeTemperature,SNOW_BANDS,thawing} from '../../../src/world/snow';
import type {FreshWaterPlan,LakePlan} from '../../../src/world/freshWater';
import {IceService} from '../../../src/app/IceService';
import {validateGameState} from '../../../src/save/storage';
import {GameSimulation} from '../../../src/simulation/GameSimulation';

const run=(ice:number[],seconds:number,spell:number,daylight=.5)=>{for(let t=0;t<seconds;t+=.5)stepIce(ice,.5,{spell,daylight});return ice;};
const lake:LakePlan={x:0,z:0,rx:26,rz:22,level:6,deep:3},pond:LakePlan={...lake,x:200,rx:7,rz:6},plan:FreshWaterPlan={lakes:[lake,pond],streams:[[{x:-200,z:0,level:9,half:3},{x:-160,z:0,level:8.8,half:3},{x:-120,z:0,level:8.6,half:3}],[{x:-200,z:200,level:30,half:3},{x:-180,z:200,level:27,half:3},{x:-160,z:200,level:24,half:3}]]},mild=placeTemperature(0,6,0,2048);
describe('ice on fresh water',()=>{
  it('needs a long hard frost and goes slowly in mild weather',()=>{
    const ice=run(freshIce(),60,1);expect(coverAt(ice,mild)).toBeLessThan(.25);run(ice,ICE.freeze,1);expect(coverAt(ice,mild)).toBeGreaterThan(ICE.holds);
    const thaw=[...ice];run(thaw,60,0);expect(coverAt(thaw,mild)).toBeGreaterThan(.5);run(thaw,1200,0);expect(Math.max(...thaw)).toBe(0);
  });
  it('makes none in ordinary weather, in the mountains neither, and none in the hot south',()=>{expect(Math.max(...run(freshIce(),2000,0))).toBe(0);expect(run(freshIce(),2000,1)[SNOW_BANDS-1]).toBe(0);});
  it('closes ponds first, calm rivers only along the banks, rapids never',()=>{
    expect(lakeIcing(pond)).toBeGreaterThan(lakeIcing(lake));expect(icing(plan,0,0)).toBeCloseTo(1,5);expect(icing(plan,200,0)).toBeCloseTo(ICE.pond,5);
    const river=icing(plan,-160,0);expect(river).toBeGreaterThan(.2);expect(river).toBeLessThanOrEqual(ICE.river);expect(icing(plan,-180,200)).toBe(0);expect(icing(plan,90,90)).toBe(0);
    const full=freshIce().map(()=>1);expect(iceAt(full,plan,-160,8.8,0,2048)).toBeLessThan(ICE.thin);expect(iceAt(undefined,plan,0,6,0,2048)).toBe(0);
  });
  it('melting snow wets the ground, frozen snow does not',()=>{const cover=freshCover().map(()=>.8);expect(thawing(cover,mild,0,1)).toBeGreaterThan(.5);expect(thawing(cover,mild,1,1)).toBe(0);expect(thawing(freshCover(),mild,0,1)).toBe(0);expect(bandTemperature(0)).toBe(0);});
  it('carries when thick, warns, gives way, and never shuts a swimmer in',()=>{
    let level=1;const p={x:0,y:6.02,z:0},set=new Set<string>(),said:string[]=[],holes:unknown[]=[];let swims=false;
    const service=new IceService({physics:{setStructure:(id:string)=>set.add(id),removeStructure:(id:string)=>set.delete(id)} as never,plan,size:2048,ice:()=>freshIce().map(()=>level),player:()=>p,swimming:()=>swims,depth:()=>0,crack:()=>{},say:(_,en)=>{said.push(en);},hole:at=>holes.push(at)});
    service.update(0,true);expect(set.has('ice-0')).toBe(true);expect(service.standing).toBe(true);level=.84;service.update(1);expect(service.standing).toBe(true);expect(said).toHaveLength(0);
    level=.81;service.update(1);expect(said.at(-1)).toContain('cracking');level=.79;service.update(1);expect(set.has('ice-0')).toBe(false);expect(said.at(-1)).toContain('gave way');
    p.y=4;swims=true;level=1;service.update(1);expect(set.has('ice-0')).toBe(false);expect(holes.at(-1)).toBe(p);p.x=60;p.y=8;swims=false;service.update(1);expect(set.has('ice-0')).toBe(true);expect(holes.at(-1)).toBe(null);service.dispose();expect(set.size).toBe(0);
  });
  it('is kept in a save; old saves have none and damaged numbers are refused',()=>{
    const state=new GameSimulation(17,{x:0,y:4,z:0}).state;state.progression??={version:1,stations:[],weather:{kind:'clear',blend:0,remaining:240},lootGenerated:false};expect(validateGameState(state)).toBe(true);
    state.progression.weather.ice=run(freshIce(),200,1);expect(validateGameState(JSON.parse(JSON.stringify(state)))).toBe(true);state.progression.weather.ice=[.5];expect(validateGameState(state)).toBe(false);state.progression.weather.ice=freshIce().map(()=>1.4);expect(validateGameState(state)).toBe(false);
  });
});
