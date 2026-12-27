import type {WildlifeActor} from '../../src/combat/wildlife';
import type {GameState,ItemId,ResourceNode} from '../../src/core/types';
import {ITEMS} from '../../src/items/definitions';
import {validateGameState} from '../../src/save/storage';
import {layDrop} from '../../src/simulation/drops';
import {emptyContainer,renewContainers,type ContainerSpot} from '../../src/survival/containers';
import {updateWashedAshoreEvent} from '../../src/survival/events';
import {ensureProgression} from '../../src/survival/progression';
import {updateRenewal} from '../../src/survival/renewal';
import {STATIONS,createStation,isWorldStation,type StationKind} from '../../src/survival/stations';
import {largeBase} from './largeBase';

export {validateGameState};
/** Saved text of every part of a state, in characters. */
export function saveParts(state:GameState):Record<string,number>{
  const size=(v:unknown)=>JSON.stringify(v)?.length??0,p=ensureProgression(state);
  return {all:size(state),structures:size(state.structures),nodeChanges:size(state.nodeChanges),drops:size(state.drops),stations:size(p.stations),taken:size(p.taken),containers:size(p.containers)};
}
export interface DayRow {day:number;parts:Record<string,number>;counts:Record<string,number>;valid:boolean}
/**
 * Plays an island for many days with the real rules of growth, renewal, containers, storm salvage and things on the ground: a restless player who
 * empties whatever is near, leaves arrows and spoils lying, builds a base of 400 pieces and fills a new chest every day.
 */
export function playLong(start:GameState,nodes:ResourceNode[],spots:ContainerSpot[],animals:{id:string;species:string;home:{x:number;y:number;z:number}}[],days:readonly number[],stationEvery=1):{rows:DayRow[];state:GameState}{
  const state=structuredClone(start),p=ensureProgression(state),rows:DayRow[]=[],half=700,base=largeBase({x:0,y:4,z:0});let seed=12345;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const actors=animals.map(a=>({...a,archetype:undefined,state:'wander',health:60,maxHealth:60,position:{...a.home}})) as unknown as WildlifeActor[],items=Object.keys(ITEMS).filter(id=>ITEMS[id as ItemId].maxStack>1) as ItemId[],kinds:StationKind[]=['storage','largeStorage','furnace'];
  let chests=0;
  for(let day=1;day<=Math.max(...days);day++){
    // Thirty minutes a day in steps of a minute; every minute somewhere else.
    for(let minute=0;minute<30;minute++){
      state.elapsed+=60;const at={x:(rand()*2-1)*half,y:5,z:(rand()*2-1)*half};state.player.position={...at};
      nodes.filter(n=>n.remaining>0&&Math.hypot(n.position.x-at.x,n.position.z-at.z)<60).slice(0,8).forEach(n=>{n.remaining=0;state.nodeChanges[n.id]=0;});
      const beast=actors.find(a=>a.state!=='dead'&&Math.hypot(a.position.x-at.x,a.position.z-at.z)<120);if(beast){beast.state='dead';state.nodeChanges[beast.id]=0;layDrop(state,{itemId:'rawMeat',count:2},at);}
      for(const spot of spots.filter(s=>Math.hypot(s.x-at.x,s.z-at.z)<70).slice(0,3))for(const stack of emptyContainer(state,state.seed,spot)??[])layDrop(state,stack,spot);
      for(let i=0;i<2;i++)layDrop(state,{itemId:'arrow',count:1},{x:at.x+rand()*9.123456,y:5.123456789,z:at.z+rand()*9.123456});
      p.weather.kind=minute===8?'storm':'clear';updateWashedAshoreEvent(state,5,()=>({x:at.x,y:1,z:at.z}));
      const far={x:900,y:0,z:900};updateRenewal(state,nodes,actors,far);renewContainers(state,spots,{x:900,z:900,fx:1,fz:0});}
    while(state.structures.length<Math.min(base.length,day*40)){const next=base[state.structures.length]!;state.structures.push({...next,createdAt:state.elapsed});}
    if(day%stationEvery===0&&chests<450){const kind=kinds[chests%2]!,station=createStation(kind,kind,{x:chests*1.7,y:4,z:300},.123456);station.id=`station-${state.nextId++}`;station.inventory=station.inventory.map(()=>{const itemId=items[Math.floor(rand()*items.length)]!;return{itemId,count:ITEMS[itemId].maxStack};});p.stations.push(station);chests++;}
    if(days.includes(day))rows.push({day,parts:saveParts(state),counts:{structures:state.structures.length,nodeChanges:Object.keys(state.nodeChanges).length,drops:state.drops.length,stations:p.stations.length,worldStations:p.stations.filter(isWorldStation).length,taken:Object.keys(p.taken??{}).length,containers:Object.keys(p.containers??{}).length},valid:validateGameState(state)});
  }
  return {rows,state};
}
/** The largest base the game allows: 450 full big chests, everything else as it is. */
export function fullStores(state:GameState):GameState{
  const full=structuredClone(state),p=ensureProgression(full),items=Object.keys(ITEMS) as ItemId[];p.stations=p.stations.filter(isWorldStation);
  for(let i=0;i<500;i++){const s=createStation(`station-${full.nextId++}`,'largeStorage',{x:i*1.234567,y:4.123456,z:300.987654},.123456);s.inventory=Array.from({length:STATIONS.largeStorage.slots},(_,k)=>{const itemId=items[(i+k)%items.length]!;return{itemId,count:ITEMS[itemId].maxStack};});p.stations.push(s);}
  return full;
}
