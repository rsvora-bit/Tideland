import type {GameState,ResourceNode,Vec3} from '../core/types';
import type {WildlifeActor} from '../combat/wildlife';
import {ensureProgression} from './progression';

/** Seconds of play until something comes back; one island day has 1800. Trees and ores do not renew, the island holds far more than a player can use. */
export const RENEWAL={PLANT_SECONDS:2700,ANIMAL_SECONDS:1800,SCAVENGER_SECONDS:2700,PLANT_DISTANCE:45,ANIMAL_DISTANCE:110} as const;
const PLANTS=new Set<ResourceNode['kind']>(['fiber','berries','wood']);
/** Guards stay down: their relay signal is a single event. */
const returns=(actor:WildlifeActor)=>actor.archetype!=='guard';
const away=(a:Vec3,b:Vec3,distance:number)=>Math.hypot(a.x-b.x,a.z-b.z)>distance;

/**
 * Plants grow back and animals return, out of the player's sight. The save keeps when each of them was taken, so loading neither brings
 * anything back early nor starts the wait again. Things taken in a save without these times start their wait at the first check.
 */
export function updateRenewal(state:GameState,nodes:readonly ResourceNode[],actors:readonly WildlifeActor[],player:Vec3):{plants:ResourceNode[];actors:WildlifeActor[]}{
  const taken=ensureProgression(state).taken??={},plants:ResourceNode[]=[],back:WildlifeActor[]=[];
  const due=(id:string,seconds:number)=>{const since=taken[id]??=state.elapsed;return state.elapsed-since>=seconds;},release=(id:string)=>{delete taken[id];delete state.nodeChanges[id];};
  for(const node of nodes){if(!PLANTS.has(node.kind)||state.nodeChanges[node.id]!==0||!due(node.id,RENEWAL.PLANT_SECONDS)||!away(node.position,player,RENEWAL.PLANT_DISTANCE))continue;
    release(node.id);node.remaining=node.capacity;delete node.depletedAt;plants.push(node);}
  for(const actor of actors){if(actor.state!=='dead'||!returns(actor)||state.nodeChanges[actor.id]!==0)continue;
    if(!due(actor.id,actor.species==='islandScavenger'?RENEWAL.SCAVENGER_SECONDS:RENEWAL.ANIMAL_SECONDS)||!away(actor.home,player,RENEWAL.ANIMAL_DISTANCE)||!away(actor.position,player,RENEWAL.ANIMAL_DISTANCE))continue;
    release(actor.id);Object.assign(actor,{state:'wander',health:actor.maxHealth,position:{...actor.home},angered:false,alerted:false,awareness:0,memorySeconds:0,staggerSeconds:0,hitReaction:0,canSeePlayer:false,wanderX:actor.home.x,wanderZ:actor.home.z,wanderTime:0,wanderPause:0,blockedRaidDoor:undefined});back.push(actor);}
  return {plants,actors:back};
}
