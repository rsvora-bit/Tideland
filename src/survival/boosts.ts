import type {GameState,ItemId,ItemStack,ResourceNode} from '../core/types';

/** What a tea helps with. Only one tea works at a time; a new one takes the place of the old. */
export type BoostKind='wood'|'ore'|'scrap';
export interface Boost{kind:BoostKind;/** Seconds of play that are left. */left:number}
export const TEAS:Partial<Record<ItemId,{kind:BoostKind;seconds:number;share:number}>>={
  woodTea:{kind:'wood',seconds:1200,share:.35},oreTea:{kind:'ore',seconds:1200,share:.35},scrapTea:{kind:'scrap',seconds:1200,share:.3},
};
export const TEA_OF:Record<BoostKind,ItemId>={wood:'woodTea',ore:'oreTea',scrap:'scrapTea'};
export const boostShare=(state:GameState,kind:BoostKind):number=>state.player.boost?.kind===kind?TEAS[TEA_OF[kind]]!.share:0;
/** How much more one blow brings. Things picked up by hand are not helped. */
export const gatherBoost=(state:GameState,node:ResourceNode['kind']):number=>1+(node==='tree'?boostShare(state,'wood'):node==='stone'||node==='metal'||node==='sulfur'||node==='hqmetal'?boostShare(state,'ore'):0);
/** Scrap out of barrels, heaps and crates. */
export function boostLoot(state:GameState,loot:readonly ItemStack[]):ItemStack[]{const share=boostShare(state,'scrap');return loot.map(stack=>stack.itemId==='scrap'&&share?{...stack,count:Math.ceil(stack.count*(1+share))}:{...stack});}
export function drinkTea(state:GameState,item:ItemId):boolean{const tea=TEAS[item];if(!tea)return false;state.player.boost={kind:tea.kind,left:tea.seconds};return true;}
export function tickBoost(state:GameState,dt:number):BoostKind|null{const boost=state.player.boost;if(!boost||(boost.left-=dt)>0)return null;delete state.player.boost;return boost.kind;}
export function validBoost(value:unknown):boolean{if(value===undefined)return true;if(!value||typeof value!=='object')return false;const b=value as Partial<Boost>;return !!b.kind&&Object.hasOwn(TEA_OF,b.kind)&&typeof b.left==='number'&&b.left>=0&&b.left<=3600;}
