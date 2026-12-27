import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {PhysicsWorld} from '../../../src/physics/PhysicsWorld';
import {RigWorks} from '../../../src/rendering/sea/RigWorks';
import {IslandTerrain} from '../../../src/terrain/island';
import {planLabs} from '../../../src/world/labPlan';
import {OCEAN_HALF} from '../../../src/world/seaFloor';
import {LARGE_SITE,planLargeRig,planRig,rigLayout,rigLocal,rigLoot,rigMarch,rigPosts,rigWorld,type Rig} from '../../../src/world/rigPlan';
import {LARGE_RIG,RIG_POOL} from '../../../src/world/largeRigPlan';

const SEEDS=[42,99,1234,4242,731942,314159,5,20261],L=LARGE_RIG;
const place=(seed:number)=>{const terrain=new IslandTerrain(seed,5,14),heightAt=(x:number,z:number)=>terrain.heightAt(x,z),{labs}=planLabs({seed,half:terrain.halfSize,heightAt,start:terrain.spawn,busy:[]}),ground={seed,half:terrain.halfSize,heightAt,labs,busy:[],start:terrain.spawn},small=planRig(ground);return{terrain,heightAt,labs,small,ground,rig:planLargeRig({...ground,half:OCEAN_HALF},small)};};
describe('the large oil rig',()=>{
  for(const seed of SEEDS)it(`stands far out in the deep on seed ${seed}`,()=>{
    const {terrain,heightAt,labs,small,ground,rig}=place(seed);expect(rig).not.toBeNull();const r=rig!;let shore=Infinity;for(let x=-832;x<=832;x+=12)for(let z=-832;z<=832;z+=12)if(terrain.heightAt(x,z)>.5)shore=Math.min(shore,Math.hypot(x-r.x,z-r.z));
    expect(shore).toBeGreaterThan(LARGE_SITE.SHORE[0]-20);expect(shore).toBeLessThanOrEqual(LARGE_SITE.SHORE[1]);expect(-heightAt(r.x,r.z)).toBeGreaterThanOrEqual(24);expect(-heightAt(r.x,r.z)).toBeLessThanOrEqual(42);
    expect(Math.hypot(small!.x-r.x,small!.z-r.z)).toBeGreaterThanOrEqual(LARGE_SITE.RIG);expect(labs.every(l=>Math.hypot(l.x-r.x,l.z-r.z)>=LARGE_SITE.LABS)).toBe(true);expect(Math.max(Math.abs(r.x),Math.abs(r.z))+40).toBeLessThan(OCEAN_HALF);
    // A submarine fits under the pool, and the way in from the open side is deep.
    for(const [x,z] of [[RIG_POOL.x,RIG_POOL.z],[RIG_POOL.x,RIG_POOL.z+20]] as const){const p=rigWorld(r,x,0,z);expect(heightAt(p.x,p.z)).toBeLessThan(-RIG_POOL.depth-6);}
    expect(planLargeRig({...ground,half:OCEAN_HALF},small)).toEqual(r);
  });
  it('is 38 metres wide with six decks under the helipad and keeps things apart',()=>{
    const wide=L.decks[1]!;expect([wide.x1-wide.x0,wide.z1-wide.z0]).toEqual([38,38]);expect(L.decks).toHaveLength(7);expect(new Set(L.rooms.map(r=>r.id)).size).toBe(L.rooms.length);expect(L.rooms.filter(r=>r.openings.some(o=>o.locked)).map(r=>r.id)).toEqual([L.room]);
    const things=[...L.goods.map(g=>({name:g.what,level:g.level,x0:g.x-g.w/2,x1:g.x+g.w/2,z0:g.z-g.d/2,z1:g.z+g.d/2})),...L.rooms.map(r=>({name:r.id,...r}))];
    for(const a of things){const w=L.walk[a.level]!,d=L.decks[a.level]!;expect(a.x1<=w.x0||a.x0>=w.x1||a.z1<=w.z0||a.z0>=w.z1,`${a.name} on deck ${a.level} in the way of guards`).toBe(true);expect(a.x0>=d.x0&&a.x1<=d.x1&&a.z0>=d.z0&&a.z1<=d.z1,`${a.name} on deck ${a.level} hangs over`).toBe(true);
      for(const b of things)if(a!==b&&a.level===b.level)expect(a.x1<=b.x0||b.x1<=a.x0||a.z1<=b.z0||b.z1<=a.z0,`${a.name} and ${b.name} on deck ${a.level}`).toBe(true);}
    for(const [level,list] of Object.entries(L.pillars))for(const [x,z] of list){const w=L.walk[Number(level)-1]!;expect(x>w.x0&&x<w.x1&&z>w.z0&&z<w.z1,`pillar ${x},${z} below deck ${level}`).toBe(false);for(const t of things)if(t.level===Number(level)-1)expect(x>t.x0-.16&&x<t.x1+.16&&z>t.z0-.16&&z<t.z1+.16,`pillar ${x},${z} in ${t.name}`).toBe(false);}
    for(const o of L.posts){const w=L.walk[o.level]!;expect(o.x>w.x0&&o.x<w.x1&&o.z>w.z0&&o.z<w.z1).toBe(true);}
    for(const s of L.stairs)expect(Math.atan2(s.y1-s.y0,Math.hypot(s.x1-s.x0,s.z1-s.z0))*180/Math.PI).toBeLessThan(42);
  });
  it('keeps guards on their own decks and brings others over the flights',()=>{
    const r:Rig={id:'rig-1',x:300,z:-900,yaw:1.1,bed:[-40,-38],size:'large'};for(const [i,g] of rigPosts(r).entries()){const p=rigWorld(r,60,0,60);expect(g.floor(p)).toBe(L.decks[L.posts[i]!.level]!.y);const q=rigLocal(r,p),w=L.walk[L.posts[i]!.level]!;expect(q.x).toBeCloseTo(w.x1);expect(q.z).toBeCloseTo(w.z1);}
    for(const [stair,from] of [[5,L.decks[4]!.y],[6,L.decks[6]!.y]] as const){const way=rigMarch(r,stair,5);expect(way[0]!.y).toBe(from);expect(way.at(-1)!.y).toBe(L.decks[5]!.y);const q=rigLocal(r,way.at(-1)!),w=L.walk[5]!;expect(q.x>=w.x0-.01&&q.x<=w.x1+.01&&q.z>=w.z0-.01&&q.z<=w.z1+.01).toBe(true);}
  });
  /** The solids as in the game: a body of the player's size walks from the water to every deck, room and chest. */
  it('can be walked from the water to the helipad and into the vault',async()=>{
    await RAPIER.init();const r:Rig={id:'rig-1',x:0,z:0,yaw:0,bed:[-30,-30],size:'large'},works=new RigWorks(r,()=>-30),world=new PhysicsWorld(new THREE.PlaneGeometry(200,200,8,8).rotateX(-Math.PI/2).translate(0,-30,0),[],{x:60,y:-29,z:60});world.setStructure('rig',works.solids);for(const l of rigLoot(r))world.setStructure(l.id,[{position:{x:l.x,y:l.y+.42,z:l.z},halfExtents:{x:.45,y:.4,z:.45}}]);
    const at={x:0,y:0,z:0},read=()=>Object.assign(at,world.position()),go=(level:number,...way:(readonly [number,number])[])=>{for(const [x,z] of way){let done=false;for(let i=0;i<900&&!done;i++){const dx=x-at.x,dz=z-at.z,d=Math.hypot(dx,dz);if(d<.12){done=true;break;}const s=Math.min(d,.07);world.move({x:dx/d*s,y:-.05,z:dz/d*s});read();}if(!done)throw new Error(`deck ${level} to ${x},${z}: stuck at ${at.x.toFixed(2)} ${at.y.toFixed(2)} ${at.z.toFixed(2)}`);}expect(Math.abs(at.y-rigLayout(r).decks[level]!.y),`deck ${level}: ${at.y}`).toBeLessThan(.13);};
    world.teleport({x:8.6,y:-2.1,z:22});read();go(0,[3,22],[-8.2,22],[-8,20.1]);
    go(1,[1.1,20.1],[1.1,17.8],[1.1,3.4],[-13.5,3],[-13.5,-9],[-13.5,-11.4],[-11.4,-11.4],[-11.3,-14.8],[-12.2,-15.4],[-11.3,-14.8],[-11.4,-11.4],[-13.5,-11.4],[-13.5,-8.6],[9.5,-8.6],[9.5,-11],[13.4,-11.4],[9.5,-11],[9.5,-8.4],[16,2],[17.5,9],[19.9,9]);
    go(2,[19.9,.4],[17.6,.4],[8,-7],[7.8,-13.7],[11.6,-13.7],[7.8,-13.7],[7.4,-9.6],[-12.5,-9.4],[-12.5,-11.6],[-10.2,-11.9],[-12.5,-11.6],[-12.5,-9.4],[-17.4,2],[-17.6,9],[-19.9,9]);
    go(3,[-19.9,.4],[-17.4,.4],[-15,-9.8],[-15,-13.2],[-15,-9.8],[-3,-9.8],[-3,-13.2],[-3,-9.8],[7,-4],[7.4,6],[9.9,6]);
    go(4,[9.9,-2.6],[7.6,-2.6],[-1.4,-9.2],[-1.4,-13.7],[2.6,-13.7],[-1.4,-13.7],[-1.4,-9.4],[-10.6,-9.2],[-10.6,-12],[-10.6,-9.2],[-17.4,3],[-17.6,6],[-19.9,6]);
    go(5,[-19.9,-2.6],[-17.4,-2.6],[-10.5,-7.4],[-10.5,-12.6],[-10.5,-7.4],[3.6,-3],[3.6,2],[5.9,2]);
    go(6,[5.9,-6.6],[3.8,-6.6],[-7,-7],[-17,3],[2,3.4]);
    expect(works.triangles).toBeLessThan(190000);expect(works.solids.length).toBeLessThan(900);
    let bad=0;works.root.traverse(o=>{if(o instanceof THREE.Mesh){const p=o.geometry.getAttribute('position');if(p)for(let i=0;i<p.count*3;i++)if(!Number.isFinite(p.array[i]!))bad++;}});expect(bad).toBe(0);
    // The locked door holds.
    world.setStructure('gate',works.gateSolid());world.teleport({x:-10.5,y:25.05,z:-7});read();expect(()=>go(5,[-10.5,-12])).toThrow();works.dispose();world.dispose();
  },60000);
});
