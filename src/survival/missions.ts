import type {GameState,ItemId} from '../core/types';
import type {WildlifeSpecies} from '../combat/fauna/species';
import {CATCH,type FishName} from './fishing';
import {ensureProgression} from './progression';
import type {Purse} from './outpostTrade';

/** Small errands of the three traders. One at a time from each, a pause after every one, and never the same twice in a row. */
export type MissionShop='farmer'|'fisher'|'quartermaster';
export const MISSION_SHOPS:readonly MissionShop[]=['farmer','fisher','quartermaster'];
export type MissionKind='deliver'|'fish'|'trophy'|'crate'|'visit';
/** Seconds of play until the trader has another one. */
export const MISSION_REST=2400;
/** Everything that is asked for and paid, in one table, so that it can be balanced in one place. */
export const MISSION_TABLE={
  farmer:[{kind:'deliver',item:'berries',need:30,reward:14},{kind:'deliver',item:'herbs',need:15,reward:16},{kind:'deliver',item:'fiber',need:80,reward:12}],
  fisher:[{kind:'fish',fish:['trout','bass','herring','zander'],need:2,reward:18},{kind:'trophy',species:['islandWolf','coastalBoar','islandDeer'],item:'hide',need:4,reward:22},{kind:'fish',fish:['perch','roach','cod','redfish'],need:3,reward:18},{kind:'deliver',item:'animalFat',need:12,reward:16}],
  quartermaster:[{kind:'crate',need:1,reward:22},{kind:'deliver',item:'metal',need:120,reward:18},{kind:'visit',need:1,reward:12},{kind:'deliver',item:'rope',need:5,reward:18}],
} as const satisfies Record<MissionShop,readonly {kind:MissionKind;need:number;reward:number;item?:ItemId;fish?:readonly string[];species?:readonly WildlifeSpecies[]}[]>;
export interface MissionPlace{id:string;x:number;z:number;name?:readonly [string,string]}
export interface Mission{kind:MissionKind;need:number;have:number;reward:number;item?:ItemId;fish?:FishName;species?:WildlifeSpecies;place?:MissionPlace}
export interface MissionDesk{round:number;/** Moment of the next offer. */next:number;task?:Mission}
export type MissionMemory=Partial<Record<MissionShop,MissionDesk>>;
/** What the world has to offer just now. */
export interface MissionWorld{crates():readonly MissionPlace[];places():readonly MissionPlace[]}

const roll=(seed:number,text:string)=>{let h=2166136261^seed;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);h^=h>>>13;return h>>>0;};
const desk=(state:GameState,shop:MissionShop):MissionDesk=>(ensureProgression(state).missions??={})[shop]??={round:0,next:0};
export const missionOf=(state:GameState,shop:MissionShop):Mission|undefined=>state.progression?.missions?.[shop]?.task;
export const missionWait=(state:GameState,shop:MissionShop):number=>Math.max(0,(state.progression?.missions?.[shop]?.next??0)-state.elapsed);
/** What the trader would ask for now. The same until it is taken, also after a load. */
export function missionOffer(state:GameState,shop:MissionShop,world:MissionWorld):Mission|null{
  const d=state.progression?.missions?.[shop];if(d?.task||missionWait(state,shop)>0)return null;const round=d?.round??0,list=MISSION_TABLE[shop] as readonly {kind:MissionKind;need:number;reward:number;item?:ItemId;fish?:readonly string[];species?:readonly WildlifeSpecies[]}[],from=roll(state.seed,shop)%list.length;
  for(let i=0;i<list.length;i++){const t=list[(from+round+i)%list.length]!,pick=<T>(all:readonly T[]):T=>all[roll(state.seed,`${shop}:${round}`)%all.length]!,out:Mission={kind:t.kind,need:t.need,have:0,reward:t.reward,...(t.item?{item:t.item}:{})};
    if(t.fish)out.fish=pick(t.fish) as FishName;if(t.species)out.species=pick(t.species);
    if(t.kind==='crate'||t.kind==='visit'){const places=t.kind==='crate'?world.crates():world.places();if(!places.length)continue;out.place={...pick(places)};}
    return out;}
  return null;
}
export function takeMission(state:GameState,shop:MissionShop,world:MissionWorld):Mission|null{const offer=missionOffer(state,shop,world);if(!offer)return null;const d=desk(state,shop);d.task=offer;return offer;}
const close=(state:GameState,shop:MissionShop):void=>{const d=desk(state,shop);delete d.task;d.round=(d.round+1)%1e6;d.next=state.elapsed+MISSION_REST;};
/** Giving up costs the same pause as finishing, so nobody rolls for a better one. */
export const dropMission=(state:GameState,shop:MissionShop):void=>{if(missionOf(state,shop))close(state,shop);};
export type MissionEvent={fish:FishName}|{kill:WildlifeSpecies}|{crate:string}|{at:{x:number;z:number}};
/** Something happened in the world. Returns the errands that moved on. */
export function noteMission(state:GameState,event:MissionEvent):MissionShop[]{
  const all=state.progression?.missions;if(!all)return[];return MISSION_SHOPS.filter(shop=>{const t=all[shop]?.task;if(!t)return false;
    if('fish' in event){if(t.kind!=='fish'||t.fish!==event.fish||t.have>=t.need)return false;t.have++;return true;}
    if(t.kind==='deliver'||t.kind==='fish'||t.have>=1)return false;
    if('kill' in event?t.kind==='trophy'&&t.species===event.kill:'crate' in event?t.kind==='crate'&&t.place?.id===event.crate:t.kind==='visit'&&!!t.place&&Math.hypot(t.place.x-event.at.x,t.place.z-event.at.z)<22){t.have=1;return true;}return false;});
}
/** Everything asked for is there. */
export function missionReady(t:Mission,count:(item:ItemId)=>number):boolean{return t.kind==='deliver'?count(t.item!)>=t.need:t.kind==='trophy'?t.have>=1&&count(t.item!)>=t.need:t.have>=t.need;}
export type MissionResult='done'|'missing'|'full'|'none';
/** Hands over what was asked for and pays once. */
export function finishMission(state:GameState,shop:MissionShop,purse:Purse):MissionResult{
  const t=missionOf(state,shop);if(!t)return'none';if(!missionReady(t,purse.count))return'missing';const gives=t.kind==='deliver'||t.kind==='trophy';
  if(gives&&!purse.take(t.item!,t.need))return'missing';if(!purse.give('scrap',t.reward)){if(gives)purse.give(t.item!,t.need);return'full';}close(state,shop);return'done';
}
export function validMissions(value:unknown,half:number,elapsed:number):value is MissionMemory|undefined{
  if(value===undefined)return true;if(!value||typeof value!=='object'||Array.isArray(value))return false;const whole=(n:unknown,a:number,b:number)=>Number.isSafeInteger(n)&&(n as number)>=a&&(n as number)<=b;
  return Object.entries(value).every(([shop,entry])=>{const d=entry as MissionDesk;if(!MISSION_SHOPS.includes(shop as MissionShop)||!d||typeof d!=='object'||!whole(d.round,0,1e6)||typeof d.next!=='number'||!Number.isFinite(d.next)||d.next<0||d.next>elapsed+MISSION_REST+1)return false;const t=d.task;if(t===undefined)return true;
    // A saved errand must be one of the table: neither its goal nor its pay can be written by hand.
    const from=(MISSION_TABLE[shop as MissionShop] as readonly {kind:MissionKind;need:number;reward:number;item?:ItemId;fish?:readonly string[];species?:readonly string[]}[]).find(r=>r.kind===t?.kind&&r.need===t.need&&r.reward===t.reward&&r.item===t.item&&(t.fish===undefined?!r.fish:!!r.fish?.includes(t.fish)&&t.fish in CATCH)&&(t.species===undefined?!r.species:!!r.species?.includes(t.species)));
    const placed=t?.kind==='crate'||t?.kind==='visit',p=t?.place;return !!from&&whole(t.have,0,t.need)&&(placed?!!p&&typeof p.id==='string'&&p.id.length>0&&p.id.length<=100&&Number.isFinite(p.x)&&Math.abs(p.x)<=half&&Number.isFinite(p.z)&&Math.abs(p.z)<=half&&(p.name===undefined||Array.isArray(p.name)&&p.name.length===2&&p.name.every(s=>typeof s==='string'&&s.length<=60)):p===undefined);});
}
