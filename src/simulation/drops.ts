import type {GameState,ItemStack,Vec3} from '../core/types';
import {ITEMS} from '../items/definitions';
import {SAVE} from '../config/gameplay';

/** Loose things without wear of their own can share a pile. */
const plain=(stack:ItemStack)=>stack.condition===undefined&&stack.loadedAmmo===undefined&&!stack.attachments&&ITEMS[stack.itemId].maxStack>1;
/** Frees one place among the things on the ground: the oldest small pile joins a newer one of the same item. Only when no two piles fit together does the oldest thing vanish. */
function makeRoom(state:GameState):void{
  const drops=state.drops;
  for(let i=0;i<drops.length;i++){const old=drops[i]!;if(!plain(old.stack))continue;
    for(let j=drops.length-1;j>i;j--){const into=drops[j]!;if(into.stack.itemId!==old.stack.itemId||!plain(into.stack)||into.stack.count+old.stack.count>ITEMS[old.stack.itemId].maxStack)continue;into.stack.count+=old.stack.count;drops.splice(i,1);return;}}
  drops.shift();
}
/**
 * Puts something on the ground that the game itself lays down: arrows, the rest of a kill, what no longer fits the pack.
 * A save holds at most SAVE.MAX_DROPS of them and is refused as a whole above that, so there is always room made first.
 */
export function layDrop(state:GameState,stack:ItemStack,position:Vec3):void{
  while(state.drops.length>=SAVE.MAX_DROPS)makeRoom(state);
  state.drops.push({id:`drop-${state.nextId++}`,stack,position:{x:position.x,y:position.y,z:position.z}});
}
