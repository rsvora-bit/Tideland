import type {ItemId} from '../core/types';

/** Icons taken from the models of v0.20. Every other item keeps its approved icon in `icons-v4`. */
export const ICONS_V7:ReadonlySet<string>=new Set<ItemId>([
  'arrow','berries','bow','cookedMeat','fiber','fieldShotgun','hide','hqMetalOre','lamp','ore','pants','protectiveHood','relayAccessCard','rock','salvageVest','shirt','spear','stone','sulfurOre','warmJacket','wiring','yardPlate',
  'divingTank','divingMask','divingFins','paddle','foldingKayak','bicycle','seaWater','charcoal','sulfur','gunpowder','hqMetal','cloth','rope','leather','animalFat','metalPipe','spring','sheetMetal','glassPane','tarp','fuel','herbs','mushroom','steelHatchet','steelPickaxe','huntingKnife','oilLantern','binoculars','mushroomSoup','herbTea','driedMeat','cannedFruit','cannedFish','herbalSalve','airFilter','leatherCap','clothHeadwrap','rainCape','waterJug','metalBlade','dryingRack','repairBench','largeFurnace','campStove','fieldBed','rainCollector','windGenerator','solarPanel','batteryBank','wallLamp','woodenLadder','woodenSign','furRug','fishingRod','bait','rawFish','cookedFish','fishTrap','pryBar','barrelFire','waterWheel','zipPost',
]);
/** Path of the icon the game shows, inside the folder of the world art. */
export const worldArtIcon=(id:string):string=>`${ICONS_V7.has(id)?'icons-v7':'icons-v4'}/${id}.webp`;
