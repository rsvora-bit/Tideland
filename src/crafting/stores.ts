import type {ItemId,Vec3} from '../core/types';
import {copyInventory,itemCount,type InventorySlots,type ItemCosts} from '../inventory/inventory';
import type {Station} from '../survival/stations';

/** Metres from the player to a chest whose materials crafting may use. */
export const STORE_RANGE=8;
/** The player's own chests within reach, nearest first. Caches of the world, lost packs and stations at work never count. */
export function nearbyStores(stations:readonly Station[],p:Vec3):Station[]{
  const away=(s:Station)=>Math.hypot(s.position.x-p.x,s.position.y-p.y,s.position.z-p.z);
  return stations.filter(s=>(s.kind==='storage'||s.kind==='largeStorage')&&!s.locked&&away(s)<=STORE_RANGE).sort((a,b)=>away(a)-away(b)||(a.id<b.id?-1:1));
}
export interface Stock {carried:number;stored:number;chests:number}
export function stockOf(pack:InventorySlots,stores:readonly Station[],item:ItemId):Stock{
  let stored=0,chests=0;for(const s of stores){const n=itemCount(s.inventory as InventorySlots,item);if(n){stored+=n;chests++;}}return {carried:itemCount(pack,item),stored,chests};
}
export const canPay=(pack:InventorySlots,stores:readonly Station[],costs:ItemCosts):boolean=>Object.entries(costs).every(([id,n])=>{const s=stockOf(pack,stores,id as ItemId);return s.carried+s.stored>=(n??0);});
/** Takes a price from the pack first and then from the nearest chests: all of it, or nothing anywhere. */
export function payFrom(pack:InventorySlots,stores:readonly Station[],costs:ItemCosts):boolean{
  if(!canPay(pack,stores,costs))return false;
  for(const [id,n] of Object.entries(costs)){let left=n??0;
    for(const slots of [pack,...stores.map(s=>s.inventory)])for(let i=0;i<slots.length&&left>0;i++){const stack=slots[i];if(stack?.itemId!==id)continue;const taken=Math.min(stack.count,left);stack.count-=taken;left-=taken;if(!stack.count)slots[i]=null;}}
  return true;
}
/** The pack as it would be after paying, without touching anything. */
export function packAfter(pack:InventorySlots,costs:ItemCosts):InventorySlots{
  const left=copyInventory(pack);for(const [id,n] of Object.entries(costs)){let need=n??0;for(let i=0;i<left.length&&need>0;i++){const stack=left[i];if(stack?.itemId!==id)continue;const taken=Math.min(stack.count,need);stack.count-=taken;need-=taken;if(!stack.count)left[i]=null;}}return left;
}
