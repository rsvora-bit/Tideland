import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {PhysicsWorld} from '../../../src/physics/PhysicsWorld';
import {RigWorks} from '../../../src/rendering/sea/RigWorks';
import {LootContainers} from '../../../src/rendering/lootContainers';
import {DUCT,ductFloor,rigDucts,rigFittings,rigSteam} from '../../../src/world/rigFittings';
import {rigLayout,rigLoot,type Rig} from '../../../src/world/rigPlan';
import {SEA_LEVEL} from '../../../src/world/oceanSurface';

const rig=(size?:'large'):Rig=>({id:'rig-t',x:0,z:0,yaw:0,bed:[-30,-30],...(size?{size}:{})}) as Rig;
describe('fittings of the oil rigs',()=>{
  for(const size of [undefined,'large'] as const){const name=size??'small',r=rig(size),L=rigLayout(r),fit=rigFittings(r);
    it(`stand clear of ways, rooms, goods, loot and flights on the ${name} rig`,()=>{
      const solid=fit.props.filter(p=>p.solid);expect(solid.length).toBeGreaterThan(5);
      for(const p of solid){const level=L.decks.findIndex(d=>Math.abs(d.y-p.y)<.01),[w,,d]=p.solid!,s=Math.max(w,d)/2,x0=p.x-s,x1=p.x+s,z0=p.z-s,z1=p.z+s,deck=L.decks[level]!,walk=L.walk[level]!,label=`${p.name} at ${p.x},${p.z} on deck ${level}`,off=(o:{x0:number;x1:number;z0:number;z1:number},m=0)=>x1<=o.x0-m||x0>=o.x1+m||z1<=o.z0-m||z0>=o.z1+m;
        expect(x0>=deck.x0&&x1<=deck.x1&&z0>=deck.z0&&z1<=deck.z1,`${label} hangs over`).toBe(true);expect(off(walk),`${label} in the way of guards`).toBe(true);
        for(const o of L.rooms)if(o.level===level)expect(off(o),`${label} in ${o.id}`).toBe(true);for(const g of L.goods)if(g.level===level)expect(off({x0:g.x-g.w/2,x1:g.x+g.w/2,z0:g.z-g.d/2,z1:g.z+g.d/2}),`${label} in ${g.what}`).toBe(true);
        for(const o of L.pads)if(o.y===deck.y)expect(off(o,1),`${label} before a flight`).toBe(true);for(const [x,z] of L.pillars[level+1]??[])expect(Math.hypot(x!-p.x,z!-p.z),`${label} in a post`).toBeGreaterThan(s+.15);
        for(const l of L.loot)if(l[2]===level)expect(Math.hypot(l[3]-p.x,l[4]-p.z),`${label} on ${l[0]}`).toBeGreaterThan(s+.6);for(const t of rigDucts(r))for(const [on,x] of [[t.low,t.x0],[t.high,t.x1]] as const)if(on===level)expect(Math.hypot(x-p.x,-L.half-p.z),`${label} before a shaft`).toBeGreaterThan(1.6);}
    });
    it(`steam leaks from two or three mouths and more on the ${name} rig`,()=>{const n=rigSteam(r).length;expect(n).toBeGreaterThanOrEqual(2);expect(n).toBeLessThanOrEqual(6);});}
});
describe('ventilation shafts of the large rig',()=>{
  it('let a crouching body through and nobody who stands',async()=>{
    await RAPIER.init();const r=rig('large'),L=rigLayout(r),works=new RigWorks(r,()=>-30);expect(works.hatches).toHaveLength(4);
    const world=new PhysicsWorld(new THREE.PlaneGeometry(200,200,8,8).rotateX(-Math.PI/2).translate(0,-30,0),[],{x:60,y:-29,z:60});world.setStructure('rig',works.solids);for(const l of rigLoot(r))world.setStructure(l.id,[{position:{x:l.x,y:l.y+.42,z:l.z},halfExtents:{x:.45,y:.4,z:.45}}]);
    let stuck:unknown=null,steps=0;const walk=(way:readonly (readonly [number,number])[]):boolean=>{for(const [x,z] of way){let ok=false;for(let i=0;i<600&&!ok;i++){const p=world.position(),dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<.12){ok=true;break;}const s=Math.min(d,.038);/* as the game does it at 60 pictures a second: 2.3 m/s crouched, 1.2 m/s down */world.move({x:dx/d*s,y:-.02,z:dz/d*s});steps++;}if(!ok){stuck=world.position();return false;}}return true;};
    for(const [i,d] of rigDucts(r).entries()){
      const mid=-L.half-DUCT.back-DUCT.wide/2,low=L.decks[d.low]!.y,high=L.decks[d.high]!.y,up=[[d.x0,-L.half+.9],[d.x0,mid],[d.x1,mid],[d.x1,-L.half+.9]] as const,slope=Math.atan2(high-low,(d.x1-DUCT.half)-(d.x0+DUCT.half))*180/Math.PI;expect(slope).toBeLessThan(45);expect(ductFloor(L,d,d.x0)).toBe(low);expect(ductFloor(L,d,d.x1)).toBe(high);
      const start=(crouch:boolean,at:readonly [number,number]=up[0],y=low)=>{world.setCrouched(false);world.teleport({x:at[0],y:y+.05,z:at[1]});world.setCrouched(crouch);};
      start(true);{steps=0;const ok=walk(up);expect(steps,"twelve seconds at most").toBeLessThan(720);expect(ok,`shaft ${i} up, stuck at ${JSON.stringify(stuck)}`).toBe(true);};expect(Math.abs(world.position().y-high)).toBeLessThan(.15);expect(walk([...up].reverse()),`shaft ${i} down`).toBe(true);expect(Math.abs(world.position().y-low)).toBeLessThan(.15);
      start(false);expect(walk(up.slice(0,2)),`somebody stands in shaft ${i}`).toBe(false);
      for(const [k,from,y] of [[i*2,up[0],low],[i*2+1,up[3],high]] as const){world.setStructure('grate',works.hatchSolid(k));start(true,from,y);expect(walk([[from[0],mid]]),`grate ${k} holds`).toBe(false);world.removeStructure('grate');}}
    works.dispose();world.dispose();
  },60000);
});
describe('crates on the sea',()=>{
  it('ride the drawn swell with what is solid of them, and only they do',()=>{
    let t=0;const sea=(x:number,z:number)=>SEA_LEVEL+Math.sin(x*.03+t)*.6+z*0,loot=new LootContainers(new THREE.Scene(),sea),base={kind:'foodCrate' as const,z:0,yaw:.4,shown:true};loot.sync([{...base,id:'drift',x:3,y:-.22,float:true},{...base,id:'shore',x:6,y:1}]);const eye=new THREE.Vector3(0,1,0),seen:number[]=[],step:number[]=[];
    loot.update(.016,eye);expect(loot.riseOf('drift')).toBeCloseTo(sea(3,0)-SEA_LEVEL,5);let last=loot.riseOf('drift');for(let i=0;i<1200;i++){t+=.016*.5;loot.update(.016,eye);const now=loot.riseOf('drift');seen.push(now);step.push(Math.abs(now-last));last=now;}
    expect(Math.max(...seen)).toBeGreaterThan(.5);expect(Math.min(...seen)).toBeLessThan(-.5);expect(Math.max(...step)).toBeLessThan(.012);expect(Math.abs(last-(sea(3,0)-SEA_LEVEL))).toBeLessThan(.12);
    expect(loot.box('drift')!.position.y-loot.box('shore')!.position.y).toBeCloseTo(-1.22+last,4);expect(loot.riseOf('shore')).toBe(0);loot.dispose();
  });
});
