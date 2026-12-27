import type {ItemStack} from '../core/types';
import {ITEMS} from '../items/definitions';
type Slots=(ItemStack|null)[];
const ORDER=['tool','weapon','ammo','ammunition','armor','clothing','medical','food','resource','component','building','utility'];
const rank=(stack:ItemStack):number=>{const at=ORDER.indexOf(ITEMS[stack.itemId].category as string);return at<0?ORDER.length:at;};
/** Joins stacks of the same thing and puts them in order. Things with their own condition or loaded rounds are only moved, never joined. */
export function sortStacks(slots:readonly (ItemStack|null)[]):Slots{
  const whole:ItemStack[]=[],counts=new Map<ItemStack['itemId'],number>();
  for(const stack of slots){if(!stack)continue;if(ITEMS[stack.itemId].maxStack===1||stack.condition!==undefined||stack.loadedAmmo)whole.push({...stack});else counts.set(stack.itemId,(counts.get(stack.itemId)??0)+stack.count);}
  for(const [itemId,total] of counts){const max=ITEMS[itemId].maxStack;for(let left=total;left>0;left-=max)whole.push({itemId,count:Math.min(max,left)});}
  whole.sort((a,b)=>rank(a)-rank(b)||a.itemId.localeCompare(b.itemId)||b.count-a.count||(b.condition??0)-(a.condition??0));
  return Array.from({length:slots.length},(_,i)=>whole[i]??null);
}
/** Moves everything the box already holds a kind of from the pack into it. The slot in the hand stays. Returns the number of pieces moved. */
export function quickStack(pack:Slots,box:Slots,hand:number,accepts:(slot:number,stack:ItemStack)=>boolean=()=>true):number{
  const kinds=new Set(box.filter((stack):stack is ItemStack=>!!stack).map(stack=>stack.itemId));let moved=0;
  for(const [i,stack] of pack.entries()){
    if(!stack||i===hand||!kinds.has(stack.itemId))continue;const max=ITEMS[stack.itemId].maxStack;
    if(max>1)for(let k=0;k<box.length&&stack.count;k++){const into=box[k];if(into?.itemId!==stack.itemId||into.count>=max||!accepts(k,stack))continue;const n=Math.min(max-into.count,stack.count);into.count+=n;stack.count-=n;moved+=n;}
    for(let k=0;k<box.length&&stack.count;k++)if(!box[k]&&accepts(k,stack)){box[k]={...stack};moved+=stack.count;stack.count=0;}
    if(!stack.count)pack[i]=null;
  }
  return moved;
}
