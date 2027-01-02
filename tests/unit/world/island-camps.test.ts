import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {IslandTerrain} from '../../../src/terrain/island';
import {CAMP_RADIUS,planIslandCamps,plantIslands,type IslandCamp} from '../../../src/world/islandCamps';
import {BALLAST_CUTS,BallastStones,STONES_FAR,ballastRing} from '../../../src/rendering/transport/ballast';
import {buildCamp,campCrate} from '../../../src/rendering/transport/campWorks';
import {standsIn} from './apart';
import {Kit} from '../../../src/rendering/transport/kit';
import {createWildlifePopulation} from '../../../src/combat/wildlife';
import type {RailLine} from '../../../src/world/transport';

const terrain=new IslandTerrain(731942,5,16),line={stops:terrain.satellites.map((s,k)=>({id:`deep-island-${k}`,place:`island-${k}`,at:k*40,side:1,under:true,entrance:{x:s.x,y:terrain.heightAt(s.x,s.z),z:s.z,yaw:k}}))} as unknown as RailLine;
const ground={heightAt:(x:number,z:number)=>terrain.heightAt(x,z),biomeAt:(x:number,z:number)=>terrain.biomeAt(x,z),wet:()=>false};
describe('camps of the small islands',()=>{
  const camps=planIslandCamps(line,ground,[],731942);
  it('stand on dry ground near every station, never in its door, and are the same every time',()=>{
    expect(camps.length).toBe(line.stops.length);expect(planIslandCamps(line,ground,[],731942)).toEqual(camps);expect(new Set(camps.map(c=>c.kind)).size).toBe(3);
    for(const c of camps){const e=line.stops.find(s=>s.id===c.stop)!.entrance!,far=Math.hypot(c.x-e.x,c.z-e.z);expect(far,c.id).toBeGreaterThan(CAMP_RADIUS+9);expect(far,c.id).toBeLessThan(31);expect(terrain.heightAt(c.x,c.z),c.id).toBeGreaterThan(2);
      const dx=c.x-e.x,dz=c.z-e.z,ahead=-(dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw)),aside=Math.abs(dx*Math.cos(e.yaw)-dz*Math.sin(e.yaw));expect(ahead>0&&aside<7,c.id).toBe(false);}
  });
  it('keep away from places that already stand there',()=>{const taken=camps.map(c=>({x:c.x,z:c.z}));for(const c of planIslandCamps(line,ground,taken,731942))for(const t of taken)expect(Math.hypot(c.x-t.x,c.z-t.z)).toBeGreaterThanOrEqual(24);});
  it('leave the way through their middle free',()=>{for(const kind of ['hut','shelter','depot'] as const){const camp:IslandCamp={id:'c',stop:'s',kind,character:'grass',x:0,y:0,z:0,yaw:0,roll:.4,marks:[]},kit=new Kit(true);buildCamp(kit,camp,()=>0);expect(kit.solids.length).toBeGreaterThan(12);
    // A body of 0.7 m comes in from the front to the middle.
    for(let z=5;z>=-.6;z-=.2)for(const s of kit.solids){const x=kind==='depot'?.6:kind==='shelter'?-1:0,low=s.position.y-s.halfExtents.y,high=s.position.y+s.halfExtents.y;if(high<(kind==='hut'?.6:.4)||low>1.95)continue;expect(Math.abs(s.position.x-x)<s.halfExtents.x+.35&&Math.abs(s.position.z-z)<s.halfExtents.z+.35,`${kind} ${z.toFixed(1)}`).toBe(false);}}});
  it('keep one free corner for a crate of food',()=>{for(const kind of ['hut','shelter','depot'] as const)for(const roll of [0,.2,.4,.6,.8]){const camp:IslandCamp={id:'c',stop:'s',kind,character:'grass',x:0,y:0,z:0,yaw:0,roll,marks:[]},kit=new Kit(true);buildCamp(kit,camp,()=>0);const spot={...campCrate(camp,()=>0),kind:'foodCrate' as const};expect(standsIn(spot,kit.solids),`${kind} ${roll}`).toEqual([]);expect(standsIn({...spot,x:kind==='hut'?.85:spot.x+19,z:1},kit.solids).length,'a stool is noticed').toBe(kind==='hut'?1:0);}});
  it('gives bare islands a few trees and never more than are missing',()=>{const world={halfSize:terrain.halfSize,spawn:terrain.spawn,noise:terrain.noise,heightAt:ground.heightAt,slopeAt:(x:number,z:number)=>terrain.slopeAt(x,z),climateAt:(x:number,z:number,h:number)=>terrain.climateAtSample(x,z,h),biomeAt:(x:number,z:number,h:number,slope:number,climate:Parameters<IslandTerrain['biomeAtSample']>[4])=>terrain.biomeAtSample(x,z,h,slope,climate),clear:()=>true} as Parameters<typeof plantIslands>[0],spot=line.stops[0]!.entrance!,trees=plantIslands(world,1,[spot],[]);
    expect(trees.length).toBeGreaterThan(8);expect(trees.length).toBeLessThanOrEqual(16);expect(plantIslands(world,1,[spot],Array.from({length:16},()=>({x:spot.x,z:spot.z})))).toEqual([]);for(const t of trees)expect(terrain.heightAt(t.x,t.z)).toBeGreaterThan(2);});
  it('adds at most four animals to an island and leaves all others where they were',()=>{const islands=camps.map(c=>{const e=line.stops.find(s=>s.id===c.stop)!.entrance!;return{x:e.x,z:e.z,character:c.character};}),base={seed:731942,generation:5 as const,spawn:terrain.spawn,halfSize:terrain.halfSize,heightAt:ground.heightAt,biomeAt:ground.biomeAt,slopeAt:(x:number,z:number)=>terrain.slopeAt(x,z),fauna:'all' as const},before=createWildlifePopulation(base),after=createWildlifePopulation({...base,islands});
    expect(after.slice(0,before.length).map(a=>[a.id,a.position])).toEqual(before.map(a=>[a.id,a.position]));expect(after.length-before.length).toBeGreaterThan(islands.length);for(const i of islands)expect(after.slice(before.length).filter(a=>Math.hypot(a.position.x-i.x,a.position.z-i.z)<60).length).toBeLessThanOrEqual(4);});
});
describe('ballast',()=>{
  it('has uneven edges that join from step to step and never reaches the rails',()=>{const cuts=200*BALLAST_CUTS,edges=new Set<string>();for(const below of [false,true])for(let c=0;c<cuts;c++){const r=ballastRing(c,cuts,0,below);edges.add(r[0]![0].toFixed(3));for(let k=1;k<r.length;k++)expect(r[k]![0]).toBeGreaterThan(r[k-1]![0]);for(const [x,y] of r)if(Math.abs(x)<1.6)expect(y).toBeLessThan(-.1);if(below)expect(Math.abs(r[0]![0])).toBeLessThan(2.3);}
    expect(ballastRing(cuts,cuts,0,false)).toEqual(ballastRing(0,cuts,0,false));expect(edges.size).toBeGreaterThan(300);});
  it('draws loose stones only round the eye, off the rails, the same ones every time',()=>{const points=Array.from({length:200},(_,i)=>({x:Math.cos(i/200*6.2832)*127,y:20,z:Math.sin(i/200*6.2832)*127})),ring={points,bed:points.map(()=>'ground'),length:800,stops:[],portals:[],crossings:[],sidings:[]} as unknown as RailLine,make=()=>new BallastStones({lines:[{line:ring,heightAt:()=>19.4,free:[]}]},new THREE.MeshStandardMaterial());
    const stones=make(),again=make(),eye={x:127,y:21.6,z:0};stones.update(eye,false);again.update({x:0,y:21.6,z:127},false);again.update(eye,false);expect(stones.report.stones).toBeGreaterThan(300);expect(stones.report.triangles).toBeLessThan(40000);expect(again.report).toEqual(stones.report);
    const m=new THREE.Matrix4(),p=new THREE.Vector3();for(const mesh of stones.root.children as THREE.InstancedMesh[])for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);p.setFromMatrixPosition(m);expect(p.distanceTo(new THREE.Vector3(eye.x,eye.y,eye.z))).toBeLessThanOrEqual(STONES_FAR);expect(Math.abs(Math.abs(Math.hypot(p.x,p.z)-127)-.735)).toBeGreaterThan(.06);expect(p.y).toBeLessThan(20);}
    stones.update({x:0,y:80,z:0},false);expect(stones.report.stones).toBe(0);});
});
