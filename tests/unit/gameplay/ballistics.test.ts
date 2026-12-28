import {hiddenLevel} from '../../../src/app/combat/RangedCombat';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {Ballistics,CASES,missPoint,passBy,surfaceOf,surfaceOfNames,type BallisticsHost} from '../../../src/app/combat/Ballistics';
import {FIREARMS} from '../../../src/combat/firearms';
import {createRaider,tickWildlife} from '../../../src/combat/wildlife';
import {PhysicsWorld,initPhysics,type CollisionBox} from '../../../src/physics/PhysicsWorld';
import {SHOTS,ShotFx} from '../../../src/rendering/combat/ShotFx';
import {flashes} from '../../../src/rendering/combat/muzzleFlash';
import {hitAngle} from '../../../src/ui/UI';

const ground=()=>{const g=new THREE.PlaneGeometry(80,80,8,8);g.rotateX(-Math.PI/2);return g;};
const wall=(x:number,open=false):CollisionBox=>({position:{x,y:1.5,z:0},halfExtents:{x:.1,y:1.5,z:3},...(open?{open}:{})});
beforeAll(initPhysics);

describe('what a shot meets',()=>{
  it('names the solid, gives its face towards the shooter and flies between bars',()=>{
    const physics=new PhysicsWorld(ground(),[],{x:-30,y:0,z:0}),gone=vi.fn();physics.onGone=gone;physics.setStructure('rig-0',[wall(6)]);physics.setStructure('rail',[wall(3,true)]);physics.move({x:0,y:0,z:0});
    const hit=physics.shotHit({x:0,y:1.4,z:0},{x:20,y:1.4,z:0})!;expect(hit.id).toBe('rig-0');expect(hit.distance).toBeCloseTo(5.9,2);expect(hit.normal.x).toBeCloseTo(-1);
    expect(physics.shotHit({x:0,y:1.4,z:10},{x:0,y:-3,z:10})).toMatchObject({soil:true});expect(physics.shotHit({x:0,y:1.4,z:10},{x:0,y:3,z:10})).toBeNull();
    physics.removeStructure('rig-0');expect(gone).toHaveBeenCalledWith('rig-0');physics.dispose();
  });
  it('knows what it is made of',()=>{
    const grade=(id:string)=>id==='w1'?'wood' as const:id==='s1'?'stone' as const:id==='m1'?'metal' as const:null,node=(id:string)=>id==='t'?'tree':id==='o'?'metal':null,of=(id?:string,soil=false)=>surfaceOf({soil,...(id?{id}:{})},grade,node);
    expect(of(undefined,true)).toEqual({surface:'dust',flat:false});expect(of('rig-0')).toEqual({surface:'metal',flat:true});expect(of('lab:1').surface).toBe('stone');expect([of('w1'),of('s1'),of('m1')].map(s=>s.surface)).toEqual(['wood','stone','metal']);
    expect(of('t')).toEqual({surface:'wood',flat:false});expect(of('o').surface).toBe('stone');expect(of('mover:train').flat).toBe(false);expect(of('landmarks').flat).toBe(false);
    expect(surfaceOfNames('poi__lod0__rust')).toBe('metal');expect(surfaceOfNames('hut planks')).toBe('wood');expect(surfaceOfNames('concrete slab')).toBe('stone');
  });
  it('sends a miss past the head, never through it, on either side',()=>{
    const from={x:0,y:1.3,z:0},eye={x:0,y:1.65,z:18},sides=new Set<number>();for(let i=0;i<40;i++){const to=missPoint(from,eye,i/40),pass=passBy(from,to,eye);expect(pass.distance).toBeGreaterThan(.4);expect(pass.distance).toBeLessThan(2);expect(Math.hypot(to.x,to.y-1.3,to.z)).toBeGreaterThan(50);sides.add(Math.sign(to.x));}expect(sides.size).toBe(2);
  });
  it('turns the arc of a hit with the player',()=>{
    const p={x:0,z:0};expect(hitAngle(p,0,{x:0,z:-5})).toBeCloseTo(0);expect(hitAngle(p,0,{x:5,z:0})).toBeCloseTo(Math.PI/2);expect(hitAngle(p,-Math.PI/2,{x:5,z:0})).toBeCloseTo(0);expect(Math.abs(hitAngle(p,0,{x:0,z:5}))).toBeCloseTo(Math.PI);
  });
  it('lets nothing unseen of a landmark stop a shot',()=>{const all=new THREE.Group(),near=new THREE.Group(),far=new THREE.Group(),a=new THREE.Mesh(),b=new THREE.Mesh(),proxy=new THREE.Mesh();near.add(a);far.add(b);all.add(near,far);far.visible=proxy.visible=false;expect([a,b,proxy].map(o=>hiddenLevel(o,all))).toEqual([false,true,false]);});
  it('names real firearms in the list of cases',()=>{for(const id of Object.keys(CASES))expect(FIREARMS).toHaveProperty(id);});
});

describe('pools of a shot',()=>{
  it('never grow, are not drawn when empty and bring no light',()=>{
    const scene=new THREE.Scene(),fx=new ShotFx(scene),o={x:0,y:1,z:0};expect(fx.stats.draws).toBe(0);
    for(let i=0;i<200;i++){fx.tracer(o,{x:20,y:1,z:0});fx.mark({x:i,y:1,z:0},{x:-1,y:0,z:0},'metal',.04,`k${i%2}`);fx.eject(o,{x:1,y:0,z:0},o,'pistol',0);fx.shoot(o,{x:20,y:1,z:0},true);}
    expect(fx.stats.holes).toHaveLength(SHOTS.HOLES);expect(fx.stats).toMatchObject({streaks:SHOTS.STREAKS,casings:SHOTS.CASINGS,arrows:SHOTS.ARROWS,draws:4});fx.forget('k0');expect(fx.stats.holes).toHaveLength(SHOTS.HOLES/2);
    let lights=0;scene.traverse(x=>{if(x instanceof THREE.Light)lights++;});expect(lights).toBe(0);
    for(let i=0;i<60;i++)fx.update(1,1);expect(fx.stats.draws).toBe(0);fx.tracer(o,{x:20,y:1,z:0});fx.reset();expect(fx.stats).toMatchObject({streaks:0,draws:0});fx.dispose();expect(scene.children).toHaveLength(0);
  });
  it('lets a case fall to the floor, ring once and lie still',()=>{
    const rang=vi.fn(),fx=new ShotFx(new THREE.Scene(),rang);fx.eject({x:0,y:6.4,z:0},{x:1,y:0,z:0},{x:0,y:0,z:0},'rifle',5);for(let i=0;i<180;i++)fx.update(1/60,1);const m=new THREE.Matrix4(),p=new THREE.Vector3();fx.casings.getMatrixAt(0,m);p.setFromMatrixPosition(m);expect(rang).toHaveBeenCalledOnce();expect(p.y).toBeCloseTo(5.007,2);expect(p.x).toBeGreaterThan(.3);
  });
  it('makes flashes smaller and weaker for players who asked for it',()=>{
    const fx=new ShotFx(new THREE.Scene()),look=()=>[...(fx.streaks.geometry.getAttribute('shotC') as THREE.InstancedBufferAttribute).array.slice(0,4)];fx.flash({x:0,y:0,z:0},1);const full=look();fx.reset();flashes.gain=.3;try{const less=new ShotFx(new THREE.Scene());less.flash({x:0,y:0,z:0},1);const c=(less.streaks.geometry.getAttribute('shotC') as THREE.InstancedBufferAttribute).array;expect(c[0]).toBeLessThan(full[0]!);expect(c[3]).toBeCloseTo(.3);}finally{flashes.gain=1;}
  });
});

describe('shots of other people',()=>{
  const setup=(physics:PhysicsWorld|null)=>{const camera=new THREE.PerspectiveCamera();camera.position.set(0,1.65,0);const fx=new ShotFx(new THREE.Scene()),hurt=vi.fn(),cues:string[]=[],host={physics,fx,impactFx:{spray:vi.fn()},audio:{emit:(c:{cueId:string})=>{cues.push(c.cueId);return true;}},camera,muzzle:()=>null,gradeOf:()=>null,nodeKind:()=>null,feet:()=>({x:0,y:0,z:0}),speed:()=>0,hurt} as unknown as BallisticsHost;return{shots:new Ballistics(host),fx,hurt,cues,camera};};
  const person=(kind:'guard'|'lookout')=>{const a=createRaider('g',kind,{x:15,y:0,z:0},-Math.PI/2,5);a.position.y=0;return a;};
  it('show a streak and a flash for a hit and for a miss, and the damage stays with the dice',()=>{
    const {shots,fx,cues}=setup(null),g=person('guard');shots.npc(g,true,.1);expect(shots.takes(14,'projectile','g')).toBe(false);expect(fx.stats.streaks).toBe(2);expect(cues).toContain('weapon.rifle');shots.npc(g,false,.7);expect(fx.stats.streaks).toBe(4);expect(cues).toContain('combat.whiz');
  });
  it('are stopped by what the player hides behind, and leave a hole there',()=>{
    const physics=new PhysicsWorld(ground(),[],{x:-30,y:0,z:0});physics.setStructure('rig-0',[wall(3)]);physics.move({x:0,y:0,z:0});const {shots,fx,hurt}=setup(physics);shots.npc(person('guard'),true,.1);expect(shots.takes(14,'projectile','g')).toBe(true);shots.update(5);expect(hurt).not.toHaveBeenCalled();expect(fx.stats.holes[0]).toMatchObject({kind:1,key:'rig-0'});expect(fx.stats.holes[0]!.x).toBeCloseTo(3.1,1);physics.dispose();
  });
  it('an arrow hurts when it arrives, and not somebody who stepped aside',()=>{
    const {shots,hurt,camera}=setup(null);shots.npc(person('lookout'),true,.1);expect(shots.takes(9,'projectile','g')).toBe(true);shots.update(.05);expect(hurt).not.toHaveBeenCalled();shots.update(.4);expect(hurt).toHaveBeenCalledWith(9,'projectile','g');
    hurt.mockClear();shots.npc(person('lookout'),true,.1);shots.takes(9,'projectile','g');camera.position.x+=2;shots.update(1);expect(hurt).not.toHaveBeenCalled();
  });
  it('every shot of a guard is told, hit or miss, just before its damage',()=>{
    const g=person('guard');g.raid=undefined;g.angered=true;const shot=vi.fn(),attack=vi.fn();for(let i=0;i<1200;i++)tickWildlife(g,1/20,{x:g.position.x-15,y:0,z:g.position.z},()=>0,attack,true,undefined,shot);expect(shot.mock.calls.length).toBeGreaterThan(15);expect(shot.mock.calls.filter(c=>c[0])).toHaveLength(attack.mock.calls.length);expect(shot.mock.calls.some(c=>!c[0])).toBe(true);
  });
});
