import {beforeAll,describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {PhysicsWorld,initPhysics} from '../../../src/physics/PhysicsWorld';
import {siteSolids,type LandmarkSite} from '../../../src/world/landmarkSites';

beforeAll(initPhysics);
const ground=()=>new THREE.PlaneGeometry(120,120,8,8).rotateX(-Math.PI/2);
/** Walks in the site's own directions from one point towards another and returns where the player ends, again in site coordinates. */
function walk(site:LandmarkSite,from:readonly [number,number],to:readonly [number,number],seconds:number,speed=4){
  const physics=new PhysicsWorld(ground(),[],{x:0,y:0,z:0}),sin=Math.sin(site.yaw),cos=Math.cos(site.yaw),at=([x,z]:readonly [number,number])=>({x:site.x+x*cos+z*sin,z:site.z-x*sin+z*cos});physics.setStructure('landmarks',siteSolids(site));
  const a=at(from),b=at(to),d=Math.hypot(b.x-a.x,b.z-a.z),step=speed/60;physics.teleport({x:a.x,y:.05,z:a.z});for(let i=0;i<seconds*60;i++)physics.move({x:(b.x-a.x)/d*step,y:-1.2/60,z:(b.z-a.z)/d*step});
  const p=physics.position(),dx=p.x-site.x,dz=p.z-site.z;physics.dispose();return{x:dx*cos-dz*sin,y:p.y,z:dx*sin+dz*cos};
}
describe('solids of turned landmark sites',()=>{
  for(const yaw of [0,.64,2.3,-1.1]){
    it(`lets the player climb the station stairs at ${yaw} rad`,()=>{const end=walk({id:'s',kind:4,x:3,y:0,z:-2,yaw},[.95,2.6],[.95,-1.9],2.3);expect(end.y).toBeGreaterThan(1.35);expect(Math.abs(end.x-.95)).toBeLessThan(.25);});
    // Any walking speed and any starting distance: treads used to stop the player in some phases of the step.
    it(`never stops the player on the stairs at ${yaw} rad`,()=>{for(const speed of [2.3,3,4,4.4,7.1])for(const start of [2.6,2.67,2.74]){const end=walk({id:'s',kind:4,x:3,y:0,z:-2,yaw},[.95,start],[.95,-1.9],8/speed,speed);expect(end.y,`${speed} m/s from ${start}`).toBeGreaterThan(1.35);}});
    it(`carries the player along the pier at ${yaw} rad`,()=>{const end=walk({id:'p',kind:6,x:3,y:0,z:-2,yaw},[0,-6.5],[0,20],5);expect(end.y).toBeGreaterThan(.42);expect(end.z).toBeGreaterThan(10);expect(Math.abs(end.x)).toBeLessThan(.25);});
  }
  it('replaces and removes turned solids completely',()=>{const physics=new PhysicsWorld(ground(),[],{x:0,y:0,z:0}),site:LandmarkSite={id:'s',kind:0,x:0,y:0,z:0,yaw:.5},count=()=>(physics as unknown as {world:{colliders:{len():number}}}).world.colliders.len(),before=count();physics.setStructure('landmarks',siteSolids(site));const placed=count();physics.setStructure('landmarks',siteSolids(site));expect(count()).toBe(placed);expect(placed-before).toBe(siteSolids(site).length);physics.removeStructure('landmarks');expect(count()).toBe(before);physics.dispose();});
});
