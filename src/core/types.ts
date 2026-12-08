import type {Station} from '../survival/stations';
import type {TechNodeId,TechState} from '../crafting/techTree';
export type Vec3 = {x:number; y:number; z:number};
export type WorldGeneration=1|2|3|4|5;
export type WorldRevision=1|2|3|4|5|6;
export type ItemId = 'rock'|'torch'|'wood'|'stone'|'metal'|'fiber'|'berries'|'rawMeat'|'cookedMeat'|'hide'|'shirt'|'pants'|'boots'|'warmJacket'|'protectiveHood'|'salvageVest'|'yardPlate'|'bow'|'arrow'|'spear'|'docksideCleaver'|'quarryMaul'|'salvageRevolver'|'fieldShotgun'|'pistolAmmo'|'shotgunShells'|'relayAccessCard'|'homesteadCore'|'sulfurOre'|'hqMetalOre'|'scrap'|'gears'|'wiring'|'machineParts'|'techParts'|'hatchet'|'pickaxe'|'hammer'|'plan'|'bandage'|'traumaKit'|'canteen'|'campfire'|'ore'|'storage'|'furnace'|'workbench1'|'workbench2'|'workbench3'|'bedroll'|'generator'|'powerSwitch'|'lamp';
export type ItemCategory = 'resource'|'tool'|'food'|'building'|'utility';
export type Language = 'en'|'cs';
export type GraphicsQuality = 'low'|'medium'|'high'|'ultra';
export type DevelopmentLightingProfile = 'original'|'candidate';
export type TextureQuality = 512|1024|2048|4096;
export type ModelQuality = GraphicsQuality;
export type TextureFiltering = 2|4|8|16;
export type ShadowQuality = 'low'|'medium'|'high';
export type EffectQuality = 'low'|'medium'|'high';
export type KeybindAction = 'forward'|'backward'|'left'|'right'|'sprint'|'jump'|'crouch'|'interact'|'inventory'|'build'|'rotate'|'cycleBuild'|'use'|'map'|'maintenance'|'autoRun'|'inspect';
export type Keybinds = Record<KeybindAction,string>;
export interface ItemDefinition {id:ItemId; displayName:string; description:string; category:ItemCategory; icon:string; maxStack:number; placeable?:boolean; consumable?:boolean; tags:string[]}
export interface ItemStack {itemId:ItemId; count:number;condition?:number;loadedAmmo?:number}
export interface RecipeDefinition {id:string; resultItemId:ItemId; resultCount:number; ingredients:Partial<Record<ItemId,number>>; category:string; craftTime:number; requiredWorkbenchLevel?:number; requiredTech?:TechNodeId}
export type PieceType = 'foundation'|'wall'|'doorway'|'floor'|'roof'|'door';
export type StructureGrade = 'wood'|'stone'|'metal';
export interface Structure {id:string; pieceType:PieceType; position:Vec3; rotation:number; /** Legacy v0.7.6 health mirror. */ health:number; grade?:StructureGrade; currentHealth?:number; maxHealth?:number; createdAt:number; open?:boolean; locked?:boolean; flipped?:boolean; parentId?:string; socketId?:string}
export interface ResourceNode {id:string; kind:'tree'|'stone'|'metal'|'sulfur'|'hqmetal'|'fiber'|'berries'|'wood'; position:Vec3; scale:number; rotation:number; capacity:number; remaining:number; depletedAt?:number}
export interface DroppedItem {id:string; stack:ItemStack; position:Vec3}
export interface PlayerStats {health:number; hunger:number; thirst:number; stamina:number}
export interface CraftJob {recipeId:string; remaining:number; total:number}
export interface DeathState {sequence:number;phase:'dead'|'respawned';position:Vec3;occurredAt:number;cause?:string;packId?:string}
export type EquipmentSlot='head'|'body'|'legs'|'feet';
export type PlayerEquipment=Partial<Record<EquipmentSlot,ItemId>>;
export type EquipmentCondition=Partial<Record<EquipmentSlot,number>>;
export interface GameState {progression?:{version:1;stations:Station[];spawnId?:string;waypoint?:{x:number;z:number};death?:DeathState;economyVersion?:number;tech?:TechState;washedAshore?:{stormSeen:boolean;resolved:boolean;sequence?:number;position?:Vec3;appearedAt?:number;nextSpawnAt?:number};radioSignal?:{resolved:boolean;position:Vec3;appearedAt:number};weather:{kind:'clear'|'rain'|'fog'|'storm';blend:number;rain?:number;mist?:number;storm?:number;remaining:number};lootGenerated:boolean};version:1; worldGeneration?:WorldGeneration; worldRevision?:WorldRevision; seed:number; elapsed:number; timeOfDay:number; player:{position:Vec3; yaw:number; pitch:number; stats:PlayerStats;equipment?:PlayerEquipment;equipmentCondition?:EquipmentCondition}; inventory:(ItemStack|null)[]; activeSlot:number; structures:Structure[]; nodeChanges:Record<string,number>; drops:DroppedItem[]; craftQueue:CraftJob[]; nextId:number}
export interface SaveSlotSummary {slot:number; exists:boolean; seed?:number; savedAt?:number; elapsed?:number; timeOfDay?:number; structures?:number; worldGeneration?:WorldGeneration}
export interface Settings {language:Language; menuBackdrop:'coast'|'forest'|'highlands'|'wreck'; menuMotion:boolean; sensitivityX:number; sensitivityY:number; fov:number; viewmodelFov:number; invertY:boolean; headBob:boolean; cameraShake:boolean; motionBlur:boolean; masterVolume:number; musicVolume:number; effectsVolume:number; ambientVolume:number; quality:GraphicsQuality; textureQuality:TextureQuality; textureFiltering:TextureFiltering; modelQuality:ModelQuality; renderScale:number; vsync:boolean; shadows:boolean; shadowQuality:ShadowQuality; shadowDistance:number; foliageDensity:number; foliageDistance:number; waterQuality:EffectQuality; weatherEffectsQuality:EffectQuality; postProcessing:boolean; ambientOcclusion:boolean; bloom:boolean; crosshairOpacity:number; crosshairScale:number; hudScale:number; hudOpacity:number; brightness:number; showCompass:boolean; showFps:boolean; showTutorialHints:boolean; telemetryScale:number; telemetryOpacity:number; telemetryPerformance:boolean; telemetryPlayer:boolean; telemetryCamera:boolean; telemetryWorld:boolean; keybinds:Keybinds}
export interface BuildCandidate {pieceType:PieceType; position:Vec3; rotation:number; valid:boolean; reason:string; parentId?:string; socketId?:string; snapped:boolean}
export type Screen = 'menu'|'playing'|'inventory'|'pause'|'settings'|'dead'|'station';
export interface InteractionInfo {title:string; action:string; key:string; detail?:string; progress?:number; structure?:{grade:StructureGrade;currentHealth:number;maxHealth:number}}
export interface HUDData {stats:PlayerStats; inventory:(ItemStack|null)[]; activeSlot:number; compass:number; biome:string; timeOfDay:number; hazards:{wetness:number;cold:number;toxic:number}; interaction:InteractionInfo|null; build:{piece:PieceType;valid:boolean;snapped:boolean;reason:string;cost:string}|null; fps:number; performance?:{averageFps:number;averageFrameMs:number;onePercentLow:number;p95FrameMs:number;drawCalls:number;triangles:number;width:number;height:number;pixelRatio:number;quality:string;vsync:boolean}; diagnostics:string; tutorial:string}
export interface UIActions {respawn:()=>void;newGame:(seed?:number,slot?:number)=>void;continueGame:(slot?:number)=>void;testWorld:()=>void;startDevelopmentIsland:()=>void;developmentZone:(id:string)=>void;resetDevelopmentIsland:()=>void;exitDevelopmentIsland:()=>void;developmentTime:(time:'day'|'night')=>void;developmentPreset:()=>void;developmentLighting:(profile:DevelopmentLightingProfile)=>boolean;developmentShadow:(profile:DevelopmentLightingProfile)=>boolean;developmentMaterial:(mode:'original'|'candidate',material:'rock-01'|'ground-085',quality:TextureQuality)=>Promise<string>;startBenchmark:(mode:'quick'|'cinematic',captureScreenshots:boolean)=>void;cancelBenchmark:()=>void;importBenchmark:(records:unknown)=>number;resume:()=>void;save:()=>void;mainMenu:()=>void;resetSave:()=>void;deleteSave:(slot:number)=>void;settings:(settings:Settings)=>void;setScreen:(screen:Screen)=>void;moveItem:(from:number,to:number,split:boolean)=>void;dropItem:(slot:number)=>void;consume:(slot:number)=>void;equip:(slot:number)=>void;repairTool:(slot:number)=>void;craft:(id:string)=>void;canCraft:(id:string)=>boolean;selectSlot:(slot:number)=>void;selectPiece:(piece:PieceType)=>void;dev:(action:string,value?:number)=>void;devGive:(item:ItemId,count:number)=>void;devTeleport:(id:string)=>void}
