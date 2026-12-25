import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {LAB,LAB_SITES,growLab,labClear,labFault,labHalf,labReach,labRoomAt,labWater,labWayOut,labWorld,planLabs,type Lab} from '../../../src/world/labPlan';

describe('laboratories on the sea bed',()=>{
  it('joins every room to a pool, whatever the number',()=>{
    let small=0,large=0;for(let s=0;s<400;s++)for(const size of ['small','large'] as const){const rooms=growLab(size,s*131+7);if(!rooms)continue;size==='small'?small++:large++;expect(labFault(rooms)).toBeNull();expect(labReach(rooms,true).size).toBe(rooms.length);expect(rooms.filter(r=>r.kind==='pool').length).toBe(size==='small'?1:2);expect(rooms.filter(r=>r.doors.some(d=>d.locked)&&r.kind==='store').length).toBe(1);expect(labWayOut(rooms).every(Number.isFinite)).toBe(true);}
    expect(small).toBeGreaterThan(300);expect(large).toBeGreaterThan(200);
  });
  for(const seed of [42,99,1234,4242,731942,314159])it(`finds places for seed ${seed}`,()=>{
    const t=new IslandTerrain(seed,5,13),ground={seed,half:t.halfSize,heightAt:(x:number,z:number)=>t.heightAt(x,z),start:t.spawn,busy:[]},{labs,report}=planLabs(ground);
    expect(labs.length,JSON.stringify(report)).toBe(LAB_SITES.LARGE+LAB_SITES.SMALL);expect(planLabs(ground).labs).toEqual(labs);
    for(const lab of labs){const top=lab.floor+LAB.HIGH+(lab.size==='large'?LAB.LEVEL:0);expect(top).toBeLessThanOrEqual(-LAB.ROOF);
      for(const r of lab.rooms){for(const x of [-3.2,0,3.2])for(const z of [-3.2,0,3.2]){const p=labWorld(lab,r.gx*LAB.PITCH+x,0,r.gz*LAB.PITCH+z);expect(t.heightAt(p.x,p.z)).toBeLessThan(lab.floor-LAB.SKIRT-.6);}
        const mid=labWorld(lab,r.gx*LAB.PITCH,r.level*LAB.LEVEL+.1,r.gz*LAB.PITCH);expect(labRoomAt(lab,mid)?.room).toBe(r.id);expect(labWater(lab,mid)).toBeCloseTo(lab.floor-LAB.WATER,6);expect(labClear(labs,mid.x,mid.z)).toBe(false);}
      expect(labRoomAt(lab,labWorld(lab,0,-LAB.SKIRT-1,0))?.pool).toBe(true);expect(labRoomAt(lab,labWorld(lab,2.4,-2,0))).toBeNull();expect(labRoomAt(lab,labWorld(lab,60,1,0))).toBeNull();
      expect(new Set(lab.loot.map(l=>l.id)).size).toBe(lab.loot.length);for(const l of lab.loot)expect(labRoomAt(lab,{x:l.x,y:l.y+.1,z:l.z})).not.toBeNull();expect(labHalf('corridor')).toBeLessThan(labHalf('pool'));}
  });
  it('refuses rooms that cannot be reached',()=>{const rooms=growLab('small',7)??growLab('small',8)!;const cut=structuredClone(rooms) as Lab['rooms'];for(const d of cut.find(r=>r.kind==='technical')!.doors)d.locked=true;expect(labFault(cut)).not.toBeNull();});
});
