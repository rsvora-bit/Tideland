import type {ItemId,Vec3} from '../core/types';

/** Items the right button can throw, with the size of their solid body in metres (half extents) and what they sound like when they land. */
export type ThrowMaterial='stone'|'wood'|'metal'|'soft';
export interface ThrowRule {half:readonly [number,number,number];material:ThrowMaterial;/** Damage to an animal at full strength; missing means none. */damage?:number;speed?:number}
const stone:ThrowRule={half:[.09,.075,.08],material:'stone',damage:16},soft:ThrowRule={half:[.1,.05,.08],material:'soft'},metal:ThrowRule={half:[.09,.05,.08],material:'metal',damage:10};
/** Tools, weapons and things placed as stations keep their own right button and are not listed. */
export const THROWABLE:Partial<Record<ItemId,ThrowRule>>={
  rock:stone,stone,ore:stone,sulfurOre:stone,hqMetalOre:stone,
  wood:{half:[.22,.05,.05],material:'wood',damage:8,speed:.85},
  metal,scrap:metal,gears:metal,machineParts:metal,
  berries:soft,rawMeat:soft,cookedMeat:soft,rawFish:soft,cookedFish:soft,cannedFood:metal,waterBottle:soft,berrySoup:soft,hunterStew:soft,islandGoulash:soft,hide:soft,fiber:soft,canteen:soft,emptyCanteen:soft,
};
/** Any other item that lies on the ground. */
export const DEFAULT_BODY:ThrowRule={half:[.14,.06,.14],material:'soft'};
export const isThrowable=(item:ItemId|null|undefined):item is ItemId=>!!item&&Object.hasOwn(THROWABLE,item);

/** A tap does nothing, so a stray click never throws the only rock away. */
export const THROW_ARM_SECONDS=.14;
export const THROW_FULL_SECONDS=.95;
export function throwStrength(heldSeconds:number):number|null{
  if(!Number.isFinite(heldSeconds)||heldSeconds<THROW_ARM_SECONDS)return null;
  return Math.min(1,(heldSeconds-THROW_ARM_SECONDS)/(THROW_FULL_SECONDS-THROW_ARM_SECONDS));
}
/** Launch velocity: 5 m/s for the shortest throw, 19 m/s at full strength, a little above the line of sight, plus the thrower's own movement. */
export function throwVelocity(forward:Vec3,strength:number,rule:ThrowRule,carried:Vec3={x:0,y:0,z:0}):Vec3{
  const length=Math.hypot(forward.x,forward.y,forward.z)||1,speed=(5+14*Math.max(0,Math.min(1,strength)))*(rule.speed??1);
  return {x:forward.x/length*speed+carried.x,y:forward.y/length*speed+1.1+carried.y,z:forward.z/length*speed+carried.z};
}
/** Nearest dry ground around a point in the sea, so nothing thrown into the water is lost. */
export function washAshore(from:Vec3,heightAt:(x:number,z:number)=>number,reach=160):Vec3|null{
  for(let r=2;r<=reach;r+=2)for(let i=0;i<20;i++){const a=i/20*Math.PI*2,x=from.x+Math.cos(a)*r,z=from.z+Math.sin(a)*r,y=heightAt(x,z);if(y>.12&&y<6)return {x,y:y+.12,z};}
  return null;
}
