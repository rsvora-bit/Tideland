import {describe,expect,it} from 'vitest';
import {LabWorks} from '../../../src/rendering/sea/LabWorks';
import {LAB,labLocal,planLabs} from '../../../src/world/labPlan';
import {IslandTerrain} from '../../../src/terrain/island';
import * as THREE from 'three';
// @ts-expect-error a script of the checks, shared with the walk in the game
import {boxes,flood} from '../../../scripts/qa/world/lab-walk.mjs';

type P={x:number;z:number};
/** Over the solids of a laboratory, as they are in the game: can somebody who climbs out of the pool walk to every room, box, board and stair? */
describe('walking through a laboratory',()=>{
  for(const seed of [42,99,1234,4242,731942,314159])it(`leaves nothing out of reach on seed ${seed}`,()=>{
    const terrain=new IslandTerrain(seed,5,13),heightAt=(x:number,z:number)=>terrain.heightAt(x,z),{labs}=planLabs({seed,half:terrain.halfSize,heightAt,start:terrain.spawn,busy:[]});
    for(const lab of labs){
      const works=new LabWorks(lab,heightAt,seed),list=boxes(lab,works.solids) as number[][];for(const l of lab.loot){const p=labLocal(lab,l),h=l.kind==='supplyCrate'?.48:.38;list.push([p.x-h,p.x+h,p.y,p.y+.7,p.z-h,p.z+h]);}
      const levels=lab.rooms.some(r=>r.level)?[0,1]:[0],stairs=lab.rooms.find(r=>r.kind==='stairs');
      for(const level of levels){const turn=(x:number,z:number):P=>{const a=[0,-Math.PI/2,Math.PI,Math.PI/2][stairs!.stair!]!;return{x:stairs!.gx*LAB.PITCH+x*Math.cos(a)+z*Math.sin(a),z:stairs!.gz*LAB.PITCH-x*Math.sin(a)+z*Math.cos(a)};};
        const {reached}=flood(list,level*LAB.LEVEL,level?turn(1.25,2.05):{x:0,z:-LAB.POOL_Z-.5}) as {reached:P[]},near=(p:P,d:number)=>reached.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<d);
        for(const r of lab.rooms)if(r.level===level)expect(reached.filter(q=>Math.max(Math.abs(q.x-r.gx*LAB.PITCH),Math.abs(q.z-r.gz*LAB.PITCH))<2.6).length,`${lab.id} room ${r.id} ${r.kind}`).toBeGreaterThan(r.kind==='corridor'?20:90);
        for(const l of lab.loot){const p=labLocal(lab,l);if(Math.abs(p.y-level*LAB.LEVEL)<1)expect(near(p,1.3),`${lab.id} ${l.id}`).toBe(true);}
        for(const m of [works.board!,...works.gates.map(g=>g.reader)]){const w=new THREE.Vector3().setFromMatrixPosition(m),p=labLocal(lab,w);if(p.y>level*LAB.LEVEL&&p.y<level*LAB.LEVEL+LAB.HIGH)expect(near(p,1.5),`${lab.id} board`).toBe(true);}
        if(!level&&stairs)expect(near(turn(2.35,-2.1),.4),`${lab.id} foot of the stairs`).toBe(true);}
      works.root.traverse(o=>{const live=o instanceof THREE.Mesh?o.geometry.getAttribute('live'):undefined;if(live)for(let i=0;i<live.count;i++)if(live.getY(i)>live.getX(i)+1.5)throw new Error(`${lab.id}: green light in ${o.name}`);});
      expect(works.triangles).toBeLessThan(110000);works.dispose();}
  },60000);
});
