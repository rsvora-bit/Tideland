import * as THREE from 'three';
import {beforeAll,describe,expect,it} from 'vitest';
import {initPhysics,PhysicsWorld} from '../../../src/physics/PhysicsWorld';
import {siteSolids,type LandmarkSite} from '../../../src/world/landmarkSites';
import {ensureProgression} from '../../../src/survival/progression';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import {BOX,SILL_STEPS,doorId,doorsOf,inTheWay,isDoorId,leafMiddle,leavesAt,panesOf,rememberDoor} from '../../../src/world/siteFittings';

const site={id:'harbor',kind:24,x:0,y:0,z:0,yaw:0} as LandmarkSite;
describe('doors and glass of the Harbor and the Outpost',()=>{
  beforeAll(async()=>{await initPhysics();});
  it('knows every open container and window',()=>{expect(doorsOf(24)).toHaveLength(12);expect(panesOf(24).length).toBeGreaterThanOrEqual(6);expect(panesOf(24).every(p=>!p.hard)).toBe(true);expect(panesOf(22).length).toBeGreaterThanOrEqual(8);expect(panesOf(22).every(p=>p.hard)).toBe(true);});
  it.each(doorsOf(24).map((d,i)=>[i,d] as const))('container %i: shut leaves stop the player, open ones let him in',(_,d)=>{
    const s=Math.sin(d.yaw),c=Math.cos(d.yaw),at=(x:number,z:number)=>({x:d.x+x*c+z*s,z:d.z-x*s+z*c});
    for(const open of [0,1]){
      const floor=new THREE.PlaneGeometry(200,200);floor.rotateX(-Math.PI/2);const start=at(0,BOX.FRONT-1.0),physics=new PhysicsWorld(floor,siteSolids(site),{x:start.x,y:.1,z:start.z},true);
      try{physics.setStructure('leaves',leavesAt(d.swing,open).map(l=>{const m=leafMiddle(l),w=at(m.x,m.z);return{position:{x:w.x,y:d.y+BOX.SILL+BOX.LEAF_H/2,z:w.z},halfExtents:{x:BOX.LEAF/2,y:BOX.LEAF_H/2,z:.05},rotation:d.yaw+l.turn};}));physics.setStructure('sill',SILL_STEPS.map(b=>{const w=at(0,b.position.z);return{position:{x:w.x,y:d.y+b.position.y,z:w.z},halfExtents:b.halfExtents,rotation:d.yaw};}));physics.settle();
        for(let i=0;i<110;i++)physics.move({x:s*.05,y:-.03,z:c*.05});const p=physics.position(),dx=p.x-d.x,dz=p.z-d.z,deep=dx*s+dz*c;
        if(open)expect(deep).toBeGreaterThan(1);else expect(deep).toBeLessThan(BOX.FRONT);
      }finally{physics.dispose();floor.dispose();}
    }
  });
  it('remembers in the save which containers were left open',()=>{
    const a=doorId(24,0),b=doorId(24,11);expect(isDoorId(b)).toBe(true);for(const id of [doorId(24,12),doorId(22,0),'container-hook',7])expect(isDoorId(id)).toBe(false);
    let open=rememberDoor(undefined,a,true);open=rememberDoor(open,b,true);open=rememberDoor(open,a,true);expect(open).toEqual([b,a]);expect(rememberDoor(rememberDoor(open,a,false),b,false)).toBeUndefined();expect(rememberDoor(undefined,'container-hook',true)).toBeUndefined();
    const s=new GameSimulation(5,{x:0,y:4,z:0}).state,p=ensureProgression(s);expect(validateGameState(s)).toBe(true);p.openDoors=[a,b];expect(validateGameState(s)).toBe(true);for(const bad of [[a,a],['container-24-99'],'x',[1]]){p.openDoors=bad as string[];expect(validateGameState(s)).toBe(false);}
  });
  it('does not shut on somebody in the doorway',()=>{expect(inTheWay({x:0,z:BOX.FRONT})).toBe(true);expect(inTheWay({x:.3,z:BOX.FRONT-.8})).toBe(true);expect(inTheWay({x:0,z:0})).toBe(false);expect(inTheWay({x:0,z:BOX.FRONT-2})).toBe(false);});
  it('stops who walks, lets a shot through and names the pane',()=>{
    const floor=new THREE.PlaneGeometry(40,40);floor.rotateX(-Math.PI/2);const physics=new PhysicsWorld(floor,[],{x:0,y:.1,z:2});
    try{physics.setStructure('glass:24-0',[{position:{x:0,y:1.5,z:0},halfExtents:{x:1,y:1,z:.03},glass:true}]);physics.setStructure('glass:22-0',[{position:{x:0,y:1.5,z:-3},halfExtents:{x:1,y:1,z:.03}}]);physics.settle();
      const from={x:0,y:1.5,z:3},to={x:0,y:1.5,z:-9};expect(physics.panesOn(from,to).map(h=>h.id)).toEqual(['glass:24-0']);expect(physics.shotHit(from,to)?.id).toBe('glass:22-0');
      for(let i=0;i<80;i++)physics.move({x:0,y:-.02,z:-.05});expect(physics.position().z).toBeGreaterThan(.2);physics.removeStructure('glass:24-0');expect(physics.panesOn(from,to)).toHaveLength(0);
    }finally{physics.dispose();floor.dispose();}
  });
});
