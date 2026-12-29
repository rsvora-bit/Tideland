import type {ItemId,ItemStack} from '../core/types';
import {AIM_SPREAD,AIM_ZOOM,FIREARMS,isFirearm,type FirearmId} from './firearms';

/** Parts that are put on a weapon in the inventory. */
export const ATTACHMENT_IDS=['holosight','silencer','weaponFlashlight'] as const satisfies readonly ItemId[];
export type AttachmentId=typeof ATTACHMENT_IDS[number];
export const isAttachment=(id:unknown):id is AttachmentId=>ATTACHMENT_IDS.includes(id as AttachmentId);
/** What each weapon has a place for. The hunting rifle has a scope of its own; older and simple weapons have no rail. */
export const ACCEPTS:Partial<Record<FirearmId,readonly AttachmentId[]>>={
  semiAutoPistol:['holosight','silencer','weaponFlashlight'],fieldSmg:['holosight','silencer','weaponFlashlight'],semiAutoRifle:['holosight','silencer','weaponFlashlight'],assaultRifle:['holosight','silencer','weaponFlashlight'],
  pumpShotgun:['holosight','weaponFlashlight'],huntingRifle:['silencer','weaponFlashlight'],
};
/** A silencer leaves a quarter of the noise and costs the weapon a little more. */
export const SILENCER={NOISE:.25,WEAR:1.25} as const;
export const HOLOSIGHT={ZOOM:1.9,SPREAD:.4} as const;
export const hasAttachment=(stack:Pick<ItemStack,'attachments'>|null|undefined,part:AttachmentId)=>!!stack?.attachments?.includes(part);
export const acceptsAttachment=(stack:ItemStack|null|undefined,part:unknown):boolean=>!!stack&&isAttachment(part)&&isFirearm(stack.itemId)&&!!ACCEPTS[stack.itemId]?.includes(part)&&!hasAttachment(stack,part);
/** Whether the parts of a saved stack can be there. */
export function attachmentsFit(stack:Pick<ItemStack,'itemId'|'count'>&{attachments?:unknown}):boolean{
  const parts=stack.attachments;if(parts===undefined)return true;const most=isFirearm(stack.itemId)?ACCEPTS[stack.itemId]??[]:[];
  return stack.count===1&&Array.isArray(parts)&&parts.length>0&&new Set(parts).size===parts.length&&parts.every(part=>most.includes(part));
}
export const shotNoise=(stack:ItemStack):number=>isFirearm(stack.itemId)?FIREARMS[stack.itemId].noise*(hasAttachment(stack,'silencer')?SILENCER.NOISE:1):0;
export const shotWear=(stack:ItemStack):number=>isFirearm(stack.itemId)?FIREARMS[stack.itemId].durabilityPerShot*(hasAttachment(stack,'silencer')?SILENCER.WEAR:1):0;
/** Magnification and spread of a weapon raised to the eye. */
export function aimOf(stack:ItemStack|null|undefined):{zoom:number;spread:number;scope:boolean;dot:boolean}|null{
  if(!stack||!isFirearm(stack.itemId))return null;const weapon=FIREARMS[stack.itemId],dot=hasAttachment(stack,'holosight');
  return {zoom:weapon.zoom??(dot?HOLOSIGHT.ZOOM:AIM_ZOOM),spread:weapon.scope?.3:dot?HOLOSIGHT.SPREAD:AIM_SPREAD,scope:!!weapon.scope,dot};
}
/** The place of the first weapon that can take a part: the one in the hand, then the belt and the pack in order. */
export function weaponFor(inventory:readonly (ItemStack|null)[],part:unknown,active:number):number{
  if(acceptsAttachment(inventory[active],part))return active;return inventory.findIndex(stack=>acceptsAttachment(stack,part));
}
