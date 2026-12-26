import {beforeAll,describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {DEFAULT_SETTINGS} from '../../../src/config/balance';
import type {GameState} from '../../../src/core/types';
import type {Input} from '../../../src/input/Input';
import {PhysicsWorld,initPhysics,type CollisionBox} from '../../../src/physics/PhysicsWorld';
import {PlayerController} from '../../../src/player/PlayerController';
import {slopeCorners} from '../../../src/building/shapes';

beforeAll(async()=>{await initPhysics();});

/** Real Rapier world, because the mocked controller cannot be stopped by a wall or a ceiling. */
function rig(boxes:CollisionBox[]=[],height=(_x:number,_z:number)=>0){
  const ground=new THREE.PlaneGeometry(80,80,80,80);ground.rotateX(-Math.PI/2);
  const p=ground.getAttribute('position');for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)));
  const keys=new Set<string>(),input={down:(...codes:string[])=>codes.some(code=>keys.has(code))} as unknown as Input;
  const state={player:{position:{x:0,y:0,z:0},yaw:0,pitch:0,stats:{health:100,hunger:100,thirst:100,stamina:100}}} as unknown as GameState;
  const player=new PlayerController(new PhysicsWorld(ground,boxes,{x:0,y:0,z:0}),new THREE.PerspectiveCamera(),input,{...DEFAULT_SETTINGS},state);
  const step=(frames:number,each?:()=>void)=>{for(let i=0;i<frames;i++){player.tick(1/60,state,true);each?.();}};
  step(30);return {player,state,keys,step};
}

describe('movement against real collision',()=>{
  it('stops sprinting, footsteps and reported speed when a wall blocks the way',()=>{
    const {player,keys,step}=rig([{position:{x:0,y:2,z:-2},halfExtents:{x:10,y:3,z:.2}}]);
    keys.add('KeyW');keys.add('ShiftLeft');step(60);let footsteps=0;player.onStep=()=>footsteps++;step(120);
    expect(footsteps).toBe(0);expect(player.speed).toBeLessThan(.3);expect(player.sprinting).toBe(false);
    keys.delete('KeyW');keys.delete('ShiftLeft');step(20);player.yaw=Math.PI;keys.add('KeyW');keys.add('ShiftLeft');step(60);
    expect(player.sprinting).toBe(true);expect(player.speed).toBeGreaterThan(6);
  });
  it('falls immediately after touching a ceiling',()=>{
    const {player,state,step}=rig([{position:{x:0,y:2.2,z:0},halfExtents:{x:3,y:.1,z:3}}]);
    const start=state.player.position.y;let peak=0,air=0;player.jump();step(60,()=>{peak=Math.max(peak,state.player.position.y-start);if(!player.grounded)air++;});
    expect(peak).toBeGreaterThan(.2);expect(air).toBeLessThan(18);
  });
  it('keeps steady speed and footsteps on open ground and a walkable slope',()=>{
    const flat=rig();flat.keys.add('KeyW');flat.step(60);flat.step(60,()=>expect(flat.player.speed).toBeGreaterThan(3.8));
    const hill=rig([],(_x,z)=>-z*Math.tan(30*Math.PI/180));hill.keys.add('KeyW');hill.keys.add('ShiftLeft');hill.step(60);
    let sprintFrames=0;hill.step(60,()=>{if(hill.player.sprinting)sprintFrames++;});expect(sprintFrames).toBe(60);
  });
  it('walks up and down built stairs without a jump',()=>{
    const stairs:CollisionBox={position:{x:0,y:1.48,z:-4},halfExtents:{x:1.38,y:1.48,z:1.5},hulls:[new Float32Array(slopeCorners('stairs')!.flatMap(([x,y,z])=>[x,y,z-4]))]},upper:CollisionBox={position:{x:0,y:2.88,z:-9.5},halfExtents:{x:1.5,y:.08,z:4}};
    const {player,state,keys,step}=rig([stairs,upper]);keys.add('KeyW');let peak=0;step(170,()=>{peak=Math.max(peak,state.player.position.y);});keys.delete('KeyW');step(20);
    expect(peak).toBeGreaterThan(2.9);expect(player.grounded).toBe(true);expect(state.player.position.y).toBeCloseTo(2.96,1);
    player.yaw=Math.PI;keys.add('KeyW');step(190);expect(state.player.position.y).toBeLessThan(.1);
  });
});
