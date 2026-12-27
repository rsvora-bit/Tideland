import {describe,expect,it} from 'vitest';
import {ICONS_V7,ICONS_V16,ICONS_V21} from '../../../src/items/iconSet';
import {ITEMS} from '../../../src/items/definitions';
import type {ItemId} from '../../../src/core/types';
import {DEVELOPMENT_NEW_YARD,DEVELOPMENT_ORES,DEVELOPMENT_PATHS,DEVELOPMENT_PLACES,DEVELOPMENT_TREES,developmentSpotFree,DEVELOPMENT_FERN_SHOWCASE,DEVELOPMENT_ISLAND,DEVELOPMENT_MATERIAL_SURFACES,DEVELOPMENT_ZONES,developmentIslandLayout,developmentTerrainHeight,developmentZone,isInsideDevelopmentFernShowcase} from '../../../src/world/developmentIsland';
import {IslandTerrain} from '../../../src/terrain/island';

describe('Development Island fixture',()=>{
  it('keeps its runtime identity, seed, size and layout version stable',()=>{
    expect(DEVELOPMENT_ISLAND).toMatchObject({id:'tideland-development-island',seed:731942,sizeMeters:1024,layoutVersion:8,routeVersion:'development-island-layout-v8'});
    expect(developmentIslandLayout()).toEqual(developmentIslandLayout());
  });

  it('defines twenty-four unique named, in-bounds teleport and camera markers',()=>{
    const layout=developmentIslandLayout();
    expect(layout.zones.map(zone=>zone.id)).toEqual(['hub','grove','mining','coast','light','physics','construction','styles','sound','places','terrain','rock','forest','new','fresh','trains','river','metro','platform','power','road','sea','lab','snow']);
    expect(new Set(layout.zones.map(zone=>zone.id)).size).toBe(24);expect(new Set(layout.zones.map(zone=>zone.letter)).size).toBe(24);
    const half=DEVELOPMENT_ISLAND.sizeMeters/2;
    for(const zone of layout.zones){
      expect(Math.abs(zone.position.x)).toBeLessThan(half);
      expect(Math.abs(zone.position.z)).toBeLessThan(half);
      const view=zone.viewPosition??zone.position;
      expect(Math.abs(view.x)).toBeLessThan(half);
      expect(Math.abs(view.z)).toBeLessThan(half);
      expect([zone.focus.x,zone.focus.y,zone.focus.z].every(Number.isFinite)).toBe(true);
      expect(Math.hypot(view.x-zone.focus.x,view.z-zone.focus.z)).toBeGreaterThan(0);
      expect(developmentZone(zone.id)).toEqual(zone);
      expect(zone.name.en.length).toBeGreaterThan(0);
      expect(zone.name.cs.length).toBeGreaterThan(0);
    }
    expect(developmentZone('unregistered-zone')).toBeUndefined();
  });

  it('stands the yard of v0.20 on level dry ground, with a table place for every new or reworked item',()=>{
    const yard=DEVELOPMENT_NEW_YARD,h=(x:number,z:number)=>developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z);
    for(const z of [yard.tableZ,yard.stationZ,...yard.pieceZ])for(let x=36;x<=88;x+=4){expect(h(x,z)).toBeGreaterThan(5);expect(Math.abs(h(x,z)-h(yard.x,z))).toBeLessThan(.6);}
    const items=[...new Set([...ICONS_V7,...ICONS_V16,...ICONS_V21])].filter(id=>!ITEMS[id as ItemId].placeable);expect(items.length).toBeLessThanOrEqual(yard.tables.length*yard.perRow*2);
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
    const samples=[[-76,-70],[0,0],[78,-63],[-83,67],[0,252]] as const;
    expect(samples.map(([x,z])=>developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z)))
      .toEqual(samples.map(([x,z])=>developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z)));
    expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,0,0)).toBeGreaterThan(0);
    expect(developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,0,252)).toBeLessThan(0);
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

  it('keeps every zone of layout 4 at its old coordinates, so older notes and QA captures stay valid',()=>{
    const at=(id:string)=>{const {x,z}=developmentZone(id)!.position;return[x,z];};
    expect([at('hub'),at('terrain'),at('forest'),at('rock'),at('construction'),at('coast')]).toEqual([[0,0],[-76,-70],[20,30],[-72,66],[64,61],[91,82]]);
  });
  it('shows every kind of place once, on dry ground, the sunken boat under water, all apart from each other',()=>{
    expect(DEVELOPMENT_PLACES.map(place=>place.kind).sort((a,b)=>a-b)).toEqual(Array.from({length:19},(_,i)=>i));
    for(const place of DEVELOPMENT_PLACES){const height=developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,place.x,place.z);if(place.kind===18){expect(height).toBeLessThan(-3.9);expect(height).toBeGreaterThan(-6.4);}else expect(height).toBeGreaterThan(.8);
      for(const other of DEVELOPMENT_PLACES)if(other!==place)expect(Math.hypot(place.x-other.x,place.z-other.z)).toBeGreaterThan(30);}
  });
  it('offers three models of every ore, every tree and a dense grove, none of them on a walkway',()=>{
    const variant=(x:number,z:number)=>Math.floor(Math.abs(Math.sin(x*12.9898+z*78.233))*3);
    for(const kind of ['stone','metal','sulfur','hqmetal'])expect(DEVELOPMENT_ORES.filter(ore=>ore.kind===kind).map(ore=>variant(ore.x,ore.z)).sort()).toEqual([0,1,2]);
    expect(new Set(DEVELOPMENT_TREES.map(tree=>tree.species)).size).toBe(10);expect(DEVELOPMENT_TREES.length).toBeGreaterThan(110);
    for(const path of DEVELOPMENT_PATHS)for(const point of path)expect(developmentSpotFree(point.x,point.z,0)).toBe(false);
  });
  it('offers shallow and deep water in front of the Water zone',()=>{
    const depth=(x:number)=>-developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,82);expect(depth(91)).toBeLessThan(0);expect(depth(175)).toBeGreaterThan(9);
  });
});
