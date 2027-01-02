import type {GameState,ItemId} from '../core/types';
import {ensureProgression} from './progression';

/** One line of a shop. `sell`: the post gives `count` of the item for `price` scrap. `buy`: it takes `count` and pays `price`. `lots` is how often until the next delivery. */
export interface Offer{id:string;way:'sell'|'buy';item:ItemId;count:number;price:number;lots:number}
export type ShopId='materials'|'medicine'|'food'|'ammunition'|'supplies'|'purchase'|'farmer'|'fisher'|'quartermaster';
const sell=(item:ItemId,count:number,price:number,lots:number):Offer=>({id:`sell-${item}`,way:'sell',item,count,price,lots}),buy=(item:ItemId,count:number,price:number,lots:number):Offer=>({id:`buy-${item}`,way:'buy',item,count,price,lots});
export interface Shop{id:ShopId;/** Where it stands in the model. */place:`vend${number}`|`stall${number}`;name:readonly [string,string];/** What a trader says; machines are silent. */word?:readonly [string,string];offers:readonly Offer[]}
/** No rifles, no red card, nothing of the vaults: the best things stay in dangerous places. */
export const SHOPS:readonly Shop[]=[
  {id:'materials',place:'vend0',name:['Building supplies','Stavební potřeby'],offers:[sell('cloth',20,12,6),sell('rope',3,8,6),sell('tarp',1,14,3)]},
  {id:'medicine',place:'vend1',name:['First aid','První pomoc'],offers:[sell('bandage',1,8,8),sell('herbalSalve',1,14,4),sell('detoxPills',1,24,3)]},
  {id:'food',place:'vend2',name:['Food and water','Jídlo a voda'],offers:[sell('waterBottle',1,6,8),sell('cannedFood',1,9,6),sell('cannedFruit',1,8,6)]},
  {id:'ammunition',place:'vend3',name:['Ammunition','Střelivo'],offers:[sell('arrow',10,10,6),sell('pistolAmmo',10,26,4),sell('shotgunShells',6,24,3)]},
  {id:'supplies',place:'vend4',name:['Fuel and electrics','Palivo a elektro'],offers:[sell('fuel',1,16,5),sell('electricFuse',1,30,2),sell('airFilter',1,18,3)]},
  {id:'purchase',place:'vend5',name:['Metal purchase','Výkup kovu'],offers:[buy('metal',100,10,8),buy('hqMetal',10,14,6)]},
  {id:'farmer',place:'stall0',name:['Seeds and harvest','Semena a úroda'],word:['“Dry soil lies. Water it and ask again in an hour.”','„Suchá hlína lže. Zalij ji a za hodinu se zeptej znovu.“'],offers:[sell('berrySeeds',1,4,8),sell('herbSeeds',1,4,8),sell('flaxSeeds',1,4,8),sell('wateringCan',1,20,1),sell('saddle',1,90,1),buy('berries',20,4,8),buy('herbs',10,5,8)]},
  {id:'fisher',place:'stall1',name:['Fish and hides','Ryby a kůže'],word:['“Everything the sea gives, I weigh. Fins circling? Get out first, count later.”','„Co dá moře, to zvážím. Krouží ploutve? Nejdřív ven, počítat budeš pak.“'],offers:[sell('bait',5,5,8),sell('fishingRod',1,24,1),buy('rawFish',1,2,24),buy('hide',10,6,8),buy('animalFat',10,6,6),buy('feather',10,5,6)]},
  {id:'quartermaster',place:'stall2',name:['Quartermaster','Skladník'],word:['“Cards open doors. What waits behind them is your business.”','„Karty otevírají dveře. Co za nimi čeká, je tvoje věc.“'],offers:[sell('blueAccessCard',1,160,1),sell('relayAccessCard',1,70,1),sell('binoculars',1,45,1),sell('divingMask',1,40,1)]},
];
export const OFFERS:ReadonlyMap<string,Offer>=new Map(SHOPS.flatMap(s=>s.offers.map(o=>[o.id,o] as const)));
/** Seconds of play between two deliveries; peace that a broken rule costs; how long the first warning is remembered. */
export const POST_RULES={DELIVERY:2400,HOSTILE:300,WARNED:600} as const;
/** Moments are seconds of play. `used` counts trades of each offer since the last delivery. */
export interface PostMemory{next:number;used?:Record<string,number>;warned?:number;hostile?:number;/** Traders the player has already met. */met?:string[]}
export function validPost(value:unknown,elapsed:number):value is PostMemory|undefined{
  if(value===undefined)return true;const v=value as PostMemory,time=(t:unknown,ahead:number)=>typeof t==='number'&&Number.isFinite(t)&&t>=0&&t<=elapsed+ahead;
  return !!v&&typeof v==='object'&&!Array.isArray(v)&&time(v.next,POST_RULES.DELIVERY+1)&&(v.met===undefined||Array.isArray(v.met)&&v.met.length<=SHOPS.length&&v.met.every(id=>SHOPS.some(s=>s.id===id)))&&(v.warned===undefined||time(v.warned,POST_RULES.WARNED+1))&&(v.hostile===undefined||time(v.hostile,POST_RULES.HOSTILE+1))&&(v.used===undefined||!!v.used&&typeof v.used==='object'&&!Array.isArray(v.used)&&Object.keys(v.used).length<=64&&Object.entries(v.used).every(([id,n])=>id.length<64&&Number.isSafeInteger(n)&&n>=0&&n<=1000));
}
/** The memory of the post; a delivery that is due arrives when somebody looks. */
export function postMemory(state:GameState):PostMemory{
  const memory=ensureProgression(state).outpost??={next:state.elapsed+POST_RULES.DELIVERY};if(state.elapsed>=memory.next){memory.next=state.elapsed+POST_RULES.DELIVERY;delete memory.used;}return memory;
}
export const lotsLeft=(memory:PostMemory,offer:Offer):number=>Math.max(0,offer.lots-(memory.used?.[offer.id]??0));
/** The post pays in full for the first half of what it wants, then half, so 200 fish do not replace exploring. */
export const priceOf=(memory:PostMemory,offer:Offer):number=>offer.way==='sell'||(memory.used?.[offer.id]??0)<offer.lots/2?offer.price:Math.max(1,Math.floor(offer.price/2));
export interface Purse{count(item:ItemId):number;take(item:ItemId,n:number):boolean;/** Whether all of it finds room once the payment is gone. */give(item:ItemId,n:number):boolean}
export type TradeResult='done'|'sold-out'|'poor'|'nothing'|'full';
export function trade(state:GameState,offer:Offer,purse:Purse):TradeResult{
  const memory=postMemory(state),price=priceOf(memory,offer);if(!lotsLeft(memory,offer))return 'sold-out';
  const [out,n,into,m]:[ItemId,number,ItemId,number]=offer.way==='sell'?['scrap',price,offer.item,offer.count]:[offer.item,offer.count,'scrap',price];
  if(purse.count(out)<n)return offer.way==='sell'?'poor':'nothing';if(!purse.take(out,n))return 'poor';if(!purse.give(into,m)){purse.give(out,n);return 'full';}
  const used=memory.used??={};used[offer.id]=(used[offer.id]??0)+1;return 'done';
}
export const isHostile=(state:GameState):boolean=>(state.progression?.outpost?.hostile??0)>state.elapsed;
/** Somebody attacks inside the walls: the first time a warning, the second time within ten minutes the peace is over. */
export function breakPeace(state:GameState):'warned'|'hostile'{
  const memory=postMemory(state);if((memory.warned??0)>state.elapsed||isHostile(state)){memory.hostile=state.elapsed+POST_RULES.HOSTILE;delete memory.warned;return 'hostile';}memory.warned=state.elapsed+POST_RULES.WARNED;return 'warned';
}
