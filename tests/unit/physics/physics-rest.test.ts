import {beforeAll,describe,expect,it} from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {PhysicsWorld} from '../../../src/physics/PhysicsWorld';

beforeAll(()=>RAPIER.init());
const ground=()=>{const g=new THREE.PlaneGeometry(80,80,40,40).rotateX(-Math.PI/2),p=g.getAttribute('position');for(let i=0;i<p.count;i++)p.setY(i,Math.sin(p.getX(i)*.35)*.5+Math.cos(p.getZ(i)*.3)*.4);return g;};
const box=(x:number,y:number,z:number,h=.5)=>({position:{x,y,z},halfExtents:{x:h,y:h,z:h}});
const make=()=>new PhysicsWorld(ground(),[box(4,0,0),box(-3,.2,5,1)],{x:0,y:2,z:0});
/** The same world, but the engine is never allowed to rest. */
const busy=(w:PhysicsWorld):PhysicsWorld=>{Object.defineProperty(w,'resting',{get:()=>false});return w;};

describe('an engine that rests while nothing moves',()=>{
  it('walks the player the same way as one that never rests',()=>{
    const a=make(),b=busy(make());let rested=0;
    for(let i=0;i<900;i++){const t=i*.013,d={x:Math.cos(t)*.09,y:-.06,z:Math.sin(t*1.7)*.09};
      if(i===200)for(const w of [a,b])w.setStructure('wall',[box(1,.5,1)]);if(i===420)for(const w of [a,b])w.removeStructure('wall');
      if(i===500)for(const w of [a,b])w.addItem('log',[.2,.1,.1],{x:1,y:3,z:1},{x:1,y:0,z:0},{x:0,y:1,z:0});
      const g=a.move(d),h=b.move(d);expect(g).toBe(h);const p=a.position(),q=b.position();expect(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)).toBeLessThan(.002);if(a.resting)rested++;}
    expect(rested).toBeGreaterThan(400);a.dispose();b.dispose();
  });
  it('wakes for a new wall, a driven solid and a falling item',()=>{
    const w=make();for(let i=0;i<40;i++)w.move({x:0,y:-.05,z:0});expect(w.resting).toBe(true);
    const p=w.position();w.setStructure('wall',[{position:{x:p.x+1.5,y:p.y+1,z:p.z},halfExtents:{x:.1,y:1.5,z:2}}]);expect(w.resting).toBe(false);for(let i=0;i<60;i++)w.move({x:.08,y:-.05,z:0});expect(w.position().x).toBeLessThan(p.x+1.2);
    for(let i=0;i<20;i++)w.move({x:0,y:-.05,z:0});expect(w.resting).toBe(true);w.removeStructure('wall');for(let i=0;i<30;i++)w.move({x:.08,y:-.05,z:0});expect(w.position().x).toBeGreaterThan(p.x+1.5);
    w.addMover('cart',[{p:[0,1,0],half:[1,1,1]}]);const q={x:0,y:0,z:0,w:1};w.placeMover('cart',{x:20,y:0,z:0},q);for(let i=0;i<20;i++)w.move({x:0,y:-.05,z:0});expect(w.resting).toBe(true);w.placeMover('cart',{x:20,y:0,z:0},q);expect(w.resting).toBe(true);w.placeMover('cart',{x:20.1,y:0,z:0},q);expect(w.resting).toBe(false);
    for(let i=0;i<20;i++)w.move({x:0,y:-.05,z:0});w.addItem('log',[.2,.1,.1],{x:8,y:4,z:8},{x:0,y:0,z:0},{x:0,y:0,z:0});for(let i=0;i<30;i++)w.move({x:0,y:-.05,z:0});expect(w.itemState('log')!.position.y).toBeLessThan(3.4);w.dispose();
  });
  it('carries a rider without a full step each time, and still takes in what moved and falls',()=>{
    const w=make(),q={x:0,y:0,z:0,w:1};let steps=0;const world=(w as unknown as {world:{step():void}}).world,step=world.step.bind(world);world.step=()=>{steps++;step();};
    w.addMover('bike',[{p:[0,1,0],half:[.3,.5,.8]}]);for(let i=0;i<20;i++)w.move({x:0,y:-.05,z:0});steps=0;
    for(let i=0;i<120;i++){w.placeMover('bike',{x:i*.1,y:0,z:8},q);w.glide({x:i*.1,y:2,z:8});expect(w.position().x).toBeCloseTo(i*.1,4);}
    expect(steps).toBeGreaterThan(15);expect(steps).toBeLessThan(25);for(let i=0;i<6;i++)w.glide({x:12,y:2,z:8});expect(w.floorBelow({x:11.9,y:6,z:8},6)).toBeCloseTo(1.5);
    w.setStructure('wall',[box(-10,.5,-10)]);for(let i=0;i<6;i++)w.glide({x:12,y:2,z:8});expect(w.floorBelow({x:-10,y:6,z:-10},5.6)).toBeCloseTo(1);
    steps=0;for(let i=0;i<60;i++)w.glide({x:12,y:2,z:8});expect(steps).toBeLessThan(10);
    w.addItem('log',[.2,.1,.1],{x:8,y:4,z:8},{x:0,y:0,z:0},{x:0,y:0,z:0});for(let i=0;i<30;i++)w.glide({x:12,y:2,z:8});expect(w.itemState('log')!.position.y).toBeLessThan(3.4);w.dispose();
  });
  it('leaves a boat swaying far away alone until the player comes near',()=>{
    const w=make(),q={x:0,y:0,z:0,w:1},solid=(x:number)=>w.floorBelow({x,y:6,z:0},5);w.addMover('boat',[{p:[0,1,0],half:[1,1,1]}]);w.placeMover('boat',{x:100,y:0,z:0},q);for(let i=0;i<20;i++)w.move({x:0,y:-.05,z:0});
    w.placeMover('boat',{x:100,y:.2,z:0},q);expect(w.resting).toBe(true);expect(solid(100)).toBeCloseTo(2);w.teleport({x:70,y:2,z:0});expect(solid(100)).toBeCloseTo(2.2);
    w.teleport({x:0,y:2,z:0});for(let i=0;i<20;i++)w.move({x:0,y:-.05,z:0});w.placeMover('boat',{x:101,y:.2,z:0},q);expect(w.resting).toBe(false);w.dispose();
  });
  it('stands on a fast train with half of the full steps on the very same way',()=>{
    const cab=[{p:[0,1,0] as const,half:[1.2,.08,1.1] as const},{p:[0,2,1.1] as const,half:[1.2,1,.05] as const},{p:[0,2,-1.1] as const,half:[1.2,1,.05] as const}],flat=()=>new PhysicsWorld(new THREE.PlaneGeometry(400,60).rotateX(-Math.PI/2),[],{x:0,y:1.1,z:0}),a=flat(),b=flat();
    Object.defineProperty(b,'waited',{get:()=>false,set:()=>{}});let full=0;const world=(a as unknown as {world:{step():void}}).world,step=world.step.bind(world);world.step=()=>{full++;step();};
    // 24 m/s along the short side of the floor, with a walk through the cab in the middle of the ride.
    const q={x:0,y:0,z:0,w:1};let at=0;for(const w of [a,b]){w.addMover('cab',cab);for(let i=0;i<30;i++)w.move({x:0,y:-.05,z:0});}full=0;
    for(let i=0;i<400;i++){at-=.4;const walks=i>200&&i<230,d={x:walks?.02:0,y:-.05,z:walks?.06:0};for(const w of [a,b]){w.carry={x:0,y:0,z:-.4};w.placeMover('cab',{x:0,y:0,z:at},q);w.move(d);}
      const p=a.position(),r=b.position();expect(Math.hypot(p.x-r.x,p.y-r.y,p.z-r.z)).toBeLessThan(.004);expect(p.y).toBeGreaterThan(1.05);expect(Math.abs(p.z-at)).toBeLessThan(1.1);}
    expect(full).toBeLessThan(260);a.dispose();b.dispose();
  });
});
