import type {Vec3} from '../core/types';

export const DEVELOPMENT_ISLAND = Object.freeze({
  id: 'tideland-development-island',
  seed: 731942,
  layoutVersion: 4,
  sizeMeters: 320,
  terrainResolution: 128,
  routeVersion: 'development-island-layout-v4',
});
/** Fixed Ground085 surface target on the readable temperate side of the Terrain zone. */
export const DEVELOPMENT_MATERIAL_SURFACES=Object.freeze({ground085:Object.freeze({x:-46,z:-58,sizeMeters:16,uvMetersPerRepeat:2})});
/** Reserved dry clearing around the matched fern Original/Candidate display.
 * It only affects deterministic Development Island decoration placement. */
export const DEVELOPMENT_FERN_SHOWCASE=Object.freeze({x:20,z:37,radiusMeters:19});

/** Where comparison samples stand. Everything outside is ordinary landscape with the same art as the main island. */
export const DEVELOPMENT_EXHIBITS:readonly Readonly<{id:'materials'|'plants';name:{en:string;cs:string};x:number;z:number;radiusMeters:number}>[]=Object.freeze([
  {id:'materials',name:{en:'Material samples',cs:'Vzorky materiálů'},x:10,z:8,radiusMeters:14.5},
  {id:'plants',name:{en:'Plant samples',cs:'Vzorky rostlin'},x:DEVELOPMENT_FERN_SHOWCASE.x,z:DEVELOPMENT_FERN_SHOWCASE.z,radiusMeters:DEVELOPMENT_FERN_SHOWCASE.radiusMeters-1},
]);

export function isInsideDevelopmentFernShowcase(x:number,z:number,marginMeters=0):boolean {
  const radius=DEVELOPMENT_FERN_SHOWCASE.radiusMeters+Math.max(0,marginMeters);
  return Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x-DEVELOPMENT_FERN_SHOWCASE.x,z-DEVELOPMENT_FERN_SHOWCASE.z)<radius;
}

export interface DevelopmentZone {
  id: 'hub'|'terrain'|'forest'|'rock'|'construction'|'coast';
  name: {en:string;cs:string};
  position: Readonly<Vec3>;
  viewPosition?: Readonly<{x:number;z:number}>;
  focus: Readonly<Vec3>;
}

// Positions are stable local coordinates in the authored 320 m test layout.
export const DEVELOPMENT_ZONES: readonly DevelopmentZone[] = Object.freeze([
  {id:'hub',name:{en:'Hub',cs:'Centrum'},position:{x:0,y:0,z:0},focus:{x:0,y:4,z:-24}},
  {id:'terrain',name:{en:'Terrain',cs:'Terén'},position:{x:-76,y:0,z:-70},focus:{x:-57,y:12,z:-42}},
  // Keep the fern/material test point in the dry temperate forest instead of the submerged east shelf.
  {id:'forest',name:{en:'Forest',cs:'Les'},position:{x:20,y:0,z:30},viewPosition:{x:20,z:30},focus:{x:20,y:8,z:37}},
  {id:'rock',name:{en:'Rock',cs:'Skály'},position:{x:-72,y:0,z:66},focus:{x:-88,y:12,z:84}},
  {id:'construction',name:{en:'Construction',cs:'Stavby'},position:{x:64,y:0,z:61},viewPosition:{x:50,z:76},focus:{x:64,y:8,z:61}},
  {id:'coast',name:{en:'Coast',cs:'Pobřeží'},position:{x:91,y:0,z:82},focus:{x:115,y:3,z:82}},
]);

export function developmentZone(id:string):DevelopmentZone|undefined {
  return DEVELOPMENT_ZONES.find(zone=>zone.id===id);
}

export function developmentTerrainHeight(seed:number,x:number,z:number):number {
  // A deterministic raised spine with a low coastal shelf and an ocean edge.
  const ripple=Math.sin(x*.035+seed*.00013)*1.5+Math.cos(z*.041-seed*.00009)*1.2;
  const hill=40*Math.exp(-(((x+65)/37)**2+((z+58)/48)**2));
  const ridge=18*Math.exp(-(((x+81)/27)**2+((z-70)/36)**2));
  const hubRise=8*Math.exp(-((x/54)**2+(z/54)**2));
  const terrace=6*Math.exp(-(((x-58)/43)**2+((z-61)/37)**2));
  const westShelf=4*Math.exp(-(((x+83)/46)**2+((z-67)/34)**2));
  const radius=Math.hypot(x,z),shore=Math.max(0,Math.min(1,(146-radius)/26));
  const land=shore*shore*(3-2*shore);
  return -5+(4+hill+ridge+hubRise+terrace+ripple+westShelf)*land;
}

export function developmentIslandLayout():{id:string;seed:number;layoutVersion:number;sizeMeters:number;zones:DevelopmentZone[]} {
  return {id:DEVELOPMENT_ISLAND.id,seed:DEVELOPMENT_ISLAND.seed,layoutVersion:DEVELOPMENT_ISLAND.layoutVersion,sizeMeters:DEVELOPMENT_ISLAND.sizeMeters,zones:DEVELOPMENT_ZONES.map(zone=>({...zone,position:{...zone.position},...(zone.viewPosition?{viewPosition:{...zone.viewPosition}}:{}),focus:{...zone.focus},name:{...zone.name}}))};
}
