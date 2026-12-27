import {wornItems} from '../combat/equipment';
import type {ItemId,PlayerEquipment} from '../core/types';

/** Pieces of the body in survivor.glb. Every other piece carries the id of an item. */
export const BODY_PARTS=['body','hands','head','hair','wraps','tank','shorts'] as const;
const CAPS:readonly ItemId[]=['leatherCap','clothHeadwrap','protectiveHood','coffeeCanHelmet'],SLEEVES:readonly ItemId[]=['shirt','warmJacket'];
/** What the figure shows for an outfit: cloth that lies under something closed stays away, so nothing shines through. */
export function outfitParts(equipment:PlayerEquipment|undefined):Set<string>{
  const worn=wornItems(equipment).map(([,id])=>id),has=(ids:readonly ItemId[])=>worn.some(id=>ids.includes(id)),parts=new Set<string>(worn);
  if(worn.includes('hazmatSuit'))return parts;
  parts.add('body').add('hands').add('head');if(!has(CAPS))parts.add('hair');if(!has(SLEEVES)){parts.add('tank').add('wraps');}if(!equipment?.legs)parts.add('shorts');
  return parts;
}
