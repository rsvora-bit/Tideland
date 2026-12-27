import type {GameState,ItemId} from '../core/types';
import {ensureProgression} from './progression';

/** What the player changed in a laboratory: power is back, the secure store is open. What was taken lies with the containers. */
export interface LabMemory{power:boolean;open:boolean}
export const LAB_NEEDS:readonly (readonly [ItemId,number])[]=[['wiring',2],['machineParts',1]];
export const labMemory=(state:GameState,id:string):LabMemory=>state.progression?.labs?.[id]??{power:false,open:false};
const change=(state:GameState,id:string,part:Partial<LabMemory>):void=>{(ensureProgression(state).labs??={})[id]={...labMemory(state,id),...part};};
export function powerLab(state:GameState,id:string,count:(item:ItemId)=>number,take:(item:ItemId,n:number)=>unknown):boolean{if(labMemory(state,id).power||LAB_NEEDS.some(([item,n])=>count(item)<n))return false;for(const [item,n] of LAB_NEEDS)take(item,n);change(state,id,{power:true});return true;}
/** The reader needs power and sees the card; the card stays with its owner. */
export function openLab(state:GameState,id:string,count:(item:ItemId)=>number):'open'|'power'|'card'{const m=labMemory(state,id);if(m.open)return'open';if(!m.power)return'power';if(count('relayAccessCard')<1)return'card';change(state,id,{open:true});return'open';}
export function validLabs(value:unknown):boolean{if(value===undefined)return true;if(!value||typeof value!=='object'||Array.isArray(value))return false;const all=Object.entries(value as Record<string,Partial<LabMemory>|null>);return all.length<=8&&all.every(([id,m])=>/^lab-[a-z0-9-]{1,24}$/.test(id)&&!!m&&typeof m.power==='boolean'&&typeof m.open==='boolean'&&(!m.open||m.power));}
