import type {GameState,ItemId} from '../core/types';
import {maxDurability} from '../combat/durability';
import {itemCondition} from '../combat/durability';
import {ensureProgression} from './progression';
import {VAULT} from '../world/largeRigPlan';

/** One sealed room: the fuse in its box and how long its door stays open. */
export interface AccessMemory{/** Seconds the fuse still gives. */fuse?:number;/** What it had when it went in. */from?:number;/** Seconds until the door shuts again. */open?:number;/** Seconds until a lock with a clock opens by itself. */clock?:number}
export type CardId='relayAccessCard'|'blueAccessCard'|'redAccessCard';
/** A fuse in a box gives at least this much of itself, even if it is taken out at once. */
export const FUSE_LEAST=20;
/** The button inside opens the door for so long, with or without power, so nobody is ever locked in. */
export const EXIT_SECONDS=20;
const all=(state:GameState)=>ensureProgression(state).access??={};
export const accessMemory=(state:GameState,id:string):AccessMemory=>state.progression?.access?.[id]??{};
export const doorOpen=(state:GameState,id:string)=>(accessMemory(state,id).open??0)>0;
const slotOf=(state:GameState,item:ItemId)=>state.inventory.findIndex(stack=>stack?.itemId===item);
/** Puts the first fuse of the pack into the box. */
export function insertFuse(state:GameState,id:string):'ok'|'full'|'none'{
  if((accessMemory(state,id).fuse??0)>0)return 'full';const slot=slotOf(state,'electricFuse');if(slot<0)return 'none';const charge=itemCondition(state.inventory[slot]!);state.inventory[slot]=null;all(state)[id]={...accessMemory(state,id),fuse:charge,from:charge};return 'ok';
}
/** Takes the rest of the fuse out again; a spent one crumbles. The caller puts what is returned into the pack. */
export function removeFuse(state:GameState,id:string):number|null{
  const memory=accessMemory(state,id);if(!((memory.fuse??0)>0))return null;const left=Math.floor(Math.min(memory.fuse!,(memory.from??memory.fuse!)-FUSE_LEAST)),{fuse:_,from:__,...rest}=memory;all(state)[id]=rest;return left>=1?left:0;
}
/** Holds a card to a reader. Relay cards never wear; the others have a few uses. */
export function swipeCard(state:GameState,id:string,card:CardId,needsFuse=true):'open'|'already'|'power'|'card'{
  const memory=accessMemory(state,id);if((memory.open??0)>0)return 'already';if(needsFuse&&!((memory.fuse??0)>0))return 'power';const slot=slotOf(state,card);if(slot<0)return 'card';
  if(maxDurability(card)){const stack=state.inventory[slot]!,left=itemCondition(stack)-1;if(left<1)state.inventory[slot]=null;else stack.condition=left;}
  all(state)[id]={...memory,open:needsFuse?memory.fuse!:600};return 'open';
}
export function pressExit(state:GameState,id:string):void{const memory=accessMemory(state,id);all(state)[id]={...memory,open:Math.max(memory.open??0,EXIT_SECONDS)};}
/** Starts and stops the clock of a lock. */
export function startClock(state:GameState,id:string,seconds:number):void{all(state)[id]={clock:seconds};}
export function stopClock(state:GameState,id:string):void{delete state.progression?.access?.[id];}
/** Returns the doors that shut, the boxes that went dark and the clocks that ran out in this step. */
export function tickAccess(state:GameState,dt:number):{shut:string[];dark:string[];/** Clocks that ran out, if any did. */ready?:string[]}{
  const out:{shut:string[];dark:string[];ready?:string[]}={shut:[],dark:[]},rooms=state.progression?.access;if(!rooms)return out;
  for(const [id,m] of Object.entries(rooms)){if(m.fuse!==undefined&&(m.fuse-=dt)<=0){delete m.fuse;delete m.from;out.dark.push(id);}if(m.open!==undefined&&(m.open-=dt)<=0){delete m.open;out.shut.push(id);}if(m.clock!==undefined&&(m.clock-=dt)<=0){delete m.clock;m.open=VAULT.OPEN;(out.ready??=[]).push(id);}if(m.fuse===undefined&&m.open===undefined&&m.clock===undefined)delete rooms[id];}
  return out;
}
export function validAccess(value:unknown):boolean{
  if(value===undefined)return true;if(!value||typeof value!=='object'||Array.isArray(value))return false;const entries=Object.entries(value as Record<string,AccessMemory|null>),seconds=(v:unknown)=>v===undefined||typeof v==='number'&&v>=0&&v<=3600;
  return entries.length<=32&&entries.every(([id,m])=>id.length>0&&id.length<=64&&!!m&&seconds(m.fuse)&&seconds(m.from)&&seconds(m.open)&&seconds(m.clock));
}
