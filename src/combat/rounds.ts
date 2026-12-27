import type {ItemStack} from '../core/types';
import {POWER_TOOLS} from '../config/gameplay';
import {FIREARMS} from './firearms';

/** Whether the rounds of a gun, or the fuel in the tank of a machine, can be what this item holds. Things without either hold none. */
export function roundsFit(stack:Pick<ItemStack,'itemId'|'count'>&{loadedAmmo?:unknown}):boolean{
  const n=stack.loadedAmmo;if(n===undefined)return true;const most=Object.hasOwn(FIREARMS,stack.itemId)?FIREARMS[stack.itemId as keyof typeof FIREARMS].magazineSize:POWER_TOOLS[stack.itemId]?.tank??-1;
  return stack.count===1&&typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=most;
}
