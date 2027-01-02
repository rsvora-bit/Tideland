import type {ItemId} from '../core/types';

/** Icons taken from the models of v0.20. Every other item keeps its approved icon in `icons-v4`. */
export const ICONS_V7:ReadonlySet<string>=new Set<ItemId>([
  'arrow','berries','bow','cookedMeat','fiber','fieldShotgun','hide','hqMetalOre','lamp','ore','pants','protectiveHood','relayAccessCard','rock','salvageVest','shirt','spear','stone','sulfurOre','warmJacket','wiring','yardPlate',
  'divingTank','divingMask','divingFins','paddle','foldingKayak','bicycle','seaWater','charcoal','sulfur','gunpowder','hqMetal','cloth','rope','leather','animalFat','metalPipe','spring','sheetMetal','glassPane','tarp','fuel','herbs','mushroom','steelHatchet','steelPickaxe','huntingKnife','oilLantern','binoculars','mushroomSoup','herbTea','driedMeat','cannedFruit','cannedFish','herbalSalve','airFilter','leatherCap','clothHeadwrap','rainCape','waterJug','metalBlade','dryingRack','repairBench','largeFurnace','campStove','fieldBed','rainCollector','windGenerator','solarPanel','batteryBank','wallLamp','woodenLadder','woodenSign','furRug','fishingRod','bait','rawFish','cookedFish','fishTrap','pryBar','barrelFire','waterWheel','zipPost',
]);
/** Icons of the item review: models that did not match their target silhouette were made anew (`build_items_v16.py`), lamp and revolver were taken again. */
export const ICONS_V16:ReadonlySet<string>=new Set<ItemId>([
  'wood','metal','scrap','gears','machineParts','techParts','metalPipe','leather','glassPane','tarp','hatchet','pickaxe','hammer','torch','plan','docksideCleaver','arrow','pistolAmmo','shotgunShells','rawMeat','cookedFish','cannedFood','canteen','emptyCanteen','clothHeadwrap','salvageRevolver','lamp',
]);
/** New things of v0.21 (`build_items_v21.py`). */
export const ICONS_V21:ReadonlySet<string>=new Set<ItemId>([
  'medicalSyringe','detoxPills','oreTea','woodTea','scrapTea','electricFuse','blueAccessCard','redAccessCard','sewingKit','blueprint','salvagedAxe','salvagedIcepick','chainsaw','jackhammer','fieldPack','electricFurnace','mixingTable','gearLocker','woodBarricade','shotgunTrap','autoTurret',
]);
/** Weapons, their parts and armour (`build_weapons_v21.py`); their pictures lie beside the ones above. */
export const ICONS_WEAPONS_V21:ReadonlySet<string>=new Set<ItemId>([
  'crossbow','pipeShotgun','pumpShotgun','semiAutoPistol','fieldSmg','semiAutoRifle','huntingRifle','assaultRifle','rifleAmmo','holosight','silencer','weaponFlashlight','semiAutoBody','smgBody','rifleBody','coffeeCanHelmet','roadsignKilt','metalFacemask','hazmatSuit',
]);
/** New things of v0.22 (`build_garden_v22.py`). */
export const ICONS_V22:ReadonlySet<string>=new Set<ItemId>(['planterBox','smallPlanter','wateringCan','berrySeeds','herbSeeds','flaxSeeds','feather','saddle','prospectorKit','fieldRadio','fieldNotebook','balloonKit']);
/** Path of the icon the game shows, inside the folder of the world art. */
export const worldArtIcon=(id:string):string=>`${ICONS_V22.has(id)?'icons-v22':ICONS_V21.has(id)||ICONS_WEAPONS_V21.has(id)?'icons-v21':ICONS_V16.has(id)?'icons-v16':ICONS_V7.has(id)?'icons-v7':'icons-v4'}/${id}.webp`;
