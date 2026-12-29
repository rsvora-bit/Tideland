import type {GameState,Structure,Vec3} from '../core/types';
import type {ScavengerArchetype,WildlifeRaidTarget} from '../combat/wildlife';
import {HOMESTEAD_RADIUS,type Station} from './stations';
import {SURVIVAL} from '../config/gameplay';
import {randomSource} from '../world/noise';

const DAY=SURVIVAL.DAY_LENGTH_SECONDS;
/**
 * Groups that come for a claimed base. The start of a game is safe: nobody comes in the first four days, nor in the first day and a half after the
 * beacon went up, nor to a hut of a few pieces. They come at dusk or at night, only while the player is at home, and leave after five minutes.
 */
export const RAID={FIRST:4*DAY,AFTER_CLAIM:1.5*DAY,GAP:[2*DAY,3.5*DAY] as const,PIECES:8,HOME:55,WARNING:45,SECONDS:300,FROM:17,UNTIL:23.5,RING:[58,78] as const,MOST:6,GIVE_UP:30,AWAY:85} as const;
/** When the next group may come (seconds of play) and how many have come. */
export interface RaidMemory{next:number;count:number}
export const validRaids=(value:unknown):value is RaidMemory|undefined=>{if(value===undefined)return true;const v=value as RaidMemory;return !!v&&typeof v==='object'&&Number.isFinite(v.next)&&v.next>=0&&v.next<1e9&&Number.isSafeInteger(v.count)&&v.count>=0&&v.count<1e6;};
export const RAIDER='raider-';
const chance=(state:Pick<GameState,'seed'>,count:number,salt:number)=>randomSource((state.seed^Math.imul(count+1,0x45d9f3b)^salt)>>>0);

export function claimedStructures(core:Station,structures:readonly Structure[]):Structure[]{return structures.filter(p=>Math.hypot(p.position.x-core.position.x,p.position.z-core.position.z)<=HOMESTEAD_RADIUS);}
/** The beacon a group would come to now, or nothing. Sets the first date when a base is claimed; a passed date waits for the player and for the evening. */
export function raidDue(state:GameState,player:Vec3):Station|null{
  const progress=state.progression;if(!progress)return null;const cores=progress.stations.filter(s=>s.kind==='homesteadCore');if(!cores.length)return null;
  const memory=progress.raids??={next:Math.max(RAID.FIRST,state.elapsed+RAID.AFTER_CLAIM),count:0};if(state.elapsed<memory.next)return null;
  if(state.timeOfDay<RAID.FROM||state.timeOfDay>RAID.UNTIL)return null;
  return cores.filter(core=>Math.hypot(core.position.x-player.x,core.position.z-player.z)<=RAID.HOME&&Math.abs(core.position.y-player.y)<25).find(core=>claimedStructures(core,state.structures).length>=RAID.PIECES)??null;
}
/** Written down before the group sets out, so that a reload never brings it twice. */
export function bookRaid(state:GameState):number{const memory=state.progression!.raids!,at=memory.count,random=chance(state,at,0x1d3f);memory.count++;memory.next=state.elapsed+RAID.GAP[0]+random()*(RAID.GAP[1]-RAID.GAP[0]);return at;}
/** Two the first time, one more every other time; a lookout from the third group on, a guard from the fifth. */
export function raidParty(count:number):ScavengerArchetype[]{const size=Math.min(RAID.MOST,2+Math.floor(count/2));return Array.from({length:size},(_,i)=>i===1&&count>=2?'lookout':i===2&&count>=4?'guard':'scavenger');}
/** Dry, walkable ground outside the claim, all of the group from one side. */
export function raidStart(state:Pick<GameState,'seed'>,count:number,core:Vec3,size:number,ground:(x:number,z:number)=>number|null):Vec3[]|null{
  const random=chance(state,count,0x71c5),first=random()*Math.PI*2;
  for(let i=0;i<48;i++){const angle=first+i*2.399963,away=RAID.RING[0]+random()*(RAID.RING[1]-RAID.RING[0]),x=core.x+Math.sin(angle)*away,z=core.z+Math.cos(angle)*away,out:Vec3[]=[];
    for(let k=0;k<size;k++){const px=x+Math.cos(angle)*(k-(size-1)/2)*2.4,pz=z-Math.sin(angle)*(k-(size-1)/2)*2.4,y=ground(px,pz);if(y===null)break;out.push({x:px,y,z:pz});}
    // They walk straight, so the whole way has to be land.
    if(out.length===size&&Array.from({length:8},(_,k)=>ground(x+(core.x-x)*k/8,z+(core.z-z)*k/8)).every(y=>y!==null))return out;}
  return null;
}
export const windRose=(from:Vec3,to:Vec3):number=>((Math.round(Math.atan2(to.x-from.x,-(to.z-from.z))/(Math.PI/4))%8)+8)%8;
const WEIGHT:Partial<Record<Structure['pieceType'],number>>={door:-4,shutter:-2,window:-1,doorway:0,wall:0,halfWall:0,lowWall:0,frame:1,foundation:14,triFoundation:14,pileFoundation:14};
/** What this raider goes for: whatever stands nearest, a door before a wall, and stakes that are in the way; the beacon itself when nothing else is left. */
export function raidGoal(at:Vec3,core:Station,structures:readonly Structure[],stations:readonly Station[]):WildlifeRaidTarget{
  let best:WildlifeRaidTarget|null=null,least=Infinity;const offer=(id:string,position:Vec3,cost:number)=>{if(cost<least){least=cost;best={id,position:{...position}};}};
  for(const p of structures){const weight=WEIGHT[p.pieceType];if(weight===undefined||p.open||Math.hypot(p.position.x-core.position.x,p.position.z-core.position.z)>HOMESTEAD_RADIUS||p.position.y-at.y>2.2)continue;offer(p.id,p.position,Math.hypot(p.position.x-at.x,p.position.z-at.z)+weight);}
  for(const s of stations)if(s.kind==='woodBarricade'){const d=Math.hypot(s.position.x-at.x,s.position.z-at.z);if(d<3.4)offer(s.id,s.position,d-6);}
  return best??{id:core.id,position:{...core.position}};
}
