import {PICKED_KINDS} from '../config/gameplay';
import type {GameState,ResourceNode,Vec3} from '../core/types';
import type {WildlifeActor} from '../combat/wildlife';
import {ensureProgression} from './progression';
import {HOMESTEAD_RADIUS} from './stations';

/** Seconds of play until something comes back; one island day has 1800. Trees and ores take the longest and never come back beside something built. */
export const RENEWAL={PLANT_SECONDS:2700,ANIMAL_SECONDS:1800,SCAVENGER_SECONDS:2700,PLANT_DISTANCE:45,ANIMAL_DISTANCE:110,TREE_SECONDS:5400,ORE_SECONDS:4500,SOLID_DISTANCE:90,BUILT_DISTANCE:9,PLANT_BUILT_DISTANCE:4} as const;
const PLANTS=new Set<ResourceNode['kind']>(PICKED_KINDS);
/** What stands where a tree was felled, as a part of its full size: nothing, then a sapling, then a young tree. Worked out from the time of felling, so a save needs nothing else. */
export function treeGrowth(seconds:number):number{const part=seconds/RENEWAL.TREE_SECONDS;return part>=1?1:part>=2/3?.62:part>=1/3?.3:0;}
/** Guards stay down: their relay signal is a single event. */
const returns=(actor:WildlifeActor)=>actor.archetype!=='guard';
const ORES=new Set<ResourceNode['kind']>(['stone','metal','sulfur','hqmetal']);
const away=(a:Vec3,b:Vec3,distance:number)=>Math.hypot(a.x-b.x,a.z-b.z)>distance;

/**
 * Plants grow back and animals return, out of the player's sight. The save keeps when each of them was taken, so loading neither brings
 * anything back early nor starts the wait again. Things taken in a save without these times start their wait at the first check.
 */
export function updateRenewal(state:GameState,nodes:readonly ResourceNode[],actors:readonly WildlifeActor[],player:Vec3):{plants:ResourceNode[];solids:ResourceNode[];growing:{id:string;size:number;seen:boolean}[];actors:WildlifeActor[]}{
  const taken=ensureProgression(state).taken??={},plants:ResourceNode[]=[],solids:ResourceNode[]=[],growing:{id:string;size:number;seen:boolean}[]=[],back:WildlifeActor[]=[];
  const due=(id:string,seconds:number)=>{const since=taken[id]??=state.elapsed;return state.elapsed-since>=seconds;},release=(id:string)=>{delete taken[id];delete state.nodeChanges[id];};
  // Nothing grows through a floor or a chest; around the house the bushes do come back.
  const indoors=(at:Vec3)=>state.structures.some(piece=>!away(piece.position,at,RENEWAL.PLANT_BUILT_DISTANCE))||ensureProgression(state).stations.some(station=>station.kind!=='loot'&&!away(station.position,at,1.6));
  for(const node of nodes){if(!PLANTS.has(node.kind)||state.nodeChanges[node.id]!==0||!due(node.id,RENEWAL.PLANT_SECONDS)||!away(node.position,player,RENEWAL.PLANT_DISTANCE)||indoors(node.position))continue;
    release(node.id);node.remaining=node.capacity;delete node.depletedAt;plants.push(node);}
  // A base keeps the ground it was cleared for: nothing solid grows back next to a wall, a chest or a camp fire.
  const built=(at:Vec3)=>state.structures.some(piece=>!away(piece.position,at,RENEWAL.BUILT_DISTANCE))||ensureProgression(state).stations.some(station=>station.kind!=='loot'&&!away(station.position,at,station.kind==='homesteadCore'?HOMESTEAD_RADIUS:RENEWAL.BUILT_DISTANCE));
  for(const node of nodes){
    const tree=node.kind==='tree';if(!tree&&!ORES.has(node.kind)||state.nodeChanges[node.id]!==0)continue;
    const ready=due(node.id,tree?RENEWAL.TREE_SECONDS:RENEWAL.ORE_SECONDS),far=away(node.position,player,RENEWAL.SOLID_DISTANCE),size=tree?treeGrowth(state.elapsed-taken[node.id]!):0;
    if(!ready&&!size)continue;const free=!built(node.position);
    if(ready&&far&&free){release(node.id);node.remaining=node.capacity;delete node.depletedAt;solids.push(node);}
    else if(tree)growing.push({id:node.id,size:free?Math.min(size,.62):0,seen:!far});
  }
  for(const actor of actors){if(actor.state!=='dead'||!returns(actor)||state.nodeChanges[actor.id]!==0)continue;
    if(!due(actor.id,actor.species==='islandScavenger'?RENEWAL.SCAVENGER_SECONDS:RENEWAL.ANIMAL_SECONDS)||!away(actor.home,player,RENEWAL.ANIMAL_DISTANCE)||!away(actor.position,player,RENEWAL.ANIMAL_DISTANCE))continue;
    release(actor.id);Object.assign(actor,{state:'wander',health:actor.maxHealth,position:{...actor.home},angered:false,alerted:false,awareness:0,memorySeconds:0,staggerSeconds:0,hitReaction:0,canSeePlayer:false,wanderX:actor.home.x,wanderZ:actor.home.z,wanderTime:0,wanderPause:0,blockedRaidDoor:undefined});back.push(actor);}
  return {plants,solids,growing,actors:back};
}
