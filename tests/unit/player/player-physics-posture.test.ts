import {afterEach,beforeAll,describe,expect,it} from 'vitest';
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {initPhysics,PhysicsWorld} from '../../../src/physics/PhysicsWorld';
import {PLAYER} from '../../../src/config/balance';

let physics:PhysicsWorld|undefined;

function flatTerrain():BufferGeometry{
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([-10,0,-10,-10,0,10,10,0,-10,10,0,10],3));
  geometry.setIndex([0,1,2,1,3,2]);
  return geometry;
}

beforeAll(async()=>{await initPhysics();});
afterEach(()=>{physics?.dispose();physics=undefined;});

describe('player capsule posture',()=>{
  it('shortens the capsule without moving the feet and prevents standing into a ceiling',()=>{
    const terrain=flatTerrain();
    physics=new PhysicsWorld(terrain,[],{x:0,y:0,z:0});
    const before=physics.position();
    expect(physics.setCrouched(true)).toBe(true);
    const crouched=physics.position();
    expect(physics.isCrouched).toBe(true);
    expect(crouched.y).toBeCloseTo(before.y,4);
    expect(physics.canStand()).toBe(true);
    physics.setStructure('ceiling',[{position:{x:0,y:1.52,z:0},halfExtents:{x:2,y:.08,z:2}}]);
    expect(physics.canStand()).toBe(false);
    expect(physics.setCrouched(false)).toBe(false);
    expect(physics.isCrouched).toBe(true);
    physics.removeStructure('ceiling');
    expect(physics.canStand()).toBe(true);
    expect(physics.setCrouched(false)).toBe(true);
    expect(physics.isCrouched).toBe(false);
    expect(physics.position().y).toBeCloseTo(before.y,4);
    expect(PLAYER.CROUCH_HEIGHT).toBeLessThan(PLAYER.HEIGHT);
    terrain.dispose();
  });

  it('keeps the player crouched beneath a stair run until the tread overhead clears',()=>{
    const terrain=flatTerrain();
    physics=new PhysicsWorld(terrain,[],{x:0,y:0,z:0});
    physics.setCrouched(true);
    physics.setStructure('stairs',[
      {position:{x:-.7,y:1.42,z:0},halfExtents:{x:.5,y:.08,z:.8}},
      {position:{x:0,y:1.56,z:0},halfExtents:{x:.5,y:.08,z:.8}},
      {position:{x:.7,y:1.70,z:0},halfExtents:{x:.5,y:.08,z:.8}},
    ]);
    expect(physics.setCrouched(false)).toBe(false);
    expect(physics.isCrouched).toBe(true);
    physics.removeStructure('stairs');
    expect(physics.setCrouched(false)).toBe(true);
    expect(physics.isCrouched).toBe(false);
    terrain.dispose();
  });

  it('keeps the player crouched beneath a pitched roof panel',()=>{
    const terrain=flatTerrain();
    physics=new PhysicsWorld(terrain,[],{x:-.8,y:0,z:0});
    physics.setCrouched(true);
    physics.setStructure('pitched-roof',[{position:{x:0,y:1.9,z:0},halfExtents:{x:1,y:.05,z:1.5},rotationZ:25*Math.PI/180}]);
    expect(physics.setCrouched(false)).toBe(false);
    expect(physics.isCrouched).toBe(true);
    physics.removeStructure('pitched-roof');
    expect(physics.setCrouched(false)).toBe(true);
    expect(physics.isCrouched).toBe(false);
    terrain.dispose();
  });
});
