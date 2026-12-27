import type {Station,StationKind} from '../survival/stations';

/** Stations that make something, in the order of a new game. */
export const MAKING_STATIONS=['campfire','barrelFire','campStove','furnace','largeFurnace','cookingBench','dryingRack','repairBench','workbench1','workbench2','workbench3'] as const satisfies readonly StationKind[];
export type MakingStation=typeof MAKING_STATIONS[number];
/** Metres from which a station opens straight from the crafting list, about as far as it opens with E. */
export const STATION_AT_HAND=3.5;
/** Beyond this many metres a station belongs to another place and is not listed. */
export const STATION_KNOWN=150;
export interface StationChoice{id:string;kind:MakingStation;distance:number;atHand:boolean}
/** The nearest station of every kind the player built around here. Those at hand come first, the nearest of all at the front. */
export function stationChoices(stations:readonly Pick<Station,'id'|'kind'|'position'>[],from:{x:number;y:number;z:number}):StationChoice[]{
  const best=new Map<MakingStation,StationChoice>();
  for(const {id,kind,position} of stations){
    if(!(MAKING_STATIONS as readonly string[]).includes(kind))continue;const distance=Math.hypot(position.x-from.x,position.y-from.y,position.z-from.z),known=best.get(kind as MakingStation);
    if(distance<=STATION_KNOWN&&(!known||distance<known.distance))best.set(kind as MakingStation,{id,kind:kind as MakingStation,distance,atHand:distance<=STATION_AT_HAND});
  }
  return [...best.values()].sort((a,b)=>Number(b.atHand)-Number(a.atHand)||(a.atHand?a.distance-b.distance:MAKING_STATIONS.indexOf(a.kind)-MAKING_STATIONS.indexOf(b.kind)));
}
