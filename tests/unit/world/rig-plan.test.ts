import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {PhysicsWorld} from '../../../src/physics/PhysicsWorld';
import {RigWorks} from '../../../src/rendering/sea/RigWorks';
import {IslandTerrain} from '../../../src/terrain/island';
import {planLabs} from '../../../src/world/labPlan';
import {keepOnDeck,onRig,placePrizes,planRig,RIG_DECKS,RIG_GOODS,RIG_PADS,RIG_POSTS,RIG_ROOMS,RIG_SITE,RIG_STAIRS,RIG_WALK,rigFloor,rigLocal,rigLoot,rigWorld,type Rig} from '../../../src/world/rigPlan';
import {emptyContainer,type ContainerSpot} from '../../../src/survival/containers';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import {newWorldRevision} from '../../../src/core/types';

const SEEDS=[42,99,1234,4242,731942,314159,5,20261];
const place=(seed:number)=>{const terrain=new IslandTerrain(seed,5,14),heightAt=(x:number,z:number)=>terrain.heightAt(x,z),{labs}=planLabs({seed,half:terrain.halfSize,heightAt,start:terrain.spawn,busy:[]});return{terrain,heightAt,labs,rig:planRig({seed,half:terrain.halfSize,heightAt,labs,busy:[],start:terrain.spawn})};};
describe('the small oil rig',()=>{
  for(const seed of SEEDS)it(`stands in deep water off the coast on seed ${seed}`,()=>{
    const {terrain,heightAt,labs,rig}=place(seed);expect(rig).not.toBeNull();const r=rig!;expect(-r.bed[1]).toBeGreaterThan(RIG_SITE.DEPTH[0]*.7);expect(labs.every(l=>Math.hypot(l.x-r.x,l.z-r.z)>=RIG_SITE.LABS)).toBe(true);
    // A boat comes from the coast to the landing without touching the bed.
    const at=rigWorld(r,-2.5,0,20);expect(heightAt(at.x,at.z)).toBeLessThan(-6);let land=0;for(let d=0;d<800&&!land;d+=8){const p=rigWorld(r,0,0,20+d);if(heightAt(p.x,p.z)>-1.2)land=d;}expect(land).toBeGreaterThan(90);expect(land).toBeLessThan(700);
    expect(planRig({seed,half:terrain.halfSize,heightAt,labs,busy:[],start:terrain.spawn})).toEqual(r);
  });
  it('exists in worlds from revision 14 on; a test build can make the island before it',()=>{expect(newWorldRevision('?world=14',true)).toBe(14);expect(newWorldRevision('?world=13',true)).toBe(13);expect(newWorldRevision('?world=13',false)).toBe(15);const state=new GameSimulation(5,{x:0,y:4,z:0}).state;expect(state.worldRevision).toBe(15);expect(validateGameState(state)).toBe(true);});
  it('keeps flights, rooms and goods apart',()=>{
    for(const g of RIG_GOODS){const w=RIG_WALK[g.level]!;expect(g.x+g.w/2<=w.x0||g.x-g.w/2>=w.x1||g.z+g.d/2<=w.z0||g.z-g.d/2>=w.z1,`${g.what} on deck ${g.level}`).toBe(true);}
    for(const o of RIG_POSTS){const w=RIG_WALK[o.level]!;expect(o.x>w.x0&&o.x<w.x1&&o.z>w.z0&&o.z<w.z1).toBe(true);}for(const s of RIG_STAIRS)expect(Math.atan2(s.y1-s.y0,Math.hypot(s.x1-s.x0,s.z1-s.z0))*180/Math.PI).toBeLessThan(40);
  });
  it('keeps guards on their deck',()=>{const r:Rig={id:'rig-0',x:100,z:-50,yaw:.7,bed:[-20,-18]},p=rigWorld(r,30,0,-30);expect(keepOnDeck(r,2,p)).toBe(rigFloor(2));const q=rigLocal(r,p);expect(q.x).toBeCloseTo(RIG_WALK[2]!.x1);expect(q.z).toBeCloseTo(RIG_WALK[2]!.z0);expect(onRig(r,{...p,y:rigFloor(2)})).toBe(true);});
  it('puts the fuse and the cards where the next door needs them, once for every filling',()=>{
    const {labs,rig}=place(731942),plan:ContainerSpot[]=[...labs.flatMap(l=>l.loot),...rigLoot(rig!)].map(l=>({...l,floor:true}));placePrizes(plan,labs,rig!.id);const holds=(item:string)=>plan.filter(s=>s.prize?.some(p=>p.itemId===item));
    expect(holds('blueAccessCard')).toHaveLength(2);expect(holds('redAccessCard').map(s=>s.id)).toEqual(['rig-0-control-crate']);expect(holds('electricFuse').length).toBeGreaterThanOrEqual(3);expect(holds('blueprint').some(s=>s.id.startsWith('lab-'))).toBe(true);
    const state=new GameSimulation(5,{x:0,y:4,z:0}).state,spot=holds('redAccessCard')[0]!;expect(emptyContainer(state,5,spot)!.filter(s=>s.itemId==='redAccessCard')).toHaveLength(1);expect(emptyContainer(state,5,spot)).toBeNull();
  });
  /** The solids as in the game: a body of the player's size walks from the water to every deck, room and chest. */
  it('can be walked from the water to the top',async()=>{
    await RAPIER.init();const r:Rig={id:'rig-0',x:0,z:0,yaw:0,bed:[-20,-20]},works=new RigWorks(r,()=>-20),world=new PhysicsWorld(new THREE.PlaneGeometry(200,200,8,8).rotateX(-Math.PI/2).translate(0,-20,0),[],{x:60,y:-19,z:60});world.setStructure('rig',works.solids);for(const l of rigLoot(r))world.setStructure(l.id,[{position:{x:l.x,y:l.y+.42,z:l.z},halfExtents:{x:.45,y:.4,z:.45}}]);
    const at={x:0,y:0,z:0},read=()=>Object.assign(at,world.position()),put=(x:number,y:number,z:number)=>{world.teleport({x,y:y+.03,z});read();},go=(x:number,z:number,what:string)=>{for(let i=0;i<700;i++){const dx=x-at.x,dz=z-at.z,d=Math.hypot(dx,dz);if(d<.12)return;const s=Math.min(d,.07);world.move({x:dx/d*s,y:-.05,z:dz/d*s});read();}throw new Error(`${what}: stuck at ${at.x.toFixed(2)} ${at.y.toFixed(2)} ${at.z.toFixed(2)}`);},on=(level:number)=>expect(Math.abs(at.y-rigFloor(level)),`deck ${level}: ${at.y}`).toBeLessThan(.12);
    put(7.2,-1.6,16);go(2.4,16,'out of the water');on(0);go(-7,16,'landing');go(-7,14.1,'foot of the first flight');go(1.1,14.1,'first flight');on(1);go(1.1,11.8,'first deck');
    go(3.4,11.8,'past the container');go(3.6,4,'to the middle');go(-7.5,2,'west');go(-7.5,-3,'generator door');go(-7.5,-5.4,'generator room');go(-5.4,-5.4,'round the machine');go(-5.3,-8.8,'beside the machine');go(-6.2,-9.4,'fuse box');go(-5.3,-8.8,'back');go(-5.4,-5.4,'back');go(-7.5,-5.4,'back');go(-7.5,-2,'out');
    go(4,-2,'to the cabin');go(4,-7.2,'cabin');go(8.8,-8.6,'cabin end');go(4,-7.2,'back');go(4,-2,'out');go(12,3,'east');go(12,7,'foot of the second flight');go(13.9,7,'on the pad');go(13.9,-1.6,'second flight');on(2);
    go(12,-1.6,'second deck');go(5,-2.6,'round the tower');go(5,-8.2,'to the workshop');go(8.6,-8.2,'workshop');go(5,-8.2,'back');go(4.2,-3.6,'back');go(-3.4,-3.4,'reader');
    go(-4.6,-3.4,'locked door');go(-4.6,-5.8,'control room');go(-8.6,-5.6,'control room west');go(-4.6,-5.7,'back');go(-4.6,-3.2,'out');go(-12,5.3,'foot of the third flight');go(-13.9,5.3,'on the pad');go(-13.9,-3,'third flight');on(3);go(-11.6,-3,'top');go(2.4,-11,'crate on the top');go(2.4,3,'top corner');on(3);
    // Nobody walks over a railing.
    expect(()=>go(8,3,'over the railing')).toThrow();expect(works.triangles).toBeLessThan(90000);expect(works.solids.length).toBeLessThan(420);
    let bad=0;works.root.traverse(o=>{if(o instanceof THREE.Mesh){const p=o.geometry.getAttribute('position');if(p)for(let i=0;i<p.count*3;i++)if(!Number.isFinite(p.array[i]!))bad++;}});expect(bad).toBe(0);works.dispose();world.dispose();
  },30000);
  it('has a pad at both ends of every outer flight',()=>{for(const s of RIG_STAIRS.slice(1))for(const [x,z,y] of [[s.x0,s.z0,s.y0],[s.x1,s.z1,s.y1]] as const)expect(RIG_PADS.some(p=>Math.abs(p.y-y)<.01&&x>p.x0-.1&&x<p.x1+.1&&z>p.z0-.1&&z<p.z1+.1)||RIG_DECKS.some(d=>Math.abs(d.y-y)<.01&&x>d.x0&&x<d.x1&&z>d.z0&&z<d.z1)).toBe(true);expect(RIG_ROOMS.filter(r=>r.openings.some(o=>o.locked))).toHaveLength(1);});
});
