import type {ItemId,ItemStack,Vec3} from '../core/types';

export type FirearmId='salvageRevolver'|'fieldShotgun'|'crossbow'|'pipeShotgun'|'pumpShotgun'|'semiAutoPistol'|'fieldSmg'|'semiAutoRifle'|'huntingRifle'|'assaultRifle';
export interface FirearmDefinition {itemId:FirearmId;ammoItemId:'pistolAmmo'|'shotgunShells'|'rifleAmmo'|'arrow';magazineSize:number;damage:number;fireInterval:number;/** Whole magazine, or one round with `single`. */reloadSeconds:number;range:number;spreadRadians:number;recoil:number;durabilityPerShot:number;pellets:number;
  /** Metres at which a scavenger hears the shot. */noise:number;/** Fires for as long as the button is held. */auto?:boolean;/** Rounds go in one by one; a shot ends the loading. */single?:boolean;/** Shoots a bolt that flies, metres per second. */boltSpeed?:number;/** How much the view closes in while aiming. */zoom?:number;/** Aims through its own scope. */scope?:boolean;
  sound:'weapon.revolver'|'weapon.shotgun'|'weapon.pistol'|'weapon.smg'|'weapon.rifle'|'weapon.hunting'|'weapon.crossbow';/** Parts of one repair at a workbench. */repair:Partial<Record<ItemId,number>>}
export type StructuralGrade='wood'|'stone'|'metal'|'armored';
export const FIREARMS:Record<FirearmId,FirearmDefinition>={
  salvageRevolver:{itemId:'salvageRevolver',ammoItemId:'pistolAmmo',magazineSize:6,damage:34,fireInterval:.42,reloadSeconds:1.55,range:58,spreadRadians:.006,recoil:.012,durabilityPerShot:1,pellets:1,noise:36,sound:'weapon.revolver',repair:{metal:16,machineParts:1}},
  fieldShotgun:{itemId:'fieldShotgun',ammoItemId:'shotgunShells',magazineSize:4,damage:9,fireInterval:.92,reloadSeconds:2.35,range:32,spreadRadians:.075,recoil:.038,durabilityPerShot:2,pellets:8,noise:48,sound:'weapon.shotgun',repair:{metal:24,machineParts:2}},
  crossbow:{itemId:'crossbow',ammoItemId:'arrow',magazineSize:1,damage:57,fireInterval:.4,reloadSeconds:3,range:70,spreadRadians:.002,recoil:.008,durabilityPerShot:1,pellets:1,noise:9,boltSpeed:52,sound:'weapon.crossbow',repair:{wood:20,rope:1}},
  pipeShotgun:{itemId:'pipeShotgun',ammoItemId:'shotgunShells',magazineSize:1,damage:9,fireInterval:.6,reloadSeconds:2.8,range:24,spreadRadians:.11,recoil:.045,durabilityPerShot:2,pellets:9,noise:46,sound:'weapon.shotgun',repair:{metal:12,wood:15}},
  pumpShotgun:{itemId:'pumpShotgun',ammoItemId:'shotgunShells',magazineSize:6,damage:9,fireInterval:.95,reloadSeconds:.62,range:34,spreadRadians:.062,recoil:.036,durabilityPerShot:2,pellets:8,noise:48,single:true,sound:'weapon.shotgun',repair:{metal:24,machineParts:2}},
  semiAutoPistol:{itemId:'semiAutoPistol',ammoItemId:'pistolAmmo',magazineSize:10,damage:26,fireInterval:.2,reloadSeconds:1.7,range:54,spreadRadians:.011,recoil:.011,durabilityPerShot:1,pellets:1,noise:36,sound:'weapon.pistol',repair:{metal:16,machineParts:1}},
  fieldSmg:{itemId:'fieldSmg',ammoItemId:'pistolAmmo',magazineSize:20,damage:18,fireInterval:.105,reloadSeconds:2.1,range:48,spreadRadians:.021,recoil:.0075,durabilityPerShot:.6,pellets:1,noise:38,auto:true,sound:'weapon.smg',repair:{metal:24,machineParts:1,spring:1}},
  semiAutoRifle:{itemId:'semiAutoRifle',ammoItemId:'rifleAmmo',magazineSize:16,damage:38,fireInterval:.24,reloadSeconds:2.2,range:100,spreadRadians:.006,recoil:.014,durabilityPerShot:1,pellets:1,noise:46,sound:'weapon.rifle',repair:{metal:30,machineParts:2}},
  huntingRifle:{itemId:'huntingRifle',ammoItemId:'rifleAmmo',magazineSize:4,damage:80,fireInterval:1.35,reloadSeconds:2.9,range:170,spreadRadians:.0016,recoil:.042,durabilityPerShot:2,pellets:1,noise:58,zoom:4,scope:true,sound:'weapon.hunting',repair:{metal:30,wood:20,machineParts:1}},
  assaultRifle:{itemId:'assaultRifle',ammoItemId:'rifleAmmo',magazineSize:30,damage:32,fireInterval:.13,reloadSeconds:2.5,range:95,spreadRadians:.012,recoil:.0125,durabilityPerShot:.7,pellets:1,noise:50,auto:true,sound:'weapon.rifle',repair:{metal:40,machineParts:2,hqMetal:2}},
};
/** The view closes in this much when a weapon without a sight is raised to the eye. */
export const AIM_ZOOM=1.3;
/** A raised weapon shoots this much tighter. */
export const AIM_SPREAD=.55;
/** Firearms can breach doors, with higher building grades resisting the impact. */
export function firearmDoorDamage(weapon:FirearmDefinition,distance:number,grade:StructuralGrade):number{
  const resistance:Record<StructuralGrade,number>={wood:1,stone:.42,metal:.18,armored:.06};
  const falloff=Math.max(.5,1-Math.max(0,distance)/weapon.range*.5);
  return weapon.damage*falloff*resistance[grade];
}
/** Worn barrels become less predictable, while a maintained firearm keeps its authored spread. */
export function firearmSpreadScale(condition:number,maxCondition:number):number{
  const ratio=maxCondition>0&&Number.isFinite(condition)&&Number.isFinite(maxCondition)?Math.max(0,Math.min(1,condition/maxCondition)):1;
  return 1+(1-ratio)*.85;
}
export const isFirearm=(itemId:ItemId|undefined|null):itemId is FirearmId=>!!itemId&&Object.hasOwn(FIREARMS,itemId);
export function loadedRounds(stack:ItemStack,weapon=FIREARMS.salvageRevolver):number{return Math.max(0,Math.min(weapon.magazineSize,Math.floor(stack.loadedAmmo??0)));}
export function firearmShotDirection(forward:Vec3,shotIndex:number,weapon=FIREARMS.salvageRevolver,spreadScale=1):Vec3{
  const length=Math.hypot(forward.x,forward.y,forward.z);if(length<1e-8||!Number.isFinite(length))return {x:0,y:0,z:-1};
  const f={x:forward.x/length,y:forward.y/length,z:forward.z/length},phase=shotIndex*2.399963229728653,spread=weapon.spreadRadians*Math.max(.15,Math.min(1.85,Number.isFinite(spreadScale)?spreadScale:1)),yaw=Math.sin(phase)*spread,pitch=Math.cos(phase*.73)*spread*.58;
  const x=f.x+Math.cos(Math.atan2(f.x,f.z))*yaw+Math.sin(Math.atan2(f.x,f.z))*pitch*f.y,z=f.z-Math.sin(Math.atan2(f.x,f.z))*yaw+Math.cos(Math.atan2(f.x,f.z))*pitch*f.y,y=f.y+pitch;
  const n=Math.hypot(x,y,z);return {x:x/n,y:y/n,z:z/n};
}
export function roundsToLoad(stack:ItemStack,available:number,weapon=FIREARMS.salvageRevolver):number{return Math.max(0,Math.min(weapon.magazineSize-loadedRounds(stack,weapon),Math.floor(available)));}
export function consumeLoadedRound(stack:ItemStack,weapon=FIREARMS.salvageRevolver):boolean{const loaded=loadedRounds(stack,weapon);if(!loaded)return false;stack.loadedAmmo=loaded-1;return true;}
