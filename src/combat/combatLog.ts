import type {DamageResult} from './damage';

/** One hit as the console lists it. `n` hits of the same source close together share a line. */
export interface CombatLine{at:number;/** Whom it hit: 'you' or the kind of the target. */target:string;source:string;type:string;applied:number;absorbed:number;health:number;killed:boolean;n:number}
export const COMBAT_LINES=60;
const lines:CombatLine[]=[];
/** Cold, thirst or drowning hurt many times a second; they grow one line. */
const TOGETHER=2;
export function noteHit(target:string,result:DamageResult,now=performance.now()/1000):void{
  if(!result.ok||result.requested<=0)return;const source=result.sourceId??result.type,last=lines.at(-1);
  if(last&&last.target===target&&last.source===source&&target==='you'&&result.type!=='melee'&&result.type!=='projectile'&&!last.killed&&now-last.at<TOGETHER){last.applied+=result.applied;last.absorbed+=result.absorbed;last.health=result.healthAfter;last.killed=result.killed;last.at=now;last.n++;return;}
  lines.push({at:now,target,source,type:result.type,applied:result.applied,absorbed:result.absorbed,health:result.healthAfter,killed:result.killed,n:1});if(lines.length>COMBAT_LINES)lines.shift();
}
export const combatLines=():readonly CombatLine[]=>lines;
export const clearCombatLines=():void=>{lines.length=0;};
/** The newest hits last, with the seconds since each. */
export function combatLog(count=20,cs=false,now=performance.now()/1000):string{
  const shown=lines.slice(-count);if(!shown.length)return cs?'Zatím žádný zásah.':'No hits yet.';
  return shown.map(l=>`${(now-l.at).toFixed(1).padStart(6)} s  ${l.source} → ${l.target==='you'?(cs?'ty':'you'):l.target}  ${l.type}  -${l.applied.toFixed(1)}${l.absorbed>.05?` (${cs?'zachyceno':'absorbed'} ${l.absorbed.toFixed(1)})`:''}${l.n>1?` ×${l.n}`:''}  ${l.killed?(cs?'zabit':'killed'):`HP ${l.health.toFixed(0)}`}`).join('\n');
}
