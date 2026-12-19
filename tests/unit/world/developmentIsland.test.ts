import {describe,expect,it} from 'vitest';
import {DEVELOPMENT_FERN_SHOWCASE,DEVELOPMENT_ISLAND,DEVELOPMENT_MATERIAL_SURFACES,DEVELOPMENT_ZONES,developmentIslandLayout,developmentTerrainHeight,developmentZone,isInsideDevelopmentFernShowcase} from '../../../src/world/developmentIsland';
import {IslandTerrain} from '../../../src/terrain/island';

describe('Development Island fixture',()=>{
  it('keeps its runtime identity, seed, size and layout version stable',()=>{
    expect(DEVELOPMENT_ISLAND).toMatchObject({id:'tideland-development-island',seed:731942,sizeMeters:320,layoutVersion:4,routeVersion:'development-island-layout-v4'});
    expect(developmentIslandLayout()).toEqual(developmentIslandLayout());
  });

  it('defines six unique named, in-bounds teleport and camera markers',()=>{
    const layout=developmentIslandLayout();
    expect(layout.zones.map(zone=>zone.id)).toEqual(['hub','terrain','forest','rock','construction','coast']);
    expect(new Set(layout.zones.map(zone=>zone.id)).size).toBe(6);
    for(const zone of layout.zones){
      expect(Math.abs(zone.position.x)).toBeLessThan(160);
      expect(Math.abs(zone.position.z)).toBeLessThan(160);
      const view=zone.viewPosition??zone.position;
      expect(Math.abs(view.x)).toBeLessThan(160);
      expect(Math.abs(view.z)).toBeLessThan(160);
      expect([zone.focus.x,zone.focus.y,zone.focus.z].every(Number.isFinite)).toBe(true);
      expect(Math.hypot(view.x-zone.focus.x,view.z-zone.focus.z)).toBeGreaterThan(0);
      expect(developmentZone(zone.id)).toEqual(zone);
      expect(zone.name.en.length).toBeGreaterThan(0);
      expect(zone.name.cs.length).toBeGreaterThan(0);
    }
    expect(developmentZone('unregistered-zone')).toBeUndefined();
  });

  it('keeps the forest material and vegetation fixture above water at its authored and camera positions',()=>{
    const forest=developmentZone('forest')!,view=forest.viewPosition!;
    expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,forest.position.x,forest.position.z)).toBeGreaterThan(3);
    expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,view.x,view.z)).toBeGreaterThan(3);
    expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,forest.position.x,forest.position.z+7)).toBeGreaterThan(3);
    expect(forest.focus.y).toBeGreaterThan(5);
  });

  it('reserves a deterministic dry clearance around the visible Original/Candidate fern samples',()=>{
    expect(DEVELOPMENT_FERN_SHOWCASE).toEqual({x:20,z:37,radiusMeters:19});
    expect(isInsideDevelopmentFernShowcase(20,37)).toBe(true);
    expect(isInsideDevelopmentFernShowcase(20,55)).toBe(true);
    expect(isInsideDevelopmentFernShowcase(20,56)).toBe(false);
    expect(isInsideDevelopmentFernShowcase(39,37)).toBe(false);
    expect(isInsideDevelopmentFernShowcase(39,37,2)).toBe(true);
    expect(isInsideDevelopmentFernShowcase(Number.NaN,37)).toBe(false);
  });

  it('keeps the Ground085 test surface at a stable, metre-scaled Terrain-zone coordinate',()=>{
    const surface=DEVELOPMENT_MATERIAL_SURFACES.ground085,terrain=DEVELOPMENT_ZONES.find(zone=>zone.id==='terrain')!;
    expect(surface).toEqual({x:-46,z:-58,sizeMeters:16,uvMetersPerRepeat:2});
    expect(Math.hypot(surface.x-terrain.position.x,surface.z-terrain.position.z)).toBeLessThan(40);
    expect(surface.sizeMeters).toBeGreaterThan(0);expect(surface.uvMetersPerRepeat).toBeGreaterThan(0);
  });

  it('uses deterministic island height samples with a lower coastal edge',()=>{
    const samples=[[-76,-70],[0,0],[78,-63],[-83,67],[0,150]] as const;
    expect(samples.map(([x,z])=>developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z)))
      .toEqual(samples.map(([x,z])=>developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z)));
    expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,0,0)).toBeGreaterThan(0);
    expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,0,150)).toBeLessThan(0);
  });

  it('does not alter standard world dimensions when fixture mode is omitted',()=>{
    const regular=new IslandTerrain(DEVELOPMENT_ISLAND.seed,5,6);
    const fixture=new IslandTerrain(DEVELOPMENT_ISLAND.seed,5,6,true);
    const repeatedFixture=new IslandTerrain(DEVELOPMENT_ISLAND.seed,5,6,true);
    expect(regular.size).toBeGreaterThan(1000);
    expect(fixture.size).toBe(DEVELOPMENT_ISLAND.sizeMeters);
    expect(fixture.spawn).toMatchObject({x:0,z:0});
    expect(fixture.heights).toEqual(repeatedFixture.heights);
    regular.geometry.dispose();regular.heightTexture.dispose();
    fixture.geometry.dispose();fixture.heightTexture.dispose();repeatedFixture.geometry.dispose();repeatedFixture.heightTexture.dispose();
  });
});
