import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {planOutposts} from '../../../src/world/outposts';
import {freshWaterDistance} from '../../../src/world/freshWater';
import {planHarbor} from '../../../src/world/harborPlan';
import {OCEAN_HALF} from '../../../src/world/seaFloor';
import {planTransport,RAIL_GRADE,RAIL_STEP,sidingAt} from '../../../src/world/transport';
import {DEEP_FLAT,planDeepRail,tightest} from '../../../src/world/deepRail';
import {Underground,TUNNEL} from '../../../src/world/underground';
import {IslandTransport} from '../../../src/rendering/transport/IslandTransport';
import {pastTheStairs} from '../../../src/rendering/transport/surfaceUnseen';
import {Kit} from '../../../src/rendering/transport/kit';
import {seesDown} from '../../../src/app/DeepMetro';
import {standsIn} from './apart';
import {inRoom as insideRoom,roomBox} from '../../../src/rendering/transport/metroRooms';

const insideRoomOf=(b:ReturnType<typeof roomBox>,l:{x:number;y:number;z:number})=>insideRoom(b,l.x,l.y+.2,l.z);
function island(seed:number){
  const t=new IslandTerrain(seed,5,16),layout=generateWorldLayout(t,t.spawn,[],seed,16),fresh=t.fresh!,ground={halfSize:t.halfSize,heightAt:(x:number,z:number)=>t.heightAt(x,z),slopeAt:(x:number,z:number)=>t.slopeAt(x,z),biomeAt:(x:number,z:number)=>t.biomeAt(x,z)};
  const harbor=planHarbor(ground,layout.pois.map(p=>p.position),t.spawn,seed,OCEAN_HALF);
  const places=[...layout.pois,...planOutposts({...ground,revision:16,wet:(x,z,m)=>freshWaterDistance(fresh,x,z)<=m},layout.pois.map(p=>p.position),layout.trails,t.spawn,seed)].map(p=>({id:p.id,kind:p.kind,x:p.position.x,z:p.position.z}));
  const land={halfSize:t.halfSize,spawn:t.spawn,fresh,heightAt:(x:number,z:number)=>t.heightAt(x,z)},plan=planTransport(land,places),deep=planDeepRail(land,plan.rail,t.satellites,harbor);return{t,places,land,plan,deep,harbor};
}
describe.each([731942,12345,4242,1])('deep metro of island %i',seed=>{
  const {t,places,land,plan,deep,harbor}=island(seed),line=deep!,n=line?.points.length??0;
  it('joins the harbour, every small island and an old station in one ring',()=>{
    expect(line).toBeTruthy();expect(harbor).toBeTruthy();expect(line.stops.some(s=>s.id==='deep-harbor')).toBe(true);
    for(let k=0;k<t.satellites.length;k++){const s=line.stops.find(q=>q.id===`deep-island-${k}`)!,i=t.satellites[k]!;expect(s,`island ${k}`).toBeTruthy();expect(Math.hypot(s.entrance!.x-i.x,s.entrance!.z-i.z)).toBeLessThan(Math.max(i.radiusX,i.radiusZ));expect(s.entrance!.y).toBeGreaterThan(1.5);}
    const links=line.stops.filter(s=>s.link);if(plan.rail?.stops.some(s=>s.under))expect(links.length).toBeGreaterThan(0);for(const s of links)expect(plan.rail!.stops.some(q=>q.id===s.link&&q.under)).toBe(true);
    expect(line.length).toBeCloseTo(n*RAIL_STEP,5);
  });
  it('stays in the rock below the ground and the bed of the sea all the way',()=>{
    line.points.forEach((p,i)=>{expect(line.bed[i]).toBe('tunnel');expect(t.heightAt(p.x,p.z)-(p.y+TUNNEL.top),`point ${i}`).toBeGreaterThan(6);});
    // Never into the older line either.
    for(const p of line.points)for(const q of plan.rail?.points??[])if(Math.hypot(p.x-q.x,p.z-q.z)<8)expect(q.y-p.y).toBeGreaterThan(TUNNEL.top+2);
  });
  it('bends and climbs no more than a train can follow, and lies level at every platform',()=>{
    expect(tightest(line.points,true)).toBeGreaterThan(45);
    for(let i=0;i<n;i++){const a=line.points[i]!,b=line.points[(i+1)%n]!;expect(Math.hypot(b.x-a.x,b.z-a.z)).toBeLessThan(RAIL_STEP*1.2);expect(Math.abs(b.y-a.y)/Math.hypot(b.x-a.x,b.z-a.z)).toBeLessThan(RAIL_GRADE+.004);}
    for(const s of line.stops){const at=Math.round(s.at/RAIL_STEP);for(let q=-DEEP_FLAT;q<=DEEP_FLAT;q++)expect(line.points[((at+q)%n+n)%n]!.y).toBeCloseTo(line.points[at%n]!.y,1);}
  });
  it('has a second track with points at every station and walls only where both tracks run',()=>{
    expect(line.sidings.length).toBe(line.stops.length);for(const s of line.stops)expect(Math.abs(sidingAt(line,s.at,line.stops.indexOf(s)))).toBeGreaterThan(3);
    for(const w of line.walls??[])expect(Math.abs(sidingAt(line,w.from*RAIL_STEP,line.sidings.findIndex(s=>{const long=((s.to-s.from)%line.length+line.length)%line.length;return((w.from*RAIL_STEP-s.from)%line.length+line.length)%line.length<long;})))).toBeGreaterThan(3);
  });
  it('is the same every time',()=>{expect(JSON.stringify(planDeepRail(land,plan.rail,t.satellites,harbor))).toBe(JSON.stringify(line));});
  it('builds every section with something to stand on, and all of its stations are known below the ground',()=>{
    plan.deep=line;for(const s of plan.rail?.stops??[])if(line.stops.some(d=>d.link===s.id))s.joined=true;
    const works=new IslandTransport(plan,new Map(places.map(p=>[p.id,p.kind])),{...land,slopeAt:(x,z)=>t.slopeAt(x,z),free:()=>true,water:()=>null},seed,harbor),under=new Underground(plan.rail,[],line);
    // Who steps through a door of the deep metro is still in it, as far as the back wall; otherwise the tunnel round the player is taken down.
    under.addDeepRooms(works.deep!.rooms.map(roomBox));expect(works.deep!.rooms.some(r=>r.kind==='niche')).toBe(true);expect(works.deep!.rooms.some(r=>r.kind==='technical')).toBe(true);
    for(const r of works.deep!.rooms)for(const z of [0,-.5,-.5-r.deep/2,-.5-r.deep+.35])for(const x of [-r.left+.35,0,r.right-.35]){if(z>-.5&&x)continue;const p=new THREE.Vector3(x,.05,z).applyMatrix4(r.m);expect(under.inDeep(p),`${r.id} ${x} ${z}`).toBe(true);}
    // A door is opened by its name, so no name may stand for two of them.
    const names=[...works.rail?.rooms??[],...works.deep!.rooms].map(r=>r.id);expect(new Set(names).size).toBe(names.length);
    expect(works.deep?.section).toBeTruthy();expect(works.deep!.levers.length).toBe(line.sidings.length*2);
    for(const s of line.stops){const at=Math.round(s.at/RAIL_STEP),kit=new Kit(),part=works.deep!.section!({from:at-10,long:20},kit),mesh=kit.build('deep');expect(kit.solids.length).toBeGreaterThan(40);expect(mesh.children.length).toBeGreaterThan(0);expect(part.loot.length).toBe(0);
      // One tool chest and one food crate behind the doors of every station, clear of all that stands there.
      const mine=works.deep!.loot.filter(l=>l.id.startsWith(`${s.id}-`));expect(mine.map(l=>l.id).sort()).toEqual([`${s.id}-store-crate`,`${s.id}-technical-chest`]);for(const l of mine){expect(standsIn({...l,kind:l.id.endsWith('-chest')?'toolChest':'foodCrate'},kit.solids),l.id).toEqual([]);expect(works.deep!.rooms.some(r=>insideRoomOf(roomBox(r),l)),l.id).toBe(true);}
      const p=line.points[at%n]!;expect(under.inDeep({x:p.x,y:p.y,z:p.z}),s.id).toBe(true);expect(under.inDeep({x:s.entrance!.x,y:p.y+4,z:s.entrance!.z}),s.id).toBe(true);
      /* the surface is left out on the platform, never at the door */expect(pastTheStairs(line,{x:p.x,y:p.y+2.7,z:p.z}),s.id).toBe(true);if(!s.link)expect(pastTheStairs(line,{x:s.entrance!.x,y:s.entrance!.y-3,z:s.entrance!.z}),s.id).toBe(false);
      const bad=kit.solids.filter(b=>![b.position.x,b.position.y,b.position.z,b.halfExtents.x,b.halfExtents.y,b.halfExtents.z].every(Number.isFinite));expect(bad.length).toBe(0);}
      },60000);
});
describe('what is seen of the deep metro from the surface',()=>{
  const door={x:0,y:5,z:0};
  it('shows the stairs only to somebody near or high above them',()=>{expect(seesDown(door,{x:12,y:6.7,z:0})).toBe(true);expect(seesDown(door,{x:55,y:6.7,z:0})).toBe(false);expect(seesDown(door,{x:55,y:14,z:0})).toBe(false);expect(seesDown(door,{x:40,y:30,z:0})).toBe(true);});
});
