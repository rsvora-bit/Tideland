import {beforeAll,describe,expect,it} from 'vitest';
import {IslandTerrain} from '../../../src/terrain/island';
import {DEVELOPMENT_ISLAND,DEVELOPMENT_PLACES,developmentTerrainHeight,developmentWalkLines,DEVELOPMENT_ZONES,developmentZone} from '../../../src/world/developmentIsland';
import {DEVELOPMENT_ALL_PLACES,DEVELOPMENT_EAST_PLACES,planDevelopmentTransport} from '../../../src/world/developmentTransport';
import {freshLevelAt} from '../../../src/world/freshWater';
import {VEHICLES} from '../../../src/world/rollingStock';
import {newRailway} from '../../../src/world/train';
import {RAIL_STEP,TUNNEL_COVER,type TransportPlan} from '../../../src/world/transport';

describe('Transport land of the Development Island',()=>{
  let terrain:IslandTerrain,plan:TransportPlan;const make=()=>planDevelopmentTransport({halfSize:terrain.halfSize,spawn:terrain.spawn,fresh:terrain.fresh,heightAt:(x,z)=>terrain.heightAt(x,z)});
  beforeAll(()=>{terrain=new IslandTerrain(DEVELOPMENT_ISLAND.seed,5,6,true);plan=make();});
  it('joins every zone on land with walkways that cross neither open rails nor water nor a building',()=>{
    const ways=developmentWalkLines(),rail=plan.rail!;for(const way of ways)for(const p of way){expect(terrain.heightAt(p.x,p.z)).toBeGreaterThan(.6);expect(freshLevelAt(terrain.fresh!,p.x,p.z)).toBeNull();rail.points.forEach((q,i)=>{if(rail.bed[i]!=='tunnel')expect(Math.hypot(q.x-p.x,q.z-p.z)).toBeGreaterThan(3.5);});}
    // Walkways and roads that touch form one net; every zone but the laboratory lies on it.
    const lines:{x:number;z:number}[][]=[...ways,...plan.roads.map(r=>r.points)],near=(a:{x:number;z:number}[],b:{x:number;z:number}[],d:number)=>a.some(p=>b.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<d)),reached=new Set([0]);for(let grew=true;grew;){grew=false;lines.forEach((l,i)=>{if(!reached.has(i)&&[...reached].some(k=>near(l,lines[k]!,5))){reached.add(i);grew=true;}});}
    expect(reached.size).toBe(lines.length);const net=lines.flat();for(const zone of DEVELOPMENT_ZONES){if(zone.id==='lab'||zone.id==='platform')continue;expect(near([zone.position],net,12),zone.id).toBe(true);}
  });
  it('is the same every time',()=>expect(make()).toEqual(plan));
  it('closes one line with open rails, a bridge and one tunnel, level and with wide curves',()=>{
    const rail=plan.rail!,n=rail.points.length;expect(rail.portals).toHaveLength(2);expect(new Set(rail.bed)).toEqual(new Set(['ground','bridge','tunnel']));
    rail.points.forEach((p,i)=>{const q=rail.points[(i+1)%n]!;expect(Math.hypot(q.x-p.x,q.z-p.z)).toBeCloseTo(RAIL_STEP,0);expect(q.y).toBeCloseTo(p.y,1);
      if(rail.bed[i]==='tunnel')expect(terrain.heightAt(p.x,p.z)-p.y).toBeGreaterThan(TUNNEL_COVER-2);
      const level=freshLevelAt(terrain.fresh!,p.x,p.z);if(level!==null){expect(rail.bed[i]).toBe('bridge');expect(p.y-level).toBeGreaterThan(1.5);}});
  });
  it('has the freight terminal above and a station with an entrance below, both with a passing track',()=>{
    const [open,deep]=plan.rail!.stops;expect(open).toMatchObject({under:false,terminal:true});expect(deep!.under).toBe(true);expect(deep!.entrance).toBeTruthy();expect(plan.rail!.sidings.map(s=>s.stop)).toEqual([0,1,-1]);
    const p=plan.rail!.points[deep!.at/RAIL_STEP]!,zone=developmentZone('platform')!;expect(Math.hypot(zone.position.x-p.x,zone.position.z-p.z)).toBeLessThan(16);expect(zone.floor).toBeCloseTo(p.y+1,1);
  });
  it('shows every engine and every wagon, each on its own track',()=>{const s=newRailway(plan.rail!);expect(new Set(s.rakes.flatMap(r=>r.cars.map(c=>c.kind)))).toEqual(new Set(VEHICLES));for(const rake of s.rakes)expect(rake.cars.every(c=>c.aside>=0)).toBe(true);});
  it('crosses the river by road and the brook on foot, and leads a road to the old island',()=>{
    const road=(id:string)=>plan.roads.find(r=>r.id==='road-'+id)!;expect(road('river')).toMatchObject({kind:'main'});expect(road('river').bridges).toHaveLength(1);expect(road('footpath')).toMatchObject({kind:'track'});expect(road('footpath').bridges).toHaveLength(1);
    for(const p of road('causeway').points)expect(p.y).toBeGreaterThan(2.5);expect(road('causeway').points[0]!.x).toBeLessThan(115);expect(plan.rail!.crossings.length).toBeGreaterThan(0);
    for(const r of plan.roads)r.points.forEach((p,i)=>{const level=freshLevelAt(terrain.fresh!,p.x,p.z);if(level!==null){expect(r.bridges.some(b=>i>=b.from&&i<=b.to)).toBe(true);expect(p.y).toBeGreaterThan(level+.8);}});
  });
  it('lets the river fall steadily into the sea',()=>{const river=terrain.fresh!.streams.find(s=>s.at(-1)!.x>400)!;river.forEach((p,i)=>{if(i)expect(p.level).toBeLessThan(river[i-1]!.level);});expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,river.at(-1)!.x,river.at(-1)!.z)).toBeLessThan(-.5);});
  it('holds its water in: the ground beside every brook, lake and river is higher than the surface',()=>{
    for(let x=345;x<500;x+=.5)for(let z=-60;z<80;z+=.5){if(freshLevelAt(terrain.fresh!,x,z)!==null)continue;for(const [dx,dz] of [[.5,0],[-.5,0],[0,.5],[0,-.5]] as const){const beside=freshLevelAt(terrain.fresh!,x+dx,z+dz);if(beside!==null&&beside>.5)expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z),`${x} ${z}`).toBeGreaterThan(beside-.02);}}
    // And no wall of sand stands in the sea before the mouth.
    for(let x=488;x<508;x+=2)for(let z=-56;z<-16;z+=2)expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z),`${x} ${z}`).toBeLessThan(0);
  });
  it('adds the three powered places, on dry ground and beside the line',()=>{
    expect(DEVELOPMENT_ALL_PLACES.map(p=>p.kind).sort((a,b)=>a-b)).toEqual(Array.from({length:22},(_,i)=>i));expect(DEVELOPMENT_ALL_PLACES).toHaveLength(DEVELOPMENT_PLACES.length+3);
    for(const p of DEVELOPMENT_EAST_PLACES){expect(terrain.heightAt(p.x,p.z)).toBeGreaterThan(3);expect(Math.min(...plan.rail!.points.map(q=>Math.hypot(q.x-p.x,q.z-p.z)))).toBeGreaterThan(18);}
  });
});
