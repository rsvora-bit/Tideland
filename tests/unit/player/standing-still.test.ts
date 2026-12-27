import {beforeAll,describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {PhysicsWorld,initPhysics} from '../../../src/physics/PhysicsWorld';
const slope=(degrees:number)=>{const g=new THREE.PlaneGeometry(80,80,40,40);g.rotateX(-Math.PI/2);const p=g.getAttribute('position'),t=Math.tan(degrees*Math.PI/180);for(let i=0;i<p.count;i++)p.setY(i,p.getX(i)*t);return g;};
/** Stands for `seconds` as the controller does: no wish to move, a small push down. */
const stand=(degrees:number,seconds:number)=>{const world=new PhysicsWorld(slope(degrees),[],{x:0,y:.6,z:0});let fall=0,grounded=false;const step=()=>{fall=grounded?-1.2:fall-20/60;grounded=world.move({x:0,y:fall/60,z:0});};for(let i=0;i<90;i++)step();const from=world.position();for(let i=0;i<seconds*60;i++)step();const to=world.position();world.dispose();return {moved:Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z),grounded};};
describe('standing still',()=>{
  beforeAll(async()=>{await initPhysics();});
  it('keeps a survivor in place on ground they can walk on',()=>{for(const degrees of [0,8,20,32,42,46]){const {moved,grounded}=stand(degrees,60);expect(grounded,`${degrees}°`).toBe(true);expect(moved,`${degrees}°`).toBeLessThan(.005);}});
  it('still lets them slide off a slope that is too steep',()=>{for(const degrees of [52,60,65])expect(stand(degrees,1).moved,`${degrees}°`).toBeGreaterThan(.3);});
  it('falls once the ground is gone',()=>{const world=new PhysicsWorld(slope(0),[],{x:0,y:3,z:0});world.setStructure('floor',[{position:{x:0,y:2.8,z:0},halfExtents:{x:2,y:.1,z:2}}]);for(let i=0;i<60;i++)world.move({x:0,y:-.02,z:0});expect(world.position().y).toBeGreaterThan(2.8);world.removeStructure('floor');for(let i=0;i<200;i++)world.move({x:0,y:-.03,z:0});expect(world.position().y).toBeLessThan(.2);world.dispose();});
});
