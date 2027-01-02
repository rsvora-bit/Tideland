import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {RangedCombat,type RangedCombatHost} from '../../../src/app/combat/RangedCombat';
import {TestMode,type TestModeHost} from '../../../src/app/testing/TestMode';
import {BenchmarkRunner,type BenchmarkHost} from '../../../src/app/benchmark/BenchmarkRunner';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {FIREARMS} from '../../../src/combat/firearms';

// Each part only sees its host, so a small stand-in for the game is enough to drive it.
const ranged=()=>{
  const simulation=new GameSimulation(1,{x:0,y:2,z:0}),said:string[]=[],scene=new THREE.Scene(),ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200).rotateX(-Math.PI/2)),camera=new THREE.PerspectiveCamera();
  camera.position.set(0,1.6,0);camera.updateMatrixWorld();ground.updateMatrixWorld();
  const host={simulation,ui:{notify:(text:string)=>said.push(text)},audio:{combat:vi.fn(),play:vi.fn(),firearm:vi.fn()},cooldown:0,camera,groundMesh:ground,structures:{objects:new Map()},environment:{heightAt:()=>0,nodeObjects:new Map()},wildlife:{actors:[]},impactFx:{burst:vi.fn()},settings:{language:'en'},held:{hit:vi.fn(),impact:vi.fn(),firearmShot:vi.fn()},player:{pitch:0},screen:'playing',scene,defeatWildlife:vi.fn(),damageStructure:vi.fn(),syncHeld:vi.fn(),emitCombatNoise:vi.fn(),save:vi.fn(()=>true),activeItem:()=>simulation.state.inventory[simulation.state.activeSlot]?.itemId??null,syncWorldItems:vi.fn()};
  return{host,said,simulation,scene,combat:new RangedCombat(host as unknown as RangedCombatHost)};
};
describe('ranged combat part',()=>{
  it('returns a missed arrow to the ground and removes its flight model',()=>{const {combat,simulation,scene}=ranged();simulation.state.inventory[0]={itemId:'bow',count:1};simulation.state.inventory[1]={itemId:'arrow',count:1};simulation.state.activeSlot=0;
    combat.drawBow(performance.now()-900);expect(combat.drawing).toBe(true);combat.releaseBow();expect(combat.flying).toBe(1);expect(scene.children).toHaveLength(1);expect(simulation.count('arrow')).toBe(0);
    for(let i=0;i<600&&combat.flying;i++)combat.updateArrows(1/60);expect(combat.flying).toBe(0);expect(scene.children).toHaveLength(0);expect(simulation.state.drops.map(drop=>drop.stack.itemId)).toEqual(['arrow']);});
  it('reloads after the weapon time and gives up when another item is taken in hand',()=>{const {combat,simulation}=ranged(),weapon=Object.values(FIREARMS)[0]!;simulation.state.inventory[0]={itemId:weapon.itemId,count:1,loadedAmmo:0} as never;simulation.state.inventory[1]={itemId:weapon.ammoItemId,count:40};simulation.state.activeSlot=0;
    combat.beginReload();expect(combat.reloading).toBe(true);combat.updateReload(weapon.reloadSeconds*.5);expect(combat.reloadProgress(weapon.itemId)).toBeCloseTo(.5);simulation.state.activeSlot=1;combat.updateReload(.01);expect(combat.reloading).toBe(false);expect(simulation.count(weapon.ammoItemId)).toBe(40);
    simulation.state.activeSlot=0;combat.beginReload();combat.updateReload(weapon.reloadSeconds+.01);expect(combat.reloading).toBe(false);expect((simulation.state.inventory[0] as {loadedAmmo?:number}).loadedAmmo).toBe(weapon.magazineSize);expect(simulation.count(weapon.ammoItemId)).toBe(40-weapon.magazineSize);});
  it('takes flying arrows along when the world changes',()=>{const {combat,simulation,scene}=ranged();simulation.state.inventory[0]={itemId:'bow',count:1};simulation.state.inventory[1]={itemId:'arrow',count:2};combat.drawBow(performance.now()-900);combat.releaseBow();combat.reset();expect(combat.flying).toBe(0);expect(scene.children).toHaveLength(0);});
});
describe('test mode part',()=>{
  const make=(saved:boolean)=>{const commands=new Map<string,{run:(args:string[])=>unknown;options?:{access?:string}}>(),host={settings:{language:'en'},simulation:new GameSimulation(1,{x:0,y:2,z:0}),testingSessionDirty:false,activeWorld:true,loading:false,activeSaveSlot:1,ui:{setTestingMode:vi.fn(),setDevModes:vi.fn(),refreshInventory:vi.fn()},godMode:false,flyMode:false,timeMultiplier:1,terminal:{register:(name:string,_help:string,run:(args:string[])=>unknown,options?:{access?:string})=>commands.set(name,{run,options}),close:vi.fn()},save:vi.fn(()=>saved),dev:vi.fn((action:string)=>{if(action==='god')host.godMode=!host.godMode;}),start:vi.fn()};const mode=new TestMode(host as unknown as TestModeHost);mode.registerCommands();return{host,mode,run:(name:string,...args:string[])=>commands.get(name)!.run(args),commands};};
  it('writes the player world first and then locks saving',async()=>{const {host,mode,run}=make(true);await run('testmode','on');expect(host.save).toHaveBeenCalledOnce();expect(host.testingSessionDirty).toBe(true);expect(host.simulation.testingMode).toBe(true);expect(host.godMode).toBe(true);expect(mode.endlessStamina).toBe(true);expect(host.simulation.testingInstantCraft).toBe(true);});
  it('does not start when that save fails',async()=>{const {host,run}=make(false);await expect(run('testmode','on')).rejects.toThrow('could not be saved');expect(host.testingSessionDirty).toBe(false);expect(host.simulation.testingMode).toBe(false);});
  it('keeps world-changing commands for test sessions only',()=>{const {commands}=make(true);for(const name of ['fly','god','stamina','time','timespeed','give','spawn','teleport','tp','weather','heal'])expect(commands.get(name)?.options?.access,name).toBe('testing');});
});
describe('benchmark part',()=>{
  vi.stubGlobal('location',{search:''});
  it('stays out of a world in play and out of a loading game',async()=>{for(const state of [{screen:'playing',loading:false},{screen:'menu',loading:true}]){const prepareWorld=vi.fn(async()=>true),runner=new BenchmarkRunner({...state,prepareWorld} as unknown as BenchmarkHost);await runner.start('quick');expect(prepareWorld).not.toHaveBeenCalled();expect(runner.running).toBe(false);}});
  it('does not run when the measured island could not be prepared',async()=>{const runner=new BenchmarkRunner({screen:'menu',loading:false,prepareWorld:async()=>false} as unknown as BenchmarkHost);await runner.start('cinematic');expect(runner.running).toBe(false);runner.interrupt('focus');runner.cancel('nothing runs');expect(runner.running).toBe(false);});
});
