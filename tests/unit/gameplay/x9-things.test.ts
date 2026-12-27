import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {farSight} from '../../../src/ui/farSight';
import {Hinged,HINGES} from '../../../src/rendering/hinged';
import {wheelSpot} from '../../../src/survival/waterWheel';
import {createStation,isFire,tickStation} from '../../../src/survival/stations';
import {coldLeft} from '../../../src/survival/comfort';
import {outputWatts,tickPower} from '../../../src/survival/power';
import {DRIFT,isNailed,LIDDED,OPEN_STAYS,planDrift,standsOpen} from '../../../src/survival/containers';
import {GameSimulation} from '../../../src/simulation/GameSimulation';

describe('field glasses',()=>{
  const eye={x:0,y:2,z:0},look={x:1,y:0,z:0},flat=()=>0;
  it('names what the middle of the view shows, with its distance',()=>{expect(farSight([{name:'A',at:{x:200,y:0,z:0},size:9,look:2},{name:'B',at:{x:200,y:0,z:80},size:9,look:2}],eye,look,flat)).toEqual({name:'A',metres:200});});
  it('prefers the animal in front of a big building',()=>{expect(farSight([{name:'house',at:{x:120,y:0,z:0},size:9,look:2},{name:'deer',at:{x:90,y:0,z:0},size:1.1,look:2}],eye,look,flat)?.name).toBe('deer');});
  it('names nothing behind a hill, too near or too far',()=>{const t=(x:number)=>[{name:'A',at:{x,y:0,z:0},size:5,look:2}];expect(farSight(t(200),eye,look,x=>x>80&&x<120?30:0)).toBeNull();expect(farSight(t(4),eye,look,flat)).toBeNull();expect(farSight(t(1200),eye,look,flat)).toBeNull();});
});
describe('water wheel',()=>{
  const stream=[{x:0,z:0,level:2,half:2},{x:0,z:40,level:1,half:2}] as never,plan={lakes:[{x:100,z:0,rx:10,rz:10,level:3,deep:2}],streams:[stream]} as never;
  it('stands across a river and nowhere else',()=>{
    const spot=wheelSpot(plan,{x:0,y:0,z:20},1);expect(spot?.flow).toBeGreaterThan(.4);expect(spot?.flow).toBeLessThanOrEqual(1);expect(Math.sin(spot!.rotation)).toBeCloseTo(0);expect(Math.cos(spot!.rotation)).toBeCloseTo(1);
    expect(wheelSpot(plan,{x:100,y:2.5,z:0},2.5)).toBeNull();expect(wheelSpot(plan,{x:0,y:0,z:20},-1)).toBeNull();expect(wheelSpot(plan,{x:0,y:1.4,z:20},1.4)).toBeNull();expect(wheelSpot(plan,{x:40,y:0,z:20},0)).toBeNull();expect(wheelSpot(null,{x:0,y:0,z:20},1)).toBeNull();
  });
  it('gives power at night, too, and nothing without a river',()=>{
    const wheel=createStation('w','waterWheel',{x:0,y:0,z:0}),air={time:0,weather:'clear',elapsed:0} as never;tickPower([wheel],1,{...air as object,flow:()=>.5} as never);expect(wheel.level).toBeCloseTo(.5);expect(outputWatts(wheel)).toBeCloseTo(30);tickPower([wheel],1,air);expect(outputWatts(wheel)).toBe(0);
  });
});
describe('barrel fire',()=>{
  it('burns wood, cooks and warms farther than a campfire',()=>{
    const fire=createStation('f','barrelFire',{x:0,y:0,z:0});expect(isFire(fire)).toBe(true);fire.inventory[0]={itemId:'wood',count:5};fire.inventory[1]={itemId:'rawMeat',count:1};fire.active=true;for(let i=0;i<30;i++)tickStation(fire,1);expect(fire.inventory[2]?.itemId).toBe('cookedMeat');expect(fire.inventory[0]!.count).toBeLessThan(5);
    const camp=createStation('c','campfire',{x:0,y:0,z:0});camp.inventory[0]={itemId:'wood',count:5};camp.active=true;const at={x:4,y:0,z:0};expect(coldLeft([fire],at,false)).toBeLessThan(coldLeft([camp],at,false));
  });
});
describe('crates of the island',()=>{
  it('nails shut about two of three large crates, always the same',()=>{const ids=Array.from({length:300},(_,i)=>`site-${i}-m0`),shut=ids.filter(id=>isNailed(id,'supplyCrate'));expect(shut.length).toBeGreaterThan(160);expect(shut.length).toBeLessThan(240);expect(ids.filter(id=>isNailed(id,'supplyCrate'))).toEqual(shut);expect(isNailed(ids[0]!,'toolChest')).toBe(false);});
  it('leaves an emptied crate open until the player goes or time passes',()=>{
    const state=new GameSimulation(1,{x:0,y:0,z:0}).state,spot={id:'k',kind:'supplyCrate',x:0,y:0,z:0,yaw:0} as const;expect(standsOpen(state,spot,2)).toBe(false);state.progression!.containers={k:{emptied:state.elapsed,cycle:0} as never};
    expect(standsOpen(state,spot,2)).toBe(true);expect(standsOpen(state,spot,500)).toBe(false);state.elapsed+=OPEN_STAYS+1;expect(standsOpen(state,spot,2)).toBe(false);
  });
  it('puts drifting cargo in shallow sea near land, apart from each other and the same every time',()=>{
    const h=(x:number,z:number)=>(300-Math.hypot(x,z))/18,list=planDrift(5,500,h,[]);expect(list.length).toBeGreaterThan(3);expect(planDrift(5,500,h,[])).toEqual(list);for(const s of list){expect(h(s.x,s.z)).toBeLessThan(DRIFT.SHALLOW);expect(h(s.x,s.z)).toBeGreaterThan(DRIFT.DEEP);expect(LIDDED.has(s.kind)||s.kind==='foodCrate').toBe(true);for(const o of list)if(o!==s)expect(Math.hypot(o.x-s.x,o.z-s.z)).toBeGreaterThanOrEqual(DRIFT.APART);}
  });
});
describe('lids',()=>{
  it.each(Object.keys(HINGES))('%s opens and shuts',kind=>{
    const parts=[{geometry:new THREE.BoxGeometry(1,1,.8,4,12,4).translate(0,.5,0).toNonIndexed(),material:new THREE.MeshBasicMaterial(),slot:'wood',shadow:true}],h=new Hinged(parts,HINGES[kind]!),count=()=>{let n=0;h.group.traverse(o=>{if(o instanceof THREE.Mesh)n++;});return n;};expect(count()).toBeGreaterThan(1);
    for(let i=0;i<60;i++)h.update(1/60);expect(h.amount).toBe(1);h.goal=0;for(let i=0;i<60;i++)h.update(1/60);expect(h.amount).toBe(0);h.dispose();
  });
});
