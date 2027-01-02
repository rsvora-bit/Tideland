import {pointAt} from '../../../src/world/train';
import {describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {generateWorldLayout} from '../../../src/survival/WorldSurvival';
import {planOutposts} from '../../../src/world/outposts';
import {freshLevelAt,freshWaterDistance,lakeEdge} from '../../../src/world/freshWater';
import {RAIL_GRADE,RAIL_STEP,ROAD_GRADE,OPEN_LOW,PLACE_CLEAR,TUNNEL_COVER,planTransport,sidingAt,transportLayers} from '../../../src/world/transport';
import {LATEST_WORLD_REVISION,newWorldRevision} from '../../../src/core/types';

function island(seed:number){
  const t=new IslandTerrain(seed,5,11),layout=generateWorldLayout(t,t.spawn,[],seed,11),fresh=t.fresh!,places=[...layout.pois,...planOutposts({halfSize:t.halfSize,heightAt:(x,z)=>t.heightAt(x,z),slopeAt:(x,z)=>t.slopeAt(x,z),biomeAt:(x,z)=>t.biomeAt(x,z),revision:11,wet:(x,z,m)=>freshWaterDistance(fresh,x,z)<=m},layout.pois.map(p=>p.position),layout.trails,t.spawn,seed)].map(p=>({id:p.id,kind:p.kind,x:p.position.x,z:p.position.z}));
  const land={halfSize:t.halfSize,spawn:t.spawn,fresh,heightAt:(x:number,z:number)=>t.heightAt(x,z)};return{t,fresh,places,land,plan:planTransport(land,places)};
}
describe.each([731942,4242,42,1])('transport of island %i',seed=>{
  const {t,fresh,places,land,plan}=island(seed);
  it('is the same every time',()=>expect(JSON.stringify(planTransport(land,places))).toBe(JSON.stringify(plan)));
  it('joins the places on land into one road network',()=>{
    const next=new Map<string,string[]>();for(const r of plan.roads)for(const [a,b] of [r.ends,[r.ends[1],r.ends[0]]] as const)next.set(a,[...next.get(a)??[],b]);
    const seen=new Set([plan.roads[0]!.ends[0]]),open=[...seen];while(open.length)for(const id of next.get(open.pop()!)??[])if(!seen.has(id)){seen.add(id);open.push(id);}
    // Islets and the sea bed have no road.
    const joined=places.filter(p=>seen.has(p.id)).length;expect(joined).toBeGreaterThanOrEqual(places.filter(p=>p.kind<8).length);expect([...next.keys()].every(id=>seen.has(id))).toBe(true);
  });
  it('keeps roads gentle, dry and above rivers',()=>{for(const r of plan.roads)r.points.forEach((p,i)=>{const q=r.points[i-1];if(q)expect(Math.abs(p.y-q.y)/Math.hypot(p.x-q.x,p.z-q.z)).toBeLessThan(r.kind==='track'?.27:ROAD_GRADE+.02);const water=freshLevelAt(fresh,p.x,p.z);if(water!==null)expect(p.y).toBeGreaterThan(water+.9);else expect(t.heightAt(p.x,p.z)).toBeGreaterThan(.8);});});
  it('closes the railway with gentle slopes, half above and half under ground',()=>{
    const rail=plan.rail!;expect(rail).not.toBeNull();rail.points.forEach((p,i)=>{const q=rail.points[(i+1)%rail.points.length]!,l=Math.hypot(q.x-p.x,q.z-p.z);expect(l).toBeLessThan(RAIL_STEP*1.6);expect(Math.abs(p.y-q.y)/l).toBeLessThan(RAIL_GRADE+.03);
      if(rail.bed[i]==='tunnel'){expect(t.heightAt(p.x,p.z)-p.y).toBeGreaterThan(TUNNEL_COVER-4);for(const lake of fresh.lakes)expect(lakeEdge(lake,p.x,p.z)).toBeGreaterThan(3);}});
    expect(rail.stops.filter(s=>s.under)).toHaveLength(2);expect(rail.stops).toHaveLength(4);expect(rail.portals.length%2).toBe(0);expect(rail.portals.length).toBeGreaterThan(1);
  });
  it('leads the open railway round every place and above the sea',()=>{const r=plan.rail!;r.points.forEach((p,i)=>{if(r.bed[i]!=='tunnel')expect(p.y).toBeGreaterThanOrEqual(OPEN_LOW);if(r.bed[i]!=='tunnel')for(const q of places)expect(Math.hypot(p.x-q.x,p.z-q.z),`${q.id} at ${i}`).toBeGreaterThanOrEqual(PLACE_CLEAR);});});
  it('lays second tracks at stops and leaves them clear of crossings, roads, water and mouths',()=>{
    const r=plan.rail!,n=r.points.length;expect(r.sidings[0]!.stop).toBe(0);expect(r.sidings.length).toBeGreaterThan(1);expect(new Set(r.sidings.map(s=>s.stop)).size).toBe(r.sidings.length);
    r.sidings.forEach((s,k)=>{const beds=new Set<string>(),from=s.from/RAIL_STEP,long=((s.to-s.from)/RAIL_STEP+n)%n;for(let j=0;j<=long;j++){const i=(from+j)%n,p=r.points[i]!,q=r.points[(i+1)%n]!,l=Math.hypot(q.x-p.x,q.z-p.z),d=sidingAt(r,i*RAIL_STEP,k),x=p.x-(q.z-p.z)/l*d,z=p.z+(q.x-p.x)/l*d;beds.add(r.bed[i]!);if(k&&r.bed[i]!=='tunnel'){expect(freshWaterDistance(fresh,x,z)).toBeGreaterThan(5);for(const road of plan.roads)if(road.kind!=='track')for(const w of road.points)expect(Math.hypot(w.x-x,w.z-z)).toBeGreaterThan(4);}}
      expect(beds.size,`track ${k}`).toBe(1);});
  });
  it('puts car parks beside stations, level, dry and reached by a road, and one freight terminal',()=>{
    const r=plan.rail!,lots=r.stops.filter(s=>s.lot);expect(lots.length).toBeGreaterThan(0);expect(r.stops.filter(s=>s.terminal)).toHaveLength(1);const t=r.stops.find(s=>s.terminal)!;expect(t.under).toBe(false);expect(t.lot).not.toBeNull();expect(r.sidings.some(s=>r.stops[s.stop]===t)).toBe(true);
    for(const s of lots){const l=s.lot!;expect(plan.roads.some(q=>q.ends.includes(s.id)),s.id).toBe(true);expect(freshWaterDistance(fresh,l.x,l.z)).toBeGreaterThan(4);r.points.forEach((p,i)=>{if(r.bed[i]!=='tunnel')expect(Math.hypot(p.x-l.x,p.z-l.z)).toBeGreaterThan(11);});}
  });
  it('gives the map both layers',()=>{const map=transportLayers(plan,places);expect(map.roads).toHaveLength(plan.roads.length);expect(map.rail!.runs.some(r=>r.under)&&map.rail!.runs.some(r=>!r.under)).toBe(true);});
  it('draws the map from the rails the trains run on',()=>{
    const r=plan.rail!,map=transportLayers(plan,places).rail!,near=(p:{x:number;z:number},q:{x:number;z:number})=>Math.hypot(p.x-q.x,p.z-q.z);
    for(const run of map.runs)for(const p of run.points)expect(Math.min(...r.points.map(q=>near(p,q)))).toBe(0);
    expect(map.sidings).toHaveLength(r.sidings.length);map.sidings.forEach((s,k)=>s.points.forEach((p,j)=>expect(near(p,pointAt(r,r.sidings[k]!.from+j*RAIL_STEP,k)),`track ${k}`).toBeLessThan(.6)));
    expect(map.switches).toHaveLength(r.sidings.length*2);for(const s of map.switches)expect(near(s.main,s.aside)).toBeGreaterThan(1);
    expect(map.portals).toHaveLength(r.portals.length);expect(new Set(map.stops.map(s=>s.name.en)).size).toBe(map.stops.length);expect(new Set(map.stops.map(s=>s.name.cs)).size).toBe(map.stops.length);
    for(const s of map.stops){const real=r.stops.find(q=>q.id===s.id)!;expect(s.under).toBe(real.under);expect(s.entrance!==null).toBe(real.entrance!==null);if(s.under)expect(s.depth).toBeGreaterThan(5);}
  });
});
it('is part of every new world; the island before it can be made in a test build only',()=>{expect(LATEST_WORLD_REVISION).toBe(16);for(const test of [true,false])expect(newWorldRevision('',test)).toBe(16);expect(newWorldRevision('?world=11',false)).toBe(16);expect(newWorldRevision('?world=11',true)).toBe(11);expect(newWorldRevision('?world=15',true)).toBe(15);});
