import type {GameState,ItemId,Structure,StructureGrade} from '../core/types';
import {BUILDING_GRADES,maintenanceBase,structureCurrentHealth,structureGrade,structureMaxHealth} from '../building/grades';
import {SURVIVAL} from '../config/gameplay';
import {homesteadOwner,type Station} from './stations';

/**
 * Optional care for buildings, off unless the player turns it on. Once a day every claim pays a tenth of what a full repair would cost,
 * from the chests inside it. A piece nobody paid for loses some health, never the last fifth, so neglect alone brings no base down.
 */
export const UPKEEP={SHARE:.1,WEAR:.08,FLOOR:.2} as const;
export type UpkeepCost=Partial<Record<StructureGrade,number>>;
export interface UpkeepDay {paid:UpkeepCost;/** What was missing. */short:UpkeepCost;/** Pieces that lost health. */worn:number}
const GRADES:readonly StructureGrade[]=['wood','stone','metal','armored'];
const chests=(core:Station,stations:Station[])=>stations.filter(s=>(s.kind==='storage'||s.kind==='largeStorage')&&homesteadOwner(stations,s.position)?.id===core.id);
/** Material one claim needs for a day, by grade. */
export function upkeepCost(pieces:readonly Structure[]):UpkeepCost{
  const out:UpkeepCost={};for(const piece of pieces){const grade=structureGrade(piece);out[grade]=(out[grade]??0)+maintenanceBase(piece)*UPKEEP.SHARE;}
  for(const grade of GRADES)if(out[grade])out[grade]=Math.ceil(out[grade]!-1e-9);return out;
}
export const claimedPieces=(core:Station,stations:Station[],structures:readonly Structure[])=>structures.filter(s=>homesteadOwner(stations,s.position)?.id===core.id);
/** Material of the grades in the chests of a claim. */
export function upkeepStock(core:Station,stations:Station[]):Record<StructureGrade,number>{
  const out={wood:0,stone:0,metal:0,armored:0};for(const chest of chests(core,stations))for(const stack of chest.inventory)if(stack)for(const grade of GRADES)if(stack.itemId===BUILDING_GRADES[grade].resource)out[grade]+=stack.count;return out;
}
function take(boxes:readonly Station[],item:ItemId,count:number):void{for(const box of boxes)for(let i=0;i<box.inventory.length&&count>0;i++){const stack=box.inventory[i];if(stack?.itemId!==item)continue;const part=Math.min(count,stack.count);stack.count-=part;count-=part;if(!stack.count)box.inventory[i]=null;}}
function wear(piece:Structure):boolean{
  const max=structureMaxHealth(piece),now=structureCurrentHealth(piece),floor=max*UPKEEP.FLOOR;if(now<=floor)return false;
  piece.currentHealth=piece.health=Math.max(floor,now-max*UPKEEP.WEAR);piece.maxHealth=max;return true;
}
/** One day of care for the whole island. A claim that cannot pay for one grade still pays for the others. */
export function payUpkeep(state:GameState):UpkeepDay{
  const stations=state.progression?.stations??[],day:UpkeepDay={paid:{},short:{},worn:0},groups=new Map<Station|null,Structure[]>();
  for(const piece of state.structures){const owner=homesteadOwner(stations,piece.position)??null,list=groups.get(owner);if(list)list.push(piece);else groups.set(owner,[piece]);}
  for(const [core,pieces] of groups){
    const cost=upkeepCost(pieces),stock=core?upkeepStock(core,stations):{wood:0,stone:0,metal:0,armored:0};
    for(const grade of GRADES){const need=cost[grade]??0;if(!need)continue;
      if(core&&stock[grade]>=need){take(chests(core,stations),BUILDING_GRADES[grade].resource,need);day.paid[grade]=(day.paid[grade]??0)+need;continue;}
      if(core)day.short[grade]=(day.short[grade]??0)+need-stock[grade];for(const piece of pieces)if(structureGrade(piece)===grade&&wear(piece))day.worn++;
    }
  }
  return day;
}
/** Runs the days that passed. Turning it on starts a new count, so nothing is owed for the time before. */
export function tickUpkeep(state:GameState,enabled:boolean):UpkeepDay|null{
  const progress=state.progression;if(!progress)return null;if(!enabled){delete progress.upkeepAt;return null;}
  const at=progress.upkeepAt;if(at===undefined||!Number.isFinite(at)||at>state.elapsed){progress.upkeepAt=state.elapsed;return null;}
  if(state.elapsed-at<SURVIVAL.DAY_LENGTH_SECONDS)return null;progress.upkeepAt=at+SURVIVAL.DAY_LENGTH_SECONDS;return state.structures.length?payUpkeep(state):null;
}
