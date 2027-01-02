import {DEATH,INVENTORY,SURVIVAL} from '../config/gameplay';
import type {GameState,PieceType,Vec3} from '../core/types';
import type {CollisionBox} from '../physics/PhysicsWorld';
import {createStarterInventory} from '../inventory/starter';
import {ensureProgression} from './progression';
import {createStation,isDisposableContainer,type Station} from './stations';

export interface DeathResult {processed:boolean;packId?:string;removedPackIds:string[];lostItemCount:number}

const lostPacks=(state:GameState)=>ensureProgression(state).stations.filter(station=>station.kind==='deathbag');
const ageOrder=(a:Station,b:Station)=>(a.createdAt??0)-(b.createdAt??0)||(Number(a.id.match(/(\d+)$/)?.[1])||0)-(Number(b.id.match(/(\d+)$/)?.[1])||0)||a.id.localeCompare(b.id);

/** Atomic and idempotent: inventory is copied to one pack, then cleared, and the event is marked processed. */
export function handlePlayerDeath(state:GameState,position:Vec3,cause?:string):DeathResult{
  const progress=ensureProgression(state),previous=progress.death;
  if(previous?.phase==='dead')return {processed:false,packId:previous.packId,removedPackIds:[],lostItemCount:0};
  const snapshot=[...state.inventory,...state.player.pack??[]].map(stack=>stack?{...stack}:null),lostItemCount=snapshot.reduce((sum,stack)=>sum+(stack?.count??0),0);
  const removedPackIds:string[]=[];
  while(lostItemCount>0&&lostPacks(state).length>=DEATH.MAX_LOST_PACKS){const oldest=lostPacks(state).sort(ageOrder)[0]!;progress.stations.splice(progress.stations.indexOf(oldest),1);removedPackIds.push(oldest.id);}
  let packId:string|undefined;
  if(lostItemCount>0){const pack=createStation(`deathbag-${state.nextId++}`,'deathbag',position);pack.inventory=pack.inventory.map((_,i)=>snapshot[i]??null);pack.createdAt=state.elapsed;progress.stations.push(pack);packId=pack.id;}
  state.inventory=Array(INVENTORY.SLOTS).fill(null);if(state.player.pack)state.player.pack=state.player.pack.map(()=>null);state.activeSlot=0;state.player.stats.health=0;
  progress.death={sequence:(previous?.sequence??0)+1,phase:'dead',position:{...position},occurredAt:state.elapsed,...(cause?{cause:cause.slice(0,80)}:{}),...(packId?{packId}:{})};
  return {processed:true,packId,removedPackIds,lostItemCount};
}

export function respawnPlayerState(state:GameState):boolean{
  delete state.player.venom;
  const death=ensureProgression(state).death;if(!death||death.phase!=='dead')return false;
  state.player.stats={...SURVIVAL.STARTING_STATS};state.inventory=createStarterInventory();state.activeSlot=0;death.phase='respawned';return true;
}

/** Removes either disposable container only after the final item has left it. */
export function consumeEmptyContainer(state:GameState,id:string):Station|null{
  const progress=ensureProgression(state),index=progress.stations.findIndex(station=>station.id===id),station=progress.stations[index];
  if(!station||!isDisposableContainer(station)||station.inventory.some(Boolean))return null;
  progress.stations.splice(index,1);if(progress.death?.packId===id)delete progress.death.packId;return station;
}

export function activeLostPacks(state:GameState){return lostPacks(state).sort(ageOrder);}

/** Pieces somebody can stand on. */
export const FLOOR_PIECES:ReadonlySet<PieceType>=new Set<PieceType>(['foundation','triFoundation','pileFoundation','floor','triFloor','hatchFloor']);
/** Top of the built floor right under a place, or null. It has to lie above the sea and reach a little beyond the feet, so nobody wakes on an edge. */
export function builtFloor(at:Vec3,floors:readonly CollisionBox[]):number|null{
  let best:number|null=null;for(const box of floors){
    const top=box.position.y+box.halfExtents.y;if(top<.3||top>at.y+.3||top<at.y-1||best!==null&&top<=best)continue;
    const c=Math.cos(box.rotation??0),s=Math.sin(box.rotation??0),dx=at.x-box.position.x,dz=at.z-box.position.z;
    if(Math.abs(dx*c-dz*s)<=box.halfExtents.x-.2&&Math.abs(dx*s+dz*c)<=box.halfExtents.z-.2)best=top;
  }return best;
}

/** Resolves the selected sleeping roll and clears stale references in-place. */
export function resolveRespawnBedroll(state:GameState):Station|undefined{
  const progress=ensureProgression(state),bed=progress.stations.find(station=>station.id===progress.spawnId&&(station.kind==='bedroll'||station.kind==='fieldBed'));
  if(progress.spawnId&&!bed)delete progress.spawnId;return bed;
}
