import type {GameState,ResourceNode,Vec3} from '../core/types';
import {SPECIES} from '../combat/fauna/species';
import {ensureProgression} from './progression';
import {CATCH,type FishName} from './fishing';
import {cargoLeft} from './cargoShip';

/** Metres the kit feels ore, seconds of one reading and the longest list of deposits the notebook keeps. */
export const SURVEY={REACH:170,SECONDS:2.6,KEPT:40} as const;
export type OreName='stone'|'metal'|'sulfur'|'hqmetal';
export const ORES:readonly OreName[]=['sulfur','hqmetal','metal','stone'];
/** What the player has written down. Only things seen; it gives nothing but knowledge. */
export interface Notebook{animals?:Record<string,number>;fish?:Record<string,number>;ores?:{id:string;kind:OreName;x:number;z:number}[]}
export interface Reading{id:string;kind:OreName;x:number;z:number;/** Rounded to five metres: the needle is not exact. */metres:number;/** Eighth of the compass, 0 is north, clockwise. */rose:number}
export const roseTo=(from:{x:number;z:number},to:{x:number;z:number}):number=>((Math.round(Math.atan2(to.x-from.x,-(to.z-from.z))/(Math.PI/4))%8)+8)%8;
export const ROSE:Readonly<Record<'cs'|'en',readonly string[]>>={cs:['S','SV','V','JV','J','JZ','Z','SZ'],en:['N','NE','E','SE','S','SW','W','NW']};
/** The nearest deposit of every ore that still holds something. It only looks: the island keeps exactly the ore it had. */
export function surveyOres(nodes:readonly Pick<ResourceNode,'id'|'kind'|'position'|'remaining'>[],at:{x:number;z:number}):Reading[]{
  const best=new Map<OreName,{node:(typeof nodes)[number];d:number}>();
  for(const node of nodes){if(node.remaining<=0||!ORES.includes(node.kind as OreName))continue;const d=Math.hypot(node.position.x-at.x,node.position.z-at.z),kind=node.kind as OreName;if(d<=SURVEY.REACH&&d<(best.get(kind)?.d??Infinity))best.set(kind,{node,d});}
  return ORES.flatMap(kind=>{const b=best.get(kind);return b?[{id:b.node.id,kind,x:b.node.position.x,z:b.node.position.z,metres:Math.max(5,Math.round(b.d/5)*5),rose:roseTo(at,b.node.position)}]:[];});
}
const notebook=(state:GameState):Notebook=>ensureProgression(state).notebook??={};
/** Returns true for the first one of its kind. */
export function noteAnimal(state:GameState,species:string):boolean{const n=notebook(state).animals??={};const first=!n[species];n[species]=Math.min(9999,(n[species]??0)+1);return first;}
export function noteFish(state:GameState,fish:FishName):boolean{const n=notebook(state).fish??={};const first=!n[fish];n[fish]=Math.min(9999,(n[fish]??0)+1);return first;}
/** Newest first; a deposit stands there once. */
export function noteOres(state:GameState,found:readonly Reading[]):number{
  const n=notebook(state),old=n.ores??[],fresh=found.filter(f=>!old.some(o=>o.id===f.id));if(!found.length)return 0;
  n.ores=[...found.map(({id,kind,x,z})=>({id,kind,x:Math.round(x*10)/10,z:Math.round(z*10)/10})),...old.filter(o=>!found.some(f=>f.id===o.id))].slice(0,SURVEY.KEPT);return fresh.length;
}
export function validNotebook(value:unknown,half:number):value is Notebook|undefined{
  if(value===undefined)return true;const v=value as Notebook,book=(b:unknown,known:(k:string)=>boolean)=>b===undefined||!!b&&typeof b==='object'&&!Array.isArray(b)&&Object.entries(b).every(([k,n])=>known(k)&&Number.isSafeInteger(n)&&n>0&&n<=9999);
  return !!v&&typeof v==='object'&&!Array.isArray(v)&&book(v.animals,k=>Object.hasOwn(SPECIES,k)||k==='horse')&&book(v.fish,k=>Object.hasOwn(CATCH,k))&&(v.ores===undefined||Array.isArray(v.ores)&&v.ores.length<=SURVEY.KEPT&&v.ores.every(o=>!!o&&typeof o==='object'&&typeof o.id==='string'&&o.id.length>0&&o.id.length<=96&&ORES.includes(o.kind)&&Number.isFinite(o.x)&&Math.abs(o.x)<=half&&Number.isFinite(o.z)&&Math.abs(o.z)<=half));
}
/** What the radio knows. Moments are seconds from now; null when nothing is on the air. */
export interface RadioNews{ship:{in:number|null;stage:string}|null;plane:{in:number|null;stage:string;at?:Vec3}|null;raid:number|null}
export function radioNews(state:GameState):RadioNews{
  const p=ensureProgression(state),now=state.elapsed,ship=p.cargoShip,plane=p.airDrop;
  return{ship:ship?{stage:ship.stage,in:ship.stage==='wait'?Math.max(0,(ship.nextAt??now)-now):ship.stage==='anchored'?cargoLeft(ship):null}:null,plane:plane?{stage:plane.stage,in:plane.stage==='wait'?Math.max(0,(plane.nextAt??now)-now):null,...(plane.stage==='landed'&&plane.target?{at:plane.target}:{})}:null,raid:p.raids&&p.raids.next>now?p.raids.next-now:null};
}
