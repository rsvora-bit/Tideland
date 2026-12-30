import {describe,expect,it} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
import {ensureProgression} from '../../../src/survival/progression';
import {insertFuse} from '../../../src/survival/access';
import {CRANE,CRANE_PATH,cranePose,harborBoxId,startCrane,updateCrane,validHarbor} from '../../../src/survival/harborCrane';
import {IslandTerrain} from '../../../src/terrain/island';
import {HARBOR,planHarbor} from '../../../src/world/harborPlan';
import {HARBOR_PLACE,siteAnchor,siteCovers,siteSolids,type LandmarkSite} from '../../../src/world/landmarkSites';
import {OCEAN_HALF} from '../../../src/world/seaFloor';
import {SHIP,shipLocal,shipWorld} from '../../../src/world/shipLane';

describe('the place of the Harbor',()=>{
  it.each([42,99,1234,4242,731942,314159,5,20261,77,900913])('island %i has a quay with deep water for the freighter',seed=>{
    const t=new IslandTerrain(seed,5,15),h=(x:number,z:number)=>t.heightAt(x,z),p=planHarbor({halfSize:t.halfSize,heightAt:h,slopeAt:(x,z)=>t.slopeAt(x,z),biomeAt:(x,z)=>t.biomeAt(x,z)},[],t.spawn,seed,OCEAN_HALF)!;expect(p).toBeTruthy();
    const b=p.berth;for(let s=-SHIP.HALF;s<=SHIP.HALF;s+=6)for(const w of [-SHIP.WIDE,0,SHIP.WIDE]){const q=shipWorld(b,w,s);expect(h(q.x,q.z)).toBeLessThan(-HARBOR.DEEP+.6);}
    // The pier head lies beside the starboard stairs and the hull never reaches it.
    const site:LandmarkSite={id:'h',kind:HARBOR_PLACE,x:p.x,y:HARBOR.LEVEL,z:p.z,yaw:p.yaw},s=Math.sin(p.yaw),c=Math.cos(p.yaw),head={x:p.x+HARBOR.HEAD[1]*s,z:p.z+HARBOR.HEAD[1]*c},l=shipLocal(b,head);expect(l.x).toBeGreaterThan(SHIP.WIDE);expect(l.x).toBeLessThan(SHIP.WIDE+.5);expect(Math.abs(l.z)).toBeLessThan(.01);
    expect(siteCovers(site,head.x-s*2,head.z-c*2,0)).toBe(true);expect(siteCovers(site,b.x,b.z,0)).toBe(false);
    // The quay after levelling: dry at the gate, water before the wall.
    t.levelSites([{x:p.x+s*HARBOR.YARD_Z,z:p.z+c*HARBOR.YARD_Z,y:HARBOR.LEVEL,inner:HARBOR.INNER,outer:HARBOR.OUTER,quay:{yaw:p.yaw,at:HARBOR.QUAY-HARBOR.YARD_Z-1.4,wide:HARBOR.HALF_X}}]);
    const at=(x:number,z:number)=>h(p.x+x*c+z*s,p.z-x*s+z*c);for(const x of [-28,0,28]){expect(at(x,0)).toBeCloseTo(HARBOR.LEVEL,0);expect(at(x,25)).toBeLessThan(-1.2);}
  });
  it('carries people on solid ground from the gate to the ship',()=>{
    const site:LandmarkSite={id:'h',kind:HARBOR_PLACE,x:0,y:HARBOR.LEVEL,z:0,yaw:0},solids=siteSolids(site),floor=(x:number,z:number)=>solids.some(b=>Math.abs(b.position.x-x)<=b.halfExtents.x+.01&&Math.abs(b.position.z-z)<=b.halfExtents.z+.01&&Math.abs(b.position.y+b.halfExtents.y-HARBOR.LEVEL-.06)<.12);
    for(let z=-27;z<72;z+=1)expect(floor(0,z),`z ${z}`).toBe(true);for(let x=0;x>-9;x-=1)expect(floor(x,70),`x ${x}`).toBe(true);expect(floor(-8.4,73)).toBe(true);
    for(const name of ['loot','cache','recycler','panel','bench','vend0','note','tower0','tower3','crate2'] as const)expect(siteAnchor(site,name),name).toBeTruthy();
  });
});
describe('the crane of the Harbor',()=>{
  const at={x:1,y:2.7,z:3,yaw:.4},game=()=>{const s=new GameSimulation(42,{x:0,y:5,z:0});s.state.worldGeneration=5;ensureProgression(s.state);return s;};
  it('needs a fuse, sets one box down and waits for the next',()=>{
    const g=game(),s=g.state;expect(startCrane(s)).toBe('power');g.addItem('electricFuse',1);expect(insertFuse(s,CRANE.ROOM)).toBe('ok');expect(startCrane(s)).toBe('ok');expect(startCrane(s)).toBe('busy');expect(validateGameState(s)).toBe(true);
    let news=null;for(let t=0;t<CRANE.LIFT+1&&!news;t+=.5)news=updateCrane(s,at,false,10,.5);expect(news).toBe('down');const box=s.progression!.stations.find(x=>x.id===harborBoxId(1))!;expect(box.inventory.some(i=>i?.itemId==='scrap')).toBe(true);expect(validateGameState(s)).toBe(true);expect(startCrane(s)).toBe('empty');
    s.elapsed+=CRANE.REST+1;expect(updateCrane(s,at,false,500,1)).toBeNull();box.inventory.fill(null);expect(updateCrane(s,at,false,10,1)).toBeNull();expect(updateCrane(s,at,false,500,1)).toBe('ready');expect(s.progression!.harbor).toEqual({sequence:2,stage:'ready'});expect(s.progression!.stations.some(x=>x.id===harborBoxId(1))).toBe(false);
  });
  it('stands still without power and over a person',()=>{
    const g=game(),s=g.state;g.addItem('electricFuse',1);insertFuse(s,CRANE.ROOM);startCrane(s);for(let t=0;t<30;t+=.5)updateCrane(s,at,false,10,.5);const t=s.progression!.harbor!.t!;updateCrane(s,at,true,10,5);expect(s.progression!.harbor!.t).toBe(t);delete s.progression!.access![CRANE.ROOM];updateCrane(s,at,false,10,5);expect(s.progression!.harbor!.t).toBe(t);
  });
  it('moves the box without a jump and refuses broken saves',()=>{
    let last=cranePose({sequence:1,stage:'ready'});for(let t=0;t<=CRANE.LIFT;t+=.1){const p=cranePose({sequence:1,stage:'lift',t});expect(Math.abs(p.box.y-last.box.y)+Math.abs(p.box.z-last.box.z)+Math.abs(p.hook-last.hook)).toBeLessThan(.6);last=p;}expect(last.box).toEqual(CRANE_PATH.TO);
    expect(validHarbor(undefined,new Set())).toBe(true);expect(validHarbor({sequence:0,stage:'ready'},new Set())).toBe(false);expect(validHarbor({sequence:1,stage:'lift',t:99},new Set())).toBe(false);expect(validHarbor({sequence:2,stage:'down',nextAt:5},new Set([harborBoxId(1)]))).toBe(false);
  });
});
