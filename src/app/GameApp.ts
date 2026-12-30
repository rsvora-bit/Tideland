import {runBreathing} from '../core/steps';
import {breatheTank,tankAir,tankCapacity,tankWantsAir,tankWarning} from '../survival/diving';
import {AirDropService} from './AirDropService';
import {PlacePowerService} from './PlacePowerService';
import {isAirDropId,resolveAirDrop} from '../survival/airDrop';
import {lighthouseLit} from '../survival/placePower';
import {layDrop} from '../simulation/drops';
import {FreshWaterSurface} from '../rendering/FreshWaterSurface';
import {labLanding} from '../world/labPlan';
import {rigLanding,rigLayout,rigPosts,rigWorld} from '../world/rigPlan';
import {RIG_POOL} from '../world/largeRigPlan';
import {setPiles} from '../world/atmosphere';
import {HEATS,HEAT_REACH} from '../rendering/heatHaze';
import {freshWaterDistance,type FreshWaterPlan} from '../world/freshWater';
import {hangingWater,leakScan,type LeakEye} from '../qa/leakScan';
import {groundHoles,portalsOf,type GroundHole} from '../world/underground';
import {caveHole} from '../world/caves';
import {UndergroundAir} from '../rendering/transport/undergroundAir';
import {markLying} from '../rendering/vegetationDistance';
import {UndergroundView} from '../rendering/transport/UndergroundView';
import {farSight,type FarTarget} from '../ui/farSight';
import {targetText} from '../ui/v19/messages';
import {ZipService} from './ZipService';
import {wheelSpot} from '../survival/waterWheel';
import {FishingService} from './FishingService';
import {fishingSpot,type FishName} from '../survival/fishing';
import {FishSchools} from '../rendering/FishSchools';
import {stationChoices} from '../crafting/stationSwitch';
import {solidAudit} from '../diagnostics/solidAudit';
import {updateSkyReflection} from '../rendering/skyReflection';
import {compressedTextureStats} from '../rendering/envArt/compressedTextures';
import type {UiV19} from '../ui/v19/UiV19';
import {AmbientBirds} from '../rendering/AmbientBirds';
import {Critters} from '../rendering/Critters';
import {critterWorld} from '../rendering/critterWorld';
import type {CritterKind} from '../world/critterLife';
import {chooseLanding,shoreView} from '../world/landing';
import {WaterFx} from '../rendering/WaterFx';
import {StepMarks} from '../rendering/StepMarks';
import {TrackMarks,TRACKS,TRACK_LOOKS,wearOf,type TrackGround} from '../rendering/TrackMarks';
import {ShotFx} from '../rendering/combat/ShotFx';
import {flashes,REDUCED_FLASH} from '../rendering/combat/muzzleFlash';
import {Ballistics} from './combat/Ballistics';
import {shadowWarmup} from '../rendering/shadowWarmup';
import {LightSwitches} from './LightSwitches';
import {StopLamps} from '../rendering/transport/stopLamps';
import {PlayerShadow,SHADOW_REACH,type NearLamp} from '../rendering/playerShadow';
import {modelWithoutSnow} from '../rendering/snowCover';
import {SurvivorFigure} from '../rendering/survivorFigure';
import {zoneLit} from '../rendering/transport/underMaterial';
import {MetroService} from './MetroService';
import {RailService} from './RailService';
import {carAt,findCar,type Car} from '../world/train';
import {loadCargo,unloadCargo,transfer as moveFreight} from '../world/freight';
import {RailCargo} from '../ui/railCargo';
import {CraftService} from './CraftService';
import {BikeService} from './BikeService';
import {HorseService} from './HorseService';
import {planHorses} from '../world/horse';
import {planBikes,type BikeSurface} from '../world/bicycle';
import {BalloonService} from './BalloonService';
import {WIND_ALONG} from '../survival/stationSmoke';
import {CRAFT,CRAFT_NAME} from '../world/craft';
import {LIGHTHOUSE,PETROL_STATION,SUBSTATION,SUNKEN_BOAT,WRECK} from '../world/landmarkSites';
import {STOCK} from '../world/rollingStock';
import {BREATH,breathe,swimStamina} from '../player/swimming';
import {WakeUp} from '../player/wakeUp';
import {PALMS,pushUpPose} from '../player/pushUp';
import {sceneryRoute,searchScenery,type SceneryPath} from '../benchmark/scenery';
import {barrelWaterHeight,rainCollector,setBarrelLevel} from '../rendering/campProps';
import {RepeatedProps,seesRepeated} from '../rendering/repeatedProps';
import {FallingLeaves} from '../rendering/FallingLeaves';
import {DRINK,DRINK_THIRST,levelOf,POUCH_FILL,refill,take,type CollectorLevels} from '../survival/rainCollectors';
import {FrameLoop} from './FrameLoop';
import {WorldItemPhysics,type ItemLanding} from './combat/WorldItemPhysics';
import {isThrowable,THROWABLE,throwStrength,throwVelocity} from '../combat/throwing';
import {segmentWildlifeHit} from '../combat/projectile';
import {createTerrainRaycastMesh} from '../terrain/raycast';
import {WorldSurvival,IslandMap,metricPlanarUv} from '../survival/WorldSurvival';
import {ALL_WEATHER,Weather} from '../survival/Weather';
import {stationStatus,HOMESTEAD_RADIUS,accepts,countPlayerStations,createStation,homesteadOwner,isPlaceableStationKind,MAX_PLAYER_STATIONS,STATIONS,STATION_KINDS,transfer,takeAll,sendAcross,WORKBENCH_CRAFT_RANGE,poweredHomesteadIds,type Station,type StationKind} from '../survival/stations';
import {deathCauseText} from '../survival/deathCause';
import {updateRenewal} from '../survival/renewal';
import {homesteadIntrusions} from '../survival/security';
import {ensureProgression} from '../survival/progression';
import {isRadioSignalStationId,isWashedAshoreStationId,resolveRadioSignalEvent,resolveWashedAshoreEvent} from '../survival/events';
import {FLOOR_PIECES,activeLostPacks,builtFloor,consumeEmptyContainer,handlePlayerDeath,resolveRespawnBedroll,respawnPlayerState} from '../survival/death';
import {StationRenderer} from '../survival/StationRenderer';
import {NAMED,SORTED,StationUI} from '../survival/StationUI';
import {TechTreeUI} from '../crafting/TechTreeUI';
import {TECH_NODE_IDS,ensureTech} from '../crafting/techTree';
import {HarborService} from './HarborService';
import {poiName} from '../crafting/craftingGuidance';
import {OUTPOSTS,nextOutpost,notePlace} from '../world/outposts';
import {DevTerminal} from '../survival/DevTerminal';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {FirstPersonProjection,horizontalFov} from '../camera/FirstPersonProjection';
import {Environment} from '../rendering/environment';
import {disposeObject3DResources} from '../rendering/resourceOwnership';
import {createAtlasCoverageTexture} from '../rendering/alphaCoverageMipmaps';
import {createV4LodAdapter,createV4TreeAdapters,createWoodsTreeAdapters} from '../rendering/envArt/v4TreeAdapters';
import {disposeWorldSession} from './worldSessionLifecycle';
import {terrainTilesFor} from '../rendering/terrainTiles';
import type {CoastShowcase,CoastShowcaseState} from '../rendering/coastShowcase';
import {DEVELOPMENT_MATERIAL_VARIANTS,DEVELOPMENT_MATERIAL_REVIEW_IDS,MaterialVariantCache,candidateMaterial,applyDevelopmentSurfaceDetailOverlay,developmentTextureUploadStatus,type ApprovedDevelopmentMaterial,type DevelopmentTextureSet,type DevelopmentMaterialEncoding,type DevelopmentWaterFoamSet,type DevelopmentSurfaceDetailOverlaySet} from '../rendering/developmentMaterialVariants';
import {applyAnisotropicFiltering} from '../rendering/textureFiltering';
import type {PhysicsWorld,CollisionBox} from '../physics/PhysicsWorld';
import {PlayerController} from '../player/PlayerController';
import {Input,secondCrouch} from '../input/Input';
import {IntentionalPointerUnlock,shouldPauseAfterPointerUnlock} from '../input/IntentionalPointerUnlock';
import {GameSimulation} from '../simulation/GameSimulation';
import {UI,GRAPHICS_PRESETS} from '../ui/UI';
import {LOST_PACK_HINT_SECONDS,lostPackHint,progressionHint} from '../ui/progressionOnboarding';
import {starterShoreHint} from '../ui/survivalOnboarding';
import {urgentSurvivalHint} from '../ui/survivalStatusGuidance';
import {keyLabel} from '../ui/i18n';
import {AudioMixer,type FootstepSurface} from '../audio/AudioMixer';
import {WorldAudio} from '../audio/worldAudio';
import {HeldItem} from '../rendering/HeldItem';
import {ImpactFX} from '../rendering/ImpactFX';
import {WorldPostFX} from '../rendering/WorldPostFX';
import {GatheringFeedback,type GatherStrike} from '../rendering/GatheringFeedback';
import {StructureRenderer} from '../building/StructureRenderer';
import {HammerMenu} from '../building/HammerMenu';
import {DefenceService} from './defence/DefenceService';
import {mendBarricade,BARRICADE} from '../survival/defence';
import {armoredModels} from '../building/armorPlates';
import {structureCurrentHealth,structureGrade,structureMaxHealth} from '../building/grades';
import {findBuildCandidate,PIECES,PIECE_ORDER,getSockets,pieceTitle} from '../building/rules';
import {GROUND_PIECES,isWalkable,opens} from '../building/shapes';
import {settleStations} from '../survival/settle';
import {OPEN_AIR,shelterAt,type Shelter} from '../survival/shelter';
import {quickStack,sortStacks} from '../inventory/sorting';
import {InteractionSystem} from '../entities/InteractionSystem';
import {ContainerField} from './ContainerField';
import {addStationKits,addModelsV6,loadModelsV6} from '../rendering/envArt/modelsV6';
import {CONTAINERS} from '../survival/containers';
import {cookRecipe,layOut} from '../survival/cooking';
import {WorldItems} from '../entities/WorldItems';
import {DebugView} from '../diagnostics/DebugView';
import {leaveOutTheSmall} from '../rendering/tooSmall';
import {thriftyMatrices} from '../rendering/sceneMatrices';
import {OutlinesAhead} from '../rendering/outlinesAhead';
import {installClouds,moveClouds} from '../rendering/cloudShade';
import {FIRES,installSnow,setFires,setSnow,snowLies,SnowRoofs} from '../rendering/snowCover';
import {coverAt,frozenShare,placeTemperature,snowStage} from '../world/snow';
import {ICE} from '../world/ice';
import type {Mood} from '../audio/music';
import {IceService} from './IceService';
import {isFire} from '../survival/stations';
import {GpuTimerQuery} from '../diagnostics/GpuTimerQuery';
import {attachShadowDepthGuards,releaseShadowDepthTextures} from '../rendering/shadowDepthGuard';
import {estimateSceneMaterialTextureMemory} from '../rendering/sceneTextureMemoryEstimate';
import {beginSpan,endSpan,markFirstPlayingFrame,measureAsync,measureSync,recordLoadingStageYield,recordStartupSnapshot,resetStartupTrace,setSpanMeta,startupTraceReport} from '../benchmark/startupTrace';
import {BenchmarkStage} from './benchmark/BenchmarkStage';
import {BenchmarkRunner,type BenchmarkHost} from './benchmark/BenchmarkRunner';
import {RangedCombat,type RangedCombatHost} from './combat/RangedCombat';
import {TestMode,type TestModeHost} from './testing/TestMode';
import {summarizeFrames} from '../benchmark/metrics';
import {importBenchmarkRecords} from '../benchmark/history';
import {FrameMeter} from '../diagnostics/FrameMeter';
import {graphicsSignature} from '../benchmark/graphicsSignature';
import {BENCHMARK_SEED,CINEMATIC_SCENES} from '../benchmark/protocol';
import {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {planMenuPreview,PREVIEW_ATTEMPT_KEY} from './menuPreview';
import {playMode} from './playMode';
import {MenuScene} from './menu/MenuScene';
import {GAME_VERSION} from '../config/version';
import {saveGame,loadGame,listSaveSlots,latestSaveSlot,deleteSave,exportSave,importSave,settleBackup,backupMissing,resetSave,loadSettings,saveSettings} from '../save/storage';
import {ITEMS,isItemId} from '../items/definitions';
import {itemName} from '../items/localization';
import {GATHERING,gatherTool,LASTING,PICKED_KINDS,POWER_TOOLS} from '../config/gameplay';
import {randomSource} from '../world/noise';
import {DEVELOPMENT_BIKES,DEVELOPMENT_HORSES,DEVELOPMENT_LANDINGS,developmentShore,DEVELOPMENT_ISLAND,DEVELOPMENT_NEW_YARD,DEVELOPMENT_MATERIAL_SURFACES,DEVELOPMENT_ZONES,developmentWalkLines,developmentZone} from '../world/developmentIsland';
import {PLAYER,WORLD,BUILD} from '../config/balance';
import {aimOf,hasAttachment} from '../combat/attachments';
import {ICONS_V7,ICONS_V16,ICONS_V21} from '../items/iconSet';
import {fallDamageForSpeed} from '../player/fallDamage';
import {damageTypeForCause,type DamagePacket,type DamageResult} from '../combat/damage';
import {MELEE_WEAPONS,resolveMeleeHit} from '../combat/melee';
import {FIREARMS,isFirearm,loadedRounds,type FirearmId} from '../combat/firearms';
import {itemCondition,maxDurability} from '../combat/durability';
import {sceneInventory,scenePositions} from './testing/sceneInventory';
import {rockTest} from '../world/rockTest';
import {Tactics,type Signal} from '../combat/ai/tactics';
import {WildlifeSystem,leaveSolid,wildlifeBody,wildlifeShape,wildlifeFat,wildlifeFeathers,wildlifeYield,scavengerRaidDamage,wildlifeDefinition,type WildlifeActor,type WildlifeRaidTarget,type WildlifeSpecies} from '../combat/wildlife';
import {alertScavengersToNoise} from '../combat/noise';
import {GardenService} from './GardenService';
import {OutpostService} from './OutpostService';
import {ShipService} from './ShipService';
import {planBerth} from '../world/shipLane';
import {siteAnchor} from '../world/landmarkSites';
import {TradePanel} from '../ui/tradePanel';
import {NotebookPanel} from '../ui/notebookPanel';
import {FieldService} from './FieldService';
import {SpeechLine} from '../ui/speechLine';
import {containerPresent} from '../survival/containers';
import {cargoCode} from '../survival/cargoMarks';
import {CATCH} from '../survival/fishing';
import {dropMission,finishMission,MISSION_SHOPS,missionOf,missionOffer,missionReady,missionWait,noteMission,takeMission,type MissionEvent,type MissionShop,type MissionWorld} from '../survival/missions';
import {WildfireService} from './WildfireService';
import {radioNews,ROSE,roseTo} from '../survival/fieldwork';
import {SPECIES} from '../combat/fauna/species';
import {trade,type Offer,type Purse} from '../survival/outpostTrade';
import {copyInventory,insertItem} from '../inventory/inventory';
import {GardenRenderer} from '../survival/GardenRenderer';
import {gardenOf,isPlanter} from '../survival/garden';
import {CARRIED_BACK,coldLeft,ladderAt,signText,SIGN_LENGTH,SLEEP,sleepHours} from '../survival/comfort';
import {coldExposureAt,toxicExposureAt} from '../survival/hazards';
import {isElectric,poweredIds,powerNetworks,wiredTo} from '../survival/power';
import {packPlants,pieceCorners,type MapLight} from '../ui/v19/mapLive';
import {SeaWorld} from './SeaWorld';
import {newWorldRevision} from '../core/types';
import {VIPER} from '../combat/fauna/behaviour';
import {BIRD_KINDS,type BirdKind} from '../world/birdLife';
import {dressDevelopmentYards,placeView} from '../rendering/developmentYards';
import {sampleInfo,sampleTag} from '../rendering/materialSamples';
import {LandmarkModels} from '../rendering/landmarkModels';
import {SiteFittings} from './SiteFittings';
import {loadGroundCover,loadLandforms,loadScenery} from './world/natureLoading';
import type {BuildCandidate,DevelopmentTerrainPreviewPair,GameState,HUDData,ItemId,PieceType,ResourceNode,Screen,Settings,Structure,StructureGrade,Vec3} from '../core/types';
const DEVELOPMENT_TERRAIN_PREVIEW_PAIRS:Record<DevelopmentTerrainPreviewPair,readonly [ApprovedDevelopmentMaterial,ApprovedDevelopmentMaterial]>={
  'forest-coast':['forest-floor','coast-sand-01'],
  'grass-mud':['grass-001','mud-forest'],
  'snow-rock':['snow-02','rock-path'],
  'ground-025-ground-061':['ground-025','ground-061'],
  'ice-002-snow':['ice-002','snow-02'],
  'ground-056-coast':['ground-056','coast-sand-01'],
  'soil-dirt-coast':['soil-dirt','coast-sand-01'],
  'gravel-snowfield':['gravel-ground-01','snow-field-aerial'],
  'dirt-aerial-grass':['dirt-aerial-03','sparse-grass'],
  'ground-085-snow-03':['ground-085','snow-03'],
  'withered-grass-coast':['withered-grass','coast-sand-01'],
  'grass-path-rock':['grass-path-2','rock-path'],
  'aerial-grass-rock-mud':['aerial-grass-rock','mud-forest'],
  'forrest-ground-coast':['forrest-ground-01','coast-sand-01'],
  'snow-03-beach':['snow-03','aerial-beach-01'],
  'snowfield-grass':['snow-field-aerial','sparse-grass'],
  'sand-01-forest':['sand-01','forest-floor'],
  'beach-grass-path':['aerial-beach-01','grass-path-2'],
};
function createSandRockPreviewLod(source:THREE.Object3D):THREE.LOD{
  const lod=new THREE.LOD();lod.name='Development preview · sand_rocks_small_01 distance LOD';
  for(const [index,distance] of [0,12,30,56].entries()){
    const level=source.getObjectByName(`LOD${index}`);if(!level)throw new Error(`sand_rocks_small_01 is missing LOD${index}`);
    source.remove(level);lod.addLevel(level,distance,index===0?0:.08);
  }
  return lod;
}
/** Biomes a tester can jump to, matched against the terrain's own names. */
// Rock faces are too steep to stand on, so a mountain jump ends on the nearest ledge below one.
/** Stations that work only with nothing above them. */
/** End of the rod in the space of the camera. */
const ROD_TIP=new THREE.Vector3(.34,.62,-1.9);
/** Vessels that take water by the drink and keep it as their condition. */
const holdsTank=(item:ItemId|undefined|null)=>item==='waterJug'||item==='wateringCan';
const OPEN_SKY:ReadonlySet<string>=new Set(['rainCollector','solarPanel','windGenerator','zipPost']);
const PLAY_MODE=playMode(location.search,{dev:import.meta.env.DEV,qa:import.meta.env.VITE_TIDELAND_QA==='1'});
/** Metres of hot air above what burns. */
const HEAT_WIDE:Readonly<Record<string,number>>={furnace:.5,largeFurnace:.8,electricFurnace:.55};
/** Stations that shine on the night map when they have power, and those that burn. */
/** Places that an errand may send the player to. */
const VISITS:Readonly<Record<number,readonly [string,string]>>={[WRECK]:['Shipwreck','Vrak lodi'],[LIGHTHOUSE]:['Lighthouse','Maják'],[PETROL_STATION]:['Petrol station','Čerpací stanice'],[SUBSTATION]:['Substation','Rozvodna']};
const MAP_LAMPS=['lamp','wallLamp','homesteadCore','electricFurnace'] as const,MAP_FIRES:ReadonlySet<string>=new Set(['campfire','barrelFire','campStove','cookingBench','furnace','largeFurnace','electricFurnace']);
const NO_PARTS:readonly ItemId[]=[];
export class GameApp {
  readonly scene=new THREE.Scene();readonly camera=new THREE.PerspectiveCamera(60,1,.075,1700);private readonly projection=new FirstPersonProjection(this.camera);readonly renderer:THREE.WebGLRenderer;
  private readonly reducedMotionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly terrainHeightAt=(x:number,z:number)=>this.environment.heightAt(x,z);
  private readonly rainSurfaceAt=(x:number,z:number,point:THREE.Vector3,normal:THREE.Vector3)=>this.physics.rainSurfaceAt(x,z,this.camera.position.y+24,64,point,normal);
  readonly ui:UI;readonly input:Input;readonly audio:AudioMixer;readonly worldAudio:WorldAudio;private audioForward=new THREE.Vector3();private audioListener=new THREE.Vector3();private audioTorch=new THREE.Vector3();readonly held=new HeldItem();readonly impactFx:ImpactFX;readonly gatheringFeedback:GatheringFeedback;readonly postFX:WorldPostFX;readonly torchLight=new THREE.PointLight(0xffd0a0,0,14,2);readonly interactions=new InteractionSystem();
  environment!:Environment;physics!:PhysicsWorld;player!:PlayerController;simulation!:GameSimulation;structures!:StructureRenderer;worldItems!:WorldItems;debug:DebugView;
  private settings:Settings=loadSettings();private screen:Screen='menu';private activeWorld=false;private activeSaveSlot:number|null=null;private building=false;private buildPiece:PieceType='foundation';private buildRotation=0;private candidate:BuildCandidate|null=null;
  private ray=seesRepeated(new THREE.Raycaster());private screenCenter=new THREE.Vector2();private groundMesh!:THREE.Mesh;private targetPoint=new THREE.Vector3();private direction=new THREE.Vector3();private wildlifeSightOrigin=new THREE.Vector3();private wildlifeSightDirection=new THREE.Vector3();private readonly wildlifeSightBlockers:THREE.Object3D[]=[];private readonly wildlifeSightHits:THREE.Intersection[]=[];private readonly interactionOccluders:THREE.Object3D[]=[];private readonly buildCollisionCandidates:CollisionBox[]=[];
  private pendingBlow:{id:string;remaining:number}|null=null;
  private pendingHit:{node:ResourceNode;remaining:number;strike:GatherStrike}|null=null;

  /** Items that fly, fall or roll. */
  private itemPhysics:WorldItemPhysics|null=null;private throwStarted:number|null=null;
  get throwCharge():number{return this.throwStarted===null?0:throwStrength((performance.now()-this.throwStarted)/1000)??0;}
  private beginThrow():boolean{if(this.building||this.stationPlacement||this.cooldown>0||this.pendingHit||!isThrowable(this.activeItem())||this.outpost?.shelters(this.simulation.state.player.position))return false;this.throwStarted=performance.now();return true;}
  private cancelThrow():void{this.throwStarted=null;this.held.setThrow(0);}
  /** Letting go of the right button throws one item of the stack in the hand. */
  private releaseThrow():void{
    if(this.throwStarted===null)return;const strength=throwStrength((performance.now()-this.throwStarted)/1000);this.cancelThrow();const item=this.activeItem();
    if(strength===null||this.screen!=='playing'||!isThrowable(item)||!this.itemPhysics)return;
    this.camera.getWorldDirection(this.direction);const eye=this.camera.position,start=new THREE.Vector3().copy(eye).addScaledVector(this.direction,.5);
    // Close to a wall the item starts in front of it, never behind.
    this.ray.set(eye,this.direction);this.ray.far=.75;const wall=this.ray.intersectObjects([this.groundMesh,...this.structures.objects.values(),...this.environment.nodeObjects.values()],true)[0];if(wall)start.copy(eye).addScaledVector(this.direction,Math.max(.08,wall.distance-.22));
    const rule=THROWABLE[item]!,drop=this.simulation.throwItem(this.simulation.state.activeSlot,{x:start.x,y:start.y-.12-rule.half[1],z:start.z});if(!drop){this.audio.play('error');return;}
    this.worldItems.sync(this.simulation.state.drops);this.itemPhysics.throw(drop,throwVelocity(this.direction,strength,rule));this.syncWorldItems();
    this.held.throwRelease();this.audio.emit({cueId:'foley.throw',volume:.6+strength*.6});this.cooldown=.42;this.syncHeld();
  }
  private itemLanded(landing:ItemLanding):void{
    const loud=Math.min(1.2,landing.speed/9),p=landing.position,wet=this.environment.heightAt(p.x,p.z)<0&&p.y<.35;
    this.audio.emit({cueId:wet?'foley.splash':`foley.drop.${landing.material}`,position:p,volume:.25+loud});
    if(landing.speed>4)this.impactFx.burst(p,wet?'dust':landing.material==='wood'?'wood':landing.material==='soft'?'dust':'stone',.7);
  }
  private updateItems(dt:number):void{
    if(!this.itemPhysics)return;if(this.throwStarted!==null&&(this.screen!=='playing'||!isThrowable(this.activeItem())))this.cancelThrow();this.held.setThrow(this.throwCharge);
    this.itemPhysics.update(dt,({drop,from,to,speed})=>{
      const damage=THROWABLE[drop.stack.itemId]?.damage;if(!damage)return false;
      for(const actor of this.wildlife.actors){if(actor.state==='dead')continue;const body=wildlifeBody(actor.species,.62,wildlifeDefinition(actor.species).radius*.9),hit=segmentWildlifeHit(from,to,actor.position,body.height,body.radius);if(!hit.hit)continue;
        const result=actor.takeDamage({amount:Math.round(damage*Math.min(1,speed/16)),type:'melee',sourceId:'player-thrown'});this.simulation.state.nodeChanges[actor.id]=result.healthAfter;this.impactFx.burst(hit.point,'fiber',.8);this.audio.combat('flesh',.7,hit.point);if(result.killed)this.defeatWildlife(actor);return true;}
      return false;
    });
  }
  private coastShowcase?:CoastShowcase;
  private techReturnCursorFree=false;private capturePaused=false;private testingSessionDirty=false;private diagnosticsUnlockPending=false;private terminalUnlockPending=false;private terminalRelock=false;private terminalToggledAt=-Infinity;private readonly screenTransitionUnlock=new IntentionalPointerUnlock();private worldStartFailed=false;private developmentIslandActive=false;private developmentTextureCache?:MaterialVariantCache;private developmentTextureSet?:DevelopmentTextureSet;private developmentTextureLoadToken=0;private developmentMaterialRequests=0;private developmentWorldPreviewToken=0;private developmentWorldTerrainPair:DevelopmentTerrainPreviewPair='forest-coast';private developmentWorldPreviewSets?:DevelopmentTextureSet[];private developmentWorldPreviewFoamSets?:[DevelopmentWaterFoamSet,DevelopmentWaterFoamSet];private developmentWorldPreviewMaterials?:Map<ApprovedDevelopmentMaterial,THREE.MeshStandardMaterial>;private developmentWorldPreviewTargets?:{rockMeshes:number;trunkInstances:number;terrainMeshes:number;structures:number;equipment:number};private developmentMaterialPaletteSets?:DevelopmentTextureSet[];private developmentMaterialPaletteMaterials?:Map<ApprovedDevelopmentMaterial,THREE.MeshStandardMaterial>;private developmentMaterialPaletteToken=0;private developmentMaterialPaletteReturn?:{cameraPosition:THREE.Vector3;cameraQuaternion:THREE.Quaternion};private developmentStaticPropsReturn?:{position:Vec3;yaw:number;pitch:number};private developmentWaterFoamSets?:[DevelopmentWaterFoamSet,DevelopmentWaterFoamSet];private developmentWaterFoamToken=0;private developmentDetailOverlaySet?:DevelopmentSurfaceDetailOverlaySet;private developmentDetailOverlayToken=0;private developmentCandidateMaterial?:THREE.MeshStandardMaterial;private developmentTreeSmallImpostorToken=0;private developmentDiversityLoadToken=0;
  private readonly performanceMonitor=new FrameMeter();
  private gpuTimer:GpuTimerQuery|null=null;
  private readonly menuScene=new MenuScene();
  private fish:FishSchools|null=null;
  private birds:AmbientBirds|null=null;private critters:Critters|null=null;
  private worldSurvival!:WorldSurvival;private weather!:Weather;private islandMap!:IslandMap;private wildlife!:WildlifeSystem;private uiContainer:HTMLElement;private readonly assetCycleIndices=new Map<string,number>();
  private hammerMenu:HammerMenu;
  private worldArtPreview:import('../rendering/envArt/environmentArtShowcase').EnvironmentArtShowcase|undefined;
  private stationRenderer!:StationRenderer;private stationUI:StationUI;private techTreeUI:TechTreeUI;private terminal:DevTerminal;private openStation:string|null=null;private stationIds=new Set<string>();private stationPlacement:{kind:StationKind;position:THREE.Vector3;valid:boolean;rotation?:number}|null=null;private homesteadAlarmKeys=new Set<string>();private poweredHomesteadCores=new Set<string>();private poweredHomesteadStations:Station[]=[];private homesteadAlarmCores=new Set<string>();private scavengerRaidTargets=new Map<string,WildlifeRaidTarget|null>();private lastHomesteadPowerRefresh=-1;
  private waterFx:WaterFx|null=null;private airWarned=false;private readonly wake=new WakeUp();private wakeStill=0;
  private lastSafeGrounded:Vec3|null=null;private toxicExposureSeconds=0;private insideToxicZone=false;private coldExposureSeconds=0;private insideColdZone=false;private currentToxicExposure=0;private currentColdExposure=0;private currentWetness=0;

  private last=0;private frameCount=0;private startupOriginMs=performance.now();private lastStageMs=this.startupOriginMs;private lastYieldMs=0;private startupStages:{progress:number;status:string;elapsedMs:number;deltaMs:number}[]=[];private precompileTimedOut=false;private precompileDurationMs=0;private accumulator=0;private uiTimer=0;private elapsed=0;private autoSave=0;private cooldown=0;private get fps(){return this.performanceMonitor.recent().fps;}private timeMultiplier=1;private loading=false;private leftDown=false;private gameplayMouseActions=0;private loopStarted=false;private readonly frameLoop:FrameLoop;private knownStructures=new Map<string,string>();private rainBarrels:THREE.Group[]=[];private barrelRepeats:RepeatedProps|null=null;private flyMode=false;private godMode=false;private menuBackdropKey='';private menuCameraPosition=new THREE.Vector3();private menuCameraTarget=new THREE.Vector3();
  private readonly benchmark=new BenchmarkRunner(this.benchmarkHost());
  /** Everything that is seen and heard of a shot, the player's and theirs. */
  private shotFx:ShotFx|null=null;
  private readonly ballistics=(()=>{const app=this;return new Ballistics({get physics(){return app.physics??null;},get fx(){return app.shotFx;},get impactFx(){return app.impactFx;},get audio(){return app.audio;},get camera(){return app.camera;},get glass(){return app.fittings;},muzzle:()=>app.held.muzzleOnScreen(),
    gradeOf:id=>{const s=app.simulation.state.structures.find(entry=>entry.id===id);return s?structureGrade(s):null;},nodeKind:id=>app.environment.nodes.find(n=>n.id===id)?.kind??null,feet:()=>app.simulation.state.player.position,speed:()=>app.player.speed,hurt:(amount,type,sourceId)=>app.hurtBy(amount,type,sourceId)});})();
  private readonly ranged=new RangedCombat(this.rangedHost());
  /** Damage by somebody: it is felt, heard, and the screen shows which side it came from. */
  private hurtBy(amount:number,type:DamagePacket['type'],sourceId:string):void{
    const source=this.wildlife.actors.find(a=>a.id===sourceId),result=this.applyPlayerDamage({amount,type,sourceId});if(source&&result.ok)this.ui.hitFrom(source.position,Math.min(1,.45+amount/30));if(!result.ok||result.killed)return;
    if(source?.species==='snake'&&result.applied>0){if(!this.simulation.state.player.venom)this.ui.notify(this.settings.language==='cs'?'Zmije tě uštkla · jed pomalu ubírá zdraví, zastaví ho tablety na detoxikaci':'A viper bit you · its venom drains health until detox pills stop it');this.simulation.state.player.venom=VIPER.VENOM_SECONDS;}
    this.audio.emit({cueId:'combat.hurt'});this.projection.triggerImpact(Math.min(1,.35+amount/28));
  }
  /** What the tactics of people let the player see and hear. */
  private readonly signal=(actor:WildlifeActor,what:Signal):void=>{
    const at={x:actor.position.x,y:actor.position.y+1.2,z:actor.position.z};
    if(what==='aim')this.audio.emit({cueId:'combat.aim',position:at});else if(what==='heal'){this.audio.emit({cueId:'combat.bandage',position:at});this.impactFx.burst(at,'fiber',.7);}
    else if(what==='flank')this.audio.emit({cueId:'wildlife.scavenger.whistle',position:at,volume:.7});else if(what==='interrupted')this.impactFx.burst(at,'fiber',1);
    else if(what==='healed'){this.impactFx.burst(at,'fiber',.7);/* the wound that a save remembers closes as well */if(this.simulation.state.nodeChanges[actor.id]!==undefined)this.simulation.state.nodeChanges[actor.id]=actor.health;}
  };
  private heartIn=0;private shotPace=1;
  private updateShots(dt:number,playing:boolean):void{
    this.shotFx?.update(dt*this.shotPace,this.environment.atmosphere.daylightAmount);if(!playing)return;this.ballistics.update(dt);const p=this.simulation.state.player.position,health=this.simulation.state.player.stats.health;this.ui.turnHits(p,this.player.yaw,dt);
    /* a quiet heart below the line at which the screen edge darkens */if(health>0&&health<28){if((this.heartIn-=dt)<=0){this.heartIn=.95+health*.018;this.audio.emit({cueId:'combat.heart',volume:.55+.45*(1-health/28)});}}else this.heartIn=.4;
  }
  private readonly testMode=new TestMode(this.testModeHost());
  constructor(private canvas:HTMLCanvasElement,uiRoot:HTMLElement){
    resetStartupTrace();
    this.uiContainer=uiRoot;
    this.canvas.tabIndex=0;
    const sWebgl=beginSpan('boot.webglAndPostFX','boot');
    installSnow();installClouds();thriftyMatrices(this.scene);leaveOutTheSmall(this.scene);this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});/* Asking each new shader for its messages makes the picture wait; the checks still do. */this.renderer.debug.checkShaderErrors=import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1'&&!new URLSearchParams(location.search).has('quiet-shaders');this.initGpuTimer();this.developmentTextureCache=new MaterialVariantCache(this.renderer);this.frameLoop=new FrameLoop({setAnimationLoop:callback=>this.renderer.setAnimationLoop(callback),now:()=>performance.now(),createChannel:()=>new MessageChannel(),busy:()=>this.gpuBusy(),idle:()=>this.loading||this.screen!=='playing'&&!this.benchmark.running,throughput:()=>this.benchmark.running,retry:callback=>{setTimeout(callback,0);}},timestamp=>this.frame(timestamp),timestamp=>{this.last=timestamp;this.accumulator=0;this.performanceMonitor.breakSequence();});this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.postFX=new WorldPostFX(this.renderer,this.scene,this.camera);
    endSpan(sWebgl);
    const sAudio=beginSpan('boot.audioAndFx','boot');
    this.input=new Input(canvas,()=>this.screen==='playing');this.audio=new AudioMixer(this.settings);this.worldAudio=new WorldAudio(this.audio);this.impactFx=new ImpactFX(this.scene,(x,z,top)=>this.physics?.floorBelow({x,y:top+.25,z},6)??this.terrainHeightAt(x,z));this.gatheringFeedback=new GatheringFeedback(this.scene);this.scene.add(this.torchLight);this.debug=new DebugView(this.scene);
    endSpan(sAudio);
    const sUi=beginSpan('boot.ui','boot');
    this.ui=new UI(uiRoot,{
      respawn:()=>this.respawn(),
      newGame:(seed,slot)=>{const target=slot??this.firstFreeSaveSlot();void this.start(seed??this.previewNewGameSeed??this.randomWorldSeed(),undefined,target);},continueGame:slot=>{const target=slot??latestSaveSlot();if(target!==null&&!this.testingSessionDirty&&this.activeWorld&&this.activeSaveSlot===target&&!this.loading&&this.screen==='menu'&&this.simulation.state.player.stats.health>0){this.resumeActiveWorld(target);return;}const saved=target!==null?loadGame(target):null;if(saved&&target!==null)void this.start(saved.seed,saved,target);else this.ui.notify('No valid save was found. Start a new island.');},testWorld:()=>{void this.start(this.environment?.seed??WORLD.SEED,undefined,null,true);},startDevelopmentIsland:()=>{void this.launchDevelopmentIsland();},developmentZone:id=>this.teleportDevelopmentZone(id),developmentTool:(tool,value,sound)=>this.developmentTool(tool,value,sound),resetDevelopmentIsland:()=>{if(this.developmentIslandActive)void this.launchDevelopmentIsland();},exitDevelopmentIsland:()=>{if(this.developmentIslandActive)location.reload();},developmentTime:time=>{if(this.developmentIslandActive)this.simulation.state.timeOfDay=time==='day'?10:0;},developmentPreset:()=>this.cycleDevelopmentPreset(),developmentLighting:profile=>this.setDevelopmentLighting(profile),developmentShadow:profile=>this.setDevelopmentShadow(profile),developmentAO:profile=>this.setDevelopmentPostProfile('ao',profile),developmentColor:profile=>this.setDevelopmentPostProfile('color',profile),developmentToneMapping:profile=>this.setDevelopmentToneMapping(profile),developmentAtmosphere:profile=>this.setDevelopmentAtmosphereProfile('atmosphere',profile),developmentWater:profile=>this.setDevelopmentAtmosphereProfile('water',profile),developmentDetailOverlay:mode=>this.setDevelopmentDetailOverlay(mode),developmentGeometry:mode=>this.setDevelopmentGeometry(mode),developmentVegetation:(mode,asset='fern_02')=>{this.environment.setDevelopmentFernMode('original');this.environment.setDevelopmentShrub01Mode('original');this.environment.setDevelopmentShrubMode('original');this.environment.setDevelopmentCelandineMode('original');this.environment.setDevelopmentSearsiaMode('original');this.environment.setDevelopmentGrassMediumMode('original');this.environment.setDevelopmentTreeSmallImpostorEnabled(false);this.environment.setDevelopmentTreeSmallMode('original');this.environment.setDevelopmentIslandTreeMode('original');this.environment.setDevelopmentFirTreeMode('original');if(asset==='tree_small_02_impostor'&&mode==='candidate')this.environment.setDevelopmentTreeSmallImpostorEnabled(true);const state=asset==='shrub_01'?this.environment.setDevelopmentShrub01Mode(mode):asset==='shrub_02'?this.environment.setDevelopmentShrubMode(mode):asset==='celandine_01'?this.environment.setDevelopmentCelandineMode(mode):asset==='searsia_lucida'?this.environment.setDevelopmentSearsiaMode(mode):asset==='grass_medium_01'?this.environment.setDevelopmentGrassMediumMode(mode):asset==='island_tree_01'?this.environment.setDevelopmentIslandTreeMode(mode):asset==='fir_tree_01'?this.environment.setDevelopmentFirTreeMode(mode):asset==='tree_small_02'||asset==='tree_small_02_impostor'?this.environment.setDevelopmentTreeSmallMode(mode):this.environment.setDevelopmentFernMode(mode);return state.instances?`${mode==='candidate'?asset:'Original'} · LOD${state.lod} · ${state.triangles.toLocaleString()} triangles · ${state.instances} instances`:`${asset} unavailable`; },developmentMaterial:(mode,material,quality,encoding)=>this.setDevelopmentMaterial(mode,material,quality,encoding),developmentMaterialPalette:mode=>this.setDevelopmentMaterialPalette(mode==='show'),developmentWorldMaterialPreview:mode=>this.setDevelopmentWorldMaterialPreview(mode==='show'),developmentWorldTerrainPair:pair=>this.setDevelopmentWorldTerrainPair(pair),developmentStaticProps:show=>this.setDevelopmentStaticProps(show),developmentDiversity:mode=>this.setDevelopmentDiversity(mode),startBenchmark:(mode,captureScreenshots,chosen)=>{void this.benchmark.start(mode,captureScreenshots,chosen);},cancelBenchmark:()=>this.benchmark.cancel('Cancelled by user'),importBenchmark:records=>importBenchmarkRecords(JSON.stringify(records)),resume:()=>this.setScreen('playing',false),save:()=>this.save(),mainMenu:()=>{if(this.activeWorld&&this.activeSaveSlot!==null)this.save(false,false);else if(this.temporaryWorldPreviewIsActive()){this.releaseDevelopmentWorldMaterialPreview();this.environment?.atmosphere.setTemporaryWorldPreviewAllowed(false);}this.setScreen('menu');},resetSave:()=>{if(this.loading)return;resetSave();this.activeSaveSlot=null;this.refreshSaveSlots();this.ui.notify('All saved worlds removed');},deleteSave:slot=>this.deleteSaveSlot(slot),exportSave:(slot,older)=>this.exportSaveSlot(slot,older),importSave:file=>void this.importSaveFile(file),settings:s=>this.applySettings(s,!this.testingSessionDirty),setScreen:s=>this.setScreen(s),
      openStation:id=>{const s=this.station(id);if(!s||!stationChoices([s],this.simulation.state.player.position)[0]?.atHand)return;this.audio.play('ui');this.openStation=s.id;this.setScreen('station');this.showStation(s);},
      pinGoal:id=>{const p=ensureProgression(this.simulation.state);if(id)p.goal=id;else delete p.goal;this.audio.play('ui');},moveItem:(from,to,split)=>{this.simulation.moveItem(from,to,split);this.audio.emit({cueId:'foley.item.move'});this.syncHeld();},quickMove:slot=>{if(!this.simulation.quickMove(slot))return;this.audio.emit({cueId:'foley.item.move'});this.syncHeld();},movePack:(from,to,split)=>{if(!this.simulation.movePack(from,to,split)){this.ui.notify('Transfer blocked: slot type, capacity or reserved crafting space');return;}this.audio.emit({cueId:'foley.item.move'});this.syncHeld();},sendPack:(from,half)=>{if(!this.simulation.sendPack(from,half)){this.ui.notify(this.settings.language==='cs'?'Není kam to dát':'There is no place for it');return;}this.audio.emit({cueId:'foley.item.move'});this.syncHeld();},sortPack:()=>{this.simulation.sortPack();this.audio.emit({cueId:'foley.item.move'});this.syncHeld();},cancelCraft:index=>{if(!this.simulation.cancelCraft(index))return;this.audio.emit({cueId:'foley.item.move'});this.syncWorldItems();this.syncHeld();},dropItem:slot=>{const p=this.dropPosition();this.simulation.dropItem(slot,p);this.syncWorldItems();this.syncHeld();},consume:slot=>{this.consumeSlot(slot);},equip:slot=>{if(this.simulation.equip(slot)){this.audio.emit({cueId:'foley.equip'});this.save(false,false);this.ui.refreshInventory();}else{this.simulation.selectSlot(slot);this.syncHeld();}},takeOff:slot=>{if(!this.simulation.takeOff(slot))return;this.audio.emit({cueId:'foley.equip'});this.save(false,false);this.ui.refreshInventory();},fitPart:slot=>{if(!this.simulation.fitPart(slot))return;this.audio.emit({cueId:'foley.equip'});this.syncHeld();this.save(false,false);this.ui.refreshInventory();},stripParts:slot=>{if(!this.simulation.stripParts(slot))return;this.audio.emit({cueId:'foley.equip'});this.syncHeld();this.save(false,false);this.ui.refreshInventory();},fillTank:()=>this.tankFilled(this.simulation.fillTank('bench')),repairTool:slot=>{if(this.simulation.state.inventory[slot]?.itemId==='divingTank'){this.tankFilled(this.simulation.repairTool(slot));return;}const result=this.simulation.repairTool(slot);if(result.ok){this.audio.emit({cueId:'foley.repair'});const at=this.simulation.state.player.position,bench=ensureProgression(this.simulation.state).stations.find(s=>s.kind==='repairBench'&&Math.hypot(at.x-s.position.x,at.y-s.position.y,at.z-s.position.z)<=WORKBENCH_CRAFT_RANGE);if(bench)this.stationRenderer.grind(bench.id);this.save(false,false);}else this.ui.notify(result.reason==='workbench'?'Repair requires a workbench':result.reason==='resources'?'Not enough repair materials':result.reason==='full'?'Tool is already in good condition':'This item cannot be repaired');this.ui.refreshInventory();},craft:id=>{if(this.simulation.canCraft(id))this.audio.emit({cueId:'foley.craft'});this.simulation.craft(id);},canCraft:id=>this.simulation?.canCraft(id)??false,selectSlot:slot=>{this.simulation.selectSlot(slot);this.syncHeld();},selectPiece:piece=>{this.buildPiece=piece;this.building=true;},dev:(a,v)=>this.dev(a,v),devGive:(item,count)=>this.devGive(item,count),devTeleport:id=>this.devTeleport(id)
    });
    this.interfaceReady=this.installUiCandidate().catch(error=>{uiRoot.classList.add('base-interface');console.warn('v0.19 interface unavailable; keeping the base interface.',error);});
    this.stationUI=new StationUI(uiRoot,{move:(id,a,b,split)=>{const station=this.station(id);if(!station)return;const moved=transfer(this.simulation.state.inventory,station,a,b,split,p=>this.simulation.fitsQueue(p));if(!moved){this.ui.notify('Transfer blocked: slot type, capacity or reserved crafting space');return;}this.audio.emit({cueId:'foley.item.move'});this.consumeDisposable(station);},garden:(id,order)=>{const s=this.station(id);if(s)this.garden.order(s,order);},send:(id,from,half)=>{const s=this.station(id);if(!s)return;if(!sendAcross(this.simulation.state.inventory,s,from,half,p=>this.simulation.fitsQueue(p))){this.ui.notify(this.settings.language==='cs'?'Není kam to dát':'There is no place for it');return;}this.audio.emit({cueId:'foley.item.move'});this.syncHeld();this.consumeDisposable(s);},quickStack:id=>{const s=this.station(id);if(!s)return;const pack=this.simulation.state.inventory,moved=quickStack(pack,s.inventory,this.simulation.state.activeSlot,(slot,stack)=>accepts(s,slot,stack));if(moved){this.audio.emit({cueId:'foley.bag'});this.syncHeld();}else this.ui.notify('Nothing here matches what you carry');},sort:id=>{const s=this.station(id);if(!s||!SORTED.has(s.kind))return;s.inventory=sortStacks(s.inventory);this.audio.emit({cueId:'foley.item.move'});},takeAll:id=>{const s=this.station(id);if(!s)return;const hadLoot=s.inventory.some(Boolean),moved=takeAll(this.simulation.state.inventory,s,p=>this.simulation.fitsQueue(p));if(moved>0)this.audio.emit({cueId:'foley.bag'});if(hadLoot&&moved>0)this.consumeDisposable(s);},toggle:id=>{const s=this.station(id);if(s)s.active=!s.active;},cook:(id,recipe)=>this.layOutMeal(id,recipe),spawn:id=>{ensureProgression(this.simulation.state).spawnId=id;this.ui.notify('Respawn point set');},sleep:id=>this.sleepIn(id),carry:id=>this.carryStation(id),mend:id=>{const s=this.station(id);if(s?.kind!=='woodBarricade'||s.health===undefined)return;if(!this.simulation.removeItem('wood',BARRICADE.MEND_WOOD)){this.ui.notify('Not enough resources');return;}mendBarricade(s);this.audio.emit({cueId:'foley.repair'});this.syncHeld();this.save(false,false);},outfit:(id,row)=>{const s=this.station(id);if(!s||s.kind!=='gearLocker'||!this.simulation.swapOutfit(s,row))return;this.audio.emit({cueId:'foley.locker'});this.audio.emit({cueId:'foley.equip'});this.syncHeld();this.save(false,false);},sign:(id,text)=>{const s=this.station(id);if(!s||!NAMED.has(s.kind))return;const words=signText(text);if(words)s.text=words;else delete s.text;(document.activeElement as HTMLElement|null)?.blur?.();this.audio.play('ui');this.save(false,false);},close:()=>{this.stationUI.close();this.openStation=null;this.setScreen('playing',false);}});
    this.techTreeUI=new TechTreeUI(uiRoot,{research:id=>{const result=this.simulation.researchTech(id);if(result.ok){this.ui.notify(`Research complete · ${result.node?.displayName} unlocked`);this.save(false,false);}return result;},craftStatus:id=>this.simulation.craftStatus(id),craft:id=>this.simulation.craft(id),close:()=>this.closeTechTree()});
    this.hammerMenu=new HammerMenu(uiRoot,{state:()=>this.simulation.state,structure:id=>this.simulation.state.structures.find(s=>s.id===id),upgrade:id=>this.applyHammerAction(id,'upgrade'),repair:id=>this.applyHammerAction(id,'repair'),rotate:id=>this.applyHammerAction(id,'rotate'),demolish:id=>this.applyHammerAction(id,'demolish'),toggleLock:id=>{const result=this.simulation.toggleDoorLock(id);if(result)this.syncStructures();return result;},notify:message=>this.ui.notify(message),close:()=>{if(this.screen==='station')this.setScreen('playing',false);}});
    this.terminal=new DevTerminal(uiRoot,(open,restore)=>this.onTerminalToggled(open,restore),()=>({testing:!!this.activeWorld&&!this.loading&&!!this.simulation?.testingMode&&this.testingSessionDirty,saveLocked:this.testingSessionDirty}),()=>this.settings.language);this.testMode.registerCommands();
    this.input.onLook=(x,y)=>{if(this.screen==='playing'&&this.player&&!this.wake.active){const slow=1/this.projection.magnification;this.player.look(x*slow,y*slow);this.held.look(x,y);}};this.input.onKey=(code,shift)=>this.onKey(code,shift);
    this.input.onClick=button=>{if(this.screen!=='playing'||this.ui.developerToolsInteractive)return;this.techReturnCursorFree=false;if(this.wake.active){this.wake.press();if(!this.input.locked)void this.input.lock();return;}if(!this.input.locked){void this.input.lock();return;}this.gameplayMouseActions++;if(this.player?.swim.swimming){if(!this.swimHintShown){this.swimHintShown=true;this.ui.notify('Your hands are busy while you swim');}return;}if(button===0&&this.rail?.driving){this.rail.touch();return;}if(button===0&&this.glassAmount>=.6){this.markFar();return;}if(button===0){if(this.throwStarted!==null){this.cancelThrow();return;}this.leftDown=true;if(this.activeItem()==='fishingRod'&&this.fishing&&!this.building){this.fishing.click();return;}this.use();}if(button===2){if(this.activeItem()==='hammer'&&this.openHammerMenu())return;if(this.toggleTorch())return;if(this.activeItem()==='binoculars'){this.projection.look();return;}if(this.activeItem()==='fishingRod'&&!this.building&&this.fishing?.nextBait())return;{const aim=aimOf(this.simulation.state.inventory[this.simulation.state.activeSlot]);if(aim&&!this.building&&!this.stationPlacement){this.projection.look(aim.zoom);return;}}if(this.beginThrow())return;this.building=false;this.candidate=null;this.structures.preview(null);}};
    this.input.onWheel=dir=>{if(this.screen!=='playing'||this.ui.developerToolsInteractive||this.terminal.isOpen)return;if(this.building)this.cyclePiece(dir);else{this.simulation.selectSlot((this.simulation.state.activeSlot+dir+6)%6);this.syncHeld();}};
    this.input.onLockChange=locked=>{if(locked){if(this.techReturnCursorFree){this.screenTransitionUnlock.expectNext();this.input.release();return;}this.terminalUnlockPending=false;/* Closing the map and opening a crate at once: the late lock would leave the crate without a mouse. */if(this.screen!=='playing'){this.screenTransitionUnlock.expect(true);this.input.release();}return;}if(!locked){this.leftDown=false;if(this.terminalUnlockPending){this.terminalUnlockPending=false;if(this.terminalRelock){this.terminalRelock=false;if(this.screen==='playing'&&!this.terminal.isOpen)void this.input.lock();}return;}if(this.terminal.isOpen||performance.now()-this.terminalToggledAt<500)return;if(this.diagnosticsUnlockPending){this.diagnosticsUnlockPending=false;return;}if(shouldPauseAfterPointerUnlock(this.screenTransitionUnlock,locked,this.screen==='playing',this.loading,this.ui.developerToolsInteractive))this.setScreen('pause');}};
    window.addEventListener('mouseup',event=>{if(event.button===2){this.projection.zooming=false;this.releaseThrow();return;}this.leftDown=false;this.ranged.releaseBow();});window.addEventListener('resize',()=>{this.resize();if(this.benchmark.running)this.benchmark.cancel('Window resized during measurement');});window.addEventListener('blur',()=>this.cancelThrow());window.addEventListener('blur',()=>this.benchmark.interrupt('focus'));document.addEventListener('visibilitychange',()=>{if(document.hidden){this.performanceMonitor.breakSequence();this.benchmark.interrupt('hidden');}if(document.hidden&&this.screen==='playing')this.setScreen('pause');});
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.gpuTimer?.handleContextLost();if(this.benchmark.running)this.benchmark.cancel('WebGL context was interrupted');this.setScreen('pause');this.ui.notify('Graphics context interrupted. Restoring…');});canvas.addEventListener('webglcontextrestored',()=>{this.initGpuTimer();this.applySettings(this.settings,false);this.ui.notify('Graphics restored. Resume when ready.');});
    // Unload must respect the same sticky Testing Mode lock as manual saves.
    // During a world transition, the simulation may already belong to another slot.
    window.addEventListener('beforeunload',event=>{
      // Crouching holds Ctrl, so Ctrl+W while walking closes the tab. Ask before leaving live play that way.
      if(this.activeWorld&&this.screen==='playing'&&(this.input.keys.has('ControlLeft')||this.input.keys.has('ControlRight'))){event.preventDefault();event.returnValue='';}
      if(!this.loading&&!this.testingSessionDirty&&this.activeWorld&&this.activeSaveSlot!==null)saveGame(this.simulation.state,this.activeSaveSlot);});
    this.ui.setSettings(this.settings);this.refreshSaveSlots();this.ui.setLoading(true);this.projection.setBaseFov(this.settings.fov);this.resize();
    endSpan(sUi);
  }
  // The parts below read the game through these narrow views, so each lists exactly what it may touch.
  private benchmarkHost():BenchmarkHost{const app=this;return {get simulation(){return app.simulation;},get weather(){return app.weather;},get camera(){return app.camera;},get capturePaused(){return app.capturePaused;},set capturePaused(value){app.capturePaused=value;},get environment(){return app.environment;},get worldSurvival(){return app.worldSurvival;},get stationRenderer(){return app.stationRenderer;},get structures(){return app.structures;},get screen(){return app.screen;},get loading(){return app.loading;},get ui(){return app.ui;},get settings(){return app.settings;},get renderer(){return app.renderer;},get activeWorld(){return app.activeWorld;},prepareWorld:(...args)=>app.prepareBenchmarkWorld(...args),get stage(){return app.benchmarkStage;},resetNature:()=>{app.birds?.reset();app.critters?.reset();app.leaves?.reset();}};}
  /** Drawn beside the player's own things during a benchmark, never part of the world state or a save. */
  private readonly benchmarkStage=(()=>{const app=this;return new BenchmarkStage({get environment(){return app.environment;},get rail(){return app.rail;},get craft(){return app.craft;},get sea(){return app.sea;},get impactFx(){return app.impactFx;},get marks(){return app.gatheringFeedback;},get camera(){return app.camera;},draw:()=>{app.uiCandidate?.refreshPicture();app.syncStations();app.syncStructures();},
    sound:(kind,at)=>{const position={x:at.x,y:at.y+1,z:at.z};if(kind==='fall')app.audio.treeFall(position);else app.audio.gather(kind==='tree'?'hatchet':'pickaxe',kind,false,position);}});})();
  private rangedHost():RangedCombatHost{const app=this;return {aiming:()=>app.aimAmount,get simulation(){return app.simulation;},get ui(){return app.ui;},get audio(){return app.audio;},get cooldown(){return app.cooldown;},set cooldown(value){app.cooldown=value;},get camera(){return app.camera;},get groundMesh(){return app.groundMesh;},get structures(){return app.structures;},get environment(){return app.environment;},get wildlife(){return app.wildlife;},get impactFx(){return app.impactFx;},get settings(){return app.settings;},get held(){return app.held;},get player(){return app.player;},get screen(){return app.screen;},get scene(){return app.scene;},defeatWildlife:(...args)=>app.defeatWildlife(...args),damageStructure:(...args)=>app.damageStructure(...args),syncHeld:(...args)=>app.syncHeld(...args),emitCombatNoise:(...args)=>app.emitCombatNoise(...args),save:(...args)=>app.save(...args),activeItem:(...args)=>app.activeItem(...args),syncWorldItems:(...args)=>app.syncWorldItems(...args),get ballistics(){return app.ballistics;},get landmarks(){return app.worldSurvival.group;},arrowModel:()=>app.worldItems.model('arrowShaft')??app.worldItems.model('arrow')};}
  private testModeHost():TestModeHost{const app=this;return {get settings(){return app.settings;},get simulation(){return app.simulation;},get testingSessionDirty(){return app.testingSessionDirty;},set testingSessionDirty(value){app.testingSessionDirty=value;},get activeWorld(){return app.activeWorld;},get loading(){return app.loading;},get activeSaveSlot(){return app.activeSaveSlot;},get ui(){return app.ui;},get audio(){return app.audio;},get godMode(){return app.godMode;},set godMode(value){app.godMode=value;},get flyMode(){return app.flyMode;},set flyMode(value){app.flyMode=value;},get timeMultiplier(){return app.timeMultiplier;},set timeMultiplier(value){app.timeMultiplier=value;},get terminal(){return app.terminal;},get developmentIslandActive(){return app.developmentIslandActive;},get uiContainer(){return app.uiContainer;},get environment(){return app.environment;},get player(){return app.player;},get worldSurvival(){return app.worldSurvival;},get worldStartFailed(){return app.worldStartFailed;},save:(...args)=>app.save(...args),damagePlayer:(...args)=>app.damagePlayer(...args),syncWorldItems:()=>app.syncWorldItems(),dev:(...args)=>app.dev(...args),start:(...args)=>app.start(...args),respawnCandidate:(...args)=>app.respawnCandidate(...args),landingPoint:(...args)=>app.landingPoint(...args),launchDevelopmentIsland:(...args)=>app.launchDevelopmentIsland(...args),applySettings:(...args)=>app.applySettings(...args),devGive:(...args)=>app.devGive(...args),syncHeld:(...args)=>app.syncHeld(...args),dropPosition:(...args)=>app.dropPosition(...args),placeStation:(...args)=>app.placeStation(...args),setWorldArtPreview:(...args)=>app.setWorldArtPreview(...args)};}
  private initGpuTimer():void{
    this.gpuTimer?.dispose();this.gpuTimer=null;
    const gl=this.renderer.getContext() as WebGL2RenderingContext|null;
    if(gl&&typeof gl.createQuery==='function')this.gpuTimer=new GpuTimerQuery(gl);
  }
  async init(){
    await measureAsync('app.init','init',async()=>{
      // The interface chunk restyles the loading screen; wait for it so the player sees one loading screen, not two.
      await measureAsync('init.interface','init',()=>this.interfaceReady);
      // The menu is there at once over its picture; the island is made behind it and a world opens only when it is ready.
      this.preparing=true;if(this.uiCandidate){this.ui.setPreparing(true);this.setScreen('menu');}this.ui.setLoading(true);
      await this.loadingStage(3,'Bootstrapping renderer','Creating the WebGL pipeline and interface');
      await this.loadingStage(8,'Starting physics engine','Loading Rapier and preparing collision workers');
      // Opening the audio device blocks for 130-400 ms on macOS. Do it behind the loading screen; the
      // context stays suspended until the first gesture, when start() only has to resume it.
      measureSync('init.audioContext','init',()=>{void this.audio.start();});
      if(PLAY_MODE.hands){this.handsAhead=this.loadHands();/* a failure is reported where the hands are awaited */this.handsAhead.catch(()=>{});}
      await measureAsync('init.physics','init',async()=>{this.physicsModule=await import('../physics/PhysicsWorld');await this.physicsModule.initPhysics();});
      await this.loadingStage(13,'Preparing preview island','Generating a ready-to-play world behind the main menu');
      await measureAsync('init.makeWorld','init',()=>this.makePreviewWorld());
      // Load and link the V4 hands behind the loading screen, not in the first second of play.
      await measureAsync('init.viewmodel','init',()=>this.ensureRuntimeV4Viewmodel());
      recordStartupSnapshot('after-makeWorld',{geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,programs:this.renderer.info.programs?.length??0});
      const qaWarmupSkip=import.meta.env.DEV&&new URLSearchParams(location.search).get('qa-benchmark')==='1';
      if(!qaWarmupSkip)await measureAsync('init.warmUpWorld','warmup',()=>this.warmUpWorld());else{this.last=performance.now();this.accumulator=0;}
      recordStartupSnapshot('after-warmUpWorld',{geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,programs:this.renderer.info.programs?.length??0});
      if(!qaWarmupSkip)await measureAsync('init.settle','warmup',()=>this.settle());
      this.activeWorld=false;this.preparing=false;const chosen=this.chosenMeanwhile;this.chosenMeanwhile=null;if(chosen)this.applySettings(chosen);
      this.ui.setLoading(false);if(this.screen!=='settings')this.setScreen('menu');this.installDevAPI();this.loopStarted=true;this.last=performance.now();this.accumulator=0;this.configureFrameLoop();if(qaWarmupSkip)setTimeout(()=>void this.raiseSea(),350);
    });
  }
  /** True until the island behind the menu can be entered. Settings chosen meanwhile are kept and saved at once, the half-made world gets them when it is whole. */
  /** The physics engine is two megabytes of code; it comes beside the menu, not before it. */
  private physicsModule!:typeof import('../physics/PhysicsWorld');
  private preparing=false;private chosenMeanwhile:Settings|null=null;
  /** Everything a start would otherwise wait for: laboratories, boats, trains, crates and their shaders, a little in a frame so the menu stays alive. */
  private async settle():Promise<void>{
    await this.loadingStage(99,'Preparing the sea and vehicles','Laboratories, boats, trains and their shaders');await this.raiseSea();await Promise.all([...this.dressed,...this.arriving]);
    // The empty turns between them are for a running game; here only a driver that is still busy is waited for.
    this.later=this.later.filter(mesh=>mesh);const until=performance.now()+6000;let from=performance.now();const frame=async()=>{await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));from=performance.now();};
    while(performance.now()<until&&(this.later.length||this.unfinished.length||this.renderer.info.programs?.at(-1)!==this.newestProgram)){const waiting=this.later.length+this.unfinished.length;this.compileLater();if(waiting&&this.later.length+this.unfinished.length===waiting||performance.now()-from>12)await frame();}
    this.finishShaders();
  }
  /** Build the island the player will most likely enter, so Continue or the first New Game does not load twice. */
  private async makePreviewWorld(){
    const plan=planMenuPreview({fixed:!PLAY_MODE.playerIsland,previousAttemptFailed:sessionStorage.getItem(PREVIEW_ATTEMPT_KEY)!==null,latestSlot:latestSaveSlot(),load:loadGame,randomSeed:()=>this.randomWorldSeed(),defaultSeed:WORLD.SEED});
    if(plan.kind==='save'){
      // A save that breaks world creation must not lock the player out of the menu: the next load falls back.
      sessionStorage.setItem(PREVIEW_ATTEMPT_KEY,String(plan.slot));
      try{await this.makeWorld(plan.state.seed,plan.state);}catch(error){console.error(error);location.reload();await new Promise<never>(()=>{});}
      this.previewSave={slot:plan.slot,fingerprint:plan.fingerprint};
    }else{await this.makeWorld(plan.seed);if(plan.kind==='new')this.previewNewGameSeed=plan.seed;}
    sessionStorage.removeItem(PREVIEW_ATTEMPT_KEY);
  }
  private configureFrameLoop(){this.frameLoop.configure(this.settings.vsync,this.settings.fpsLimit);}
  private frameFence:WebGLSync|null=null;
  /** With VSync off the browser would queue frames faster than the card draws them; the screen then shows old ones at uneven steps. */
  private fenceFrame():void{const gl=this.renderer.getContext() as WebGL2RenderingContext;if(this.frameFence)gl.deleteSync(this.frameFence);this.frameFence=this.settings.vsync?null:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(this.frameFence)gl.flush();}
  private gpuBusy():boolean{const gl=this.renderer.getContext() as WebGL2RenderingContext;if(!this.frameFence||gl.isContextLost()){this.frameFence=null;return false;}if(gl.getSyncParameter(this.frameFence,gl.SYNC_STATUS)!==gl.SIGNALED)return true;gl.deleteSync(this.frameFence);this.frameFence=null;return false;}
  private async makeWorld(seed:number,saved?:GameState,developmentIsland=false){
    measureSync('world.disposePrevious','world',()=>{
    this.keepShaders();
    this.menuBackdropKey='';this.menuScene.worldChanged();
    this.homesteadAlarmKeys.clear();this.poweredHomesteadCores.clear();this.poweredHomesteadStations=[];this.homesteadAlarmCores.clear();this.scavengerRaidTargets.clear();this.lastHomesteadPowerRefresh=-1;
    this.ranged.reset();this.cancelThrow();this.itemPhysics?.dispose();this.itemPhysics=null;
    this.coastShowcase?.release(this.environment,this.worldSurvival);
    this.defence=null;this.barrelRepeats?.dispose();this.barrelRepeats=null;this.rail?.dispose();this.rail=null;this.craft?.dispose();this.craft=null;this.bike?.dispose();this.bike=null;this.balloon?.dispose();this.balloon=null;this.horse?.dispose();this.horse=null;this.railCargo?.root.remove();this.railCargo=null;this.trade?.close();this.trade?.root.remove();this.trade=null;this.notebook?.root.remove();this.notebook=null;this.field?.dispose();this.field=null;this.wildfire?.dispose();this.wildfire=null;this.outpost?.dispose();this.outpost=null;this.containers?.dispose();this.containers=null;this.pendingBlow=null;this.fish?.dispose();this.fish=null;this.sea?.dispose();this.sea=null;this.fishing?.dispose();this.fishing=null;this.zip?.dispose();this.zip=null;this.air?.dispose();this.air=null;this.metro?.dispose();this.metro=null;this.lights?.dispose();this.lights=null;this.playerShadow?.dispose();this.playerShadow=null;this.figure?.dispose();this.figure=null;this.stopLamps?.dispose();this.stopLamps=null;this.undergroundView?.dispose();this.undergroundView=null;this.drop?.dispose();this.drop=null;this.ship?.dispose();this.ship=null;this.harbor?.dispose();this.harbor=null;this.fittings?.dispose();this.fittings=null;this.power?.dispose();this.power=null;this.ice=null;this.fresh?.dispose();this.fresh=null;this.interactions.remove('fresh-water');this.dropSeaWater();this.birds?.dispose();this.birds=null;this.critters?.dispose();this.critters=null;this.leaves?.dispose();this.leaves=null;this.waterFx?.dispose();this.waterFx=null;this.stopWake();this.collectorPlaces=[];for(const note of this.notes.splice(0)){note.removeFromParent();note.geometry.dispose();(note.material as THREE.Material).dispose();}disposeWorldSession({renderer:this.renderer,wildlife:this.wildlife,worldSurvival:this.worldSurvival,weather:this.weather,islandMap:this.islandMap,stationRenderer:this.stationRenderer,stationIds:this.stationIds,stationUI:this.stationUI,closeStationState:()=>{this.openStation=null;this.techTreeUI.close();},interactions:this.interactions,gatheringFeedback:this.gatheringFeedback,knownStructures:this.knownStructures,rainBarrels:this.rainBarrels,groundMesh:this.groundMesh,structures:this.structures,worldItems:this.worldItems,physics:this.physics,environment:this.environment});
    });
    await this.loadingStage(17,'Shaping terrain heightfield','Generating beaches, valleys, slopes and the player spawn');
    this.environment=await measureAsync('world.envConstruct','world',async()=>{const made=new Environment(this.scene,seed,saved ? saved.worldGeneration ?? 1 : 5,true,saved ? saved.worldRevision ?? 1 : developmentIsland ? 6 : newWorldRevision(location.search,import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1'),developmentIsland,terrainTilesFor(location.search,import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1'),true);await runBreathing(made.steps);return made;});
    if(saved)this.environment.rigEdition=saved.progression?.rigEdition??1;
    await measureAsync('world.populateAsync','world',()=>this.environment.populateAsync((progress,status,detail)=>this.loadingStage(progress,status,detail)));
    await this.loadingStage(66,'Applying landscape materials','Preparing biome-aware PBR ground on the existing terrain');
    try{await measureAsync('world.landscapeGround','world',()=>this.environment.applyLandscapeGround(this.renderer.capabilities.getMaxAnisotropy(),this.fineGround(this.settings)));}catch(error){console.warn('[landscape] PBR terrain load failed, keeping the original terrain material',error);}try{await measureAsync('world.landscapeHorizon','world',()=>this.environment.applyLandscapeHorizon());}catch(error){console.warn('[landscape] horizon load failed, keeping the original distant horizon',error);}
    await this.loadingStage(67,'Setting stone and fallen trees','Placing crags, ledges, sea stacks and boulders with their colliders');await loadLandforms(this.environment,this.surfaceLibrary());if(this.environment.transport){await this.environment.loadTransport(this.surfaceLibrary());this.environment.transportWorks?.setLanguage(this.settings.language);}
    measureSync('world.simulation','world',()=>{const landing=!saved&&!developmentIsland?chooseLanding(seed,{spawn:this.environment.spawn,halfSize:this.environment.terrain.halfSize,heightAt:(x,z)=>this.environment.wet(x,z,2)?-1:this.environment.heightAt(x,z),slopeAt:(x,z)=>this.environment.terrain.slopeAt(x,z),biomeAt:(x,z)=>this.environment.biomeAt(x,z),nodes:this.environment.nodes,colliders:this.environment.colliders,landmarks:this.environment.layout?.pois??[]}):undefined;this.simulation=new GameSimulation(seed,landing??this.environment.spawn,saved);if(!saved)this.simulation.state.worldRevision=this.environment.worldRevision;if(landing)ensureProgression(this.simulation.state).landing=landing;if(landing&&seed!==WORLD.SEED)this.simulation.state.player.yaw=shoreView(this.environment,landing);this.simulation.testingMode=this.testingSessionDirty;this.simulation.onNotify=msg=>this.ui.notify(msg);this.simulation.onAccess=change=>this.sea?.changed(change);this.simulation.onUpkeep=day=>{if(Object.keys(day.short).length)this.ui.notify('Upkeep: the chests of your base are short of material, so buildings wear down');};});
    this.critters=new Critters(this.scene,seed,critterWorld(this.environment,()=>this.physics));this.critters.setQuality(this.settings.quality);
    if(this.environment.terrain.fresh)this.addFreshWater(this.environment.terrain.fresh);
    const lakes=this.environment.terrain.fresh??null;this.fish=this.environment.worldRevision<6&&!lakes?null:measureSync('world.fish','world',()=>new FishSchools(this.scene,seed,(x,z)=>this.environment.heightAt(x,z),lakes,this.environment.worldRevision>=6,this.environment.terrain.deep,this.environment.fishSpace));if(this.environment.terrain.deep){this.sea=new SeaWorld({scene:this.scene,environment:this.environment,physics:()=>this.physics??null});if(this.loopStarted||saved&&saved.player.position.y<0)await this.sea.prepare(this.surfaceLibrary(),this.settings.language==='cs');}
    this.birds=this.environment.worldRevision<6?null:new AmbientBirds(this.scene,seed,this.environment.terrain.halfSize,{heightAt:(x,z)=>this.environment.heightAt(x,z),biomeAt:(x,z)=>this.environment.biomeAt(x,z),perches:(x,z,reach)=>this.environment.perchesNear(x,z,reach),standing:id=>this.environment.treeStands(id)});
    await this.loadingStage(68,'Restoring resource state','Applying depleted nodes and saved world mutations');this.environment.syncNodes(this.simulation.state.nodeChanges);this.grownOnce=false;
    await this.loadingStage(72,'Preparing environment assets','Preparing original trees, rocks, landmarks and physical world bounds');
    await this.loadingStage(80,'Placing landmarks','Populating survival points of interest and weather systems');measureSync('world.worldSurvival','world',()=>{this.worldSurvival=new WorldSurvival(this.environment,this.scene,seed);this.worldSurvival.populate(this.simulation.state);});const testBiomes=[['forest','Forest'],['marsh','Marsh'],['alpine','Alpine'],['coast','Coast']].flatMap(([id,name])=>this.environment.nodes.some(node=>node.kind==='tree'&&this.environment.biomeAt(node.position.x,node.position.z).toLowerCase().includes(id))?[{id:`biome:${id}`,name:`${name} sample`}]:[]),testAssets=[...(this.environment.nodes.some(node=>node.kind==='tree')?[{id:'asset:tree',name:'World asset · tree'}]:[]),...(this.environment.outcropInstances.length?[{id:'asset:rock',name:'World asset · rock outcrop'}]:[]),...(this.worldSurvival.pois.some(poi=>poi.kind===5)?[{id:'asset:shipwreck',name:'World asset · shipwreck'}]:[])];this.ui.setTestingOptions([...this.worldSurvival.pois,...testBiomes,...testAssets]);if(this.environment.terrain.generation===5&&this.environment.worldRevision>=6){const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const loadAsset=async(name:string)=>loader.loadAsync(new URL(`assets/world/${name}.glb`,document.baseURI).toString());if(!this.environment.sites.length)try{const[hull,fragment,driftwood,crate,secondaryHull,drum]=await measureAsync('world.glbWreck','world',()=>Promise.all([loadAsset('shipwreck_hull_a'),loadAsset('wreck_section_a'),loadAsset('driftwood_a'),loadAsset('salvage_crate_a'),loadAsset('shipwreck_hull_b'),loadAsset('coastal_drum_a')]));this.worldSurvival.useGeneratedWreckHull(hull.scene);this.worldSurvival.useGeneratedWreckDetails(fragment.scene,driftwood.scene,crate.scene,secondaryHull.scene,drum.scene);}catch(error){console.warn('Original Blender Breakwater asset could not be loaded; keeping the built-in landmark visuals.',error);}try{const groves=this.environment.worldRevision>=9,v4Ids=['oak','beech','birch','spruce','fir','pine','palm',...(groves?['woods']:[])],v4=await measureAsync('world.glbV4Trees','world',()=>Promise.all(v4Ids.map(async id=>[id,(await loader.loadAsync(new URL(`assets/world-art/models-${id==='woods'?'v5':'v4'}/${id}.glb`,document.baseURI).toString())).scene] as const))),adapters:Record<string,THREE.Group>={...createV4TreeAdapters(Object.fromEntries(v4)),...(groves?createWoodsTreeAdapters(Object.fromEntries(v4)):{})},atlasImage=await new THREE.TextureLoader().loadAsync(new URL('assets/world-art/textures-v4/foliage-atlas/albedo-alpha-1024.webp',document.baseURI).toString());atlasImage.colorSpace=THREE.SRGBColorSpace;atlasImage.flipY=false;atlasImage.anisotropy=4;const foliageAtlas=measureSync('world.foliageAtlasMips','world',()=>createAtlasCoverageTexture(atlasImage,4,.42));const barks=await this.surfaceLibrary().barks().catch(error=>{console.warn('V4 bark unavailable; trunks keep the plain bark.',error);return undefined;});try{const integrated=this.environment.useGeneratedTreeModels(adapters,{collision:'v4',foliageAtlas,...(barks?{barks}:{})});if(integrated===0)throw new Error('V4 tree adapter did not replace any existing tree instances');this.environment.useUndergrowthModels(v4.map(([,root])=>root));console.info(`V4 biome-mapped tree visuals ready · ${integrated} existing tree instances · existing IDs kept, collisions follow the V4 trunks`);}finally{for(const root of Object.values(adapters))root.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of(Array.isArray(object.material)?object.material:[object.material]))material.dispose();});for(const[,root]of v4)disposeObject3DResources(root,this.environment.activeTextureUuids());}}catch(error){console.warn('V4 Blender tree visuals unavailable; keeping the existing instanced tree visuals.',error);try{const ids=['broadleaf_a','broadleaf_b','broadleaf_c','conifer_a','conifer_b','conifer_c','alpine_conifer','marsh_tree','coastal_tree','palm_tree_a'],assets=await measureAsync('world.glbTreesFallback','world',()=>Promise.all(ids.map(async id=>[id,(await loadAsset(id)).scene] as const))),integrated=this.environment.useGeneratedTreeModels(Object.fromEntries(assets));console.info(`Original instanced tree models fallback ready · ${integrated} trees`);}catch(fallbackError){console.warn('Original Blender tree models could not be loaded; keeping built-in tree visuals.',fallbackError);}}try{const ids=["large_boulder_a","large_boulder_b","large_boulder_c","coastal_rock","alpine_rock","cliff_slab_a","cliff_slab_b","small_rock_a","small_rock_b","small_rock_c","medium_rock_a","medium_rock_b","medium_rock_c","broken_stone"],assets=await measureAsync('world.glbRocksLegacy','world',()=>Promise.all(ids.map(async id=>[id,(await loader.loadAsync(new URL(`assets/world/legacy-v0.16/${id}.glb`,document.baseURI).toString())).scene] as const))),integrated=this.environment.useLegacyGeneratedRockModels(Object.fromEntries(assets));console.info(`Legacy v0.16 authored rock library ready · ${integrated} placements · ${ids.length} exact variants`);}catch(error){console.warn('Legacy v0.16 authored rock library could not be loaded; keeping built-in fallback geometry.',error);}try{const families=['boulders','mountain','coastal','ore_stone','ore_metal','ore_sulfur','ore_hqmetal'] as const,loaded=await measureAsync('world.glbV4Natural','world',()=>Promise.all(families.map(async family=>[family,(await loader.loadAsync(new URL(`assets/world-art/${family==='ore_hqmetal'?'models-v5':family.startsWith('ore_')?'models-v22':'models-v4'}/${family}.glb`,document.baseURI).toString())).scene] as const))),source=Object.fromEntries(loaded),models:Record<string,THREE.Object3D>={large_boulder_a:createV4LodAdapter(source.boulders!,'boulder_a','large_boulder_a'),large_boulder_b:createV4LodAdapter(source.boulders!,'boulder_b','large_boulder_b'),large_boulder_c:createV4LodAdapter(source.boulders!,'boulder_c','large_boulder_c'),coastal_rock:createV4LodAdapter(source.boulders!,'boulder_d','coastal_rock'),alpine_rock:createV4LodAdapter(source.boulders!,'boulder_e','alpine_rock'),cliff_slab_a:createV4LodAdapter(source.mountain!,'crag_a','cliff_slab_a'),cliff_slab_b:createV4LodAdapter(source.mountain!,'crag_b','cliff_slab_b')};const resourceModelIds={stone:['v4_ore_stone_a','v4_ore_stone_b','v4_ore_stone_c'],metal:['v4_ore_metal_a','v4_ore_metal_b','v4_ore_metal_c'],sulfur:['v4_ore_sulfur_a','v4_ore_sulfur_b','v4_ore_sulfur_c'],hqmetal:['v4_ore_hqmetal_a','v4_ore_hqmetal_b','v4_ore_hqmetal_c']} as const;for(const kind of ['stone','metal','sulfur','hqmetal'] as const){const family=source[`ore_${kind}`]!;for(const variant of ['a','b','c'] as const){const id=`v4_ore_${kind}_${variant}`,nodeId=`node_${kind}_${variant}`;models[id]=createV4LodAdapter(family,nodeId,id);}}const integrated=this.environment.useGeneratedRockModels(models,{resourceModelIds,orePair:await this.surfaceLibrary().pair('stone')});console.info(`V4 natural forms ready · ${integrated} existing outcrop, cliff and ore visuals · world placements and collision arrays retained`);for(const root of Object.values(models))root.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of(Array.isArray(object.material)?object.material:[object.material]))material.dispose();});for(const[,root]of loaded)disposeObject3DResources(root,this.environment.activeTextureUuids());}catch(error){console.warn('V4 natural-form candidates unavailable; retaining authored fallback rock and ore visuals.',error);}/* The test island shows the production models; the originals stay available in its comparison panel. */this.environment.setDevelopmentGeometryMode('candidate');if(this.environment.developmentIsland){const candidates=[['fern_02','assets/development-island/vegetation/fern-02/fern_02_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentFernModel(asset)],['shrub_01','assets/development-island/vegetation/shrub-01/shrub_01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentShrub01Model(asset)],['shrub_02','assets/development-island/vegetation/shrub-02/shrub_02_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentShrubModel(asset)],['celandine_01','assets/development-island/vegetation/celandine-01/celandine_01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentCelandineModel(asset)],['searsia_lucida','assets/development-island/vegetation/searsia-lucida/searsia_lucida_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentSearsiaModel(asset)],['grass_medium_01','assets/development-island/vegetation/grass-medium-01/grass_medium_01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentGrassMediumModel(asset)],['tree_small_02','assets/development-island/vegetation/tree-small-02/tree_small_02_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentTreeSmallModel(asset)],['island_tree_01','assets/development-island/vegetation/island-tree-01/island_tree_01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentIslandTreeModel(asset)],['fir_tree_01','assets/development-island/vegetation/fir-tree-01/fir_tree_01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentFirTreeModel(asset)]] as const;await Promise.all(candidates.map(async([id,path,install])=>{try{const asset=await loader.loadAsync(new URL(path,document.baseURI).toString());try{await install(asset.scene);if(id==='celandine_01'||id==='shrub_01'||id==='shrub_02'||id==='searsia_lucida'||id==='grass_medium_01')this.environment.useDevelopmentDiversityFlora(id,asset.scene);}finally{disposeObject3DResources(asset.scene,this.environment.activeTextureUuids());}}catch(error){console.warn(`Development Island ${id} candidate unavailable; keeping procedural vegetation.`,error);}}));const diversityLandmarks=['coastal_boulder_a','driftwood_a','alpine_rock','cliff_slab_a'] as const;await Promise.all(diversityLandmarks.map(async id=>{try{const loaded=(await loadAsset(id)).scene;try{this.environment.useDevelopmentDiversityLandmark(id,loaded);}finally{disposeObject3DResources(loaded,this.environment.activeTextureUuids());}}catch(error){console.warn(`Development Island diversity landmark ${id} unavailable.`,error);}}));const props=[['barrel_03','barrel-03'],['wooden_crate_01','wooden-crate-01'],['old_military_crate','old-military-crate'],['plastic_crate_01','plastic-crate-01'],['metal_jerrycan','metal-jerrycan'],['sand_rocks_small_01','sand-rocks-small-01']] as const;await Promise.all(props.map(async([id,slug])=>{try{const file=id==='sand_rocks_small_01'?'sand_rocks_small_01_lods.gltf':`${id}_1k.gltf`,asset=await loader.loadAsync(new URL(`assets/development-island/props/${slug}/${file}`,document.baseURI).toString()),model=id==='sand_rocks_small_01'?createSandRockPreviewLod(asset.scene):asset.scene;this.environment.useDevelopmentStaticPropModel(id,model);}catch(error){console.warn(`Development Island static prop ${id} candidate unavailable.`,error);}}));await this.loadDevelopmentLeafAtlases();await this.loadDevelopmentTreeSmallImpostor();}}measureSync('world.seatRocks','world',()=>{const seated=this.environment.seatRocks();this.environment.restoreOreStages();setSpanMeta('world.seatRocks',{...seated,...this.environment.fitRockColliders()});});this.environment.enableDistanceDetail();await this.loadingStage(82,'Building collision world','Creating proxies from the final rendered trees, rocks and landmarks');measureSync('world.physicsConstruct','world',()=>{this.physics=new this.physicsModule.PhysicsWorld(this.environment.terrainGeometry,this.environment.colliders,this.simulation.state.player.position,true);this.physics.onGone=id=>this.shotFx?.forget(id);{const edge=this.environment.groundEdge;if(edge)this.physics.addRock(new Float32Array(edge.getAttribute('position').array),new Uint32Array(edge.index!.array));if(this.sea?.ready)this.hardenSea();}if(this.environment.transportWorks)this.physics.addProps(this.environment.transportWorks.underSolids);if(this.environment.caveWorks){this.physics.addProps(this.environment.caveWorks.underSolids);for(const rock of this.environment.caveWorks.skins)this.physics.addRock(rock.positions,rock.indices);}this.environment.onOreCollider=(id,bounds)=>this.physics.resizeNodeCollider(id,bounds);for(const node of this.environment.nodes)if((this.simulation.state.nodeChanges[node.id]??node.remaining)<=0)this.physics.removeNodeCollider(node.id);this.player=new PlayerController(this.physics,this.camera,this.input,this.settings,this.simulation.state);{const plan=this.environment.terrain.fresh,fresh=this.fresh;this.ice=plan&&fresh&&this.environment.worldRevision>=6?new IceService({physics:this.physics,plan,size:this.environment.terrain.size,ice:()=>ensureProgression(this.simulation.state).weather.ice,player:()=>this.simulation.state.player.position,swimming:()=>this.player.swim.swimming,depth:()=>this.player.depth,crack:(at,strength,through)=>void this.audio.emit({cueId:through?'ice.break':'ice.crack',position:at,volume:strength}),say:(cs,en)=>this.ui.notify(this.settings.language==='cs'?cs:en),hole:at=>fresh.open(at)}):null;this.ice?.update(0,true);}this.player.halfSize=this.environment.terrain.seaHalf;this.player.seaAt=this.seaAt;this.player.ladderTop=this.ladderTop;this.player.onWater=(kind,strength)=>this.waterMoment(kind,strength);this.player.onStep=speed=>{if(this.player.depth>.12&&this.player.depth<1.4)this.waterRing(.35+speed*.05);const surface=this.footstepSurface();this.audio.footstep(surface,speed);this.markStep(surface,speed);};this.player.onJump=()=>this.audio.body('foley.jump');this.player.onLand=speed=>{this.audio.land(speed,this.footstepSurface());const damage=fallDamageForSpeed(speed);this.player.lastFallDamage=speed;this.player.lastFallDamage=damage;if(damage>0&&!this.flyMode){this.damagePlayer(damage,'fall');this.audio.play('error');if(this.simulation.state.player.stats.health>0)this.ui.notify(`Hard landing · ${damage} health lost`);}};this.physics.setStructure('landmarks',this.worldSurvival.collisionBoxes());});measureSync('world.weatherAndWildlife','world',()=>{this.weather=new Weather(this.scene);this.wildlife=new WildlifeSystem(this.scene,{seed,generation:this.simulation.state.worldGeneration??1,spawn:this.landingPoint(),halfSize:this.environment.terrain.halfSize,heightAt:(x,z)=>this.environment.wet(x,z,1)||this.environment.developmentIsland&&Math.hypot(x+143,z+166)<55?-1:this.environment.heightAt(x,z),biomeAt:(x,z)=>this.environment.biomeAt(x,z),temperatureAt:(x,z)=>this.environment.terrain.climateAt(x,z).temperature,moistureAt:(x,z)=>this.environment.terrain.climateAt(x,z).moisture,slopeAt:(x,z)=>this.environment.terrain.slopeAt(x,z),scavengerSites:this.environment.developmentIsland?[]:this.worldSurvival.pois.filter(p=>p.kind===1||p.kind===2||p.kind===4||p.kind===5).map(p=>p.position),fauna:this.environment.developmentIsland?undefined:this.environment.worldRevision>=7?'all':'varied',homes:this.simulation.state.structures.map(piece=>piece.position),seaSites:[...this.environment.rigs,...this.environment.labs,...this.worldSurvival.pois.filter(p=>p.kind===SUNKEN_BOAT).map(p=>p.position)],solidAt:this.environment.worldRevision>=7&&!this.environment.developmentIsland?rockTest(this.environment.colliders):undefined,nodeChanges:this.simulation.state.nodeChanges,keepDefeated:true,...(this.environment.rigs.length?{posts:this.environment.rigs.flatMap(rigPosts)}:{})});});
    await this.loadAuthoredUnderstory();await loadGroundCover(this.environment,this.surfaceLibrary());await loadScenery(this.environment,this.surfaceLibrary());
    await this.loadAuthoredWildlife();
    const stationModels=await this.loadV4StationModels();await this.applyLandmarkSurfaces();const collector=await this.loadCampProps();measureSync('world.lowSolids','world',()=>{const gone=new Set(this.environment.nodes.filter(node=>(this.simulation.state.nodeChanges[node.id]??node.remaining)<=0).map(node=>node.id));this.physics.addProps(this.environment.lowSolids().filter(box=>!box.nodeId||!gone.has(box.nodeId)));this.physics.settle();if(saved)this.leaveSolid();});this.environment.gatherDevelopment();
    await this.loadingStage(84,'Preparing map and stations','Building navigation, station renderers and interaction data');measureSync('world.mapAndStations','world',()=>{this.islandMap=new IslandMap(this.uiContainer,this.worldSurvival,this.environment,p=>{const progress=ensureProgression(this.simulation.state);if(p)progress.waypoint=p;else delete progress.waypoint;},()=>{this.islandMap.close();this.setScreen('playing',false);});if(this.uiCandidate)this.uiCandidate.attachMap(this.islandMap);
    this.stationRenderer=new StationRenderer(this.scene,stationModels);this.gardenView?.dispose();this.gardenView=new GardenRenderer(this.scene,stationModels);this.simulation.gardenAir=this.garden.airAt;this.syncStations();});
    // The graphics driver can already link the shaders of the island while the processor builds the rest.
    measureSync('world.headStart','world',()=>{const n=this.renderer.info.programs?.length??0;this.compileFor(this.environment.root);this.compileFor(this.worldSurvival.group);setSpanMeta('world.headStart',{before:n,after:this.renderer.info.programs?.length??0});});
    const constructionModels=await this.loadV4ConstructionModels();
    measureSync('world.structuresAndApply','world',()=>{
    this.structures=new StructureRenderer(this.scene,(x,z)=>this.environment.heightAt(x,z),constructionModels);this.worldItems=new WorldItems(this.scene,()=>this.loadItemModels());const lying=this.worldItems;this.held.setModels(item=>lying.model(item));this.itemPhysics=new WorldItemPhysics(this.physics,this.worldItems,this.terrainHeightAt,landing=>this.itemLanded(landing),item=>this.ui.notify(this.settings.language==='cs'?`${itemName(item,'cs')} · moře to vyplavilo na břeh`:`${itemName(item,'en')} · washed back to the shore`));
    this.groundMesh=createTerrainRaycastMesh(this.environment.terrain.geometry);
    this.registerNodes();this.startRailway();this.startUnderground();this.startFishing();this.startField();this.startBalloons();this.startWildfire();this.registerWildlife();this.startDefence();this.createWaterSources(collector);this.createNotes();this.startPlaces();this.startOutpost();this.startShip();this.startHarbor();this.startFittings();if(this.sea?.ready)this.startCraft();this.startBikes();this.startHorses();this.addSeaWater();this.syncStructures();this.syncWorldItems();this.syncHeld(true);this.applySettings(this.settings);this.player.tick(1/60,this.simulation.state,false);this.lastSafeGrounded={...this.simulation.state.player.position};this.accumulator=0;this.autoSave=0;this.building=false;this.candidate=null;attachShadowDepthGuards(this.scene);
    });
    this.createContainers();this.leaves=new FallingLeaves(this.scene);
    this.environment.prepareGroundCover(new THREE.Vector3().copy(this.simulation.state.player.position as THREE.Vector3));
    await this.loadingStage(89,'Finalizing gameplay systems','Syncing structures, held items, saves and the first simulation frame');
  }
  private async loadDevelopmentTreeSmallImpostor():Promise<void>{
    const environment=this.environment;if(!this.developmentIslandActive||!environment?.developmentIsland||environment.isDisposed)return;
    const token=++this.developmentTreeSmallImpostorToken,loader=new THREE.TextureLoader();
    try{
      const results=await Promise.allSettled([
        loader.loadAsync(new URL('assets/development-island/vegetation/tree-small-02/impostor/albedoAlpha.png',document.baseURI).toString()),
        loader.loadAsync(new URL('assets/development-island/vegetation/tree-small-02/impostor/normal.png',document.baseURI).toString()),
      ]);
      if(results.some(result=>result.status==='rejected')){
        for(const result of results)if(result.status==='fulfilled')result.value.dispose();
        console.warn('Development Island tree_small_02 impostor atlas unavailable.');
        return;
      }
      const albedoAlpha=(results[0] as PromiseFulfilledResult<THREE.Texture>).value,normal=(results[1] as PromiseFulfilledResult<THREE.Texture>).value;
      if(token!==this.developmentTreeSmallImpostorToken||environment!==this.environment||environment.isDisposed||!this.developmentIslandActive){
        for(const tex of new Set([albedoAlpha,normal]))tex.dispose();
        return;
      }
      environment.useDevelopmentTreeSmallImpostor(albedoAlpha,normal);
    }catch(error){console.warn('Development Island tree_small_02 impostor atlas unavailable.',error);}
  }
  private createContainers():void{
    const cs=()=>this.settings.language==='cs';
    this.containers=measureSync('world.containers','world',()=>new ContainerField({scene:this.scene,environment:this.environment,physics:this.physics,interactions:this.interactions,state:()=>this.simulation.state,language:()=>this.settings.language,interactKey:()=>keyLabel(this.settings.keybinds.interact),
      give:(item,count)=>this.simulation.addItem(item,count),enrich:loot=>this.simulation.loot(loot),dropsChanged:()=>{this.syncWorldItems();this.syncHeld();},blocked:()=>this.ui.notify(cs()?'Na zemi leží příliš mnoho věcí':'Too many items on the ground'),
      lock:{prompt:id=>this.sea?.vault(id)?.prompt()??null,use:id=>this.sea?.vault(id)?.use()??true},
      canPry:()=>this.simulation.count('pryBar')>0,pry:wear=>{const slot=this.simulation.state.inventory.findIndex(stack=>stack?.itemId==='pryBar');if(slot<0){this.ui.notify(this.settings.language==='cs'?'Bedna je zatlučená · potřebuješ páčidlo':'The crate is nailed shut · you need a pry bar');return false;}if(this.simulation.wearItem(slot,wear))this.ui.notify(this.settings.language==='cs'?'Páčidlo se zlomilo':'The pry bar broke');this.syncHeld();return true;},
      opened:(kind,at,loot,left,id)=>{this.missionStep({crate:id});this.audio.emit({cueId:kind==='foodBag'?'foley.bag':'foley.crate',position:at});this.impactFx.burst(at,kind==='foodBag'?'dust':'wood',.7);this.ui.notify(`+ ${loot.map(stack=>`${stack.count}× ${itemName(stack.itemId,this.settings.language)}`).join(', ')}${left?cs()?' · zbytek leží na zemi':' · the rest is on the ground':''}`);this.save(false,false);}}));
    if(this.environment.developmentIsland)this.environment.materialSamples().forEach((object,i)=>this.interactions.register({id:`material-sample-${i}`,kind:'sample',object,position:()=>object.position,enabled:()=>object.visible,info:()=>sampleInfo(sampleTag(object)!,this.settings.language,this.settings.shaderStyle),interact:()=>{}}));
    /* the models come after the shaders of the world were made */const view=this.containers.view;this.arriving[1]=view.load(roots=>this.applyV4Surfaces(roots,'prop')).then(()=>{if(this.containers?.view===view)this.readyLater([view.root]);});this.leaveSolid();
  }
  private strikeContainer(id:string):void{
    const spot=this.containers?.get(id),tool=this.activeItem();if(!spot)return;const result=this.containers!.strike(id,tool);if(!result)return;const at={x:spot.x,y:spot.y+(spot.kind==='scrapPile'?.4:.6),z:spot.z};
    if(gatherTool(tool))this.simulation.wearItem(this.simulation.state.activeSlot,1);this.syncHeld();this.held.impact();this.projection.triggerImpact(result==='broken'?1.2:.8);this.impactFx.burst(at,'metal',result==='broken'?1.6:.9);
    if(result==='broken'){this.audio.emit({cueId:'foley.barrel.break',position:at});this.save(false,false);}else this.audio.gather(gatherTool(tool),'metal',false,at);
  }
  /** At sea a place inside a rock, a wall or under the bed leads into the laboratory it belongs to, else to the surface above. */
  private leaveSeaBed(p:Vec3):boolean{
    const e=this.environment;if(!e.terrain.deep||!this.sea)return false;const bed=e.heightAt(p.x,p.z);if(bed>-2)return false;
    const level=this.sea.waterAt(p.x,p.y,p.z);if(!this.physics.insideSolid(p)&&p.y>bed-.6)return false;
    const lab=e.labs.find(l=>(level!==null||p.y>l.floor-2&&p.y<l.floor+8)&&Math.hypot(l.x-p.x,l.z-p.z)<30);let at:Vec3|null=lab?labLanding(lab):null;
    if(at)this.sea.waterAt(at.x,at.y,at.z);else for(let r=0;r<=24&&!at;r+=1.5)for(let i=0;i<(r?12:1);i++){const a=i/12*Math.PI*2,q={x:p.x+Math.cos(a)*r,y:-1.3,z:p.z+Math.sin(a)*r};if(e.heightAt(q.x,q.z)<-2.6&&!this.physics.insideSolid(q)){at=q;break;}}
    if(!at)return false;const to={x:at.x,y:at.y,z:at.z};this.player.teleport(to);this.simulation.state.player.position=to;return true;
  }
  /** A save from before a rock was solid may stand inside it: step to the nearest free ground. */
  private leaveSolid():void{
    const p=this.simulation.state.player.position;if(this.leaveSeaBed(p))return;if(!this.physics.insideSolid(p)||this.simulation.state.structures.some(structure=>Math.hypot(structure.position.x-p.x,structure.position.z-p.z)<5))return;
    for(let r=.6;r<=9;r+=.6)for(let i=0;i<12;i++){const a=i/12*Math.PI*2,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r,y=this.environment.heightAt(x,z);if(y<.2||this.environment.terrain.slopeAt(x,z)>.8||this.physics.insideSolid({x,y:y+.05,z}))continue;const at={x,y:y+.05,z};this.player.teleport(at);this.simulation.state.player.position={...at};return;}
  }
  private async setDevelopmentDiversity(mode:'original'|'candidate'):Promise<string>{
    const environment=this.environment;
    if(this.loading||this.worldStartFailed||!this.testingSessionDirty||!environment||environment.isDisposed||(!this.developmentIslandActive&&!this.temporaryWorldPreviewIsActive()))return this.settings.language==='cs'?'Diverznita biomů je dostupná jen na Development Islandu nebo v dočasném testovacím světě.':'Biome diversity preview is available only on Development Island or Temporary Test World.';
    const token=++this.developmentDiversityLoadToken;
    if(mode==='candidate'&&!environment.developmentDiversityStats().available){
      const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
      const floraEntries=[['celandine_01','assets/development-island/vegetation/celandine-01/celandine_01_lods.gltf'],['shrub_01','assets/development-island/vegetation/shrub-01/shrub_01_lods.gltf'],['shrub_02','assets/development-island/vegetation/shrub-02/shrub_02_lods.gltf'],['searsia_lucida','assets/development-island/vegetation/searsia-lucida/searsia_lucida_lods.gltf'],['grass_medium_01','assets/development-island/vegetation/grass-medium-01/grass_medium_01_lods.gltf']] as const;
      const landmarkIds=['coastal_boulder_a','driftwood_a','alpine_rock','cliff_slab_a'] as const;
      const [floraResults,landmarkResults]=await Promise.all([
        Promise.allSettled(floraEntries.map(async([id,p])=>({id,scene:(await loader.loadAsync(new URL(p,document.baseURI).toString())).scene}))),
        Promise.allSettled(landmarkIds.map(async id=>({id,scene:(await loader.loadAsync(new URL(`assets/world/${id}.glb`,document.baseURI).toString())).scene}))),
      ]);
      const disposeLoaded=(retained:ReadonlySet<string>|boolean)=>{for(const res of [...floraResults,...landmarkResults])if(res.status==='fulfilled')disposeObject3DResources(res.value.scene,retained);};
      if(token!==this.developmentDiversityLoadToken||environment!==this.environment||environment.isDisposed||(!this.developmentIslandActive&&!this.temporaryWorldPreviewIsActive())){
        disposeLoaded(environment&&!environment.isDisposed?environment.activeTextureUuids():true);
        return this.settings.language==='cs'?'Načítání rozmanitosti biomů bylo přerušeno.':'Biome diversity load superseded.';
      }
      try{
        for(const res of floraResults)if(res.status==='fulfilled')environment.useDevelopmentDiversityFlora(res.value.id,res.value.scene);
        for(const res of landmarkResults)if(res.status==='fulfilled')environment.useDevelopmentDiversityLandmark(res.value.id,res.value.scene);
      }finally{
        disposeLoaded(environment.activeTextureUuids());
      }
    }
    if(token!==this.developmentDiversityLoadToken||environment!==this.environment||environment.isDisposed)return this.settings.language==='cs'?'Načítání rozmanitosti biomů bylo přerušeno.':'Biome diversity load superseded.';
    const stats=environment.setDevelopmentDiversityMode(mode);
    if(mode==='candidate')this.applyTextureFiltering(this.settings.textureFiltering);
    return mode==='candidate'?(this.settings.language==='cs'?`CP07 rozmanitost biomů aktivní · ${stats.understoryInstances} podrostů · ${stats.landmarkInstances} přírodních prvků · ${stats.drawCalls} draw calls`:`CP07 biome diversity active · ${stats.understoryInstances} understory · ${stats.landmarkInstances} landmarks · ${stats.drawCalls} draw calls`):(this.settings.language==='cs'?'Původní rozmístění biomů aktivní · semena i kolize beze změny':'Original biome layout active · seeds and colliders unchanged');
  }
  private developmentLeafAtlasLoadToken=0;private developmentLeafAtlasQuality:512|1024|null=null;
  private v4Surfaces?:V4SurfaceLibrary;
  private surfaceLibrary():V4SurfaceLibrary{return this.v4Surfaces??=new V4SurfaceLibrary(Math.min(4,this.renderer.capabilities.getMaxAnisotropy()));}
  private applyV4Surfaces(roots:readonly THREE.Object3D[],kind:'prop'|'skin'){return this.surfaceLibrary().apply(roots,kind,this.environment.wetness);}
  private async loadAuthoredUnderstory():Promise<void>{
    if(this.environment.terrain.generation!==5||this.environment.worldRevision<6)return;
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);let model:THREE.Object3D|undefined;
    try{model=(await measureAsync('world.glbV4Understory','world',()=>loader.loadAsync(new URL('assets/world-art/models-v4/understory.glb',document.baseURI).toString()))).scene;const instances=measureSync('world.v4Understory','world',()=>this.environment.useAuthoredUnderstory(model!)+this.environment.useUndergrowthModels([model!]));console.info(`V4 ground cover ready · ${instances} existing plants · placements and resource nodes unchanged`);}
    catch(error){console.warn('V4 ground cover unavailable; keeping the procedural plants.',error);}finally{if(model)disposeObject3DResources(model);}
  }
  private async applyLandmarkSurfaces():Promise<void>{
    if(this.environment.terrain.generation!==5||this.environment.worldRevision<6||!this.v4Surfaces)return;
    if(this.environment.sites.length){
      let models:LandmarkModels;try{models=await measureAsync('world.landmarkModels','world',()=>LandmarkModels.load(this.environment.sites,this.v4Surfaces!,this.environment.wetness,this.settings.modelQuality));}catch(error){console.warn('Landmark models unavailable; drawing their plain shapes.',error);models=LandmarkModels.plain(this.environment.sites);}
      this.worldSurvival.useLandmarkModels(models);
      if(this.environment.developmentIsland)try{const [timber,concrete,steel]=await Promise.all(['wood','concrete','steel'].map(slot=>this.v4Surfaces!.pair(slot)));dressDevelopmentYards(this.environment.root,{timber:timber!,concrete:concrete!,steel:steel!},geometry=>this.environment.own(metricPlanarUv(geometry)));}catch(error){console.warn('Yard surfaces unavailable; the test pieces stay plain.',error);}
      return;
    }
    try{const library=this.v4Surfaces,[wood,metal,rust,paint,canvas]=await Promise.all((['wood','steel','rust','paint','canvas'] as const).map(slot=>library.pair(slot)));const meshes=this.worldSurvival.useAuthoredSurfaces({wood:wood!,metal:metal!,rust:rust!,paint:paint!},canvas!);console.info(`V4 landmark surfaces ready · ${meshes} batches · layout and colliders unchanged`);}
    catch(error){console.warn('V4 landmark surfaces unavailable; keeping the procedural materials.',error);}
  }
  private async loadItemModels():Promise<THREE.Object3D>{
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const load=(file:string)=>loader.loadAsync(new URL(`assets/world-art/${file}`,document.baseURI).toString()),[model,kits,revolver]=(await Promise.all([load('models-v4/items.glb'),load('models-v5/kits.glb'),load('models-v5/revolver.glb').catch(error=>{console.warn('New revolver model unavailable; keeping the simpler one.',error);return null;})])).map(gltf=>gltf?.scene);model!.add(kits!);await addModelsV6(model!,'items_v6');await addModelsV6(model!,'items_v7');await addModelsV6(model!,'items_v11');await addModelsV6(model!,'items_v14');await addModelsV6(model!,'items_v16');await addModelsV6(model!,'items_v21');await addModelsV6(model!,'weapons_v21');await addModelsV6(model!,'gear_v21');await addModelsV6(model!,'items_v22');await addStationKits(model!);
    // The same revolver as in the hand; the simpler one of items.glb is its fallback.
    if(revolver){const older:THREE.Object3D[]=[];model!.traverse(object=>{if(object.name.startsWith('salvageRevolver__'))older.push(object);});for(const object of older){object.removeFromParent();disposeObject3DResources(object);}model!.add(revolver);}
    try{await this.applyV4Surfaces([model!],'prop');return model!;}catch(error){disposeObject3DResources(model!);throw error;}
  }
  /** Swap only wildlife visuals to the authored GLBs. Actor state, IDs and hit/collision volumes remain simulation-owned. */
  private async loadAuthoredWildlife():Promise<void>{
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
    const species=[...new Set(this.wildlife.actors.map(actor=>actor.species))];
    const loaded:Awaited<ReturnType<typeof loader.loadAsync>>[]=[];
    try{
      const entries=await measureAsync('world.glbV4Wildlife','world',()=>Promise.all(species.map(async id=>{
        const gltf=await loader.loadAsync(new URL(`assets/world-art/models-${id==='islandScavenger'?'v21':'v22'}/${id}.glb`,document.baseURI).toString());loaded.push(gltf);
        return[id,{scene:gltf.scene,animations:gltf.animations}] as const;
      })));
      await measureAsync('world.v4WildlifeSurfaces','world',()=>this.applyV4Surfaces(entries.map(([,model])=>model.scene),'skin'));
      const models=Object.fromEntries(entries) as unknown as Record<WildlifeSpecies,{scene:THREE.Object3D;animations:readonly THREE.AnimationClip[]}>;
      const installed=this.wildlife.useAuthoredModels(models);
      console.info(`V4 wildlife visuals ready · ${installed} existing actors · AI, IDs, colliders and save state unchanged`);
    }catch(error){
      for(const gltf of loaded)disposeObject3DResources(gltf.scene);
      console.warn('V4 wildlife assets unavailable; retaining the built-in wildlife visuals.',error);
    }
  }
  private async loadV4ConstructionModels():Promise<Partial<Record<StructureGrade,THREE.Object3D>>>{
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const grades=['wood','stone','metal'] as const,loaded:THREE.Object3D[]=[];
    try{
      const entries=await measureAsync('world.glbV4Buildings','world',()=>Promise.all(grades.map(async grade=>{const gltf=await loader.loadAsync(new URL(`assets/world-art/models-v4/building_${grade}.glb`,document.baseURI).toString());loaded.push(gltf.scene);gltf.scene.add((await loader.loadAsync(new URL(`assets/world-art/models-v8/building_v8_${grade}.glb`,document.baseURI).toString())).scene);return[grade,gltf.scene] as const;})));const armored=armoredModels();loaded.push(armored);
      await measureAsync('world.v4BuildingSurfaces','world',()=>this.applyV4Surfaces(loaded,'prop'));
      console.info('V4 structural model families ready · wood, stone, metal and armour · analytic placement and collision rules retained');
      return {...Object.fromEntries(entries),armored} as Partial<Record<StructureGrade,THREE.Object3D>>;
    }catch(error){for(const root of loaded)disposeObject3DResources(root);console.warn('V4 building models unavailable; retaining the procedural structure renderer.',error);return{};}
  }
  private async loadV4StationModels():Promise<THREE.Object3D|undefined>{
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
    try{const model=await measureAsync('world.glbV4Stations','world',()=>loader.loadAsync(new URL('assets/world-art/models-v4/stations.glb',document.baseURI).toString()));await measureAsync('world.glbV6Stations','world',async()=>{await addModelsV6(model.scene,'stations_v6');await addModelsV6(model.scene,'stations_v7');await addModelsV6(model.scene,'stations_v11');await addModelsV6(model.scene,'stations_v21');await addModelsV6(model.scene,'stations_defence_v21');await addModelsV6(model.scene,'garden_v22');});await measureAsync('world.v4StationSurfaces','world',()=>this.applyV4Surfaces([model.scene],'prop'));console.info('V4 station model family ready · existing station IDs, inventories, interactions and cached collision bounds retained');return model.scene;}
    catch(error){console.warn('V4 station models unavailable; retaining the procedural station renderer.',error);return undefined;}
  }
  private async loadDevelopmentLeafAtlases():Promise<void>{
    const environment=this.environment;if(!this.developmentIslandActive||!environment?.developmentIsland)return;
    const quality=Math.min(1024,this.settings.textureQuality) as 512|1024;if(this.developmentLeafAtlasQuality===quality)return;
    const token=++this.developmentLeafAtlasLoadToken,loader=new THREE.TextureLoader();
    for(const id of ['LeafSet005','LeafSet023','periwinkle_plant'] as const){
      const base=`assets/development-island/vegetation/leaf-atlases/${id.toLowerCase()}`,paths=['albedo','normal','roughness'].map(kind=>new URL(`${base}/${kind}-${quality}.webp`,document.baseURI).toString()),results=await Promise.allSettled(paths.map(path=>loader.loadAsync(path)));
      if(results.some(result=>result.status==='rejected')){for(const result of results)if(result.status==='fulfilled')result.value.dispose();console.warn(`Development Island ${id} atlas preview unavailable at ${quality}px; retaining its previous preview.`);return;}
      const maps=results.map(result=>(result as PromiseFulfilledResult<THREE.Texture>).value) as [THREE.Texture,THREE.Texture,THREE.Texture];
      if(token!==this.developmentLeafAtlasLoadToken||environment!==this.environment||!this.developmentIslandActive){maps.forEach(texture=>texture.dispose());return;}
      if(!environment.useDevelopmentLeafAtlas(id,...maps)){console.warn(`Development Island ${id} atlas preview could not be installed.`);return;}
    }
    if(token===this.developmentLeafAtlasLoadToken&&environment===this.environment){this.developmentLeafAtlasQuality=quality;this.applyTextureFiltering(this.settings.textureFiltering);}
  }
  private async leaveDevelopmentPreviews(){await this.stopWorldArtPreview();this.releaseDevelopmentTextures();this.developmentStaticPropsReturn=undefined;this.postFX.setDevelopmentProfiles('original','original');}
  /** Continue from the menu into the world that is still running; it was saved when the menu opened. */
  private resumeActiveWorld(slot:number){void this.audio.start();if(!this.ui.developerToolsInteractive)void this.input.lock();this.setScreen('playing',false);this.ui.notify(`Welcome back · save slot ${slot}.`);}
  /**
   * A normal world is always built from its own save or seed, so a finished test session cannot leak into it.
   * Settings changed while testing were never stored; the player gets their own back.
   */
  private leaveTestingSession(){
    if(!this.testingSessionDirty)return;
    this.testingSessionDirty=false;this.activeWorld=false;this.activeSaveSlot=null;this.previewSave=null;this.previewNewGameSeed=null;
    this.applySettings(loadSettings());
  }
  private async start(seed:number,saved?:GameState,slot:number|null=1,testing=false,developmentIsland=false){
    if(this.loading||this.preparing)return;if(this.worldStartFailed){this.ui.notify('Reload the page before creating another island');return;}this.loading=true;this.terminal.close(false);const tested=this.testingSessionDirty;if(!testing)this.leaveTestingSession();const normalized=Number.isFinite(seed)?Math.trunc(seed):WORLD.SEED,prepared=!tested&&!developmentIsland&&!this.activeWorld&&this.environment?.seed===normalized&&(saved?this.previewSave!==null&&this.previewSave.slot===slot&&this.previewSave.fingerprint===JSON.stringify(saved):this.previewSave===null);await this.leaveDevelopmentPreviews();this.lastYieldMs=0;this.testingSessionDirty=this.testingSessionDirty||testing;this.developmentIslandActive=developmentIsland;this.ui.setDevelopmentIslandActive(developmentIsland);this.ui.setDevelopmentWorldPreviewActive(testing&&!developmentIsland);this.flyMode=false;this.godMode=false;this.testMode.endlessStamina=false;this.debug.grounding=false;this.debug.shadowCasters=false;this.debug.lod=false;this.timeMultiplier=1;this.ui.setTestingMode(testing);this.ui.setDevModes(false,false,false,false,false,false);if(!prepared)this.ui.setLoading(true);void this.audio.start();if(!testing&&!this.ui.developerToolsInteractive)void this.input.lock();
    try {await measureAsync('app.start','start',async()=>{await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));setSpanMeta('app.start',{prepared,seed:normalized,saved:!!saved,developmentIsland});if(prepared){await this.loadingStage(82,'Using prepared island','The menu preview already contains this seed, so the world can be reused');}else{await measureAsync('start.makeWorld','start',()=>this.makeWorld(normalized,saved,developmentIsland));await measureAsync('start.warmUpWorld','warmup',()=>this.warmUpWorld());}await this.raiseSea();await Promise.all(this.dressed);await measureAsync('start.prepareBag','warmup',()=>this.prepareBag());measureSync('start.finishShaders','start',()=>this.finishShaders());measureSync('start.finalize','start',()=>{this.environment?.atmosphere.setTemporaryWorldPreviewAllowed(testing&&!developmentIsland&&slot===null);if(this.developmentIslandActive&&this.environment.developmentIsland&&this.simulation.state.structures.length===0){this.seedDevelopmentConstruction();this.seedDevelopmentYards();this.syncStructures();}this.simulation.testingMode=testing;this.activeWorld=true;this.activeSaveSlot=slot;this.ui.setTestingMode(testing);this.refreshSaveSlots();if(this.simulation.state.player.stats.health<=0)this.handleDeathLifecycle('legacy-save');else{this.setScreen('playing',false);if(!saved&&!testing&&!this.developmentIslandActive)this.beginWake(false);this.ui.notify(testing?'Test world · all changes are temporary':saved?`Welcome back · save slot ${slot}.`:`Washed ashore · save slot ${slot}.`);}if(!saved&&!testing&&slot!==null){if(!saveGame(this.simulation.state,slot))this.ui.notify(this.settings.language==='cs'?'Nový svět se zatím nepodařilo uložit · předchozí save zůstává zachován':'New world could not be saved yet · the previous save remains intact');this.refreshSaveSlots();}});this.previewSave=null;this.previewNewGameSeed=null;recordStartupSnapshot('after-start',{geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,programs:this.renderer.info.programs?.length??0});});await this.ensureRuntimeV4Viewmodel();}
    catch(error){console.error(error);this.activeWorld=false;this.activeSaveSlot=null;this.worldStartFailed=true;this.ui.notify('The island could not be created. Reload to try again.');this.setScreen('menu');}
    finally{this.loading=false;this.ui.setLoading(false);}
  }
  private async loadingStage(progress:number,status:string,detail?:string){const now=performance.now();this.startupStages.push({progress,status,elapsedMs:Math.round(now-this.startupOriginMs),deltaMs:Math.round(now-this.lastStageMs)});this.lastStageMs=now;this.ui.setLoadingProgress(progress,status,detail);if(this.lastYieldMs===0||now-this.lastYieldMs>=14||progress>=97){const rafStart=performance.now();await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));const after=performance.now();this.lastYieldMs=after;recordLoadingStageYield(after-rafStart);}}
  private async warmUpWorld(){
    await this.loadingStage(91,'Compiling GPU shaders','Preparing terrain, foliage, lighting and first-person materials before gameplay');
    const precompileStart=performance.now();this.precompileTimedOut=false;
    const timeOfDay=this.simulation?.state?.timeOfDay??9.4;
    this.environment.update(0,timeOfDay,this.camera.position,this.camera.fov,this.camera);
    this.postFX.update(timeOfDay,0,0);this.gatheringFeedback.warm(true);this.waterFx??=new WaterFx(this.scene);this.waterFx.warm();(this.marks??=new StepMarks(this.scene)).warm();(this.tracks??=new TrackMarks(this.scene)).warm();(this.shotFx??=new ShotFx(this.scene,at=>this.ballistics.casingRang(at))).warm();this.updateSnow(0,{kind:'clear',blend:0,remaining:0,flakes:1});this.fish?.warm(this.camera.position);if(this.sea?.ready&&this.environment.heightAt(this.camera.position.x,this.camera.position.z)<0)this.sea.warm(this.camera.position);const building=this.structures.warm(this.camera.position.clone()),shadows=shadowWarmup();shadows.root.position.copy(this.camera.position);this.scene.add(shadows.root);
    measureSync('warmup.precompile','warmup',()=>{
      const programsBefore=this.renderer.info.programs?.length??0;
      const timeoutMs=this.environment.worldRevision>=6?2000:8000;
      try{
        this.compileWorld();
      }catch(error){console.warn('Shader precompile stopped early; warm-up renders continue.',error);}
      const programsAfterScene=this.renderer.info.programs?.length??0;
      try{
        this.held.warmupTools(this.renderer);this.held.warmup(this.renderer);
      }catch{ /* Fallback if held scene warmup cannot run cleanly. */ }
      const elapsed=performance.now()-precompileStart;
      this.precompileTimedOut=elapsed>timeoutMs;
      if(this.precompileTimedOut)console.warn(`GPU shader precompile exceeded ${timeoutMs/1000} seconds; continuing with incremental render warm-up.`);
      setSpanMeta('warmup.precompile',{mode:'sync',timedOut:this.precompileTimedOut,programsBefore,programsAfterScene,programsAfterHeld:this.renderer.info.programs?.length??0});
    });
    this.precompileDurationMs=Math.round(performance.now()-precompileStart);
    await this.loadingStage(94,'Uploading visible geometry','Rendering the island from multiple headings so buffers are resident on the GPU');
    const originalPosition=this.camera.position.clone(),original=this.camera.quaternion.clone(),up=new THREE.Vector3(0,1,0);

    await measureAsync('warmup.viewsLoop','warmup',async()=>{
      let renderCpuMs=0,rafWaitMs=0,views=0;/* A very slow renderer gains nothing from more headings: they only keep the player on this screen. */const from=performance.now(),patience=12000;
      for(let i=0;i<8;i++){if(i>1&&performance.now()-from>patience)break;views=i+1;const turn=new THREE.Quaternion().setFromAxisAngle(up,i*Math.PI/4);this.camera.quaternion.copy(original).premultiply(turn);const r0=performance.now();this.postFX.render();renderCpuMs+=performance.now()-r0;this.ui.setLoadingProgress(94+(i+1)*.32,'Uploading visible geometry',`Warm-up view ${i+1} / 8`);if(i%2===1){const w0=performance.now();await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));rafWaitMs+=performance.now()-w0;}}
      if(!this.loopStarted){
        this.updateMenuCamera();
        this.environment.update(0,9.4,this.camera.position,this.camera.fov,this.camera);
        const r0=performance.now();this.postFX.render();renderCpuMs+=performance.now()-r0;
        this.camera.position.copy(originalPosition);this.camera.quaternion.copy(original);
        this.environment.update(0,timeOfDay,this.camera.position,this.camera.fov,this.camera);
      }
      setSpanMeta('warmup.viewsLoop',{views,renderCpuMs:Number(renderCpuMs.toFixed(2)),rafWaitMs:Number(rafWaitMs.toFixed(2)),programsAfter:this.renderer.info.programs?.length??0});
    });
    this.camera.position.copy(originalPosition);this.camera.quaternion.copy(original);
    await this.loadingStage(97,'Stabilizing frame pacing','Waiting for startup shader compilation and asset uploads to leave the live frame budget');
    await measureAsync('warmup.stabilizeLoop','warmup',async()=>{
      let stable=0,previous=performance.now(),iterations=0,renderCpuMs=0,rafWaitMs=0;for(let i=0;i<8&&stable<2;i++){iterations++;const w0=performance.now();await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));const now=performance.now();rafWaitMs+=now-w0;const frame=now-previous;previous=now;stable=frame<34?stable+1:0;if(i>0&&frame>700)break;const r0=performance.now();this.postFX.render();renderCpuMs+=performance.now()-r0;this.ui.setLoadingProgress(97+Math.min(2.4,(i+1)*.3),'Stabilizing frame pacing',`Stable frames ${stable} / 2 · last ${frame.toFixed(1)} ms`);}
      setSpanMeta('warmup.stabilizeLoop',{iterations,stable,renderCpuMs:Number(renderCpuMs.toFixed(2)),rafWaitMs:Number(rafWaitMs.toFixed(2))});
    });
    this.gatheringFeedback.warm(false);this.waterFx.reset();this.marks?.reset();this.tracks?.reset();this.shotFx?.reset();this.ballistics.reset();if(this.fish)this.fish.mesh.visible=false;this.sea?.warmed();shadows.dispose();building.dispose();
    this.ui.setLoadingProgress(100,'Ready','Renderer warm-up complete · entering the island with clean FPS timing');
    this.last=performance.now();this.accumulator=0;
  }
  private uiCandidate:UiV19|null=null;private interfaceReady:Promise<void>=Promise.resolve();
  /** Save the menu island was built from, and the unused random seed it was built with. */
  private previewSave:{slot:number;fingerprint:string}|null=null;private previewNewGameSeed:number|null=null;
  /** v0.19 interface dresses the existing screens; actions and save ownership remain in UI.ts. */
  private async installUiCandidate():Promise<void>{
    const {UiV19}=await import('../ui/v19/UiV19');
    this.uiCandidate=new UiV19(this.ui.candidateHost(),{canvas:this.canvas,heading:()=>this.player?-THREE.MathUtils.radToDeg(this.player.yaw):null,active:()=>this.activeWorld&&!this.loading&&!this.benchmark.running,live:()=>this.benchmark.running||this.benchmark.previewCamera!==null,toolsOpen:()=>this.ui.developerToolsInteractive||this.terminal.isOpen,
      openMap:()=>{if(!this.activeWorld)return;this.islandMap.show();this.setScreen('station');},openInventory:()=>{if(!this.activeWorld)return;this.islandMap?.close();this.setScreen('inventory');}});
    this.ui.candidate=this.uiCandidate;if(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')(window as unknown as {__TIDELAND_UI?:UiV19}).__TIDELAND_UI=this.uiCandidate;if(this.islandMap)this.uiCandidate.attachMap(this.islandMap);
  }
  /** The console lies over the running game: play goes on, only the mouse and the keys belong to it. A game paused before stays paused. */
  private onTerminalToggled(open:boolean,restore:boolean){
    // A quick open and close can report the released mouse twice; neither report is the player leaving the game.
    this.terminalToggledAt=performance.now();this.input.suspended=open;this.ui.setConsoleOpen(open);
    if(open){
      const locked=this.input.locked||document.pointerLockElement===this.canvas;this.terminalUnlockPending=locked;
      this.leftDown=false;this.terminalRelock=false;if(locked)this.input.release();else this.input.keys.clear();
      return;
    }
    // Closed before the browser finished releasing the mouse: take it back once it has.
    if(this.terminalUnlockPending&&this.screen==='playing')this.terminalRelock=true;
    if(!restore)return;
    this.canvas.focus({preventScroll:true});if(this.screen==='playing'&&!this.ui.developerToolsInteractive&&!this.terminalRelock)void this.input.lock();
  }
  private setScreen(screen:Screen,requestPointerLock=true){if(screen==='playing'&&!this.activeWorld)return;if(this.terminal?.isOpen)this.terminal.close(false);const previous=this.screen;if(screen!=='playing')this.screenTransitionUnlock.expect(this.input.locked||document.pointerLockElement===this.canvas);else if(previous!=='playing'&&requestPointerLock)this.screenTransitionUnlock.expectNext();if(previous==='playing'&&(screen==='inventory'||screen==='station'))this.audio.emit({cueId:screen==='inventory'?'foley.bag':'foley.crate'});this.screen=screen;this.ui.setScreen(screen);this.input.keys.clear();this.leftDown=false;if(screen==='playing'||screen==='pause')this.canvas.focus({preventScroll:true});if(screen==='playing'){void this.audio.start();if(this.environment&&this.simulation){this.uiTimer=0;this.updateHudSnapshot(this.simulation.state.timeOfDay);}if(requestPointerLock&&!this.ui.developerToolsInteractive){this.techReturnCursorFree=false;void this.input.lock();}}else{this.input.release();this.structures?.preview(null);}this.refreshSaveSlots();}
  private onKey(code:string,shift=false){
    if(code==='Escape'&&this.benchmark.running){this.benchmark.cancel('Cancelled by user');return;}
    const keys=this.settings.keybinds;
    if(this.screen==='dead')return;
    if(this.wake.active&&this.screen==='playing'&&!this.terminal.isOpen&&code!=='Escape'&&!/^F\d+$|^Backquote$/.test(code)){this.wake.press();return;}
    if((code===keys.map||code==='Escape')&&this.islandMap?.isOpen){this.islandMap.close();this.setScreen('playing',code!=='Escape');return;}
    if(code===keys.map&&this.screen==='playing'){this.islandMap.show();this.setScreen('station');return;}
    if(code==='F1'||code==='F10'||code==='Backquote'){if(!this.loading)this.terminal.toggle();return;}
    if(this.terminal.isOpen){if(code==='Escape')this.terminal.close();return;}
    if(code==='Escape'&&this.techTreeUI?.isOpen){this.closeTechTree();return;}
    if((code==='Escape'||code===keys.interact)&&this.trade?.isOpen){this.closeTrade();return;}
    if((code==='Escape'||code===keys.interact)&&this.notebook?.isOpen){this.closeNotebook();return;}
    if((code==='Escape'||code===keys.interact)&&this.railCargo?.isOpen){this.closeCargo();return;}
    if(code==='Escape'&&this.stationUI.isOpen){this.stationUI.close();this.openStation=null;this.setScreen('playing',false);return;}
    if(code===keys.maintenance&&this.screen==='playing'){if(this.activeItem()==='hammer')this.openHammerMenu();else this.ui.notify('Equip a builder\'s hammer, aim at a structure and use RMB');return;}
    if(code==='Escape'&&this.screen==='settings'){this.ui.backFromSettings();return;}
    if(code==='F3'){if(shift)this.toggleDiagnostics();else this.ui.toggleCompactDiagnostics();return;}
    if(code==='F4'){const opening=this.ui.toggleLookDev();if(opening&&this.input.locked){this.diagnosticsUnlockPending=true;this.input.release();}return;}
    if(code==='Escape'){if(this.screen==='playing'||this.screen==='inventory')this.setScreen('pause');else if(this.screen==='pause')this.setScreen('playing',false);else if(this.screen==='settings')this.setScreen(this.activeWorld?'pause':'menu');return;}
    if(code===keys.inventory){if(this.screen==='playing')this.setScreen('inventory');else if(this.screen==='inventory')this.setScreen('playing');return;}
    if(this.screen!=='playing')return;
    if(code==='KeyR'&&isFirearm(this.activeItem())&&!this.building&&!this.stationPlacement){this.ranged.beginReload();return;}
    if(code==='KeyR'&&!this.building&&!this.stationPlacement&&POWER_TOOLS[this.activeItem()??'rock']?.tank){this.refuelTool();return;}
    if(/^Digit[1-6]$/.test(code)){this.simulation.selectSlot(Number(code.slice(-1))-1);this.building=false;this.syncHeld();}
    if(this.rail?.driving&&code===keys.interact){/* a control he looks at, or else the lever */if(!this.rail.touch())this.rail.toggle(false);return;}if(this.rail?.driving&&(code===keys.left||code===keys.right)){this.rail.steer(code===keys.left?'left':'right');return;}if(code==='KeyH'&&this.rail?.horn()||code==='KeyL'&&(this.rail?.lights()||this.craft?.lights()))return;if(this.horse?.riding&&(code==='KeyH'||code===keys.interact||code===keys.jump||code===keys.build||code===keys.autoRun||code===keys.crouch)){if(code===keys.interact)this.horse.leave();else this.horse.press(code,keys.jump);return;}if(this.balloon?.flying&&(code===keys.interact||code===keys.jump||code===keys.build||code===keys.autoRun||code===keys.crouch)){if(code===keys.interact)this.balloon.leave();return;}if(code==='KeyH'&&this.screen==='playing'&&this.horse?.whistle())return;if(this.bike?.riding&&(code==='KeyH'||code===keys.interact||code===keys.jump||code===keys.build||code===keys.autoRun||code===keys.crouch)){if(code==='KeyH')this.bike.bell();else if(code===keys.interact)this.bike.leave();return;}if(this.craft?.driving&&(code===keys.interact||code===keys.jump||code===keys.build||code===keys.autoRun)){if(code===keys.interact)this.craft.act();return;}
    if(code===keys.jump&&this.zip?.riding){this.zip.letGo();return;}
    if(code===keys.jump&&!this.rail?.driving)this.player.jump();
    if(code===keys.autoRun){const enabled=this.player.toggleAutoRun();this.ui.notify(this.settings.language==='cs'?(enabled?'Automatický běh zapnut':'Automatický běh vypnut'):(enabled?'Auto-run enabled':'Auto-run disabled'));}
    if(this.flyMode&&(code==='KeyK'||code==='KeyN'||code==='KeyJ')){this.dev(code==='KeyK'?'undergroundGround':code==='KeyJ'?'labTrip':'undergroundMarks');return;}
    if(code===keys.inspect)this.held.inspect();
    if(code===keys.interact&&!this.zip?.riding)this.interactions.trigger();
    if(code===keys.build&&!this.player.swim.swimming)this.toggleBuild();
    if(code===keys.rotate&&(this.building||this.stationPlacement))this.buildRotation+=Math.PI/2;
    if(code===keys.cycleBuild&&this.building)this.cyclePiece(shift?-1:1);
    if(code===keys.use&&hasAttachment(this.simulation.state.inventory[this.simulation.state.activeSlot],'weaponFlashlight')){this.gunLight=!this.gunLight;this.audio.emit({cueId:'device.button'});return;}
    if(code===keys.use){const slot=this.simulation.state.activeSlot;this.consumeSlot(slot);}
  }
  private toggleDiagnostics(){
    const opening=!this.ui.diagnosticsVisible;
    this.ui.toggleDiagnostics();
    if(opening&&this.input.locked){this.diagnosticsUnlockPending=true;this.input.release();}
  }
  private toggleBuild(){
    if(this.building){this.building=false;return;}
    if(!this.simulation.count('plan')){this.ui.notify('Craft a building plan in your inventory [TAB]');this.audio.play('error');return;}
    const slot=this.simulation.state.inventory.findIndex(s=>s?.itemId==='plan');if(slot>=6){const free=this.simulation.state.inventory.slice(0,6).findIndex(s=>!s);this.simulation.moveItem(slot,free>=0?free:this.simulation.state.activeSlot);this.simulation.selectSlot(free>=0?free:this.simulation.state.activeSlot);}else this.simulation.selectSlot(slot);
    this.syncHeld();this.building=true;
  }
  private cyclePiece(direction:number){const pieces=PIECE_ORDER;this.buildPiece=pieces[(pieces.indexOf(this.buildPiece)+direction+pieces.length)%pieces.length];}
  private throwHintShown=false;private swimHintShown=false;private heldSound:string|null=null;
  private syncHeld(immediate=false){if(!this.simulation)return;const item=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId??null;if(!immediate&&item&&item!==this.heldSound)this.audio.emit({cueId:'foley.equip'});this.heldSound=item;this.held.set(item,immediate);if(immediate||item!=='torch')this.held.torch.set(!!this.simulation.state.player.torchLit,true);if(item==='torch'&&!immediate&&!this.simulation.state.player.torchLit&&!this.torchHintShown){this.torchHintShown=true;this.ui.notify('Right-click to light the torch');}if(!immediate&&item&&this.itemHints[item]){this.ui.notify(this.itemHints[item]!);delete this.itemHints[item];}if(isThrowable(item)&&!immediate&&!this.throwHintShown){this.throwHintShown=true;this.ui.notify('Hold the right mouse button to throw · let go to release');}if(item==='plan')this.building=true;else this.building=false;}
  private activeItem(){return this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId??null;}
  private torchHintShown=false;
  /** Shown once, when the item is first taken in the hand. */
  private readonly itemHints:Partial<Record<ItemId,string>>={oilLantern:'Right-click to light the lantern',binoculars:'Hold the right mouse button to look through the binoculars · left click marks what you see'};
  /** Lights the held torch or puts it out. The state belongs to the player: it is saved, and a new or respawned player starts unlit. */
  private toggleTorch():boolean{
    const light=this.activeItem();if(light!=='torch'&&light!=='oilLantern'||this.stationPlacement)return false;const player=this.simulation.state.player,lit=!player.torchLit;if(lit)player.torchLit=true;else delete player.torchLit;
    this.torchHintShown=true;this.held.torch.set(lit,light!=='torch');this.audio.emit({cueId:lit?'foley.torch.light':'foley.torch.out'});return true;
  }
  /** The flashlight on a weapon is on; it is not saved. */
  private gunLight=false;
  private updateTorchLight(playing:boolean){
    if(!this.simulation){this.torchLight.intensity=0;return;}
    const active=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId;
    const level=this.benchmarkStage.torch?1:playing&&(active==='torch'||active==='oilLantern')?this.held.torch.level:0,lit=level>.01;
    const lamp=playing&&this.gunLight&&hasAttachment(this.simulation.state.inventory[this.simulation.state.activeSlot],'weaponFlashlight')&&!this.held.stowed;
    if(!lit&&lamp){/* the one light of the hands, thrown forward to where the beam lands */this.camera.getWorldDirection(this.direction);const eye=this.camera.position,reach=Math.min(7,this.physics.wallBetween(eye,{x:eye.x+this.direction.x*8,y:eye.y+this.direction.y*8,z:eye.z+this.direction.z*8}));this.torchLight.position.copy(eye).addScaledVector(this.direction,Math.max(.35,reach*.62));this.torchLight.intensity=26+reach*7;this.torchLight.distance=22;return;}
    if(!lit){const night=1-this.environment.atmosphere.daylightAmount,flame=night>.1?this.balloon?.lamp(this.torchLight.position)??0:0;if(flame){this.torchLight.intensity=260*flame*night;this.torchLight.distance=60;return;}if((night>.15||this.below>0)&&this.bike?.lamp(this.torchLight.position)){this.torchLight.intensity=70*Math.max(night,this.below>0?1:0);this.torchLight.distance=24;return;}/* the hands of a driver are free, so the lamp of the hands lights the track */const deep=!!this.craft?.dived;if(this.below<0&&(night>.15||deep)&&this.craft?.lamp(this.torchLight.position)){this.torchLight.intensity=deep?95:110*night;this.torchLight.distance=deep?24:32;return;}if(this.below<0&&night>.15&&this.rail?.lamp(this.torchLight.position)){this.torchLight.intensity=130*night;this.torchLight.distance=34;return;}this.torchLight.intensity=0;return;}
    this.camera.getWorldDirection(this.direction);
    this.torchLight.position.copy(this.camera.position).addScaledVector(this.direction,.42);this.torchLight.position.y-=.65;
    // The physical light is intentionally broader than the flame mesh: a
    // small warm pool keeps night navigation readable without flattening the
    // moonlit silhouettes at the edge of the player's reach.
    // Behind its glass the lantern burns steadily and reaches a little further.
    if(active==='oilLantern'){this.torchLight.intensity=level*(14.5+Math.sin(this.elapsed*1.9)*.15);this.torchLight.distance=17;return;}
    this.torchLight.intensity=level*(13+Math.sin(this.elapsed*3.7)*.65+Math.sin(this.elapsed*7.1)*.35);this.torchLight.distance=14+Math.sin(this.elapsed*2.3)*.35;
  }
  private registerNodes(){
    for(const node of this.environment.nodes){const object=this.environment.nodeObjects.get(node.id);if(!object)continue;const pickup=PICKED_KINDS.includes(node.kind);
      this.interactions.register({id:node.id,kind:'resource',object,position:()=>node.position,enabled:()=>node.remaining>0,info:()=>pickup?{title:GATHERING[node.kind].label,action:'PICK UP',key:keyLabel(this.settings.keybinds.interact),detail:`${ITEMS[GATHERING[node.kind].itemId].displayName.toUpperCase()} · ${Math.ceil(node.remaining)} REMAINING`,progress:node.remaining/node.capacity}:{title:GATHERING[node.kind].label,action:'',key:'',detail:`${Math.ceil(node.remaining)} / ${Math.ceil(node.capacity)} HP`,progress:node.remaining/node.capacity},interact:()=>{if(pickup)this.gather(node,true,this.resourceStrike(node,object));}});
    }
  }
  private registerWildlife(){for(const actor of this.wildlife.actors){const object=this.wildlife.root(actor.id);if(object)this.registerActor(actor,object);}}
  private registerActor(actor:WildlifeActor,object:THREE.Object3D):void{const definition=wildlifeDefinition(actor.species),healing=()=>this.wildlife.tactics?.mode(actor.id)==='heal'?(this.settings.language==='cs'?' · OŠETŘUJE SE':' · BANDAGING'):'',humanName=actor.archetype==='guard'?'Armored scavenger guard':actor.archetype==='lookout'?'Scavenger lookout':definition.name,role=actor.archetype==='guard'?'FIREARM':actor.archetype==='lookout'?'BOW':'';this.interactions.register({id:actor.id,kind:'wildlife',object,box:wildlifeShape(actor.species),position:()=>actor.position,enabled:()=>actor.state!=='dead',info:()=>({title:humanName,action:isFirearm(this.activeItem())||this.activeItem()==='bow'?'SHOOT':'STRIKE',key:'LMB',detail:`${role?`${role} · `:''}${Math.ceil(actor.health)} / ${actor.maxHealth} HEALTH${healing()}`,progress:actor.health/actor.maxHealth}),interact:()=>this.attackWildlife(actor)});}
  private defence:DefenceService|null=null;
  /** What guards the base, and who comes for it. */
  private startDefence():void{
    const app=this;this.defence=new DefenceService({wildlife:this.wildlife,state:()=>this.simulation.state,czech:()=>this.settings.language==='cs',time:()=>this.simulation.state.elapsed,raids:()=>!this.developmentIslandActive&&this.simulation.state.worldGeneration===5,
      clear:(from,to)=>{const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,l=Math.hypot(dx,dy,dz);if(l<.8)return true;const at=(d:number)=>({x:from.x+dx/l*d,y:from.y+dy/l*d,z:from.z+dz/l*d});return this.physics.wallBetween(at(.5),to)>l-.95;},
      ground:(x,z)=>{const e=this.environment,y=e.heightAt(x,z),wet=this.fresh?.levelAt(x,z)??null;return Number.isFinite(y)&&y>.6&&(wet===null||wet<y+.4)&&Math.abs(e.heightAt(x+1.5,z)-y)<1.6&&Math.abs(e.heightAt(x,z+1.5)-y)<1.6?y+.05:null;},
      register:(actor,object)=>{object.traverse(o=>{o.userData.wildlifeActorId=actor.id;});this.registerActor(actor,object);},unregister:id=>this.interactions.remove(id),
      defeated:actor=>this.defeatWildlife(actor,true),shot:(cueId,position)=>{void this.audio.emit({cueId,position});},sound:(cueId,position,volume)=>{void this.audio.emit({cueId,position,...(volume===undefined?{}:{volume})});},spark:(at,kind,strength)=>this.impactFx.burst(at,kind,strength),
      hurt:amount=>{this.damagePlayer(amount,'stakes');this.audio.play('error');},notify:text=>this.ui.notify(text),alarm:()=>{if(this.poweredHomesteadCores.size)this.audio.play('alarm');},
      stationGone:station=>{const list=ensureProgression(app.simulation.state).stations,at=list.indexOf(station);if(at>=0)list.splice(at,1);if(this.openStation===station.id){this.stationUI.close();this.openStation=null;this.setScreen('playing',false);}this.syncStations();this.ui.notify(this.settings.language==='cs'?'Barikáda je rozbitá':'A barricade gave way');},save:()=>this.save(false,false)});
    this.stationRenderer.turretAims=this.defence.guards.aims;
  }
  /** How far the field glasses, or a weapon, are at the eye. */
  private get glassAmount():number{return this.simulation&&this.activeItem()==='binoculars'?this.projection.zoomAmount:0;}
  private get aimAmount():number{return this.simulation&&isFirearm(this.activeItem())?this.projection.zoomAmount:0;}
  private farWait=0;
  /** The field glasses name what they are aimed at, five times a second. */
  private lookFar(dt:number):void{
    if(this.glassAmount<.6||this.below>=0){this.farWait=0;return;}this.farWait-=dt;if(this.farWait>0)return;this.farWait=.2;
    const cs=this.settings.language==='cs',look=this.camera.getWorldDirection(new THREE.Vector3()),targets:FarTarget[]=[];
    for(const site of this.environment.sites)targets.push({name:poiName(this.settings.language,site.kind),at:{x:site.x,y:this.terrainHeightAt(site.x,site.z),z:site.z},size:9,look:4,mark:true});for(const rig of this.environment.rigs){const large=rig.size==='large';targets.push({name:large?cs?'Velká ropná plošina':'Large oil rig':cs?'Ropná plošina':'Oil rig',at:{x:rig.x,y:0,z:rig.z},size:large?22:15,look:large?18:12,mark:true});}
    for(const actor of this.wildlife.actors)if(actor.state!=='dead'){const name=actor.archetype==='guard'?'Armored scavenger guard':actor.archetype==='lookout'?'Scavenger lookout':wildlifeDefinition(actor.species).name;targets.push({name:targetText(name,cs),at:actor.position,size:1.1,look:.7});}
    for(const at of this.rail?.engines()??[])targets.push({name:cs?'Lokomotiva':'Locomotive',at,size:4,look:2,mark:true});
    const drop=this.drop?.seen();if(drop?.plane)targets.push({name:cs?'Zásobovací letadlo':'Supply plane',at:drop.plane,size:9,look:1});if(drop?.crate)targets.push({name:cs?'Zásoby z letadla':'Dropped supplies',at:drop.crate,size:2.5,look:1,mark:true});
    this.farTargets=targets;this.ui.setFarSight(farSight(targets,this.camera.position,look,this.terrainHeightAt));
  }
  private farTargets:FarTarget[]=[];
  /** Where the middle of the view meets the ground or the sea, up to 1.2 km away. */
  private farGround():{x:number;z:number;metres:number}|null{
    const eye=this.camera.position,look=this.camera.getWorldDirection(new THREE.Vector3()),half=this.environment.terrain.halfSize;let step=2;for(let d=4;d<1200;d+=step){step=Math.max(2,d*.012);const x=eye.x+look.x*d,z=eye.z+look.z*d;if(Math.abs(x)>half||Math.abs(z)>half)return null;if(eye.y+look.y*d<=Math.max(0,this.environment.heightAt(x,z)))return{x,z,metres:Math.round(d)};}return null;
  }
  /** A click through the glasses: what they name becomes the target on the map. */
  private markFar():void{
    this.farWait=0;this.lookFar(0);/* a guard on the deck is named first, but the click means the rig */const seen=farSight(this.farTargets.filter(t=>t.mark),this.camera.position,this.camera.getWorldDirection(new THREE.Vector3()),this.terrainHeightAt),cs=this.settings.language==='cs';if(!seen?.at){const at=this.farGround();if(!at){this.audio.play('error');this.ui.notify('This cannot be marked · aim at the ground or a place');return;}ensureProgression(this.simulation.state).waypoint={x:at.x,z:at.z};this.audio.play('ui');this.ui.notify(cs?`Bod na mapě · ${at.metres} m`:`Point on the map · ${at.metres} m`);return;}
    ensureProgression(this.simulation.state).waypoint={x:seen.at.x,z:seen.at.z};this.audio.play('ui');this.ui.notify(cs?`Cíl na mapě: ${seen.name} · ${seen.metres} m`:`Marked on the map: ${seen.name} · ${seen.metres} m`);
  }
  /** People of the island who were already looked at: whoever was put inside a wall of a landmark stands beside it. */
  private readonly placed=new WeakSet<WildlifeActor>();
  private placePeople(){
    for(const actor of this.wildlife.actors){
      if(actor.species!=='islandScavenger'||actor.floor||actor.raid||actor.state==='dead'||this.placed.has(actor))continue;this.placed.add(actor);
      const ways=(x:number,z:number,y:number)=>{let open=0;for(let k=0;k<12;k++)if(this.physics.legroom({x,y:y+1.25,z},Math.cos(k*Math.PI/6),Math.sin(k*Math.PI/6),6)>=6)open++;return open;},shut=(x:number,z:number,y:number,least:number)=>this.physics.insideSolid({x,y,z})||ways(x,z,y)<least;
      if(shut(actor.home.x,actor.home.z,actor.home.y,2))leaveSolid(actor,this.walkedGround,(x,z,y)=>shut(x,z,y,6));
    }
  }
  private wildlifeHasLineOfSight(actor:WildlifeActor){
    this.wildlifeSightOrigin.set(actor.position.x,actor.position.y+1.25,actor.position.z);
    this.wildlifeSightDirection.subVectors(this.camera.position,this.wildlifeSightOrigin);const distance=this.wildlifeSightDirection.length();if(actor.floor){this.scavengerRaidTargets.set(actor.id,null);return this.physics.wallBetween(this.wildlifeSightOrigin,this.camera.position)>distance-.45;}if(distance<=.2){this.scavengerRaidTargets.set(actor.id,null);return true;}
    const blockers=this.wildlifeSightBlockers;blockers.length=0;blockers.push(this.groundMesh);for(const object of this.structures.objects.values())blockers.push(object);for(const object of this.environment.nodeObjects.values())blockers.push(object);blockers.push(this.worldSurvival.group);
    this.ray.set(this.wildlifeSightOrigin,this.wildlifeSightDirection.multiplyScalar(1/distance));this.ray.near=0;this.ray.far=distance-.2;const hits=this.wildlifeSightHits;hits.length=0;this.ray.intersectObjects(blockers,true,hits);const first=hits[0],id=first?.object.userData.structureId;
    if(typeof id==='string'){const structure=this.simulation.state.structures.find(entry=>entry.id===id);this.scavengerRaidTargets.set(actor.id,structure?.pieceType==='door'&&structure.locked&&!structure.open&&homesteadOwner(ensureProgression(this.simulation.state).stations,structure.position)?{id,position:{...structure.position}}:null);}
    else this.scavengerRaidTargets.set(actor.id,null);
    /* walls of landmarks hide the player as they stop shots; through bars both see */return !first&&!this.physics.shotHit(this.wildlifeSightOrigin,this.camera.position);
  }
  private scavengerRaidTarget(actor:WildlifeActor){return this.scavengerRaidTargets.get(actor.id)??null;}
  private emitCombatNoise(radius:number,memorySeconds:number){return alertScavengersToNoise(this.wildlife.actors,this.simulation.state.player.position,radius,memorySeconds);}
  private updateHomesteadSecurity(time:number){
    const stations=ensureProgression(this.simulation.state).stations;
    if(time-this.lastHomesteadPowerRefresh>=.2){this.poweredHomesteadCores=poweredHomesteadIds(stations);this.poweredHomesteadStations=stations.filter(station=>this.poweredHomesteadCores.has(station.id));this.lastHomesteadPowerRefresh=time;}
    const intrusions=homesteadIntrusions(this.poweredHomesteadStations,this.wildlife.actors),current=new Set<string>(),alarming=new Set<string>();
    for(const intrusion of intrusions){const key=`${intrusion.coreId}:${intrusion.actorId}`;current.add(key);alarming.add(intrusion.coreId);if(!this.homesteadAlarmKeys.has(key)){this.ui.notify('HOMESTEAD ALARM · hostile scavenger inside the claim');this.audio.play('alarm');}}
    this.homesteadAlarmKeys=current;this.homesteadAlarmCores=alarming;
  }
  private attackWildlife(actor:WildlifeActor){
    if(this.cooldown>0||actor.state==='dead')return;
    const item=this.activeItem(),weapon=item&&Object.hasOwn(MELEE_WEAPONS,item)?MELEE_WEAPONS[item as keyof typeof MELEE_WEAPONS]:null;
    this.held.hit();
    if(!weapon){this.cooldown=.28;this.audio.play('error');this.ui.notify('Equip a tool, spear or salvage weapon to defend yourself');return;}
    const stats=this.simulation.state.player.stats;if(stats.stamina<weapon.staminaCost){this.cooldown=.35;this.audio.play('error');this.ui.notify('Too exhausted to swing');return;}
    // Stamina pays for committing to the swing, not only for landing a hit.
    // Tool condition still wears only on contact, so a miss costs effort but not equipment.
    stats.stamina=Math.max(0,stats.stamina-weapon.staminaCost);
    this.camera.getWorldDirection(this.direction);const target={id:actor.id,position:{x:actor.position.x,y:actor.position.y+wildlifeBody(actor.species,.68,0).height,z:actor.position.z},radius:wildlifeDefinition(actor.species).radius};
    const origin={x:this.camera.position.x,y:this.camera.position.y,z:this.camera.position.z};
    const obstructionObjects=[this.groundMesh,...this.structures.objects.values(),...this.environment.nodeObjects.values(),this.worldSurvival.group];
    this.ray.set(this.camera.position,this.direction);this.ray.far=weapon.range;const blocker=this.ray.intersectObjects(obstructionObjects,true)[0];
    const built=actor.floor?this.physics.wallBetween(origin,target.position):Infinity,hit=resolveMeleeHit(weapon,origin,{x:this.direction.x,y:this.direction.y,z:this.direction.z},target,Math.min(blocker?.distance??Infinity,built));
    this.cooldown=weapon.cooldown;if(!hit.hit){this.audio.combat('swing');if(hit.reason==='occluded'&&blocker)this.impactFx.burst({x:blocker!.point.x,y:blocker!.point.y,z:blocker!.point.z},'stone',.24);this.save(false,false);return;}
    const condition=this.simulation.state.inventory[this.simulation.state.activeSlot],maxCondition=condition?maxDurability(condition.itemId):0,conditionScale=condition&&maxCondition>0 ? .55+.45*itemCondition(condition)/maxCondition : 1;
    const broken=this.simulation.wearItem(this.simulation.state.activeSlot,weapon.durabilityCost);const damage=actor.takeDamage({amount:Math.round(weapon.damage*conditionScale),type:'melee',sourceId:'player'});this.simulation.state.nodeChanges[actor.id]=damage.healthAfter;if(broken)this.syncHeld();this.held.impact();this.audio.combat('flesh',weapon.damage/36,{x:actor.position.x,y:actor.position.y+.8,z:actor.position.z});this.impactFx.burst(actor.position,'fiber',.7);
    if(damage.killed)this.defeatWildlife(actor);this.emitCombatNoise(7,2.4);this.save(false,false);
  }
  /** Puts the work train of the save on the rails. */
  private startRailway():void{
    const works=this.environment.transportWorks,line=this.environment.transport?.rail;if(!works?.rail||!line)return;const panel=document.createElement('div');panel.className='train-panel';panel.hidden=true;this.uiContainer.append(panel);
    const rail=this.rail=new RailService({cargo:car=>{const panel=this.cargoPanel();this.setScreen('station');panel.open(car);},scene:this.scene,camera:this.camera,weather:()=>({rain:this.below>=0?0:this.lastWeather.rain,day:this.below>=0?0:this.environment.atmosphere.daylightAmount,frost:this.below>=0?0:Math.min(1,(this.lastWeather.snow??0)*1.4)}),line,works,physics:this.physics,player:this.player,interactions:this.interactions,panel,state:()=>this.simulation.state,language:()=>this.settings.language,interactKey:()=>this.settings.keybinds.interact.replace(/^Key/,''),down:code=>this.input.down(code),keys:()=>this.settings.keybinds,
      fuelInHand:()=>this.simulation.count('fuel')>0,useFuel:()=>{if(!this.simulation.count('fuel'))return false;this.simulation.removeItem('fuel',1);this.syncHeld();return true;},notify:(cs,en)=>this.ui.notify(this.settings.language==='cs'?cs:en),sound:(cueId,position,volume)=>void this.audio.emit({cueId,position,...(volume===undefined?{}:{volume})}),hurt:amount=>{this.damagePlayer(amount,'train');this.audio.play('error');}});
    // They arrive after the warm-up, so their shaders are made ready one by one before a train is first seen.
    this.arriving[0]=rail.dress(this.surfaceLibrary(),{value:0}).then(()=>{if(this.rail===rail)this.readyLater([rail.stock.root,...rail.effects]);});
  }
  private undergroundView:UndergroundView|null=null;private air:UndergroundAir|null=null;private metro:MetroService|null=null;private shownBelow=-1;private readonly lastEye=new THREE.Vector3();
  private ship:ShipService|null=null;
  /** The freighter that calls off the island; its berth is planned from the seed. */
  private startShip():void{
    const e=this.environment,t=e.terrain;if(e.worldRevision<15||e.developmentIsland||!t.sea)return;const rigs=[e.rig,e.largeRig].filter(r=>!!r).map(r=>({x:r.x,z:r.z})),berth=e.harbor?.berth??planBerth({seed:this.simulation.state.seed,half:t.seaHalf,land:t.halfSize,heightAt:(x,z)=>e.heightAt(x,z),rigs,labs:e.labs,busy:e.sites,start:e.spawn});if(!berth){console.warn('No water deep enough for the freighter.');return;}
    this.ship=new ShipService(berth,{night:()=>this.stationRenderer.placeLampsLit,scene:this.scene,surfaces:this.surfaceLibrary(),wetness:e.wetness,quality:()=>this.settings.modelQuality,physics:this.physics,interactions:this.interactions,state:()=>this.simulation.state,cs:()=>this.settings.language==='cs',key:()=>keyLabel(this.settings.keybinds.interact),notify:(cs,en)=>this.ui.notify(this.settings.language==='cs'?cs:en),sound:(cueId,position,volume)=>void this.audio.emit({cueId:cueId as 'rig.chain',position,...(volume===undefined?{}:{volume})}),
      docked:!!e.harbor,calm:()=>{const kind=this.simulation.state.progression?.weather.kind;return kind!=='storm'&&kind!=='fog';},changed:()=>{this.syncStations();this.syncWorldItems();},save:()=>void this.save(false,false),enter:actor=>{const object=this.wildlife.add(actor);object.traverse(o=>{o.userData.wildlifeActorId=actor.id;});this.registerActor(actor,object);},leave:actor=>{this.interactions.remove(actor.id);this.wildlife.remove(actor.id);},
      put:at=>{/* whoever sits in a boat is moved with it */if(this.craft?.driving||this.flyMode)return;this.player.teleport(at,false);this.simulation.state.player.position={...at};},boats:()=>ensureProgression(this.simulation.state).craft?.list??[],shown:root=>this.compileFor(root)});
    this.stationRenderer.placeLamps=[...this.stationRenderer.placeLamps,...ShipService.lamps(berth,()=>!!this.ship?.anchored)];
  }
  private harbor:HarborService|null=null;private fittings:SiteFittings|null=null;
  /** Container doors and window glass of the Harbor and the Outpost. */
  private startFittings():void{
    const e=this.environment;if(!e.sites.some(s=>s.kind===22||s.kind===24))return;
    this.fittings=new SiteFittings(e.sites,{scene:this.scene,surfaces:this.surfaceLibrary(),wetness:e.wetness,physics:this.physics,interactions:this.interactions,cs:()=>this.settings.language==='cs',key:()=>keyLabel(this.settings.keybinds.interact),feet:()=>this.simulation.state.player.position,bodies:()=>this.wildlife.actors.filter(a=>a.state!=='dead').map(a=>a.position),notify:(cs,en)=>this.ui.notify(this.settings.language==='cs'?cs:en),sound:(cueId,position,volume)=>void this.audio.emit({cueId:cueId as 'rig.chain',position,...(volume===undefined?{}:{volume})}),noise:radius=>{this.emitCombatNoise(radius,3);},shown:root=>this.compileFor(root)});
    const harbor=this.harbor;if(harbor)this.fittings.add('container-crane',()=>harbor.craneBox(),()=>harbor.boxDown,1.66,[1.61,.91,.245]);void this.fittings.load();
  }
  /** Guards, fuse box and crane of the Harbor. */
  private startHarbor():void{
    const e=this.environment,site=HarborService.at(e.sites);if(!site)return;
    this.harbor=new HarborService(site,{night:()=>this.stationRenderer.placeLampsLit,scene:this.scene,surfaces:this.surfaceLibrary(),wetness:e.wetness,physics:this.physics,interactions:this.interactions,state:()=>this.simulation.state,cs:()=>this.settings.language==='cs',key:()=>keyLabel(this.settings.keybinds.interact),count:item=>this.simulation.count(item),giveFuse:seconds=>{const {position}=this.simulation.state.player;if(this.simulation.addItem('electricFuse',1,seconds))layDrop(this.simulation.state,{itemId:'electricFuse',count:1,condition:seconds},position);this.syncHeld();},
      notify:(cs,en)=>this.ui.notify(this.settings.language==='cs'?cs:en),sound:(cueId,position,volume)=>void this.audio.emit({cueId:cueId as 'rig.chain',position,...(volume===undefined?{}:{volume})}),changed:()=>{this.syncStations();this.syncWorldItems();this.syncHeld();},save:()=>void this.save(false,false),
      enter:actor=>{const object=this.wildlife.add(actor);object.traverse(o=>{o.userData.wildlifeActorId=actor.id;});this.registerActor(actor,object);},leave:actor=>{this.interactions.remove(actor.id);this.wildlife.remove(actor.id);},shown:root=>this.compileFor(root)});
    this.stationRenderer.placeLamps=[...this.stationRenderer.placeLamps,...HarborService.lamps(site)];void this.harbor.load();
  }
  private drop:AirDropService|null=null;private power:PlacePowerService|null=null;
  /** Supply planes and the powered places, both new with worlds of revision 12. */
  private startPlaces():void{
    const e=this.environment;if(e.worldRevision<12&&!e.developmentIsland)return;const w=this.worldSurvival,state=()=>this.simulation.state,notify=(cs:string,en:string)=>this.ui.notify(this.settings.language==='cs'?cs:en),sound=(cueId:'foley.crate'|'foley.item.move',position:Vec3)=>void this.audio.emit({cueId,position});
    this.drop=new AirDropService({scene:this.scene,surfaces:this.surfaceLibrary(),ground:this.terrainHeightAt,spot:sequence=>w.findDropSpot(state(),sequence),settle:at=>w.settleDrop(state(),at),highest:w.highestGround,get calm(){const kind=state().progression?.weather.kind;return kind!=='storm'&&kind!=='fog';},get lit(){return lighthouseLit(state());},notify,sound,changed:news=>{if(news==='landed'||news==='gone')this.syncStations();this.save(false,false);}});
    const lights=this.lightBoard();this.power=new PlacePowerService({lights,scene:this.scene,sites:e.sites,interactions:this.interactions,state,cs:()=>this.settings.language==='cs',key:()=>keyLabel(this.settings.keybinds.interact),count:item=>this.simulation.count(item),take:(item,n)=>{this.simulation.removeItem(item,n);this.syncHeld();},give:(item,n)=>this.simulation.addItem(item,n),itemName:item=>itemName(item,this.settings.language),notify,sound,save:()=>this.save(false,false)});
    this.sea?.begin({lights,interactions:this.interactions,state,cs:()=>this.settings.language==='cs',key:()=>keyLabel(this.settings.keybinds.interact),count:item=>this.simulation.count(item),take:(item,n)=>{this.simulation.removeItem(item,n);this.syncHeld();},itemName:item=>itemName(item,this.settings.language),notify,sound:(cueId,position,volume)=>void this.audio.emit({cueId,position,...(volume===undefined?{}:{volume})}),save:()=>this.save(false,false),giveFuse:seconds=>{const {position}=this.simulation.state.player;if(this.simulation.addItem('electricFuse',1,seconds))layDrop(this.simulation.state,{itemId:'electricFuse',count:1,condition:seconds},position);this.syncHeld();},changed:()=>this.syncHeld(),enter:actor=>{const object=this.wildlife.add(actor);object.traverse(o=>{o.userData.wildlifeActorId=actor.id;});this.registerActor(actor,object);},leave:actor=>{this.interactions.remove(actor.id);this.wildlife.remove(actor.id);delete this.simulation.state.nodeChanges[actor.id];},wantsAir:()=>tankWantsAir(this.simulation.state),fillTank:()=>this.tankFilled(this.simulation.fillTank('lab'))});
    const power=this.power;this.stationRenderer.placeLamps=[...power.canopies().map((c,i)=>({id:`canopy-${i}`,position:c.at,color:0xfff0d2,power:26,on:()=>c.on()})),...(e.transportWorks?.rail?.lamps??[]).filter(l=>!l.under).map((l,i)=>({id:`stop-lamp-${i}`,position:{x:l.x,y:l.y-.25,z:l.z},color:0xffe2b4,power:18,on:()=>!l.stop||lights.lit(l.stop)})),
      /* the large rig: its steel carries the light of its lamps, these give it to people and things on the decks */...e.largeRig?rigLayout(e.largeRig).lamps.map((l,i)=>({id:`rig-lamp-${i}`,position:rigWorld(e.largeRig!,l.x,l.y-.2,l.z),color:l.fit==='ceiling'||l.fit==='landing'?0xffd9a6:0xe4f1ff,power:5,on:()=>lights.lit(`${e.largeRig!.id}-deck${l.level}`)})):[],...OutpostService.lamps(e.sites)];
    if(e.transportWorks?.rail){const {rail}=e.transportWorks;lights.add(e.transportWorks.root,rail.stopSwitches.map(s=>({id:`stop-${s.stop}`,name:s.stop,m:s.m,title:['Vypínač světel nádraží','Station light switch'] as const})));this.stopLamps=new StopLamps(rail.lamps);e.transportWorks.root.add(this.stopLamps.mesh);}
  }
  private playerShadow:PlayerShadow|null=null;private figure:SurvivorFigure|null=null;
  /** The player's shadow and the figure of the inventory. */
  private updateSelf(dt:number):void{
    const alive=this.activeWorld&&!this.benchmark.running&&!this.benchmark.previewCamera&&(this.screen==='playing'||this.screen==='inventory'||this.screen==='station'),state=this.simulation.state;
    if(alive){
      this.playerShadow??=new PlayerShadow({renderer:this.renderer,scene:this.scene,lamps:at=>this.lampsAround(at),floor:(at,max)=>this.physics.floorBelow(at,max)});
      const p=this.player,standing=!this.flyMode&&!this.wake.active&&!p.swim.swimming&&!this.rail?.driving&&!this.craft?.driving&&!this.onWheels,shadows=this.settings.shadows;
      this.playerShadow.update(dt,{feet:state.player.position,yaw:p.yaw,speed:this.screen==='playing'?p.speed:0,crouching:p.crouching,standing,sun:shadows&&this.below<2,lamps:shadows});
    }else this.playerShadow?.update(dt,{feet:state.player.position,yaw:0,speed:0,crouching:false,standing:false,sun:false,lamps:false});
    const open=this.screen==='inventory'&&this.activeWorld;if(open)this.showFigure();
    this.figure?.update(open,dt,state.player.equipment);
  }
  private showFigure():SurvivorFigure{if(!this.figure){this.figure=new SurvivorFigure({renderer:this.renderer,dress:async root=>{await this.applyV4Surfaces([root],'skin');modelWithoutSnow(root);}});this.ui.showFigure(this.figure.canvas);}return this.figure;}
  /** The bag with its figure and pictures is made ready while the loading screen still stands; the first TAB used to stop the game for a third of a second. */
  private async prepareBag():Promise<void>{try{const state=this.simulation.state,figure=this.showFigure();await this.ui.rehearseInventory(state,()=>figure.prepare(state.player.equipment));}catch(error){console.warn('The bag could not be prepared; it is made when it is opened.',error);}}
  /** Everything that burns round a place: fires and lamps of the player, stations, metro, rigs and laboratories. */
  private lampsAround(at:Vec3):NearLamp[]{
    const e=this.environment,out:NearLamp[]=[],near=(x:number,y:number,z:number)=>Math.hypot(x-at.x,y-at.y,z-at.z)<SHADOW_REACH,dim=this.below>2||this.shelter.roof?1:1-THREE.MathUtils.smoothstep(e.atmosphere.daylightAmount,.08,.5);
    if(dim>.05)for(const {id,item} of this.stationRenderer.burning){const p=item.position,high='power' in item?0:item.kind==='barrelFire'?1.2:item.kind==='lamp'?1.38:item.kind==='wallLamp'?.1:.65;if(near(p.x,p.y+high,p.z))out.push({id,x:p.x,y:p.y+high,z:p.z,strength:dim*('power' in item&&item.power<8?.5:.9)});}
    if(this.below>2)for(const [i,l] of (e.transportWorks?.rail?.lamps??[]).entries())if(l.under&&l.kind!=='dead'&&near(l.x,l.y,l.z)&&zoneLit(l.zone??0))out.push({id:`under-${i}`,x:l.x,y:l.y,z:l.z,strength:l.kind==='emergency'?.4:.85});
    for(const l of this.sea?.lampsNear(at,SHADOW_REACH)??[])out.push({...l,strength:l.strength*.85});return out;
  }
  /** Seconds to the next look for trees that hold the rain off. */private crownClock=0;
  private stopLamps:StopLamps|null=null;private lights:LightSwitches|null=null;
  /** The breakers of the world, made when the first place asks for them. */
  private lightBoard():LightSwitches{
    const progress=()=>ensureProgression(this.simulation.state);return this.lights??=new LightSwitches({interactions:this.interactions,feet:()=>this.simulation.state.player.position,cs:()=>this.settings.language==='cs',key:()=>keyLabel(this.settings.keybinds.interact),dark:()=>progress().darkStations??[],keep:dark=>{if(dark.length)progress().darkStations=dark;else delete progress().darkStations;this.save(false,false);},sound:(cueId,position)=>void this.audio.emit({cueId,position})});
  }
  private craft:CraftService|null=null;
  /** Boats and submarines of worlds with a deep sea. */
  private startCraft():void{
    const e=this.environment,sea=this.sea;if(!sea)return;const panel=document.createElement('div'),cs=()=>this.settings.language==='cs';panel.className='train-panel craft-panel';panel.hidden=true;this.uiContainer.append(panel);
    const craft=this.craft=new CraftService({scene:this.scene,camera:this.camera,physics:this.physics,player:this.player,interactions:this.interactions,panel,spots:e.craftSpots,labs:e.labs,docks:e.largeRig?[{id:`${e.largeRig.id}-dock`,...rigWorld(e.largeRig,RIG_POOL.x,0,RIG_POOL.z),yaw:e.largeRig.yaw,exit:rigWorld(e.largeRig,-8.1,1.46,21.7)}]:[],wrecks:e.sites.filter(s=>s.kind===SUNKEN_BOAT||s.kind===WRECK),state:()=>this.simulation.state,language:()=>this.settings.language,interactKey:()=>keyLabel(this.settings.keybinds.interact),down:code=>this.input.down(code),keys:()=>this.settings.keybinds,able:()=>!this.flyMode&&!this.wake.active,
      heightAt:(x,z)=>e.heightAt(x,z),seaAt:this.waterAt,isItem:id=>id in ITEMS,active:()=>this.activeItem()??null,count:item=>this.simulation.count(item),take:(item,n)=>{this.simulation.removeItem(item,n);this.syncHeld();},give:(item,n)=>{this.simulation.giveOrDrop(item,n);this.syncHeld();},notify:(a,b)=>this.ui.notify(cs()?a:b),sound:(cueId,position,volume)=>void this.audio.emit({cueId,position,...(volume===undefined?{}:{volume})}),
      splash:(at,strength)=>this.waterFx?.splash(at as THREE.Vector3,strength),ring:(at,size)=>this.waterFx?.ring(at as THREE.Vector3,size),hurt:amount=>{this.damagePlayer(amount,'boat');this.audio.play('error');},moved:p=>{this.simulation.state.player.position={...p};},save:()=>this.save(false,false),view:()=>({under:e.atmosphere.submerged.amount,day:e.atmosphere.daylightAmount}),
      cargo:c=>{const hold:Car={id:-1,kind:'loot',flip:false,aside:-1,cargo:c.cargo,room:CRAFT[c.kind].room},panel=this.cargoPanel();this.setScreen('station');panel.open(hold,[CRAFT_NAME[c.kind][cs()?0:1],cs()?'PLAVIDLO':'BOAT']);}});
    this.dressed[0]=craft.dress(this.surfaceLibrary(),{value:0}).then(()=>{if(this.craft===craft)this.compileFor(craft.view.root);});
  }
  private bike:BikeService|null=null;private horse:HorseService|null=null;private rideSurface:(x:number,z:number)=>BikeSurface=()=>'grass';
  /** On a bicycle or on a horse: the hands are not free. */
  private get onWheels():boolean{return !!this.bike?.riding||!!this.horse?.riding||!!this.balloon?.flying;}
  private balloon:BalloonService|null=null;
  private startBalloons():void{
    const e=this.environment,t=e.terrain,cs=()=>this.settings.language==='cs',panel=document.createElement('div');panel.className='train-panel craft-panel';panel.hidden=true;this.uiContainer.append(panel);
    const balloon=this.balloon=new BalloonService({scene:this.scene,camera:this.camera,physics:this.physics,player:this.player,interactions:this.interactions,panel,half:(t.seaHalf??t.halfSize)-30,state:()=>this.simulation.state,language:()=>this.settings.language,interactKey:()=>keyLabel(this.settings.keybinds.interact),down:code=>this.input.down(code),keys:()=>this.settings.keybinds,
      able:()=>!this.flyMode&&!this.wake.active&&this.below<0&&!this.craft?.driving&&!this.rail?.driving&&!this.zip?.riding&&!this.horse?.riding&&!this.bike?.riding,heightAt:(x,z)=>e.heightAt(x,z),seaAt:(x,z)=>e.atmosphere.seaHeightAt(x,z),trees:(x,z,r)=>e.standingTrees(x,z,r),wind:()=>e.windNow,along:WIND_ALONG,storm:()=>this.simulation.state.progression?.weather.kind==='storm',daylight:()=>e.atmosphere.daylightAmount,calm:()=>!this.settings.cameraShake||this.reducedMotionQuery.matches,forbidden:p=>!!this.outpost?.forbidsBuilding(p),
      active:()=>this.activeItem()??null,take:(item,n)=>{this.simulation.removeItem(item,n);this.syncHeld();},give:(item,n)=>{this.simulation.giveOrDrop(item,n);this.syncHeld();},notify:(a,b)=>this.ui.notify(cs()?a:b),sound:(cueId,position,volume)=>void this.audio.emit({cueId,position,...(volume===undefined?{}:{volume})}),hurt:amount=>{this.damagePlayer(amount,'fall');this.audio.play('error');},moved:p=>{this.simulation.state.player.position={...p};},save:()=>this.save(false,false)});
    this.dressed[3]=balloon.dress(this.surfaceLibrary(),{value:0}).then(()=>{if(this.balloon===balloon)this.compileFor(balloon.view.root);});
  }
  /** Horses: small herds on open grass of islands since revision 7, and those that the player has tamed. */
  private startHorses():void{
    const e=this.environment;if(!e.developmentIsland&&e.worldRevision<7)return;const panel=document.createElement('div'),cs=()=>this.settings.language==='cs',keep=this.simulation.state.structures.map(q=>q.position);panel.className='train-panel craft-panel';panel.hidden=true;this.uiContainer.append(panel);
    const free=(x:number,z:number)=>{const h=e.heightAt(x,z);return h>2&&e.terrain.slopeAt(x,z)<.2&&/GRASSLAND|TEMPERATE FOREST/.test(e.biomeAt(x,z))&&!e.wet(x,z,4)&&!e.nearRoad(x,z,3)&&!this.worldSurvival.pois.some(q=>Math.hypot(q.position.x-x,q.position.z-z)<55)&&!keep.some(q=>Math.hypot(q.x-x,q.z-z)<30)&&!this.physics.hullBlocked('spot',{x,y:h+1.5,z},{x:0,y:0,z:0,w:1},[1.5,.9,1.5]);};
    const horse=this.horse=new HorseService({scene:this.scene,camera:this.camera,physics:this.physics,player:this.player,interactions:this.interactions,panel,spots:e.developmentIsland?DEVELOPMENT_HORSES:planHorses(this.simulation.state.seed,e.terrain.halfSize,e.spawn,free),state:()=>this.simulation.state,cs,key:()=>keyLabel(this.settings.keybinds.interact),down:code=>this.input.down(code),keys:()=>this.settings.keybinds,able:()=>!this.flyMode&&!this.wake.active&&!this.craft?.driving&&!this.rail?.driving&&!this.zip?.riding&&!this.bike?.riding&&this.below<1.5,
      heightAt:(x,z)=>e.heightAt(x,z),surfaceAt:(x,z)=>this.rideSurface(x,z),waterAt:(x,z,y)=>this.waterAt(x,z,y),active:()=>this.activeItem()??null,count:item=>this.simulation.count(item),take:(item,n)=>{this.simulation.removeItem(item,n);this.syncHeld();},give:(item,n)=>{this.simulation.giveOrDrop(item,n);this.syncHeld();},notify:(a,b)=>this.ui.notify(cs()?a:b),sound:(cueId,position,volume)=>void this.audio.emit({cueId,position,...(volume===undefined?{}:{volume})}),hurt:amount=>{this.damagePlayer(amount,'fall');this.audio.play('error');},moved:p=>{this.simulation.state.player.position={...p};},save:()=>this.save(false,false),sway:()=>this.settings.cameraShake&&!this.reducedMotionQuery.matches});
    this.dressed[2]=(async()=>{
      const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const [gltf,items]=await Promise.all([loader.loadAsync(new URL('assets/world-art/models-v22/horse.glb',document.baseURI).toString()),loadModelsV6('items_v22')]),parts:THREE.Object3D[]=[];items.updateMatrixWorld(true);items.traverse(o=>{if(o instanceof THREE.Mesh&&o.name.startsWith('saddle__lod1'))parts.push(o);});
      const saddle=new THREE.Group();for(const o of parts)saddle.attach(o);await Promise.all([this.applyV4Surfaces([gltf.scene],'skin'),this.applyV4Surfaces([saddle],'prop')]);saddle.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=true;});horse.view.use(gltf,saddle);
    })().then(()=>{if(this.horse===horse)this.compileFor(horse.view.root);}).catch(error=>{console.warn('Horses unavailable.',error);if(this.horse===horse){horse.dispose();this.horse=null;}});
  }
  /** Boats and bicycles get their materials beside the loading; a start waits for them so that their shaders are not made while the player walks. */
  private dressed:Promise<void>[]=[];/** Trains and crates: only the island behind the menu waits for them. */private arriving:Promise<void>[]=[];
  /** Bicycles: some stand beside the roads, others are made at a workbench. */
  private startBikes():void{
    const e=this.environment,plan=e.transport,panel=document.createElement('div'),cs=()=>this.settings.language==='cs';panel.className='train-panel craft-panel';panel.hidden=true;this.uiContainer.append(panel);
    const road=(x:number,z:number,room:number)=>e.nearRoad(x,z,room),spots=e.developmentIsland?DEVELOPMENT_BIKES:plan?planBikes(this.simulation.state.seed,plan.roads,e.spawn,(x,z)=>{const h=e.heightAt(x,z);return h>1.2&&!e.wet(x,z,1.5)&&e.terrain.slopeAt(x,z)<.16&&!this.physics.hullBlocked('spot',{x,y:h+1.1,z},{x:0,y:0,z:0,w:1},[1.1,.6,1.1]);}):[];
    const bike=this.bike=new BikeService({scene:this.scene,camera:this.camera,physics:this.physics,player:this.player,interactions:this.interactions,panel,spots,state:()=>this.simulation.state,language:()=>this.settings.language,interactKey:()=>keyLabel(this.settings.keybinds.interact),down:code=>this.input.down(code),keys:()=>this.settings.keybinds,able:()=>!this.flyMode&&!this.wake.active&&!this.craft?.driving&&!this.rail?.driving&&!this.zip?.riding&&!this.horse?.riding,
      heightAt:(x,z)=>e.heightAt(x,z),surfaceAt:this.rideSurface=(x,z):BikeSurface=>{if(this.below>0||road(x,z,-.4))return 'road';if(road(x,z,1.2))return 'track';const b=e.biomeAt(x,z).toLowerCase();return b.includes('snow')?'snow':b.includes('coast')||b.includes('beach')||b.includes('arid')||e.heightAt(x,z)<1.4?'sand':'grass';},waterAt:(x,z,y)=>this.waterAt(x,z,y),active:()=>this.activeItem()??null,take:(item,n)=>{this.simulation.removeItem(item,n);this.syncHeld();},give:(item,n)=>{this.simulation.giveOrDrop(item,n);this.syncHeld();},notify:(a,b)=>this.ui.notify(cs()?a:b),
      sound:(cueId,position,volume)=>void this.audio.emit({cueId,position,...(volume===undefined?{}:{volume})}),hurt:amount=>{this.damagePlayer(amount,'fall');this.audio.play('error');},moved:p=>{this.simulation.state.player.position={...p};},save:()=>this.save(false,false)});
    this.islandMap.live=()=>this.mapLive();this.islandMap.plants=()=>packPlants(e.nodes.filter(n=>n.kind==='tree'),e.outcropInstances,this.simulation.state.nodeChanges);
    this.islandMap.craft=()=>{const all=e.developmentIsland;return[...(this.craft?.report()??[]).filter(c=>all||c.used).map(c=>({x:c.x,z:c.z,yaw:c.yaw,kind:c.kind})),...bike.report().filter(b=>all||b.used).map(b=>({x:b.x,z:b.z,yaw:b.yaw,kind:'bicycle' as const})),...(this.balloon?.report()??[]).map(b=>({x:b.x,z:b.z,yaw:b.yaw,kind:'balloon' as const})),...(this.horse?.report()??[]).filter(h=>all||h.mine).map(h=>({x:h.x,z:h.z,yaw:h.yaw,kind:'horse' as const})),...[this.ship?.marker()].filter(m=>!!m)];};
    this.dressed[1]=bike.dress(this.surfaceLibrary(),{value:0}).then(()=>{if(this.bike===bike)this.compileFor(bike.view.root);});
  }
  /** The sea fills a pouch, but nobody can drink it: its water has to be boiled first. */
  private seaSheet:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>|null=null;
  private dropSeaWater():void{const old=this.seaSheet;this.seaSheet=null;if(!old)return;this.interactions.remove('sea-water');old.removeFromParent();old.geometry.dispose();old.material.dispose();}
  private addSeaWater():void{
    const plan=this.environment.terrain.fresh,shape=new THREE.PlaneGeometry(9,9).rotateX(-Math.PI/2),sheet=new THREE.Mesh(shape,new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide}));sheet.name='Sea water';this.dropSeaWater();this.seaSheet=sheet;const aim=new THREE.Vector3();this.scene.add(sheet);
    const holds=()=>{const item=this.activeItem();return item==='emptyCanteen'||holdsTank(item)||item==='seaWater'?item:null;},cs=()=>this.settings.language==='cs';
    this.interactions.register({id:'sea-water',kind:'water',object:sheet,position:()=>sheet.position.copy(this.camera.position).setY(this.environment.atmosphere.seaHeightAt(this.camera.position.x,this.camera.position.z)),enabled:()=>{
      if(this.below>=0||this.player.swim.swimming||this.craft?.driving||this.onWheels||!holds()&&this.simulation.state.player.stats.thirst>60)return false;const eye=this.camera.position,sea=this.environment.atmosphere.seaHeightAt(eye.x,eye.z);this.camera.getWorldDirection(aim);if(aim.y>-.05||eye.y<sea)return false;const t=(sea-eye.y)/aim.y;if(t>5)return false;const x=eye.x+aim.x*t,z=eye.z+aim.z*t;return this.environment.heightAt(x,z)<this.environment.atmosphere.seaHeightAt(x,z)-.03&&(!plan||freshWaterDistance(plan,x,z)>2);},
      info:()=>({title:cs()?'Mořská voda':'Sea water',action:holds()==='emptyCanteen'?(cs()?'NABRAT DO VAKU':'FILL THE POUCH'):cs()?'SLANÁ · NEDÁ SE PÍT':'SALTY · NOT FOR DRINKING',key:keyLabel(this.settings.keybinds.interact),detail:cs()?'Převař ji nad ohněm':'Boil it over a fire'}),
      interact:()=>{const slot=this.simulation.state.activeSlot,item=holds();if(item==='emptyCanteen'&&this.simulation.fillPouch(slot,'seaWater')){this.held.hit();this.audio.emit({cueId:'foley.fill',position:{...sheet.position}});this.ui.notify(this.settings.language==='cs'?'Vak s mořskou vodou · převař ji nad ohněm':'Pouch of sea water · boil it over a fire');this.syncHeld();return;}
        this.audio.play('error');this.ui.notify(holdsTank(item)?(this.settings.language==='cs'?'Tahle nádoba je jen na sladkou vodu':'This is for fresh water only'):this.settings.language==='cs'?'Mořská voda je slaná · naber ji do prázdného vaku a převař':'Sea water is salty · fill an empty pouch and boil it');}});
  }
  /** Light, drops and sounds of tunnels and caves. */
  private startUnderground():void{
    const e=this.environment;if(!e.underground)return;const drips=[...e.transportWorks?.rail?.drips??[],...e.caves.flatMap(c=>c.runs.flatMap(r=>r.filter((p,i)=>i%5===3&&p.reach>=4).map(p=>({x:p.x,z:p.z,top:p.y+p.top-.12,floor:p.y}))))];
    this.air=new UndergroundAir(e.transportWorks?.rail?.lamps??[],drips,{sound:(cueId,position,volume)=>void this.audio.emit({cueId,position,volume}),ring:(at,size)=>this.waterFx?.ring(at,size,.7)});this.scene.add(this.air.mesh);
    if(e.transportWorks?.rail){const works=e.transportWorks,rail=e.transportWorks.rail;this.metro=new MetroService({root:works.under,doors:rail.doors,switches:rail.switches,stations:e.transport!.rail!.stops.filter(s=>s.under).map(s=>s.id),physics:this.physics,interactions:this.interactions,feet:()=>this.simulation.state.player.position,cs:()=>this.settings.language==='cs',key:()=>keyLabel(this.settings.keybinds.interact),lights:this.lightBoard(),sound:(cueId,position)=>void this.audio.emit({cueId,position})});}
    this.undergroundView=new UndergroundView({sky:()=>e.atmosphere.backdrop,scene:this.scene,camera:this.camera,ground:e.groundForTest(),surface:()=>[e.root,...this.fresh?[this.fresh.root]:[]],keep:()=>[e.transportWorks?.root,e.caveWorks?.root,this.fresh?.root].filter((o):o is THREE.Group=>!!o),spaces:()=>[e.transportWorks?.under,...e.caveWorks?.insides??[]].filter((o):o is THREE.Group=>!!o),plan:e.transport,places:()=>this.worldSurvival.pois,heightAt:(x,z)=>e.heightAt(x,z),labs:e.labs,language:()=>this.settings.language});this.readyLater([this.undergroundView.prepare(this.scene)]);
  }
  /** Shaders of the trains, the metro and the caves, prepared behind the menu one mesh in a frame. */
  private later:(THREE.Object3D|null)[]=[];private readonly outlines=new OutlinesAhead();
  /** One mesh for every shader these things need goes to the queue, and then a moment for the driver to finish. */
  private readyLater(roots:readonly THREE.Object3D[]):void{
    const seen=new Set<string>();for(const root of roots)root.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const {color,tangent}=(o.geometry as THREE.BufferGeometry).attributes;for(const m of [o.material].flat() as THREE.Material[]){const key=[m.uuid,o instanceof THREE.InstancedMesh?1+Number(!!o.instanceColor):o instanceof THREE.BatchedMesh?3:0,color?.itemSize===4,!!tangent].join('|');if(!seen.has(key)){seen.add(key);this.later.push(o);}}});
    this.later.push(...Array<null>(12).fill(null));
  }
  /** The driver may leave work on a program for its first use, so each is asked for once, one in a frame, also those of things that came later. */
  private unfinished:THREE.WebGLProgram[]=[];private asked=new WeakSet<THREE.WebGLProgram>();private newestProgram:THREE.WebGLProgram|undefined;
  private finishStep(now=false):void{
    const all=this.renderer.info.programs??[];if(!this.unfinished.length){if(all.at(-1)===this.newestProgram)return;this.newestProgram=all.at(-1);this.unfinished=all.filter(program=>!this.asked.has(program));}
    // One the driver is still working on would hold the frame until it is done, so it waits for a later turn.
    const at=this.unfinished.findIndex(program=>now||!all.includes(program)||(program as THREE.WebGLProgram&{isReady():boolean}).isReady());if(at<0)return;
    const program=this.unfinished.splice(at,1)[0]!;this.asked.add(program);if(all.includes(program))program.getUniforms();
  }
  /** The next island is drawn with the shaders of the last one; three would throw them away with the old materials and link the same ones again. Those written by hand get a new number with every island, so keeping them would only pile them up. */
  private kept=new WeakSet<THREE.WebGLProgram>();
  private keepShaders():void{for(const program of this.renderer.info.programs??[])if(!this.kept.has(program)&&!/^\d+,/.test(program.cacheKey)){this.kept.add(program);program.usedTimes++;}}
  /** A start before the queues are empty: every shader is handed to the driver behind the loading screen, what remains is asked for a little in a frame. */
  private finishShaders():void{const done=this.shaderState();if(!this.later.length&&!this.unfinished.length&&this.finishedAt===done)return;const from=performance.now(),spent=()=>performance.now()-from;while(spent()<250&&this.later.some(mesh=>mesh)||spent()<30&&(this.later.length||this.unfinished.length))this.compileLater();this.shadowsAhead();this.finishedAt=this.shaderState();}
  /** The same world, settings and shaders as when everything was finished last. */
  private finishedAt='';private shaderState():string{return[this.environment.root.uuid,this.renderer.info.programs?.at(-1)?.id,JSON.stringify(this.settings)].join('|');}
  /** Shadow shaders are not part of `compile`: three makes them when the first thing of a kind stands in the light. One of each kind is drawn here, whether it is near or hidden. */
  private shadowsAhead():void{
    if(!this.renderer.shadowMap.enabled)return;const group=new THREE.Group(),kinds=new Set<string>(),instanced:THREE.InstancedMesh[]=[];
    this.scene.traverse(o=>{if(!(o instanceof THREE.Mesh)||!o.castShadow||o instanceof THREE.BatchedMesh||o instanceof THREE.SkinnedMesh||Array.isArray(o.material))return;const m=o.material as THREE.MeshStandardMaterial,many=o instanceof THREE.InstancedMesh,g=o.geometry as THREE.BufferGeometry,key=[many,many&&!!o.instanceColor,o.receiveShadow,o.onBeforeShadow===THREE.Object3D.prototype.onBeforeShadow,m.side,m.shadowSide,!!m.map,m.alphaTest>0,m.alphaToCoverage,m.vertexColors&&g.attributes.color?.itemSize,!!g.attributes.tangent,!!g.morphAttributes.position,o.customDepthMaterial?.uuid].join('|');if(kinds.has(key))return;kinds.add(key);
      let copy:THREE.Mesh;if(many){const one=copy=new THREE.InstancedMesh(g,m,1);one.setMatrixAt(0,new THREE.Matrix4());if(o.instanceColor)one.setColorAt(0,new THREE.Color());instanced.push(one);}else copy=new THREE.Mesh(g,m);copy.castShadow=true;copy.receiveShadow=o.receiveShadow;copy.frustumCulled=false;copy.customDepthMaterial=o.customDepthMaterial;/* three asks for a new shadow shader only at some changes from one thing to the next, so the order would decide */copy.onBeforeShadow=function(...args){o.onBeforeShadow.apply(this,args);(args[5] as THREE.Material).needsUpdate=true;};copy.position.set(0,-4000,0);group.add(copy);});
    // The camera looks away from the island, so only the shadows cost anything.
    const eye=new THREE.PerspectiveCamera(1,1,.1,1);eye.position.set(0,9000,0);eye.lookAt(0,9001,0);eye.layers.mask=this.camera.layers.mask;const target=new THREE.WebGLRenderTarget(1,1),before=this.renderer.getRenderTarget(),info=this.renderer.shadowMap.needsUpdate;this.scene.add(group);
    try{this.renderer.shadowMap.needsUpdate=true;this.renderer.setRenderTarget(target);this.renderer.render(this.scene,eye);}finally{this.renderer.setRenderTarget(before);this.renderer.shadowMap.needsUpdate=info||!this.renderer.shadowMap.autoUpdate;group.removeFromParent();instanced.forEach(m=>m.dispose());target.dispose();}
  }
  private compileLater(now=false):void{if(!this.later.length)this.finishStep(now);const mesh=this.later.shift();if(!mesh?.parent)return;this.compileFor(mesh);if(mesh instanceof THREE.Mesh)for(const m of [mesh.material].flat() as THREE.MeshStandardMaterial[])for(const t of [m.map,m.normalMap,m.roughnessMap])if(t?.image)this.renderer.initTexture(t);}
  /** The bed of the open sea for the physics. Nobody swims behind the menu, so there it comes with the laboratories. */
  private hardenSea():void{for(const bed of this.environment.terrain.sea?.solids()??[])this.physics.addRock(bed.positions,bed.index);}
  private raising:Promise<void>|null=null;
  /** The laboratories of the island behind the menu, once the menu is there; a start of the game waits for them. */
  private raiseSea():Promise<void>{const sea=this.sea;if(!sea||sea.ready)return this.raising??Promise.resolve();return this.raising=sea.prepare(this.surfaceLibrary(),this.settings.language==='cs').then(()=>{if(this.sea!==sea)return;this.hardenSea();if(!this.craft)this.startCraft();for(const root of sea.roots)root.traverse(o=>{if(o instanceof THREE.Mesh)this.later.push(o);});}).catch(error=>console.warn('[sea] laboratories keep their plain surfaces',error));}
  /** Everything in the scene. The trains and what lies below the ground wait, unless the player stands there. */
  private compileWorld():void{
    const c=this.camera.position;this.environment.showBelow(c,this.environment.underground?.depthAt(c)??-1,this.camera.fov,true);const trains=this.rail?.close(60)?null:this.rail?.stock.root,hidden=[...this.environment.hiddenBelow(),...trains?[trains]:[],...this.sea&&this.environment.heightAt(c.x,c.z)>0?this.sea.roots:[]].map(o=>({o,parent:o.parent}));hidden.forEach(h=>h.o.removeFromParent());
    try{this.compileFor(this.scene);}finally{for(const {o,parent} of hidden)parent?.add(o);this.later=[];this.readyLater(hidden.map(h=>h.o));}
    this.outlines.clear();this.outlines.add(this.groundMesh,this.environment.root,this.worldSurvival.group,...this.structures.objects.values());
  }
  /** Program keys include the output target. Compile for the composer's target when it is active, so the first frame does not have to link shaders. The lamps of the game always count as lights (see steadyLights), so a torch or a headlamp needs none of its own. */
  private compileFor(object:THREE.Object3D):void{
    const previousTarget=this.renderer.getRenderTarget(),offscreen=this.postFX.diagnostics().renderPath==='composer'?new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType}):null;
    try{if(offscreen)this.renderer.setRenderTarget(offscreen);this.renderer.compile(object,this.camera,this.scene);}finally{this.renderer.setRenderTarget(previousTarget);offscreen?.dispose();}
  }
  /** Stairs, tunnel mouths and passages change the light over a second or two, never at one step. */
  private updateUnderground(dt:number):void{
    const e=this.environment,c=this.camera.position,deep=this.activeWorld||this.benchmark.running||this.benchmark.previewCamera?e.underground?.depthAt(c)??-1:-1;
    this.shownBelow=this.lastEye.distanceToSquared(c)>400?deep:THREE.MathUtils.damp(this.shownBelow,deep,1.7,Math.min(dt,.1));this.lastEye.copy(c);
    e.atmosphere.setBelowGround(THREE.MathUtils.smoothstep(this.shownBelow,12,40),deep>6);this.compileLater();this.outlines.step();
    const view=this.undergroundView;view?.update(this.flyMode&&this.activeWorld,deep,dt,view.marks?this.rail?.engines()??[]:[]);const all=!!view?.open;e.atmosphere.haze=view?.plain?0:view?.wet?(view.buried||view.ground!=='solid'?.4:1):all?.25:1;if((view?.buried||all&&view!.ground!=='solid')&&!view!.wet)e.atmosphere.setBelowGround(0,true);if(this.rail)this.rail.stock.farSight=all;
    e.showBelow(c,deep,this.camera.fov,this.later.length>0,all);if(this.rail)this.rail.stock.root.visible=!this.later.length||this.rail.close(60);this.weather.below=deep>6||(!!view?.buried&&!view.wet)||e.atmosphere.submerged.amount>.5;this.metro?.update(this.capturePaused?0:dt,c);this.lights?.update(this.capturePaused?0:dt);this.stopLamps?.update(1-THREE.MathUtils.smoothstep(e.atmosphere.daylightAmount,.12,.6),stop=>this.lights?.lit(stop)??true);this.air?.update(this.capturePaused?0:dt,c,deep,e.atmosphere.daylightAmount,Math.max(this.lastWeather.storm??0,(this.lastWeather.rain??0)*.6));this.audio.setEcho(this.activeWorld?THREE.MathUtils.smoothstep(this.shownBelow,3,26):0);
  }
  private zip:ZipService|null=null;private fishing:FishingService|null=null;private riseIn=5;
  private startFishing():void{
    const h=(x:number,z:number)=>this.environment.heightAt(x,z),plan=()=>this.environment.terrain.fresh??null;this.simulation.waterSpot=p=>this.frozen(p.x,p.z)?null:fishingSpot(plan(),p.x,p.z,h);this.simulation.flowAt=p=>wheelSpot(plan(),p,p.y)?.flow??0;
    this.zip=new ZipService({scene:this.scene,physics:this.physics,player:this.player,stations:()=>ensureProgression(this.simulation.state).stations,feet:()=>this.simulation.state.player.position,moved:p=>{this.simulation.state.player.position={...p};},heightAt:h,cs:()=>this.settings.language==='cs',notify:(cs,en)=>this.ui.notify(this.settings.language==='cs'?cs:en),sound:(cueId,position)=>void this.audio.emit({cueId,position})});
    this.fishing=new FishingService({frozen:this.frozen,scene:this.scene,ui:this.uiContainer,camera:this.camera,plan,heightAt:h,seaAt:this.seaAt,memory:()=>ensureProgression(this.simulation.state).fishing??={},elapsed:()=>this.simulation.state.elapsed,hour:()=>this.simulation.state.timeOfDay,rain:()=>ensureProgression(this.simulation.state).weather.rain??0,
      bait:id=>this.simulation.count(id),useBait:id=>void this.simulation.removeItem(id,1),landed:fish=>{this.field?.caught(fish);this.missionStep({fish});},waters:(x,z)=>{const w=ensureProgression(this.simulation.state).weather;return{warmth:this.environment.terrain.climateAt(x,z).temperature,marsh:/marsh|wetland/i.test(this.environment.biomeAt(x,z)),hour:this.simulation.state.timeOfDay,rain:w.rain??0,storm:this.lastWeather.storm??0};},wearRod:amount=>{const slot=this.simulation.state.activeSlot;if(this.simulation.state.inventory[slot]?.itemId==='fishingRod'&&this.simulation.wearItem(slot,amount))this.syncHeld();},give:portions=>this.simulation.giveOrDrop('rawFish',portions),
      say:text=>this.ui.notify(text),sound:(cueId,position,volume)=>void this.audio.emit({cueId,...(position?{position}:{}),...(volume===undefined?{}:{volume})}),splash:(at,strength)=>this.waterFx?.splash(at,strength),ring:(at,size)=>this.waterFx?.ring(at,size),swing:()=>this.held.hit(),
      tip:out=>{if(!this.held.rodTip(out))return this.camera.localToWorld(out.copy(ROD_TIP));/* The hand has a camera of its own: the same point of the screen, two metres away. */const y=THREE.MathUtils.clamp(out.y,-1.4,1.4),x=out.x;out.set(x,y,.5).unproject(this.camera).sub(this.camera.position).normalize();return out.multiplyScalar(2.1).add(this.camera.position);},cs:()=>this.settings.language==='cs'});
  }
  /** Fish of lakes and rivers rise now and then: a ring and a quiet splash. */
  private updateFishing(dt:number,live:boolean):void{
    this.field?.update(dt,live&&this.screen==='playing');this.speech?.update(dt);if(live&&(this.visitClock-=dt)<=0){this.visitClock=1;this.missionStep({at:this.simulation.state.player.position});}
    this.fishing?.update(dt,live&&this.screen==='playing'&&this.activeItem()==='fishingRod'&&!this.player.swim.swimming&&!this.building&&this.simulation.state.player.stats.health>0,this.leftDown);
    if(!live||(this.riseIn-=dt)>0)return;this.riseIn=4+Math.random()*9;const p=this.camera.position,s=this.fish?.life.risingNear(p.x,p.z,34);if(!s||this.environment.atmosphere.submerged.amount>.02)return;
    const a=Math.random()*Math.PI*2,at={x:s.x+Math.cos(a)*s.radius,y:0,z:s.z+Math.sin(a)*s.radius};at.y=this.seaAt(at.x,at.z);this.waterFx?.ring(at,.55);if(Math.random()<.4){this.waterFx?.splash(at,.04);this.audio.emit({cueId:'foley.splash',position:at,volume:.22});}
  }
  private containers:ContainerField|null=null;/** Train, points and crossings of an island with a railway. */private rail:RailService|null=null;
  private shelter:Shelter=OPEN_AIR;private shelterWait=0;
  /** Four times a second: is there a roof, how many sides are closed, and what the rain falls on. */
  private updateShelter(dt:number):void{
    this.shelterWait-=dt;if(this.shelterWait>0)return;this.shelterWait=.25;const p=this.simulation.state.player.position;
    this.shelter=shelterAt(p,this.simulation.state.structures,()=>this.physics.rainSurfaceAt(p.x,p.z,p.y+12,10.4,this.skyPoint,this.skyNormal)&&this.skyPoint.y>p.y+1.6,(from,dx,dz,max)=>this.physics.clearance(from,dx,dz,max));
    this.audio.setShelter(this.shelter);this.environment.atmosphere.setRoomShade(this.shelter.roof?this.shelter.closed**2:0);
  }
  private renewedAt=0;
  private grownOnce=false;
  private renewIsland():void{this.renewedAt=this.elapsed;const back=updateRenewal(this.simulation.state,this.environment.nodes,this.wildlife.actors.filter(actor=>!actor.raid),this.simulation.state.player.position);this.environment.regrow(back.plants);this.environment.growTrees(back.growing,!this.grownOnce);this.grownOnce=true;this.physics.addProps(this.environment.regrowSolids(back.solids));this.containers?.renew(this.player.yaw);}
  private defeatWildlife(actor:WildlifeActor,byDefence=false){if(!byDefence&&!actor.raid)this.missionStep({kill:actor.species});
    if(actor.raid){this.simulation.state.nodeChanges[actor.id]=0;for(const [itemId,count] of [['scrap',actor.archetype==='guard'?14:8],['pistolAmmo',actor.archetype==='scavenger'?3:6]] as const)layDrop(this.simulation.state,{itemId,count},actor.position);this.syncWorldItems();this.ui.notify(actor.floor?this.settings.language==='cs'?'Těžký strážce padl · něco upustil':'Heavy guard down · it dropped something':this.settings.language==='cs'?'Nájezdník padl · něco upustil':'Raider down · it dropped something');return;}
    /* A hunting knife in the hand gets more out of the game. */this.simulation.state.nodeChanges[actor.id]=0;const knife=this.activeItem()==='huntingKnife'?1:0,scavenger=actor.species==='islandScavenger',deer=actor.species==='islandDeer',guard=actor.archetype==='guard',rewards:readonly (readonly [ItemId,number])[]=guard?[['scrap',16],['wiring',4],['machineParts',2]]:scavenger?[['scrap',12],['wiring',2],['relayAccessCard',1]]:[['rawMeat',wildlifeYield(actor.species).rawMeat+knife],...(wildlifeYield(actor.species).hide?[['hide',wildlifeYield(actor.species).hide+knife] as const]:[]),...(wildlifeFeathers(actor.species)?[['feather',wildlifeFeathers(actor.species)+knife] as const]:[]),...(wildlifeFat(actor.species)+knife?[['animalFat',wildlifeFat(actor.species)+knife] as const]:[])];
    for(const [itemId,count] of rewards){const overflow=/* what a turret or a trap kills lies where it fell */byDefence?count:this.simulation.addItem(itemId,count);if(overflow)layDrop(this.simulation.state,{itemId,count:overflow},actor.position);}
    const signal=guard&&this.worldSurvival.triggerRadioSignal(this.simulation.state,actor.position);if(signal)this.syncStations();this.syncWorldItems();this.ui.notify(signal?(this.settings.language==='cs'?'Strážce poražen · signál zachycen na mapě':'Guard down · encrypted relay signal marked on map'):guard?'Guard down · recovered industrial salvage':scavenger?'Scavenger down · recovered salvage and access card':deer?(this.settings.language==='cs'?'Jelen uloven · získáno maso a kůže':'Deer down · recovered venison and hide'):'Wildlife down · recovered meat and hide');
  }
  private resourceStrike(node:ResourceNode,object?:THREE.Object3D):GatherStrike{
    this.ray.setFromCamera(this.screenCenter,this.camera);this.ray.far=PLAYER.INTERACT_DISTANCE+1;
    const hit=object?this.ray.intersectObject(object,true)[0]:undefined;
    const fallback=new THREE.Vector3(node.position.x,node.position.y+(node.kind==='tree'?1.8:.55)*node.scale,node.position.z);
    let normal:THREE.Vector3|undefined;
    if(hit?.face){normal=hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();if(normal.dot(this.ray.ray.direction)>0)normal.negate();}
    return {...this.gatheringFeedback.capture(node,this.ray.ray,hit?.point??fallback),normal};
  }
  /** The red mark waits on whatever the gathering tool in the hand points at. */
  private offerMark(dt:number){
    const active=this.activeItem(),gathering=gatherTool(active)!==null;this.gatheringFeedback.setTool(gathering);const target=this.interactions.current;if(!gathering||target?.kind!=='resource')return;
    const node=this.environment.nodes.find(n=>n.id===target.id);if(!node)return;this.environment.prepareOre(node);this.gatheringFeedback.offer(node,this.environment.nodeObjects.get(node.id),this.camera.position,dt);
  }
  private gather(node:ResourceNode,animate=true,strike?:GatherStrike){
    if(this.cooldown>0)return;const actual=strike??this.resourceStrike(node,this.environment.nodeObjects.get(node.id));const active=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId;
    const result=this.simulation.gather(node,actual.weakSpot);if(result.amount<=0)return;if(['tree','stone','metal','sulfur','hqmetal'].includes(node.kind))this.projection.triggerImpact(actual.weakSpot?1.15:.8);this.syncHeld();
    this.cooldown=active&&POWER_TOOLS[active]?POWER_TOOLS[active]!.every:PICKED_KINDS.includes(node.kind)?.22:.62;if(animate)this.held.hit();if(!(active&&POWER_TOOLS[active])&&['tree','stone','metal','sulfur','hqmetal','wood'].includes(node.kind))this.held.impact();
    const kind=node.kind==='tree'||node.kind==='wood'||node.kind==='sticks'?'wood':node.kind==='stone'||node.kind==='pebbles'?'stone':node.kind==='metal'||node.kind==='orebits'||node.kind==='sulfur'||node.kind==='hqmetal'?'metal':node.kind==='berries'?'berries':'fiber';
    this.impactFx.burst(actual.point,kind,actual.weakSpot?1.55:1);if(['stone','metal','sulfur','hqmetal'].includes(node.kind)){const eye=this.camera.position;this.impactFx.chips.strike(actual.point,kind==='metal'?'metal':'stone',{x:eye.x-actual.point.x,z:eye.z-actual.point.z},actual.weakSpot);}this.ui.resourceHit(node.kind,result.amount,result.depleted,actual.weakSpot);
    if(['tree','stone','metal','sulfur','hqmetal'].includes(node.kind))this.audio.gather(gatherTool(active),(node.kind==='sulfur'||node.kind==='hqmetal'?'metal':node.kind) as 'tree'|'stone'|'metal',actual.weakSpot,{x:node.position.x,y:node.position.y+1,z:node.position.z});else{this.audio.play('pickup');const loose=node.kind==='sticks'||node.kind==='wood'?'wood':node.kind==='pebbles'||node.kind==='orebits'?'stone':null;if(loose)this.audio.emit({cueId:`foley.${loose}`,position:{...node.position},volume:.45});}
    if(result.depleted&&node.kind==='tree'){this.impactFx.burst(node.position,'dust',1.5);this.environment.fallTree(node.id,this.simulation.state.player.position);this.audio.treeFall({x:node.position.x,y:node.position.y+2,z:node.position.z});}else if(!result.depleted)this.environment.hitNode(node.id,actual.weakSpot?1.45:1);
    this.environment.syncNodes(this.simulation.state.nodeChanges);if(result.depleted)this.physics.removeNodeCollider(node.id);
    // Marks go on the rock as it looks after this strike.
    const moved=this.gatheringFeedback.onHit(node,actual.point,actual.weakSpot,result.depleted,actual.normal,this.environment.nodeObjects.get(node.id));
    if(moved)this.audio.emit({cueId:'impact.weakspot.move',position:moved});
    if(result.depleted)this.itemPhysics?.wake(node.position,3,this.simulation.state.drops);
  }
  private engineOn=0;
  /** A machine in the hand can work: it has fuel, or it needs none. */
  private machineReady(item:ItemId|null|undefined):boolean{const rule=item?POWER_TOOLS[item]:undefined;return !!rule&&(!rule.tank||(this.simulation.state.inventory[this.simulation.state.activeSlot]?.loadedAmmo??0)>0);}
  private refuelTool():void{
    const result=this.simulation.fillTool();if(result==='ok'){this.audio.emit({cueId:'foley.pour'});this.syncHeld();this.save(false,false);}
    else if(result==='full')this.ui.notify('There is still enough in the tank');else if(result==='fuel')this.ui.notify('You need a can of fuel');
  }
  /** Runs while the button is held: the engine, its shake and its voice. */
  private runMachine(dt:number,playing:boolean):void{
    const item=this.activeItem(),rule=item?POWER_TOOLS[item]:undefined,idle=playing&&!!rule&&this.screen==='playing'&&this.machineReady(item)&&!this.player.swim.swimming,busy=idle&&this.leftDown&&!this.building&&!this.stationPlacement&&this.cooldown<rule!.every+.05;
    this.engineOn=busy?1:Math.max(0,this.engineOn-dt*3.4);this.held.engine=!idle?0:busy?1:rule!.tank?.22:0;
  }
  private machineSounds():{id:string;kind:'sawIdle'|'sawCut'|'hammering';position:Vec3;gain:number;max:number;ref:number}[]{
    const item=this.activeItem(),at=this.audioListener;if(!item||this.held.engine<=0)return [];const place={x:at.x,y:at.y-.35,z:at.z};
    if(item==='jackhammer')return [{id:'held:hammer',kind:'hammering',position:place,gain:.5,max:45,ref:1.5}];
    return item==='chainsaw'?[this.held.engine>.5?{id:'held:saw-cut',kind:'sawCut',position:place,gain:.46,max:60,ref:1.5}:{id:'held:saw-idle',kind:'sawIdle',position:place,gain:.26,max:30,ref:1.5}]:[];
  }
  private use(){
    if(this.cooldown>0||this.activeItem()==='fishingRod'&&!this.building)return;
    if(this.outpost&&!this.building&&(this.activeItem()==='bow'||isFirearm(this.activeItem()))&&this.outpost.holdsFire(this.simulation.state.player.position)){this.cooldown=.4;return;}
    if(this.stationPlacement){this.placeStation(this.stationPlacement.kind,this.stationPlacement.position,this.stationPlacement.rotation??this.buildRotation);return;}
    if(this.building){if(this.candidate){const s=this.simulation.place(this.candidate);if(s){if(this.secureHomesteadDoor(s))this.ui.notify('Property door secured by the homestead beacon');this.syncStructures();this.impactFx.burst(this.candidate.position,'build');this.audio.play('build',this.candidate.position);this.held.hit();this.cooldown=.28;}else this.audio.play('error');}return;}
    if(this.activeItem()==='bow'){if(this.simulation.count('arrow')<=0){this.ui.notify('Craft arrows before drawing the bow');this.audio.play('error');return;}this.ranged.drawBow();return;}
    if(isFirearm(this.activeItem())){this.ranged.fireFirearm();this.horse?.scare();return;}
    if(this.craft?.driving||this.onWheels)return;if(this.field?.use(this.activeItem()??null)){this.cooldown=.5;return;}if(this.activeItem()==='balloonKit'){this.cooldown=.6;if(this.below<0&&this.balloon?.putDown()){this.simulation.removeItem('balloonKit',1);this.syncHeld();this.save(false,false);}return;}if(this.activeItem()==='bicycle'){this.cooldown=.6;if(this.bike?.putDown()){this.simulation.removeItem('bicycle',1);this.syncHeld();this.save(false,false);}return;}if(this.activeItem()==='foldingKayak'){this.cooldown=.6;if(!this.craft)this.ui.notify(this.settings.language==='cs'?'Kajak funguje jen na ostrovech s hlubokým mořem':'A kayak works only on islands with a deep sea');else if(this.craft.launch()){this.simulation.removeItem('foldingKayak',1);this.syncHeld();}return;}
    if(!this.interactions.current&&this.fittings){const c=this.camera,way=c.getWorldDirection(new THREE.Vector3());if(this.fittings.blow(c.position,way)){this.held.hit();this.cooldown=.62;return;}}
    const target=this.interactions.current,machine=POWER_TOOLS[this.activeItem()??'rock'];
    if(machine&&target?.kind!=='station'&&target?.kind!=='wildlife'){
      if(!this.machineReady(this.activeItem())){this.cooldown=.6;this.audio.play('error');this.ui.notify(this.settings.language==='cs'?'Nádrž je prázdná · R doplní kanystr paliva':'The tank is empty · R pours in a can of fuel');return;}
      if(target?.kind==='barrel'){this.strikeContainer(target.id);this.cooldown=machine.every;return;}
      const node=target?.kind==='resource'?this.environment.nodes.find(n=>n.id===target.id):undefined;if(node&&['tree','stone','metal','sulfur','hqmetal'].includes(node.kind)){this.gather(node,false,{...this.resourceStrike(node,target!.object),weakSpot:false});this.cooldown=machine.every;return;}
      if(!target){this.cooldown=machine.every;return;}
    }
    if(target?.kind==='wildlife'){const actor=this.wildlife.actors.find(entry=>entry.id===target.id);if(actor)this.attackWildlife(actor);return;}
    if(target?.kind==='barrel'){this.held.hit();this.pendingBlow={id:target.id,remaining:.13};this.cooldown=.62;return;}
    if(target?.kind==='resource'){const node=this.environment.nodes.find(n=>n.id===target.id);if(node&&['tree','stone','metal','sulfur','hqmetal'].includes(node.kind)){const active=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId;if(gatherTool(active)){this.held.hit();this.pendingHit={node,remaining:.13,strike:this.resourceStrike(node,target.object)};this.cooldown=.62;return;}if(!active||!ITEMS[active].consumable){this.held.hit();this.cooldown=.62;this.ui.notify(this.settings.language==='cs'?'Vezmi do ruky kámen, sekeru nebo krumpáč':'Equip a rock, hatchet or pickaxe');return;}}else{target.interact();return;}}else if(target){target.interact();return;}
    const slot=this.simulation.state.activeSlot,item=this.simulation.state.inventory[slot]?.itemId;
    if(item&&ITEMS[item].consumable){if(this.consumeSlot(slot))this.cooldown=.7;}else{this.held.hit();this.cooldown=.5;}
  }
  /** One path for hotkey, mouse and inventory so eating, drinking and healing always move the hand. */
  private consumeSlot(slot:number):boolean{
    const item=this.simulation.state.inventory[slot]?.itemId,shown=this.activeItem()===item;if(!this.simulation.consume(slot))return false;
    if(item==='waterJug'){this.drinkFeedback(true);return true;}if(item==='canteen'){this.drinkFeedback(true);if(shown)window.setTimeout(()=>{if(this.activeWorld)this.syncHeld();},900);else this.syncHeld();return true;}
    this.held.hit();this.audio.play('eat');this.syncHeld();return true;
  }
  /** Sound, hand and a short cool glint at the edge of the view. Nothing is blurred. */
  private drinkFeedback(pouch:boolean):void{this.held.drink(pouch);this.audio.emit({cueId:'foley.drink'});this.ui.drinkFeedback();}
  private collectorPlaces:{id:string;index:number;group:THREE.Group}[]=[];private dripClock=0;private waterDrawn=0;
  private get waterLevels():CollectorLevels{return ensureProgression(this.simulation.state).water??={};}
  /** Lakes and rivers. Whoever looks at the water drinks from it; a pouch or a jug in the hand is filled. */
  private addFreshWater(plan:FreshWaterPlan):void{
    const fresh=this.fresh=new FreshWaterSurface(this.scene,plan,(x,z)=>this.environment.heightAt(x,z),this.environment.atmosphere.seaUniforms,this.environment.developmentIsland?.8:1.6),at=new THREE.Vector3();
    // The sheet covers the whole lake, so its place is always beside the player; the ray decides what is looked at.
    this.interactions.register({id:'fresh-water',kind:'water',object:fresh.root,position:()=>at.copy(this.camera.position),enabled:()=>!this.player.swim.headUnder,info:()=>{const cs=this.settings.language==='cs',jug=holdsTank(this.activeItem()),filling=this.activeItem()==='emptyCanteen'||this.activeItem()==='seaWater'||jug;return{title:cs?'Sladká voda':'Fresh water',action:filling?(jug?(cs?'NAPLNIT NÁDOBU':'FILL IT UP'):cs?'NAPLNIT VAK':'FILL THE POUCH'):cs?'NAPÍT SE':'DRINK FRESH WATER',key:keyLabel(this.settings.keybinds.interact),detail:cs?'Jezero a potok nevyschnou':'A lake never runs dry'};},interact:()=>{const p=this.simulation.state.player.position,f=this.player.yaw;if(!this.player.swim.swimming&&[0,1.2,2.2].every(d=>{const x=p.x-Math.sin(f)*d,z=p.z-Math.cos(f)*d;return d<2&&this.fresh?.levelAt(x,z)==null||this.frozen(x,z);})){this.ui.notify(this.settings.language==='cs'?'Voda je pod ledem · řeky zůstávají otevřené':'The water is under ice · rivers stay open');return;}this.drawWater({x:p.x,y:this.seaAt(p.x,p.z)-.7,z:p.z},()=>1,()=>true);}});
  }
  private useCollector(id:string,index:number):void{const levels=this.waterLevels,seed=this.simulation.state.seed;this.drawWater(this.collectorPlaces[index]!.group.position,()=>levelOf(levels,id,seed,index),amount=>take(levels,id,seed,index,amount));}
  private drawWater(place:Vec3,level:()=>number,takeWater:(amount:number)=>boolean):void{
    const state=this.simulation.state,slot=state.activeSlot;
    if(state.inventory[slot]?.itemId==='emptyCanteen'||state.inventory[slot]?.itemId==='seaWater'){if(!takeWater(POUCH_FILL)){this.ui.notify('Not enough water in the collector');return;}this.simulation.fillPouch(slot);this.held.hit();this.audio.emit({cueId:'foley.fill',position:{x:place.x,y:place.y+.7,z:place.z}});this.ui.notify('Pouch filled');this.syncHeld();this.drawCollectors(true);return;}
    if(holdsTank(state.inventory[slot]?.itemId)){const filled=this.simulation.fillJug(slot,()=>takeWater(DRINK));if(!filled){this.ui.notify(level()<DRINK?'Not enough water in the collector':'It is already full');return;}this.held.hit();this.audio.emit({cueId:'foley.fill',position:{x:place.x,y:place.y+.7,z:place.z}});this.ui.notify('Water filled');this.drawCollectors(true);return;}
    if(state.player.stats.thirst>=99.5){this.ui.notify('You are not thirsty');return;}
    if(!takeWater(DRINK)){this.ui.notify('The collector is empty · rain will fill it');return;}
    const before=state.player.stats.thirst;state.player.stats.thirst=Math.min(100,before+DRINK_THIRST);this.ui.notify(`Hydration +${Math.round(state.player.stats.thirst-before)}`);this.drinkFeedback(false);this.drawCollectors(true);
  }
  private drawCollectors(force=false):void{
    if(!force&&this.elapsed-this.waterDrawn<.5)return;this.waterDrawn=this.elapsed;const levels=this.waterLevels,seed=this.simulation.state.seed;
    for(const {id,index,group} of this.collectorPlaces)setBarrelLevel(group,levelOf(levels,id,seed,index));
  }
  /** QA only: a camera beside one bird. */
  private birdPhoto:{id:number;distance:number}|null=null;
  private placeBirdPhoto():void{
    const b=this.birds?.life.birds.find(bird=>bird.id===this.birdPhoto!.id);if(!b?.alive)return;const d=this.birdPhoto!.distance,sun=this.environment.atmosphere.sunDirection,a=Math.atan2(sun.x,sun.z)+.5,x=b.x+Math.sin(a)*d,z=b.z+Math.cos(a)*d;
    this.camera.position.set(x,Math.max(this.environment.heightAt(x,z)+.6,b.y+d*(b.mode==='perch'||b.seated>.9?.36:.12)),z);this.camera.lookAt(b.x,b.y,b.z);this.camera.fov=13;this.camera.updateProjectionMatrix();
  }
  private readonly birdView={x:0,y:0,z:0,fx:0,fz:-1,hour:12,daylight:1,rain:0,storm:0};
  private updateBirds(dt:number,hour:number,weather:ReturnType<Weather['update']>,audible:boolean):void{
    if(!this.birds)return;const v=this.birdView,p=this.camera.position;this.camera.getWorldDirection(this.audioForward);const flat=Math.hypot(this.audioForward.x,this.audioForward.z)||1;
    v.x=p.x;v.y=p.y;v.z=p.z;v.fx=this.audioForward.x/flat;v.fz=this.audioForward.z/flat;v.hour=hour;v.daylight=this.environment.atmosphere.daylightAmount;v.rain=weather.rain;v.storm=weather.storm;
    this.birds.update(dt,v,audible?call=>{if(this.audio.emit({cueId:call.cue,position:call,volume:call.volume}))this.worldAudio.note(call.cue,call.kind,call,Math.hypot(call.x-p.x,call.y-p.y,call.z-p.z));}:undefined);
  }
  /** QA only: a camera beside one small animal. */
  private critterPhoto:{id:number;distance:number;side:number}|null=null;
  private placeCritterPhoto():void{
    const photo=this.critterPhoto!,c=this.critters?.life.critters.find(one=>one.id===photo.id);if(!c?.alive)return;const d=photo.distance,trunk=c.mode==='climb'||c.mode==='hide',a=trunk?Math.atan2(c.nx,c.nz)+photo.side*.5:c.yaw+photo.side,x=c.x+Math.sin(a)*d,z=c.z+Math.cos(a)*d;
    this.camera.position.set(x,Math.max(this.environment.heightAt(x,z)+.12,c.y+d*(trunk?-.05:.3)),z);this.camera.lookAt(c.x,c.y+(c.kind==='squirrel'&&!trunk?.13:.03),c.z);this.camera.fov=18;this.camera.updateProjectionMatrix();
  }
  private readonly critterView={x:0,y:0,z:0,fx:0,fz:-1,hour:12,daylight:1,rain:0,storm:0,speed:0,sneaking:false};
  private updateCritters(dt:number,hour:number,weather:ReturnType<Weather['update']>,audible:boolean):void{
    if(!this.critters)return;const v=this.critterView,p=this.critterPhoto&&this.simulation?this.simulation.state.player.position:this.camera.position;this.camera.getWorldDirection(this.audioForward);const flat=Math.hypot(this.audioForward.x,this.audioForward.z)||1;
    v.x=p.x;v.y=p.y;v.z=p.z;v.fx=this.audioForward.x/flat;v.fz=this.audioForward.z/flat;v.hour=hour;v.daylight=this.environment.atmosphere.daylightAmount;v.rain=weather.rain;v.storm=weather.storm;v.speed=this.player?.speed??0;v.sneaking=this.player?.crouching??false;
    this.containers?.update(dt,this.camera.position);this.stationRenderer.updateLids(this.openStation,dt);this.zip?.update(this.below<4);
    this.critters.update(dt,v,audible?call=>{if(this.audio.emit({cueId:call.cue,position:call,volume:call.volume}))this.worldAudio.note(call.cue,call.kind,call,Math.hypot(call.x-p.x,call.y-p.y,call.z-p.z));}:undefined);
  }
  /** Lightning sound, leaves in the wind, and rain that fills the barrels. */
  /** Level of whatever water covers this place: the waving sea, a lake or a stream. */
  /** Metres into a tunnel or a station; -1 above the ground. */
  private below=-1;
  /** Under the ground without a tunnel round the player, or far below the sea. */
  private readonly outOfReach=new THREE.Vector3();
  private lostBelow():boolean{const p=this.simulation.state.player.position,e=this.environment;const floor=e.terrain.deep?-60:-24;if(!e.underground)return p.y<floor;if(this.below>=0||this.flyMode)return false;return p.y<floor||e.heightAt(p.x,p.z)-p.y>4&&!this.player.swim.swimming&&!this.player.grounded;}
  /** The same without the air inside a boat. */
  private readonly seaAt=(x:number,z:number,y?:number)=>y!==undefined&&this.craft?.dry(x,z,y)?-1e3:this.waterAt(x,z,y);
  private readonly waterAt=(x:number,z:number,y?:number):number=>{if(this.below>=0)return -1e3;if(y!==undefined){const pool=this.sea?.waterAt(x,y,z)??null;if(pool!==null)return pool;}const sea=this.environment.atmosphere.seaHeightAt(x,z);return this.fresh?.surfaceAt(x,z,sea)??sea;};
  /** Ground for large animals and scavengers: in deep fresh water they swim, with the back above it. */
  private readonly walkedGround=(x:number,z:number)=>{const ground=this.environment.heightAt(x,z),level=this.fresh?.levelAt(x,z)??null;return level===null?ground:Math.max(ground,this.ice?.carries(x,z)?level:level-.62);};
  private fresh:FreshWaterSurface|null=null;private ice:IceService|null=null;
  /** Ice too thick to fish or drink through. */
  private readonly frozen=(x:number,z:number):boolean=>{const y=this.fresh?.levelAt(x,z)??null;return y!==null&&(this.ice?.at(x,z,y)??0)>ICE.thin;};
 private sea:SeaWorld|null=null;
  private atSurface(forward=0){const p=this.simulation.state.player.position,x=p.x-Math.sin(this.player.yaw)*forward,z=p.z-Math.cos(this.player.yaw)*forward;return{x,y:this.seaAt(x,z,p.y),z};}
  private marks:StepMarks|null=null;private tracks:TrackMarks|null=null;
  /** What keeps the print of an animal here: snow, wet earth, or sand near the water and after rain. */
  private readonly trackGround=(x:number,z:number):TrackGround|null=>{
    const y=this.environment.heightAt(x,z);if(y<-.02)return null;const biome=this.environment.biomeAt(x,z),w=ensureProgression(this.simulation.state).weather,soak=this.lastWeather.soak??0;
    if(biome==='SNOW / ALPINE'||w.cover&&this.environment.worldRevision>=6&&coverAt(w.cover,placeTemperature(x,y,z,this.environment.terrain.size))>.3)return 'snow';
    if(biome.includes('WETLAND')||soak>.4&&(biome.includes('GRASSLAND')||biome.includes('FOREST'))||this.environment.wet(x,z,1.6))return 'mud';return biome==='COAST'&&(y<1.35||soak>.35)?'sand':null;
  };
  private updateTracks(dt:number,moving:boolean):void{
    const t=this.tracks??=new TrackMarks(this.scene),me=this.simulation.state.player.position,w=this.lastWeather;
    if(moving&&this.below<0){for(const a of this.wildlife.actors){if(a.state==='dead'||!(a.species in TRACK_LOOKS))continue;const dx=a.position.x-me.x,dz=a.position.z-me.z;if(dx*dx+dz*dz<TRACKS.REACH*TRACKS.REACH)t.walk(a.id,a.species,a.position,this.trackGround,this.terrainHeightAt);}
      for(const h of this.horse?.report()??[])if(Math.hypot(h.x-me.x,h.z-me.z)<TRACKS.REACH&&!h.air)t.walk(h.id,'horse',h,this.trackGround,this.terrainHeightAt);}
    t.update(dt,this.environment.atmosphere.daylightAmount,wearOf(w.rain??0,w.snow??0,w.wind??1));
  }
  /** A print in snow or mud, and rings where water stands on the ground. */
  private markStep(surface:FootstepSurface,speed:number):void{
    const p=this.simulation.state.player.position;if(!this.marks||this.below>=0||this.flyMode||this.player.depth>.05)return;
    if(surface==='snow'||surface==='mud')this.marks.step(surface,p,this.player.yaw,this.ice?.standing?()=>p.y:this.terrainHeightAt);if((this.lastWeather.pool??0)>.02&&!this.ice?.standing)this.marks.wet(p,speed);
  }
  private updateMarks(dt:number,live:boolean):void{
    const marks=this.marks;if(!marks||!live)return;const eye=this.camera.position,w=ensureProgression(this.simulation.state).weather;
    const cold=this.environment.worldRevision>=6&&this.below<0&&!this.flyMode&&!this.reducedMotionQuery.matches&&!this.sea?.inside&&this.environment.atmosphere.submerged.amount<.02&&frozenShare(placeTemperature(eye.x,eye.y,eye.z,this.environment.terrain.size),w.spell??0)>.5;
    marks.update(dt,this.environment.atmosphere.daylightAmount,cold,Math.min(1,this.player.speed/6),()=>{const look=this.camera.getWorldDirection(new THREE.Vector3()),speed=this.player.speed*.8;marks.breathe(eye,look,{x:-Math.sin(this.player.yaw)*speed,y:0,z:-Math.cos(this.player.yaw)*speed});});
  }
  private waterRing(size:number){this.waterFx?.ring(this.atSurface(),size);}
  /** Sound, drops and rings for what the body does in the sea. */
  private waterMoment(kind:'enter'|'dive'|'surface'|'stroke'|'under'|'hoist',strength:number):void{
    if(this.flyMode)return;const say=(cueId:string,volume=1)=>this.audio.emit({cueId,position:this.simulation.state.player.position,volume});
    if(kind==='enter'){say(strength>.45?'foley.water.enter':'foley.splash',.35+strength*.65);this.waterFx?.splash(this.atSurface(.35),strength);this.building=false;this.candidate=null;this.structures.preview(null);this.leftDown=false;this.cancelThrow();}
    else if(kind==='dive'){say('foley.water.dive');this.waterFx?.ring(this.atSurface(),1.2);const eye=this.camera.position;this.waterFx?.bubbles({x:eye.x-Math.sin(this.player.yaw)*.5,y:eye.y-.2,z:eye.z-Math.cos(this.player.yaw)*.5},16);
      const player=this.simulation.state.player;if(player.torchLit){delete player.torchLit;this.held.torch.set(false);this.audio.emit({cueId:'foley.torch.out'});}}
    else if(kind==='surface'){say('foley.water.surface');this.waterFx?.splash(this.atSurface(.4),.22);}
    else if(kind==='under')say('foley.water.stroke',.6+strength*.4);
    else if(kind==='stroke'){this.audio.body('foley.swim',.55+strength*.45);this.waterFx?.ring(this.atSurface(.7),.8);}
    else{say('foley.splash',.8);this.waterFx?.splash(this.atSurface(.3),.35);}
  }
  private tankFilled(result:{ok:boolean;reason:string}):void{
    if(result.ok){this.audio.emit({cueId:'foley.repair'});this.save(false,false);this.ui.refreshInventory();}
    else this.ui.notify(result.reason==='workbench'?'Fill the tank at a workbench, a repair bench or in a laboratory with power':result.reason==='resources'?'Filling the tank takes 1 fuel':'The tank is full');
  }
  private breathInWater(dt:number):void{
    const player=this.simulation.state.player,under=this.player.swim.headUnder;if(!under&&player.oxygen===undefined)return;if(this.godMode){delete player.oxygen;return;}
    const air=under?tankAir(this.simulation.state)??0:0,fed=under&&breatheTank(this.simulation.state,dt,this.player.sprinting),warn=fed?tankWarning(air,tankAir(this.simulation.state)??0):null;
    if(warn)this.ui.notify(warn==='low'?'Two minutes of air left in the tank':warn==='critical'?'The tank is nearly empty · go up now':'The tank is empty · hold your breath and go up');
    const next=breathe(player.oxygen??100,dt,under&&!fed,this.player.sprinting);if(next.oxygen>=100)delete player.oxygen;else player.oxygen=next.oxygen;
    if(under&&!fed&&next.oxygen<BREATH.LOW&&!this.airWarned){this.airWarned=true;this.ui.notify('Out of breath soon · swim up');}if(!under&&next.oxygen>60)this.airWarned=false;
    if(next.damage>0)this.simulation.damagePlayer(next.damage,'drowning');
  }
  /** A world somebody is in, or one a benchmark looks at: the sea closes over the eye there. */
  private get inSea():boolean{return this.activeWorld||this.benchmark.running||!!this.benchmark.previewCamera;}
  private updateWater(dt:number,live:boolean):void{
    this.updateFishing(dt,live);
    const air=this.environment.atmosphere,view=air.submerged,depth=view.depth;this.fish?.update(dt,this.camera.position,this.inSea&&view.amount>.02,air.daylightAmount,this.craft?.driving?3.6:1.5);this.sea?.update(dt,this.camera.position,this.inSea&&view.amount>.02,air.daylightAmount,this.undergroundView?.open?{buried:this.undergroundView.buried}:null);/* in a dry room the water stays outside */const eye=this.camera.position,amount=this.inSea&&this.sea?.inside&&eye.y>this.seaAt(eye.x,eye.z,eye.y)?0:view.amount;this.waterFx??=new WaterFx(this.scene);
    this.updateMarks(dt,live);if(live)this.updateTracks(dt,!this.capturePaused);if(!live)this.waterFx.reset();else this.waterFx.update(dt,this.camera,amount,air.daylightAmount,this.renderer.domElement.height,this.seaAt);
    this.audio.setUnderwater(live&&amount>.5?Math.max(.1,depth):0);document.documentElement.style.setProperty('--under',live?amount.toFixed(2):'0');
  }
  /** A new survivor lies on the shore with closed eyes. Loading a save never comes here. */
  private beginWake(short:boolean):void{
    if(!this.settings.wakeUp||!PLAY_MODE.wake)return;
    this.wake.onPhase=phase=>{if(phase==='eyes')this.audio.emit({cueId:'foley.body.stir',volume:.6});if(phase==='rising'){this.audio.emit({cueId:'foley.body.stir'});this.wakeStill=0;}if(phase==='off')this.stopWake();};
    this.player.autoRun=false;this.wake.start(short,!this.settings.cameraShake||this.reducedMotionQuery.matches);this.held.stowed=true;this.updateWake(0);
  }
  private stopWake():void{if(this.wake.active)this.wake.stop();if(this.player)this.player.wake=null;this.held.stowed=false;this.ui?.setWake(null);}
  private updateWake(dt:number):void{
    if(!this.wake.active)return;const pose=this.wake.update(dt);if(!pose){this.stopWake();return;}
    const before=this.wakeStill;this.wakeStill=this.wake.rise;if(before<.6&&this.wakeStill>=.6)this.audio.footstep(this.footstepSurface(),1.6);
    // The head never goes into a wall behind the sleeper or into a slope that rises there.
    const feet=this.simulation.state.player.position,back=-pose.forward,sin=Math.sin(this.player.yaw),cos=Math.cos(this.player.yaw);
    if(back>.01)pose.forward=-Math.max(0,Math.min(back,this.physics.clearance({x:feet.x,y:feet.y+Math.max(.3,pose.height),z:feet.z},sin,cos,back+.25)-.25));
    const uphill=this.environment.heightAt(feet.x-sin*pose.forward,feet.z-cos*pose.forward)-feet.y;if(uphill>0)pose.height=Math.max(pose.height,uphill+Math.min(.36,.24+uphill));
    this.player.wake=pose;this.ui.setWake(pose.lid,this.wake.phase==='lying'?'rise':this.wake.phase==='rising'?'skip':null);
  }
  /** While the survivor gets up, bare hands push against the real ground in front of them. */
  private wakeHands():boolean{
    const pose=this.player.wake,rise=this.wake.rise,on=!!pose&&this.wake.phase==='rising'&&rise<.86;if(!on){this.held.stroke.other=null;return false;}
    const feet=this.simulation.state.player.position,sin=Math.sin(this.player.yaw),cos=Math.cos(this.player.yaw),under=(side:number)=>Math.max(-.25,Math.min(.25,this.environment.heightAt(feet.x-sin*PALMS.AHEAD+cos*PALMS.SIDE*side,feet.z-cos*PALMS.AHEAD-sin*PALMS.SIDE*side)-feet.y));
    const view={rise,height:pose.height,pitch:this.player.pitch+pose.pitch,forward:pose.forward,ground:[under(1),under(-1)] as const,lens:this.held.lens/Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))};
    this.held.stroke.other=side=>pushUpPose(side,view);return true;
  }
  private fireClock=0;private readonly snowRoofs=new SnowRoofs();
  /** Everything that keeps snow off the ground: buildings, bridges, stations and what the player built. Trees carry their own. */
  private readonly roofs=():THREE.Object3D[]=>[...this.environment.groundForTest(),/* wires shelter nothing and the tunnels lie below */...(this.environment.transportWorks?.root.children??[]).filter(o=>!(o instanceof THREE.Line)&&o!==this.environment.transportWorks?.under),this.worldSurvival.group,this.structures.group];
  private updateSnow(dt:number,weather:NonNullable<GameState['progression']>['weather']):void{
    const cold=this.environment.worldRevision>=6;setSnow(cold?weather.cover??[0]:[0],this.environment.terrain.size,cold?weather.ice:undefined);if(snowLies()&&(this.fireClock-=dt)<=0){this.fireClock=.5;const eye=this.camera.position;let hot:Set<string>|null=null;setFires(ensureProgression(this.simulation.state).stations.filter(s=>s.active&&(isFire(s)||s.kind==='furnace'||s.kind==='largeFurnace'||s.kind==='electricFurnace'&&(hot??=this.furnacePower()).has(s.id))&&Math.hypot(s.position.x-eye.x,s.position.z-eye.z)<60).sort((a,b)=>Math.hypot(a.position.x-eye.x,a.position.z-eye.z)-Math.hypot(b.position.x-eye.x,b.position.z-eye.z)).slice(0,FIRES).map(s=>({...s.position,reach:s.kind==='campStove'?2.5:s.kind==='campfire'?3.4:4})));}
    this.snowRoofs.update(this.renderer,this.camera.position,dt,this.below<3&&(snowLies()||(weather.flakes??0)>0),this.roofs);
  }
  /** Snow lying where the player stands, 0 to 1. */
  private snowHere(p:Vec3):number{const w=ensureProgression(this.simulation.state).weather;return !w.cover||this.environment.worldRevision<6||this.below>0||this.shelter.roof?0:coverAt(w.cover,placeTemperature(p.x,p.y,p.z,this.environment.terrain.size));}
  private updateNature(dt:number,weather:ReturnType<Weather['update']>,live:boolean):void{
    this.weather.setReducedFlashes(this.settings.reduceFlashes||this.reducedMotionQuery.matches);flashes.gain=this.settings.reduceFlashes||this.reducedMotionQuery.matches?REDUCED_FLASH:1;if(!this.environment)return;
    const eye=this.camera.position,wind=(weather.wind-1);this.leaves??=new FallingLeaves(this.scene);
    if(this.environment.worldRevision>=6)this.leaves.update(live||this.menuShown&&!this.menuStill?dt:0,eye,wind,this.settings.quality,this.terrainHeightAt,(x,z,reach)=>this.environment.leafSources(x,z,reach));
    this.updateWater(live||this.menuShown||this.benchmark.running||this.benchmark.previewCamera?dt:0,live);
    this.lastWeather={snow:weather.snow,spell:weather.spell,rain:weather.rain,storm:weather.storm,lightning:weather.lightning,soak:weather.soak,pool:weather.pool,wind:weather.wind};
    this.weather.hits??=at=>this.screen==='playing'&&!this.menuShown&&!this.benchmark.running?this.wildfire?.strike(at)??null:null;this.wildfire?.update(live&&!this.benchmark.running?dt:0,this.elapsed,eye);
    if(!live)return;for(const wave of weather.thunder){const heard=this.audio.thunder(wave);if(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')this.strikeLog.push({...wave,heard,elapsed:this.elapsed});}
    this.heatClock-=dt;if(this.heatClock<=0){this.heatClock=2;this.weather.heat=this.environment.terrain.climateAt(eye.x,eye.z).temperature;}
    const state=this.simulation.state;if(!this.benchmark.running&&refill(this.waterLevels,this.collectorPlaces.map(place=>place.id),state.seed,dt,weather.rain,weather.storm)||this.elapsed-this.waterDrawn>4)this.drawCollectors();
    this.ice?.update(dt);
    const targets=this.weather.dripTargets;targets.length=0;if(weather.rain>.1)for(const {id,index,group} of this.collectorPlaces)if(group.position.distanceToSquared(eye)<90)targets.push(this.collectorDrip.set(group.position.x,group.position.y+barrelWaterHeight(levelOf(this.waterLevels,id,state.seed,index)),group.position.z));
    this.dripClock-=dt;if(targets.length&&this.dripClock<=0){this.dripClock=.09+Math.random()*.34/Math.max(.2,weather.rain);this.audio.emit({cueId:'weather.drip',position:targets[0]!,volume:.5+Math.random()*.5});}
  }
  private lastWeather:Record<string,number>={};private strikeLog:{x:number;z:number;distance:number;heard:boolean;elapsed:number}[]=[];private leaves:FallingLeaves|null=null;private heatClock=0;private readonly collectorDrip=new THREE.Vector3();
  private syncStructures(){this.snowRoofs.change();this.containers?.sync();
    const state=this.simulation.state,standing=new Set(state.structures.map(s=>s.id)),gone=this.lastStructures.filter(s=>!standing.has(s.id));this.lastStructures=[...state.structures];if(gone.length)this.settleStations(gone);for(const id of this.knownStructures.keys())if(!standing.has(id)){this.physics.removeStructure(id);this.interactions.remove(id);this.knownStructures.delete(id);this.itemPhysics?.wake(this.simulation.state.player.position,14,state.drops);}this.structures.sync(this.benchmarkStage.structures.length?[...state.structures,...this.benchmarkStage.structures]:state.structures);this.environment.coverGrass(state.structures);
    for(const s of state.structures){const signature=`${s.open??false}|${s.flipped??false}|${structureGrade(s)}|${this.structures.posts(s)}`;if(!this.knownStructures.has(s.id)||this.knownStructures.get(s.id)!==signature){this.physics.setStructure(s.id,this.structures.boxes(s));this.knownStructures.set(s.id,signature);}
      const existing=this.interactions.entries.get(s.id);if(existing)existing.object=this.structures.objects.get(s.id)!;else this.interactions.register({id:s.id,kind:'structure',object:this.structures.objects.get(s.id)!,position:()=>s.position,enabled:()=>this.activeItem()==='hammer'||opens(s.pieceType),info:()=>this.activeItem()==='hammer'?{title:pieceTitle(s.pieceType),action:'',key:'RMB',structure:{grade:structureGrade(s),currentHealth:structureCurrentHealth(s),maxHealth:structureMaxHealth(s)}}:{title:s.pieceType==='shutter'?'Shutter':s.pieceType==='hatch'?'Hatch':'Timber door',action:s.locked?'LOCKED':s.open?'CLOSE':'OPEN',key:keyLabel(this.settings.keybinds.interact),detail:s.locked?'Unlock with the builder’s hammer':''},interact:()=>{if(this.activeItem()==='hammer')return;if(s.locked){this.ui.notify('Door is locked · use the builder’s hammer to unlock it');return;}if(this.simulation.toggleDoor(s.id)){this.syncStructures();this.audio.play('door',s.position);}}});}
  }
  private lastStructures:Structure[]=[];
  /** What stood on a removed floor comes down with it, contents included. */
  private settleStations(gone:readonly Structure[]):void{
    const state=this.simulation.state,stations=ensureProgression(state).stations;if(!gone.some(piece=>this.knownStructures.has(piece.id)))return;
    const moved=new Set(settleStations(stations,gone,state.structures,(x,z)=>this.environment.heightAt(x,z)));if(!moved.size)return;
    // The rest of the game knows a station by where it stands: taking the moved ones out and back in puts everything in its new place.
    const all=[...stations];stations.splice(0,stations.length,...all.filter(s=>!moved.has(s.id)));this.syncStations();stations.splice(0,stations.length,...all);this.syncStations();
    for(const s of stations)if(moved.has(s.id))this.impactFx.burst(s.position,'build',.8);
  }
  private secureHomesteadDoor(structure:Structure):boolean{if(structure.pieceType!=='door'||!homesteadOwner(ensureProgression(this.simulation.state).stations,structure.position))return false;structure.open=false;structure.locked=true;return true;}
  private syncWorldItems(){this.worldItems.sync(this.simulation.state.drops);this.itemPhysics?.sync(this.simulation.state.drops);for(const [id,entry] of this.interactions.entries)if(entry.kind==='drop'&&!this.worldItems.objects.has(id))this.interactions.remove(id);for(const drop of this.simulation.state.drops){if(this.interactions.entries.has(drop.id))continue;this.interactions.register({id:drop.id,kind:'drop',object:this.worldItems.objects.get(drop.id)!,position:()=>drop.position,enabled:()=>true,info:()=>({title:ITEMS[drop.stack.itemId].displayName,action:`PICK UP ×${drop.stack.count}`,key:keyLabel(this.settings.keybinds.interact)}),interact:()=>{if(this.simulation.pickup(drop.id)){this.audio.play('pickup');this.syncWorldItems();this.syncHeld();}}});}}
  private dropPosition():Vec3{this.camera.getWorldDirection(this.direction);const p=this.simulation.state.player.position;if(this.below>=0)return{x:p.x+this.direction.x*.5,y:p.y+.4,z:p.z+this.direction.z*.5};const x=p.x+this.direction.x*1.4,z=p.z+this.direction.z*1.4;return {x,y:Math.max(p.y,this.environment.heightAt(x,z))+.05,z};}
  private updateBuild(){
    /* nothing is built in the metro */if(this.below>=0){this.candidate=null;this.stationPlacement=null;this.structures.preview(null);this.stationRenderer.preview(null);return;}
    if(this.updateStationPreview()){this.candidate=null;this.structures.preview(null);return;}
    if(!this.building){this.candidate=null;this.structures.preview(null);return;}
    this.ray.setFromCamera(this.screenCenter,this.camera);this.ray.far=BUILD.MAX_DISTANCE;const hits=this.ray.intersectObjects([this.groundMesh,...this.structures.objects.values()],true);
    if(hits.length)this.targetPoint.copy(hits[0].point);else{this.camera.getWorldDirection(this.direction);this.targetPoint.copy(this.camera.position).addScaledVector(this.direction,5);this.targetPoint.y=this.environment.heightAt(this.targetPoint.x,this.targetPoint.z);}
    const c=findBuildCandidate(this.buildPiece,this.targetPoint,this.buildRotation,this.simulation.state.structures,(x,z)=>this.environment.heightAt(x,z),id=>this.simulation.count(id),this.simulation.state.player.position);
    if(!hits.length&&this.camera.getWorldDirection(this.direction).y>.16){c.valid=false;c.reason='Aim at the ground or an attachment socket';}
    if(c.valid&&this.ship?.holds(c.position,4)){c.valid=false;c.reason=this.settings.language==='cs'?'Na lodi se nestaví':'No building on the ship';}
    if(c.valid&&this.harbor?.forbidsBuilding(c.position)){c.valid=false;c.reason=this.settings.language==='cs'?'Tak blízko přístavu se nestaví':'No building this close to the Harbor';}
    if(c.valid&&this.outpost?.forbidsBuilding(c.position)){c.valid=false;c.reason=this.settings.language==='cs'?'Tak blízko Outpostu se nestaví':'No building this close to the Outpost';}
    if(c.valid&&GROUND_PIECES.has(c.pieceType)){
      const obstacles=this.buildCollisionCandidates;obstacles.length=0;for(const prop of this.environment.colliders)obstacles.push(prop);for(const station of ensureProgression(this.simulation.state).stations)for(const prop of this.stationRenderer.boxes(station))obstacles.push(prop);for(const prop of this.worldSurvival.collisionBoxes())obstacles.push(prop);
      for(const prop of obstacles){if(prop.nodeId&&this.simulation.state.nodeChanges[prop.nodeId]===0)continue;if(Math.abs(prop.position.x-c.position.x)<BUILD.SIZE/2+prop.halfExtents.x-.15&&Math.abs(prop.position.z-c.position.z)<BUILD.SIZE/2+prop.halfExtents.z-.15&&prop.position.y+prop.halfExtents.y>c.position.y&&prop.position.y-prop.halfExtents.y<c.position.y+BUILD.FOUNDATION_HEIGHT+1){c.valid=false;c.reason='Obstructed by a tree or rock';break;}}
    }
    this.candidate=c;this.structures.preview(c);
  }
  private station(id:string){return ensureProgression(this.simulation.state).stations.find(s=>s.id===id);}
  private layOutMeal(id:string,recipeId:string){
    const s=this.station(id),recipe=cookRecipe(recipeId),cs=this.settings.language==='cs';if(!s||s.kind!=='cookingBench'||!recipe)return;const pack=this.simulation.state.inventory.map(stack=>stack?{...stack}:null),bench=s.inventory.map(stack=>stack?{...stack}:null),missing=layOut(pack,bench,recipe);
    if(missing.length){const names=missing.map(need=>need==='water'?(cs?'voda':'water'):itemName(need,this.settings.language)).join(', ');this.ui.notify(this.settings.language==='cs'?`Chybí nebo se nevejde: ${names}`:`Missing or no room: ${names}`);return;}
    if(!this.simulation.fitsQueue(pack)){this.ui.notify(this.settings.language==='cs'?'Místo v batohu je vyhrazené pro výrobu':'Pack space is reserved for crafting');return;}
    this.simulation.state.inventory=pack;s.inventory=bench;s.active=true;this.audio.emit({cueId:'foley.item.move'});this.syncHeld();
  }
  /** A workbench has nothing to store: it opens straight on its research tree. */
  private showStation(s:Station):void{this.stationUI.sleep=sleepHours(this.simulation.state.timeOfDay)>0;if(s.kind.startsWith('workbench')){this.stationUI.close();this.techTreeUI.open(s,this.simulation.state);return;}this.stationUI.open(s,this.simulation.state.inventory,ensureProgression(this.simulation.state).stations,this.simulation.state.structures,this.stationPoiLabel(s));}
  private railCargo:RailCargo|null=null;
  /** Window for the goods of wagons and boats. */
  private cargoPanel():RailCargo{return this.railCargo??=new RailCargo(this.uiContainer,{pack:()=>this.simulation.state.inventory,language:()=>this.settings.language,close:()=>this.closeCargo(),store:c=>this.rail?.storeFor(c)??null,shift:(from,to)=>{if(!moveFreight(from,to)){this.ui.notify(this.settings.language==='cs'?'Nic z toho se tam nevejde':'None of it fits there');return;}this.audio.emit({cueId:'foley.crate'});this.rail?.reload(from.id);this.rail?.reload(to.id);},move:(c,item,count,load)=>{const pack=this.simulation.state.inventory,n=load?loadCargo(pack,c,item,count):unloadCargo(pack,c,item,count,p=>this.simulation.fitsQueue(p));if(!n){this.ui.notify(this.settings.language==='cs'?(load?'Vůz je plný':'V batohu není místo'):(load?'The wagon is full':'No room in the pack'));return;}this.audio.emit({cueId:'foley.item.move'});this.rail?.reload(c.id);this.syncHeld();}});}
  private trade:TradePanel|null=null;private outpost:OutpostService|null=null;
  private wildfire:WildfireService|null=null;
  /** Fires in the woods. None in a benchmark, whose storms must look the same every time. */
  private startWildfire():void{
    this.wildfire=new WildfireService(this.scene,{state:()=>this.simulation.state,air:()=>({rain:this.lastWeather.rain??0,soak:this.lastWeather.soak??0,wind:this.environment.windNow,snow:(x,y,z)=>{const cover=ensureProgression(this.simulation.state).weather.cover;return cover?coverAt(cover,placeTemperature(x,y,z,this.environment.terrain.size)):0;}}),daylight:()=>this.environment.atmosphere.daylightAmount,trees:(x,z,r)=>this.environment.standingTrees(x,z,r),stands:id=>this.environment.treeStands(id),guarded:(x,z)=>this.outpost?.forbidsBuilding({x,z})?0:Infinity,notify:text=>this.ui.notify(text),cs:()=>this.settings.language==='cs',sound:(cueId,position,volume)=>void this.audio.emit({cueId,position,...(volume===undefined?{}:{volume})}),save:()=>this.save(false,false)});

  }
  private notebook:NotebookPanel|null=null;private field:FieldService|null=null;
  private closeNotebook():void{this.notebook?.close();this.setScreen('playing',false);}
  /** The notebook, the prospecting kit and the radio. */
  private startField():void{
    const cs=()=>this.settings.language==='cs',nodes=new Map(this.environment.nodes.map(n=>[n.id,n]));this.notebook??=new NotebookPanel(this.uiContainer,{state:()=>this.simulation.state,language:()=>this.settings.language,left:id=>nodes.get(id)?.remaining??0,mark:(x,z,name)=>{ensureProgression(this.simulation.state).waypoint={x,z};this.audio.play('ui');this.ui.notify(cs()?`Cíl na mapě: ${name}`:`Marked on the map: ${name}`);this.save(false,false);},tasks:()=>MISSION_SHOPS.flatMap(shop=>{if(!missionOf(this.simulation.state,shop))return[];const e=this.errand(shop);return[{title:e.title,detail:`${e.detail} · +${e.reward} ${itemName('scrap',this.settings.language)}`,ready:e.state==='ready'}];}),close:()=>this.closeNotebook()});
    this.field=new FieldService({ui:this.uiContainer,state:()=>this.simulation.state,cs,has:item=>this.simulation.count(item)>0,held:()=>this.activeItem()??null,nodes:()=>this.environment.nodes,actors:()=>this.wildlife.actors,horses:()=>this.horse?.report()??[],camera:this.camera,glass:()=>this.glassAmount,clear:actor=>this.wildlifeHasLineOfSight(actor),
      earth:()=>{const p=this.simulation.state.player.position;return this.below<0&&!this.flyMode&&!this.sea?.inside&&this.player.depth<.4&&!this.sea?.onDeck(p)&&!this.ship?.holds(p)&&!this.craft?.driving&&!this.onWheels&&p.y<this.environment.heightAt(p.x,p.z)+1.1;},speed:()=>this.player.speed,track:(x,z)=>this.tracks?.nearest(x,z,1.1)??null,name:s=>s==='horse'?cs()?'Kůň':'Horse':targetText(SPECIES[s as WildlifeSpecies].name,cs()),storm:()=>this.lastWeather.storm??0,
      wear:item=>{const slot=this.simulation.state.activeSlot;if(this.simulation.state.inventory[slot]?.itemId===item&&this.simulation.wearItem(slot,1))this.syncHeld();},notify:text=>this.ui.notify(text),sound:(cueId,volume)=>{if(cueId==='ui.error')this.audio.play('error');else void this.audio.emit({cueId,...(volume===undefined?{}:{volume})});},save:()=>this.save(false,false),open:()=>{this.setScreen('station');this.notebook!.open();}});
  }
  private closeTrade():void{this.trade?.close();this.setScreen('playing',false);}
  /** Shops, people and the peace of the trading post, in worlds that have one. */
  private startOutpost():void{
    const site=OutpostService.at(this.environment.sites);if(!site){this.wildlife.keepOut=null;this.wildlife.sheltered=false;return;}
    this.outpost=new OutpostService(site,{scene:this.scene,interactions:this.interactions,wildlife:this.wildlife,state:()=>this.simulation.state,cs:()=>this.settings.language==='cs',key:()=>keyLabel(this.settings.keybinds.interact),notify:(cs,en)=>this.ui.notify(this.settings.language==='cs'?cs:en),sound:(cueId,position)=>{if(cueId==='ui.error')this.audio.play('error');else if(cueId==='vault.alarm')this.audio.play('alarm');else void this.audio.emit({cueId,position});},save:()=>this.save(false,false),
      open:shop=>{this.trade??=new TradePanel(this.uiContainer,{state:()=>this.simulation.state,count:item=>this.simulation.count(item),language:()=>this.settings.language,close:()=>this.closeTrade(),trade:offer=>this.makeTrade(offer),errand:shop=>this.errand(shop),errandDo:(shop,what)=>this.errandDo(shop,what)});this.setScreen('station');this.trade.open(shop);},
      talk:shop=>{const s=this.simulation.state,e=this.errand(shop);return{ready:e.state==='ready',busy:e.state==='open',offers:e.state==='offer',hurt:s.player.stats.health<45,night:this.environment.atmosphere.daylightAmount<.25,storm:(this.lastWeather.storm??0)>.4,rain:(this.lastWeather.rain??0)>.3,ship:s.progression?.cargoShip?.stage==='anchored'};},say:(name,text)=>(this.speech??=new SpeechLine(this.uiContainer)).say(name,text),
      clear:(from,to)=>{const wall=this.physics.shotHit(from,to);return !wall;},eye:()=>this.camera.position,shoot:(actor,hit,roll)=>{this.ballistics.npc(actor,hit,roll);if(hit&&!this.ballistics.takes(12,'projectile',actor.id))this.hurtBy(12,'projectile',actor.id);}});
    this.wildlife.keepOut=this.outpost.keepOut;
  }
  private speech:SpeechLine|null=null;private visitClock=0;
  private readonly missionWorld:MissionWorld={crates:()=>this.containers?.errandCrates(this.outpost?.site??this.simulation.state.player.position)??[],places:()=>this.environment.sites.flatMap(s=>{const name=VISITS[s.kind];return name?[{id:s.id,x:s.x,z:s.z,name}]:[];})};
  private missionStep(event:MissionEvent):void{
    for(const shop of noteMission(this.simulation.state,event)){const e=this.errand(shop);this.audio.play('ui');this.ui.notify(this.settings.language==='cs'?`Úkol: ${e.title}${e.state==='ready'?' · hotovo, vrať se na Outpost':` · ${e.detail}`}`:`Errand: ${e.title}${e.state==='ready'?' · done, return to the Outpost':` · ${e.detail}`}`);this.save(false,false);}
  }
  private errand(shop:MissionShop):{title:string;detail:string;reward:number;state:'offer'|'open'|'ready'|'none'}{
    const cs=this.settings.language==='cs',lang=this.settings.language,s=this.simulation.state,own=missionOf(s,shop),t=own??missionOffer(s,shop,this.missionWorld),count=(item:ItemId)=>this.simulation.count(item);
    if(!t){const wait=missionWait(s,shop);return{title:cs?'Teď nic nepotřebuje':'Nothing to do now',detail:wait>0?cs?`Zeptej se znovu za ${Math.ceil(wait/60)} min`:`Ask again in ${Math.ceil(wait/60)} min`:'',reward:0,state:'none'};}
    const goods=t.item?`${t.need}× ${itemName(t.item,lang)}`:'',where=t.place?`${Math.round(Math.hypot(t.place.x-s.player.position.x,t.place.z-s.player.position.z)/10)*10} m ${ROSE[lang][roseTo(s.player.position,t.place)]}`:'',species=t.species?targetText(SPECIES[t.species].name,cs):'';
    const title=t.kind==='deliver'?`${cs?'Přines':'Bring'} ${goods}`:t.kind==='fish'?`${cs?'Ulov':'Catch'} ${t.need}× ${CATCH[t.fish!][cs?'cs':'en']}`:t.kind==='trophy'?`${cs?'Ulov':'Hunt'}: ${species} · ${goods}`:t.kind==='crate'?`${cs?'Najdi a otevři bednu':'Find and open crate'} ${cargoCode(t.place!.id)}`:`${cs?'Obhlédni místo':'Look at the place'}: ${t.place!.name?.[cs?1:0]??''}`;
    const detail=t.kind==='deliver'?`${cs?'máš':'you have'} ${count(t.item!)} / ${t.need}`:t.kind==='fish'?`${cs?'uloveno':'caught'} ${t.have} / ${t.need} · ${cs?'ryby si necháš':'the fish are yours'}`:t.kind==='trophy'?`${cs?'lov':'hunt'} ${t.have} / 1 · ${cs?'kůže':'hides'} ${count(t.item!)} / ${t.need}`:t.have?cs?'splněno':'done':where;
    return{title,detail,reward:t.reward,state:!own?'offer':missionReady(t,count)?'ready':'open'};
  }
  private errandDo(shop:MissionShop,what:'take'|'finish'|'drop'):void{
    const sim=this.simulation,s=sim.state,cs=this.settings.language==='cs';
    if(what==='take'){const t=takeMission(s,shop,this.missionWorld);if(!t)return;if(t.place)ensureProgression(s).waypoint={x:t.place.x,z:t.place.z};this.audio.play('ui');this.ui.notify(t.place?'Errand accepted · the goal is on the map':'Errand accepted · the notebook lists it too');}
    else if(what==='drop'){dropMission(s,shop);this.audio.play('ui');}
    else{const result=finishMission(s,shop,this.purse());if(result!=='done'){this.audio.play('error');this.ui.notify(result==='full'?'No room in the pack':'Something is still missing');return;}this.audio.play('pickup');this.ui.notify(cs?'Úkol splněn':'Errand done');}
    this.syncHeld();this.ui.refreshInventory();this.save(false,false);
  }
  private purse():Purse{const sim=this.simulation;return{count:item=>sim.count(item),take:(item,n)=>sim.removeItem(item,n),give:(item,n)=>{const pack=copyInventory(sim.state.inventory);if(insertItem(pack,item,n)>0||!sim.fitsQueue(pack))return false;sim.addItem(item,n);return true;}};}
  private makeTrade(offer:Offer):void{
    const sim=this.simulation,cs=this.settings.language==='cs',result=trade(sim.state,offer,this.purse());
    if(result!=='done'){const text=result==='full'?(cs?'V batohu není místo':'No room in the pack'):result==='sold-out'?(cs?'Do příští dodávky je konec':'Nothing left until the next delivery'):cs?'Na to nemáš dost':'You do not have enough';this.audio.play('error');this.ui.notify(text);return;}
    this.audio.emit({cueId:'foley.item.move'});this.syncHeld();this.save(false,false);
  }
  private closeCargo():void{this.railCargo?.close();this.setScreen('playing',false);}
  private closeTechTree(){this.techReturnCursorFree=true;this.techTreeUI.close();this.openStation=null;
    // A pointer-lock request from entering play can complete after the workbench opens.
    // Closing the tree must leave the cursor free until the player explicitly clicks.
    if(this.input.locked||document.pointerLockElement===this.canvas){this.screenTransitionUnlock.expectNext();this.input.release();}
    this.setScreen('playing',false);
    setTimeout(()=>{if(this.screen==='playing'&&document.pointerLockElement!==this.canvas)this.canvas.focus({preventScroll:true});},0);
  }
  private sleepIn(id:string):void{
    const state=this.simulation.state,bed=this.station(id),p=state.player.position;if(bed?.kind!=='fieldBed')return;
    if(this.wildlife.actors.some(actor=>actor.state!=='dead'&&['chase','attack','raid','investigate','warn'].includes(actor.state)&&Math.hypot(actor.position.x-p.x,actor.position.z-p.z)<SLEEP.DANGER)){this.ui.notify('You cannot sleep now · something is after you');return;}
    if(!this.simulation.sleep())return;this.stationUI.close();this.openStation=null;this.setScreen('playing');this.ui.playRespawnFade();this.ui.notify('You slept through the night');this.syncStations();this.save(false,false);
  }
  /** An empty light station goes back into the pack. */
  private carryStation(id:string):void{
    const progress=ensureProgression(this.simulation.state),s=this.station(id);if(!s||s.public||!CARRIED_BACK.has(s.kind)||s.inventory.some(Boolean)||s.job||s.health!==undefined||gardenOf(s)?.plots.some(Boolean))return;this.garden.forget(id);
    if(this.simulation.addItem(s.kind as ItemId,1)>0){this.ui.notify('Inventory is full');return;}
    progress.stations.splice(progress.stations.indexOf(s),1);if(progress.spawnId===id)delete progress.spawnId;this.stationUI.close();this.openStation=null;this.syncStations();this.syncHeld();this.audio.play('pickup');this.setScreen('playing');this.save(false,false);
  }
  private readonly ladderTop=(p:Vec3,towards:{x:number;z:number}):number|null=>{const height=STATIONS.woodenLadder.size[1],s=ladderAt(ensureProgression(this.simulation.state).stations,p,height);if(!s)return this.rail?.ladder(p,towards)??null;const dx=s.position.x-p.x,dz=s.position.z-p.z;return p.y>s.position.y+.15||dx*towards.x+dz*towards.z>.05?s.position.y+height:null;};
  private consumeDisposable(s:Station):void{
    const removed=consumeEmptyContainer(this.simulation.state,s.id);if(!removed)return;
    const eventResolved=resolveWashedAshoreEvent(this.simulation.state,s.id),signalResolved=resolveRadioSignalEvent(this.simulation.state,s.id),dropResolved=resolveAirDrop(this.simulation.state,s.id);this.stationUI.close();this.openStation=null;this.stationRenderer.collapseContainer(s.id);this.syncStations();this.audio.play('pickup');this.ui.notify(removed.kind==='deathbag'?'Lost Pack recovered':eventResolved?'Washed-ashore cargo recovered':dropResolved?(this.settings.language==='cs'?'Zásoby z letadla zajištěny':'Supply drop recovered'):signalResolved?(this.settings.language==='cs'?'Zásoby z rádiového signálu zajištěny':'Relay signal cache recovered'):'Salvage cache emptied');this.save(false,false);
    if(this.screen==='station')this.setScreen('playing');
  }
  private stationPoi(s:Station){return this.worldSurvival.pois.find(poi=>s.id.endsWith(poi.id))??null;}
  private stationPoiLabel(s:Station){const poi=this.stationPoi(s);return poi?poiName(this.settings.language,poi.kind):null;}
  private readonly garden=new GardenService({simulation:()=>this.simulation,settings:()=>this.settings,held:()=>this.activeItem()??undefined,notify:text=>this.ui.notify(text),key:()=>keyLabel(this.settings.keybinds.interact),sound:(cueId,p)=>this.audio.emit({cueId,position:{x:p.x,y:p.y+.5,z:p.z}}),hand:()=>this.held.hit(),changed:()=>{this.syncHeld();this.save(false,false);},open:s=>{this.openStation=s.id;this.setScreen('station');this.showStation(s);},splash:(p,kind)=>this.impactFx.burst({x:p.x,y:p.y+.5,z:p.z},kind==='water'?'dust':'fiber',.6),roofOver:p=>this.physics.rainSurfaceAt(p.x,p.z,p.y+20.4,19.6,this.skyPoint,this.skyNormal)&&this.skyPoint.y>p.y+.9,freezing:p=>this.environment.worldRevision>=6&&frozenShare(placeTemperature(p.x,p.y,p.z,this.environment.terrain.size),ensureProgression(this.simulation.state).weather.spell??0)>.5});
  private gardenView:GardenRenderer|null=null;
  private stationPromptInfo(s:Station){
    if(isPlanter(s.kind))return this.garden.prompt(s);
    const cs=this.settings.language==='cs',poi=this.stationPoiLabel(s),radio=isRadioSignalStationId(s.id),washed=isWashedAshoreStationId(s.id),dropped=isAirDropId(s.id),occupied=s.inventory.filter(Boolean).length;
    const title=dropped?(cs?'Zásoby z letadla':'Supply drop'):radio?(cs?'Rádiová zásilka':'Encrypted relay cache'):washed?(cs?'Náklad vyplavený na břeh':'Washed-ashore cargo'):s.kind==='loot'?(cs?'Polní zásobník':'Field salvage cache'):s.kind==='secureCache'?(cs?'Zapečetěná zásobní schránka':'Sealed salvage case'):s.kind==='deathbag'?(cs?'Ztracený batoh':'Lost Pack'):STATIONS[s.kind].name;
    const detail=dropped?(cs?`Shozeno na padáku · ${occupied}/${s.inventory.length} míst obsazeno`:`Dropped by parachute · ${occupied}/${s.inventory.length} slots occupied`):radio?(cs?'Zachycený signál · technické součástky':'Recovered transmission · technical salvage'):washed?(cs?'Trosky po bouři · cenná kořist':'Storm debris · high-value salvage'):s.kind==='secureCache'&&s.locked?(cs?`${poi?`${poi} · `:''}Je potřeba přístupová karta z rádiového stanoviště`:`${poi?`${poi} · `:''}Requires a relay access card`):s.kind==='loot'?(cs?`${poi?`${poi} · `:''}${occupied}/${s.inventory.length} míst obsazeno`:`${poi?`${poi} · `:''}${occupied}/${s.inventory.length} slots occupied`):s.kind==='secureCache'?(cs?`${poi?`${poi} · `:''}Odemčeno · ${occupied}/${s.inventory.length} míst obsazeno`:`${poi?`${poi} · `:''}Unlocked · ${occupied}/${s.inventory.length} slots occupied`):s.kind==='deathbag'?(cs?`${occupied}/${s.inventory.length} míst obsazeno`:`${occupied}/${s.inventory.length} slots occupied`):s.kind==='homesteadCore'?(cs?'Zajištěné území · zamyká dveře samo':'Claimed area · auto-secures doors'):s.kind==='rainCollector'?(cs?`Voda ${Math.round((s.level??0)*100)} % · plní ji déšť`:`Water ${Math.round((s.level??0)*100)}% · filled by rain`):s.kind==='woodenSign'?s.text??'':'';
    if(s.kind==='rainCollector'&&(s.level??0)>=DRINK){const held=this.activeItem();return {title,action:holdsTank(held)?(cs?'NAPLNIT NÁDOBU':'FILL IT UP'):held==='emptyCanteen'?(cs?'NAPLNIT VAK':'FILL THE POUCH'):cs?'NAPÍT SE':'DRINK FRESH WATER',key:keyLabel(this.settings.keybinds.interact),detail};}
    return {title,action:radio||washed?'RECOVER':s.kind==='secureCache'&&s.locked?(this.simulation.count('relayAccessCard')?'UNLOCK':'LOCKED'):s.kind==='homesteadCore'?(cs?'ZOBRAZIT MAJETEK':'VIEW PROPERTY'):cs?'OTEVŘÍT':'OPEN',key:keyLabel(this.settings.keybinds.interact),detail};
  }
  private syncStations(){const stations=ensureProgression(this.simulation.state).stations,ids=new Set(stations.map(s=>s.id));for(const id of [...this.stationIds])if(!ids.has(id)){this.stationIds.delete(id);this.environment.uncoverArea('station:'+id);this.interactions.remove(id);this.physics?.removeStructure(id);}this.stationRenderer.sync(this.benchmarkStage.stations.length?[...stations,...this.benchmarkStage.stations]:stations);for(const s of stations)if(!this.stationIds.has(s.id)){this.stationIds.add(s.id);const size=STATIONS[s.kind].size;this.environment.coverArea('station:'+s.id,s.position,size[0]+.25,size[2]+.25,s.rotation);this.physics.setStructure(s.id,this.stationRenderer.boxes(s));this.interactions.register({id:s.id,kind:'station',object:this.stationRenderer.objects.get(s.id)!,position:()=>s.position,enabled:()=>true,info:()=>s.kind==='zipPost'&&this.zip?this.zip.info(s,keyLabel(this.settings.keybinds.interact),keyLabel(this.settings.keybinds.sprint)):this.stationPromptInfo(s),interact:()=>{if(isPlanter(s.kind)){this.garden.use(s);return;}if(s.kind==='zipPost'&&this.zip&&!this.input.down(this.settings.keybinds.sprint)){this.zip.start(s);return;}if(s.kind==='secureCache'&&s.locked){if(this.simulation.testingMode)s.locked=false;else{if(!this.simulation.removeItem('relayAccessCard',1)){this.ui.notify('Sealed case · recover a relay access card from a scavenger');return;}s.locked=false;this.ui.notify('Relay case unlocked');this.save(false,false);}}if(s.kind==='rainCollector'&&(s.level??0)>=DRINK){this.drawWater(s.position,()=>s.level??0,amount=>{if((s.level??0)+1e-6<amount)return false;s.level=Math.max(0,(s.level??0)-amount);return true;});return;}this.openStation=s.id;this.setScreen('station');this.showStation(s);}});}}
  /** What the electric thing in the hand or under the crosshair joins, and how far its switch reaches. */
  private surroundClock=0;private readonly heatSeen:{x:number;y:number;z:number;wide:number}[]=[];
  /** Four times a second: piles in the sea that the waves break round, and hot air above burning furnaces that nothing hides. */
  private updateSurroundings(dt:number):void{
    this.surroundClock-=dt;if(this.surroundClock<=0){this.surroundClock=.25;const eye=this.camera.position,near=<T extends {x:number;z:number}>(list:T[],reach:number)=>list.map(p=>({p,d:Math.hypot(p.x-eye.x,p.z-eye.z)})).filter(o=>o.d<reach).sort((a,b)=>a.d-b.d).map(o=>o.p);
      const piles:{x:number;z:number;r:number}[]=[];for(const rig of this.environment.rigs){const {legAt,legR}=rigLayout(rig);for(const x of [-1,1])for(const z of [-1,1]){const p=rigWorld(rig,x*legAt,0,z*legAt);piles.push({x:p.x,z:p.z,r:legR});}}
      for(const s of this.simulation.state.structures)if(s.pieceType==='pileFoundation'&&Math.hypot(s.position.x-eye.x,s.position.z-eye.z)<60)for(const q of pieceCorners(s)){const p={x:s.position.x+(q.x-s.position.x)*.92,z:s.position.z+(q.z-s.position.z)*.92};if(this.terrainHeightAt(p.x,p.z)<-.05)piles.push({...p,r:.13});}
      setPiles(near(piles,240));
      this.heatSeen.length=0;if(!this.menuStill)for(const s of near(ensureProgression(this.simulation.state).stations.filter(s=>HEAT_WIDE[s.kind]).map(s=>({...s.position,s})),HEAT_REACH).map(o=>o.s)){if(this.heatSeen.length===HEATS)break;if(stationStatus(s,s.kind!=='electricFurnace'||this.furnacePower().has(s.id))!=='PROCESSING')continue;const at={x:s.position.x,y:s.position.y+STATIONS[s.kind].size[1]+.12,z:s.position.z};if(this.physics.wallBetween(eye,at)===Infinity)this.heatSeen.push({...at,wide:HEAT_WIDE[s.kind]!});}
    }
    this.postFX.setHeat(this.heatSeen,this.elapsed);
  }
  private furnacePower():Set<string>{return poweredIds(ensureProgression(this.simulation.state).stations,['electricFurnace']);}
  /** What the open map shows of this moment: the sky, what burns or shines, and the wires of the player. */
  private mapLive():ReturnType<NonNullable<IslandMap['live']>>{
    const e=this.environment,state=this.simulation.state,progress=ensureProgression(state),w=progress.weather,powered=poweredIds(progress.stations,MAP_LAMPS),lights:MapLight[]=[];
    for(const s of progress.stations){const {x,z}=s.position;if(powered.has(s.id)&&s.kind!=='electricFurnace')lights.push({x,z,kind:'lamp'});else if(MAP_FIRES.has(s.kind)&&/^(ON|PROCESSING)$/.test(stationStatus(s,s.kind!=='electricFurnace'||powered.has(s.id))))lights.push({x,z,kind:'fire'});}
    if(progress.placePower?.on)for(const s of e.sites){if(s.kind===PETROL_STATION||s.kind===SUBSTATION)lights.push({x:s.x,z:s.z,kind:'place'});else if(s.kind===LIGHTHOUSE&&lighthouseLit(state))lights.push({x:s.x,z:s.z,kind:'lighthouse'});}
    const lines=powerNetworks(progress.stations).filter(n=>n.live).flatMap(n=>{const members=new Set(n.members);return progress.stations.filter(s=>s.kind==='powerSwitch'&&s.active).flatMap(s=>wiredTo('powerSwitch',s.position,progress.stations).filter(m=>members.has(m)).map(m=>({a:s.position,b:m.position})));});
    return{sky:{daylight:e.atmosphere.daylightAmount,timeOfDay:state.timeOfDay,rain:w.kind==='snow'?0:w.rain??0,storm:w.storm??0,snow:w.flakes??0,blend:w.blend,wind:e.windNow,...(w.cover&&e.worldRevision>=6?{snowCover:w.cover}:{})},lights,lines,structures:state.structures,still:this.menuStill};
  }
  private updatePowerLinks():void{
    const place=this.stationPlacement,aimed=!place&&this.interactions.current?.kind==='station'?this.station(this.interactions.current.id):undefined,kind=place?.kind??aimed?.kind,at=place?.position??aimed?.position;
    const home=kind==='homesteadCore';if(!kind||!at||!home&&!isElectric(kind)){this.stationRenderer.showLinks(null);return;}
    // The ring of the beacon is the land it claims, that of everything electric the reach of a switch.
    this.stationRenderer.showLinks(at,isElectric(kind)?wiredTo(kind,at,ensureProgression(this.simulation.state).stations):[],(x,z)=>this.environment.heightAt(x,z),home?HOMESTEAD_RADIUS:undefined);
  }
  private updateStationPreview(){const item=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId;const kind=item&&STATION_KINDS.includes(item as StationKind)?item as StationKind:null;if(!kind||!isPlaceableStationKind(kind)){this.stationPlacement=null;this.stationRenderer.preview(null);return false;}this.ray.setFromCamera(this.screenCenter,this.camera);this.ray.far=5;const hit=this.ray.intersectObjects([this.groundMesh,...this.structures.objects.values()],true)[0];const position=hit?.point.clone()??this.camera.position.clone().addScaledVector(this.camera.getWorldDirection(this.direction),3);if(kind==='wallLamp'){const normal=hit?.face?.normal.clone().transformDirection(hit.object.matrixWorld),wall=!!normal&&Math.abs(normal.y)<.3&&hit!.object!==this.groundMesh;const rotation=normal?Math.atan2(normal.x,normal.z):this.buildRotation;if(normal)position.addScaledVector(normal,.004);const free=!ensureProgression(this.simulation.state).stations.some(s=>Math.hypot(s.position.x-position.x,s.position.y-position.y,s.position.z-position.z)<.3);this.stationPlacement={kind,position,valid:wall&&free,rotation};this.stationRenderer.preview(kind,position,rotation,wall&&free);return true;}
    const valid=!!hit&&hit.face!==null&&Math.abs(hit.face?.normal.y??0)>.7&&this.stationCanPlace(kind,position),wheel=kind==='waterWheel'?wheelSpot(this.environment.terrain.fresh,position,position.y):null,rotation=wheel?.rotation??this.buildRotation;this.stationPlacement={kind,position,valid,...(wheel?{rotation}:{})};this.stationRenderer.preview(kind,position,rotation,valid);return true;}
  private readonly skyPoint=new THREE.Vector3();private readonly skyNormal=new THREE.Vector3();
  private stationCanPlace(kind:StationKind,p:Vec3){const [w,h,d]=STATIONS[kind].size;if(this.outpost?.forbidsBuilding(p)||this.harbor?.forbidsBuilding(p)||this.ship?.holds(p,2)||isPlanter(kind)&&!this.garden.mayPlace(p))return false;if(OPEN_SKY.has(kind)&&this.physics.rainSurfaceAt(p.x,p.z,p.y+h+20,h+20.5,this.skyPoint,this.skyNormal)&&this.skyPoint.y>p.y+.6)return false;if(kind==='fishTrap'?!fishingSpot(this.environment.terrain.fresh,p.x,p.z,(x,z)=>this.environment.heightAt(x,z)):kind==='waterWheel'?!wheelSpot(this.environment.terrain.fresh,p,p.y):p.y<0)return false;if(Math.hypot(p.x-this.simulation.state.player.position.x,p.z-this.simulation.state.player.position.z)<1.1)return false;for(const s of ensureProgression(this.simulation.state).stations){const size=STATIONS[s.kind].size;if(Math.hypot(s.position.x-p.x,s.position.z-p.z)<Math.hypot(w,d)/2+Math.hypot(size[0],size[2])/2&&Math.abs(s.position.y-p.y)<h)return false;}for(const c of [...this.environment.colliders,...this.simulation.state.structures.flatMap(s=>this.structures.boxes(s)),...this.worldSurvival.collisionBoxes()]){if(c.nodeId&&this.simulation.state.nodeChanges[c.nodeId]===0)continue;if(Math.abs(c.position.x-p.x)<w/2+c.halfExtents.x&&Math.abs(c.position.z-p.z)<d/2+c.halfExtents.z&&c.position.y+c.halfExtents.y>p.y+.15&&c.position.y-c.halfExtents.y<p.y+h)return false;}return true;}
  private placeStation(kind:StationKind,p:THREE.Vector3,rotation=0,dev=false){if(!STATION_KINDS.includes(kind)||!isPlaceableStationKind(kind))return null;if(!dev&&(!this.stationPlacement?.valid||kind!=='wallLamp'&&!this.stationCanPlace(kind,p))){this.ui.notify('Cannot place: aim at an unobstructed surface');return null;}const state=this.simulation.state,progress=ensureProgression(state);if(kind==='homesteadCore'&&progress.stations.some(s=>s.kind==='homesteadCore')){this.ui.notify('This island already has a homestead beacon');return null;}if(countPlayerStations(progress.stations)>=MAX_PLAYER_STATIONS){this.ui.notify('Station limit reached');return null;}if(!dev){const slot=state.inventory[state.activeSlot];if(slot?.itemId!==kind)return null;if(--slot.count===0)state.inventory[state.activeSlot]=null;}const station=createStation(`station-${state.nextId++}`,kind,p,rotation);progress.stations.push(station);if(kind==='homesteadCore'){for(const structure of state.structures)this.secureHomesteadDoor(structure);this.syncStructures();this.ui.notify('Homestead claimed · nearby doors secured');}this.syncStations();this.syncHeld();this.audio.play('build');this.cooldown=.3;if(kind==='zipPost'&&!dev)this.zip?.join(station);return station;}
  private respawn(){const state=this.simulation.state;if(ensureProgression(state).death?.phase!=='dead')return;const target=this.respawnLocation();if(!respawnPlayerState(state))return;delete state.player.torchLit;this.pendingHit=null;this.cooldown=0;this.building=false;this.candidate=null;this.stationPlacement=null;this.structures.preview(null);this.stationRenderer.preview(null);if(this.hammerMenu.isOpen)this.hammerMenu.close();this.stationUI.close();this.techTreeUI.close();this.openStation=null;this.flyMode=false;this.ui.setDevModes(this.flyMode,this.godMode,this.debug.worldBounds,this.debug.grounding,this.debug.shadowCasters,this.debug.lod);this.held.set(null);this.player.resetForRespawn(target.position);state.player.position={...target.position};this.lastSafeGrounded={...target.position};this.syncHeld();this.audio.play('ui');this.setScreen('playing');delete state.player.oxygen;if(this.settings.wakeUp)this.beginWake(true);if(!this.wake.active)this.ui.playRespawnFade();this.save(false);}
  private safeDeathPosition():Vec3{
    const p=this.simulation.state.player.position,half=this.environment.terrain.seaHalf,valid=[p.x,p.y,p.z].every(Number.isFinite)&&Math.abs(p.x)<=half&&Math.abs(p.z)<=half;
    if(valid&&(this.below>=0||this.sea?.inside))return{...p};
    // The ground under a rig is the bed of the sea: the pack stays on the deck, one lost in a jump lies down on it.
    if(valid&&(this.sea?.onDeck(p)||this.ship?.holds(p)))return{x:p.x,y:this.player.grounded?p.y:this.physics.floorBelow({x:p.x,y:p.y+.3,z:p.z},8)??p.y,z:p.z};
    if(valid){const ground=this.environment.heightAt(p.x,p.z);if(ground>.12)return {x:p.x,y:this.player.grounded?Math.max(ground+.06,p.y):ground+.06,z:p.z};}
    if(this.lastSafeGrounded)return {...this.lastSafeGrounded};return {...this.environment.spawn};
  }
  private respawnCandidate(origin:Vec3,ignoreStation?:string):Vec3|null{
    const half=this.environment.terrain.halfSize;if(![origin.x,origin.z].every(Number.isFinite)||Math.abs(origin.x)>half||Math.abs(origin.z)>half)return null;const terrain=this.environment.heightAt(origin.x,origin.z),floor=builtFloor(origin,this.simulation.state.structures.filter(s=>FLOOR_PIECES.has(s.pieceType)).flatMap(s=>this.structures.boxes(s)));if(floor===null&&(terrain<.12||this.environment.terrain.slopeAt(origin.x,origin.z)>.7))return null;const y=Math.max(terrain+.06,floor===null?origin.y:floor+.06);
    const blocked=[...this.environment.colliders,...ensureProgression(this.simulation.state).stations.filter(s=>s.id!==ignoreStation).flatMap(s=>this.stationRenderer.boxes(s)),...this.simulation.state.structures.flatMap(s=>this.structures.boxes(s))].some(c=>Math.abs(c.position.x-origin.x)<c.halfExtents.x+.43&&Math.abs(c.position.z-origin.z)<c.halfExtents.z+.43&&c.position.y+c.halfExtents.y>y+.08&&c.position.y-c.halfExtents.y<y+1.75);
    return blocked?null:{x:origin.x,y,z:origin.z};
  }
  /** Where this survivor came ashore. Worlds made before landings were chosen use the island's own clearing. */
  private landingPoint():Vec3{return this.simulation?.state.progression?.landing??this.environment.spawn;}
  private respawnLocation():{position:Vec3;bedroll:boolean}{
    const home=this.landingPoint(),bed=resolveRespawnBedroll(this.simulation.state);
    if(bed){for(const [x,z] of [[1.65,0],[-1.65,0],[0,2.05],[0,-2.05],[2.1,1.4],[-2.1,-1.4]]){const candidate=this.respawnCandidate({x:bed.position.x+x,y:bed.position.y+.25,z:bed.position.z+z},bed.id);if(candidate)return {position:candidate,bedroll:true};}}
    for(const [x,z] of [[0,0],[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]]){const candidate=this.respawnCandidate({x:home.x+x,y:home.y,z:home.z+z});if(candidate)return {position:candidate,bedroll:false};}
    return {position:{...home},bedroll:false};
  }
  private updateDeathContext(){const progress=ensureProgression(this.simulation.state),bed=resolveRespawnBedroll(this.simulation.state),pack=progress.death?.packId?this.station(progress.death.packId):undefined,origin=bed?.position??this.landingPoint();this.ui.setDeathContext({cause:deathCauseText(progress.death?.cause,this.wildlife.actors,this.settings.language),atBedroll:!!bed,lostPack:!!pack,...(pack?{distance:Math.hypot(pack.position.x-origin.x,pack.position.z-origin.z)}:{})});}
  private handleDeathLifecycle(cause='survival'){
    if(this.godMode){this.simulation.state.player.stats.health=100;return null;}const result=handlePlayerDeath(this.simulation.state,this.safeDeathPosition(),cause);this.pendingHit=null;this.leftDown=false;this.building=false;this.candidate=null;this.stationPlacement=null;this.structures.preview(null);this.stationRenderer.preview(null);if(this.hammerMenu.isOpen)this.hammerMenu.close();this.stationUI.close();this.techTreeUI.close();this.openStation=null;this.held.set(null);this.syncStations();this.updateDeathContext();this.audio.play('error');this.setScreen('dead');this.save(false,false);return result;
  }
  /** Typed entrypoint shared by future wildlife, hazards and weapon attacks. */
  applyPlayerDamage(packet:DamagePacket):DamageResult{
    if(!Number.isFinite(packet.amount)||packet.amount<=0)return this.simulation.takeDamage(packet);
    if(this.godMode){const health=this.simulation.state.player.stats.health;return {ok:true,type:packet.type,requested:packet.amount,applied:0,absorbed:packet.amount,healthBefore:health,healthAfter:health,killed:false,...(packet.sourceId?{sourceId:packet.sourceId.slice(0,96)}:{})};}
    const result=this.simulation.takeDamage(packet);if(result.applied>0&&this.wake.phase!=='rising'&&this.wake.active)this.wake.press();if(result.killed)this.handleDeathLifecycle(result.sourceId??result.type);return result;
  }
  /** Stable compatibility wrapper for existing survival and QA call sites. */
  damagePlayer(amount:number,cause='environment'){
    const safeCause=typeof cause==='string'?cause.slice(0,80):'environment';
    if(!Number.isFinite(amount)||amount<=0)return this.simulation.damagePlayer(amount,safeCause);
    const result=this.applyPlayerDamage({amount,type:damageTypeForCause(safeCause),sourceId:safeCause});
    return {ok:result.ok,health:result.healthAfter,killed:result.killed,cause:safeCause};
  }
  private hammerTarget(){this.ray.setFromCamera(this.screenCenter,this.camera);this.ray.far=PLAYER.INTERACT_DISTANCE;const hit=this.ray.intersectObjects([...this.structures.objects.values()],true)[0],id=hit?.object.userData.structureId;return this.simulation.state.structures.find(s=>s.id===id);}
  private openHammerMenu(){const structure=this.hammerTarget();if(!structure){this.ui.notify('Aim the hammer at a structure');return false;}this.setScreen('station');this.hammerMenu.open(structure);return true;}
  private applyHammerAction(id:string,action:'upgrade'|'repair'|'rotate'|'demolish'){
    const before=this.simulation.state.structures.find(s=>s.id===id),position=before?{...before.position}:null;
    const result=action==='upgrade'?this.simulation.upgradeStructure(id):action==='repair'?this.simulation.repairStructure(id):action==='rotate'?this.simulation.rotateStructure(id):this.simulation.demolishStructure(id);
    if(result.ok){this.syncStructures();if(position&&action!=='rotate')this.impactFx.burst(position,'build',action==='demolish'?1.45:1);this.audio.emit({cueId:action==='rotate'?'foley.door':action==='repair'?'foley.repair':action==='upgrade'?'foley.upgrade':'foley.demolish',position:position??undefined});this.held.hit();}
    return result;
  }
  /** Stable future entrypoint for raids, NPC attacks and decay. */
  damageStructure(id:string,amount:number){const target=this.simulation.state.structures.find(s=>s.id===id),position=target?{...target.position}:null,result=this.simulation.damageStructure(id,amount);if(result.ok){this.syncStructures();if(position)this.impactFx.burst(position,'build',result.removedIds?.length?1.5:.65);}return result;}
  private async setWorldArtPreview(action:'sites'|'enable'|'disable'|'stats'){
    const env=this.environment;
    if(!env||!this.activeWorld||this.developmentIslandActive||!this.simulation?.testingMode)throw new Error('World art preview requires the isolated Temporary Test World');
    if(!this.worldArtPreview){
      (globalThis as {__tidelandEnvArtSet?:string}).__tidelandEnvArtSet='world';
      const {EnvironmentArtShowcase}=await import('../rendering/envArt/environmentArtShowcase');
      const ground=env.root.getObjectByName('Island ground') as THREE.Mesh|undefined;
      this.worldArtPreview=new EnvironmentArtShowcase({scene:this.scene,renderer:this.renderer,heightAt:(x,z)=>env.heightAt(x,z),biomeAt:(x,z)=>env.biomeAt(x,z),slopeAt:(x,z)=>env.terrain.slopeAt(x,z),spawn:env.spawn,pois:this.worldSurvival.pois,wind:env.windUniformsForShowcase(),wetness:((ground?.material as THREE.Material|undefined)?.userData.surfaceWetness as {value:number}|undefined)??{value:0},anisotropy:Math.min(8,this.renderer.capabilities.getMaxAnisotropy())});
    }
    if(action==='enable')return this.worldArtPreview.enable();
    if(action==='disable'){const result=await this.worldArtPreview.disable();(globalThis as {__tidelandEnvArtSet?:string}).__tidelandEnvArtSet=undefined;return result;}
    if(action==='sites')return this.worldArtPreview.sites();
    return this.worldArtPreview.stats();
  }
  private async stopWorldArtPreview(){
    if(!this.worldArtPreview)return;
    try{await this.worldArtPreview.disable();}finally{this.worldArtPreview=undefined;(globalThis as {__tidelandEnvArtSet?:string}).__tidelandEnvArtSet=undefined;}
  }
  /** Driftwood and rain barrels share the station texture pairs, so they add no texture memory. */
  private async loadCampProps():Promise<(()=>THREE.Group)|undefined>{
    if(this.environment.terrain.generation!==5||this.environment.worldRevision<6||!this.v4Surfaces)return undefined;
    try{const library=this.v4Surfaces,[wood,steel,bark,stone]=await Promise.all((['wood','steel','bark','stone'] as const).map(slot=>library.pair(slot)));this.environment.useAuthoredDriftwood(wood!,bark!);return rainCollector({wood:wood!,steel:steel!,stone:this.environment.campStone(stone!)},this.environment.windUniformsForShowcase().time,this.environment.wetness);}
    catch(error){console.warn('Driftwood and rain barrel surfaces unavailable; keeping the simple models.',error);return undefined;}
  }
  private createWaterSources(collector?:()=>THREE.Group){
    this.collectorPlaces=[];this.waterDrawn=-9;
    const rand=randomSource(this.simulation.state.seed+40391),positions:Vec3[]=[];
    const tryAdd=(x:number,z:number)=>{const y=this.environment.heightAt(x,z);if(y<2||y>31||this.environment.wet(x,z,3)||this.environment.terrain.slopeAt(x,z)>.5||positions.some(p=>Math.hypot(p.x-x,p.z-z)<34))return false;positions.push({x,y,z});return true;};
    if(this.environment.developmentIsland)for(const [x,z] of [[84,76],[88,72],[84,90]] as const)positions.push({x,y:this.environment.heightAt(x,z),z});
    const p=this.environment.spawn,nearAngle=rand()*Math.PI*2;tryAdd(p.x+Math.cos(nearAngle)*10,p.z+Math.sin(nearAngle)*10);
    const span=this.environment.terrain.generation===5?this.environment.terrain.size*.78:510,target=this.environment.terrain.generation===5?14:9;
    for(let tries=0;tries<6000&&positions.length<target;tries++){const x=(rand()-.5)*span,z=(rand()-.5)*span;if(Math.hypot(x-p.x,z-p.z)<28)continue;tryAdd(x,z);}
    positions.forEach((position,index)=>{
      const g=new THREE.Group();g.position.set(position.x,position.y,position.z);g.rotation.y=rand()*Math.PI*2;
      if(collector){g.add(collector());g.name='Rain collector';this.scene.add(g);this.rainBarrels.push(g);(this.barrelRepeats??=new RepeatedProps(this.scene,'Repeated barrels')).add(g,'barrel');}else{
      const barrelMat=new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(.51,.12,.34+rand()*.08),roughness:.84,metalness:.22}),ringMat=new THREE.MeshStandardMaterial({color:'#444943',metalness:.62,roughness:.48});
      const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.43,.4,.88,20,1,true),barrelMat);barrel.position.y=.44;barrel.castShadow=true;g.add(barrel);
      for(const h of [.08,.78]){const ring=new THREE.Mesh(new THREE.TorusGeometry(.415,.024,6,20),ringMat);ring.rotation.x=Math.PI/2;ring.position.y=h;g.add(ring);}
      const water=new THREE.Mesh(new THREE.CircleGeometry(.39,20),new THREE.MeshStandardMaterial({color:'#6096a3',roughness:.15,metalness:.35}));water.rotation.x=-Math.PI/2;water.position.y=.70;g.add(water);this.scene.add(g);this.rainBarrels.push(g);}
      const id=`rain-collector-${index}`;this.collectorPlaces.push({id,index,group:g});this.physics.setStructure(id,[{position:{x:position.x,y:position.y+.44,z:position.z},halfExtents:{x:.43,y:.44,z:.43},rotation:g.rotation.y}]);
      this.interactions.register({id,kind:'water',object:g,position:()=>g.position,enabled:()=>true,info:()=>{const cs=this.settings.language==='cs',level=levelOf(this.waterLevels,id,this.simulation.state.seed,index),jug=holdsTank(this.activeItem()),filling=this.activeItem()==='emptyCanteen'||this.activeItem()==='seaWater'||jug;return{title:'Rain collector',action:level<DRINK?(cs?'PRÁZDNÝ':'EMPTY'):filling?(jug?(cs?'NAPLNIT NÁDOBU':'FILL IT UP'):cs?'NAPLNIT VAK':'FILL THE POUCH'):cs?'NAPÍT SE':'DRINK FRESH WATER',key:keyLabel(this.settings.keybinds.interact),detail:cs?`Voda ${Math.round(level*100)} % · plní ji déšť`:`Water ${Math.round(level*100)}% · filled by rain`};},interact:()=>this.useCollector(id,index)});
    });
  }
  /** A sheet of paper in every abandoned place. Reading it marks the next place on the map. */
  private readonly notes:THREE.Mesh[]=[];
  private createNotes():void{
    for(const site of this.environment.sites){const text=OUTPOSTS[site.kind],at=notePlace(site);if(!text||!at)continue;
      // The paper itself is part of the model; this box only catches the look of the player and is never drawn.
      const target=new THREE.Mesh(new THREE.BoxGeometry(.5,.3,.5),new THREE.MeshBasicMaterial({visible:false}));target.name='Note';target.position.set(at.x,at.y,at.z);target.updateMatrixWorld();this.scene.add(target);this.notes.push(target);
      this.interactions.register({id:`note-${site.id}`,kind:'water',object:target,position:()=>target.position,enabled:()=>true,info:()=>({title:'Old note',action:this.settings.language==='cs'?'PŘEČÍST':'READ',key:keyLabel(this.settings.keybinds.interact),detail:poiName(this.settings.language,site.kind)}),interact:()=>{
        const next=nextOutpost(this.worldSurvival.pois.filter(p=>p.id!==site.id),site),cs=this.settings.language==='cs';this.audio.emit({cueId:'foley.item.move'});this.ui.notify(text.note[cs?1:0]);
        if(next){ensureProgression(this.simulation.state).waypoint={x:next.position.x,z:next.position.z};this.ui.notify(`Marked on the map: ${poiName('en',next.kind)}`);}}});}
  }
  /** CP04: listener from the world camera, world emitters, shore probe and wildlife vocals. Reads state only; never writes gameplay or save data. */
  private updateAudio(dt:number,playing:boolean){
    this.camera.getWorldPosition(this.audioListener);this.camera.getWorldDirection(this.audioForward);
    this.audio.setListener(this.audioListener,this.audioForward);
    const world=!!this.activeWorld&&!!this.wildlife&&!this.menuShown&&this.screen!=='menu';this.audio.setWorldActive(world);
    if(world){
      this.audio.setOcclusionSampler(this.below>=0?null:this.terrainHeightAt);
      const torchLit=playing&&this.activeItem()==='torch'&&this.held.torch.level>.3;if(torchLit)this.torchLight.getWorldPosition(this.audioTorch);
      this.worldAudio.update({dt,listener:this.audioListener,stations:ensureProgression(this.simulation.state).stations,actors:this.wildlife.actors,heightAt:this.terrainHeightAt,torchLit,torchPosition:torchLit?this.audioTorch:undefined,...(this.rail||this.wildfire||this.air||this.drop||this.sea||this.bike||this.held.engine>0?{more:[...playing?this.machineSounds():[],...this.sea?.emitters(this.camera.position)??[],...this.rail?.emitters()??[],...this.craft?.emitters()??[],...this.bike?.emitters()??[],...this.balloon?.emitters()??[],...this.air?.emitters()??[],...this.below>=0?[]:this.wildfire?.emitters(this.camera.position)??[],...this.air?.ventilation()??[],...this.below>=0?[]:this.drop?.emitters()??[],...this.below>=0?[]:this.ship?.emitters()??[],...this.below>=0?[]:this.harbor?.emitters()??[]]}:{}),...(this.fresh?{streams:this.fresh.voices(this.audioListener.x,this.audioListener.z)}:{}),moment:playing||this.benchmark.running?{hour:this.simulation.state.timeOfDay,daylight:this.environment.atmosphere.daylightAmount,rain:this.lastWeather.rain??0,storm:this.lastWeather.storm??0,wind:Math.max(0,Math.min(1,((this.lastWeather.wind??1)-1)/1.5)),biome:this.environment.biomeAt(this.audioListener.x,this.audioListener.z),...this.winterSounds()}:undefined});
    }else{this.audio.setOcclusionSampler(null);this.worldAudio.reset();}
    this.audio.setCabin(world?this.rail?.cabin()??0:0);this.updateMusic(dt,world);this.audio.update(dt);
  }
  /** Snow, thaw and ice round the listener. */
  private winterSounds():{snow:number;thaw:number;ice:number}{
    const p=this.audioListener,w=ensureProgression(this.simulation.state).weather,snow=this.snowHere(p),l=w.ice?this.environment.terrain.fresh?.lakes.find(q=>Math.hypot(q.x-p.x,q.z-p.z)<q.rx+q.rz+60):undefined,ice=l&&this.below<=0?this.ice?.at(l.x,l.z,l.level)??0:0,mild=Math.max(0,1-(w.spell??0)*1.6);this.audio.setSnow(snow);return{snow,thaw:snow>.05?mild*(.4+.6*this.environment.atmosphere.daylightAmount):0,ice:ice>.6?ice:0};
  }
  private updateMusic(dt:number,world:boolean):void{
    const p=this.audioListener;if(this.benchmark.running)return;
    this.audio.updateMusic(dt,world?{daylight:this.environment.atmosphere.daylightAmount,biome:this.environment.biomeAt(p.x,p.z),snow:this.snowHere(p),below:this.below,sea:this.environment.atmosphere.submerged.amount>.5||!!this.sea?.inside,threat:this.wildlife.actors.some(a=>(a.state==='chase'||a.state==='attack')&&Math.hypot(a.position.x-p.x,a.position.z-p.z)<40)}:{daylight:1,biome:'COAST',snow:0,below:0,sea:false,threat:false});
  }
  private footstepSurface():FootstepSurface{
    const deck=this.rail?.footing();if(deck)return deck;if(this.below>=0)return 'stone';
    const p=this.simulation.state.player.position;if(this.sea?.inside)return this.player.depth>.1?'water':'metal';if(this.sea?.onDeck(p)||this.ship?.holds(p)&&p.y>.3)return 'metal';
    // Player-built floors/foundations get a dry timber transient; natural ground
    // maps the procedural biome to distinct sand/grass/forest/rock profiles.
    const floor=this.simulation.state.structures.find(s=>{if(!isWalkable(s.pieceType))return false;const dx=Math.abs(s.position.x-p.x),dz=Math.abs(s.position.z-p.z);return dx<1.55&&dz<1.55&&Math.abs(p.y-s.position.y-(s.pieceType==='stairs'?1.5:0))<(s.pieceType==='stairs'?1.7:1.25);});
    if(floor)return floor.grade==='metal'||floor.grade==='armored'?'metal':floor.grade==='stone'?'stone':'wood';
    if(this.player.depth>.1)return 'water';
    if(this.ice?.standing)return this.snowHere(p)>.6?'snow':'stone';
    const biome=this.environment.biomeAt(p.x,p.z),ground=this.environment.heightAt(p.x,p.z);
    if(this.snowHere(p)>.3)return 'snow';
    // Standing on something raised: a rock, a log or the floor of a landmark.
    if(p.y>ground+.3)return this.environment.nodes.some(node=>node.kind==='wood'&&node.remaining>0&&Math.hypot(node.position.x-p.x,node.position.z-p.z)<1.8)||this.worldSurvival.pois.some(poi=>Math.hypot(poi.position.x-p.x,poi.position.z-p.z)<13)?'wood':'stone';
    if(biome==='SNOW / ALPINE')return 'snow';
    const soaked=this.lastWeather.soak??0;if(biome.includes('WETLAND')||soaked>.55&&(biome==='TEMPERATE GRASSLAND'||biome.includes('FOREST')))return 'mud';
    if(biome==='COAST')return 'sand';
    if(biome==='ROCKY UPLAND'||biome==='ROCKY MOUNTAIN')return 'rock';
    if(biome==='FOREST'||biome==='TEMPERATE FOREST')return 'forest';
    return 'grass';
  }
  private tutorial(){
    const state=this.simulation.state,progress=ensureProgression(state),waypoint=progress.waypoint,language=this.settings.language;
    const urgent=urgentSurvivalHint(language,{water:state.player.stats.thirst,food:state.player.stats.hunger,cold:this.currentColdExposure});
    if(urgent)return urgent;
    if(this.stationPlacement)return language==='cs'?`${itemName(this.stationPlacement.kind as ItemId,language)} · LMB: umístit · R: otočit · ${this.stationPlacement.valid?'HOTOVO':this.stationPlacement.kind==='fishTrap'?'Patří do vody aspoň po kolena':'Zamiř na volné místo'}`:`${STATIONS[this.stationPlacement.kind].name} · LMB place · R rotate · ${this.stationPlacement.valid?'READY':this.stationPlacement.kind==='fishTrap'?'Belongs in knee-deep water':'Aim at a clear surface'}`;
    if(waypoint)return language==='cs'?`TRASA ${Math.round(Math.hypot(waypoint.x-state.player.position.x,waypoint.z-state.player.position.z))} m · M: mapa · kladivo + RMB: údržba`:`WAYPOINT ${Math.round(Math.hypot(waypoint.x-state.player.position.x,waypoint.z-state.player.position.z))} m · M map · Hammer + RMB maintenance`;
    const death=progress.death,pack=death?.phase==='respawned'&&death.packId&&state.elapsed-death.occurredAt<LOST_PACK_HINT_SECONDS?this.station(death.packId):undefined;
    if(pack)return lostPackHint(language,Math.hypot(pack.position.x-state.player.position.x,pack.position.z-state.player.position.z),keyLabel(this.settings.keybinds.map));
    if(progress.radioSignal&&!progress.radioSignal.resolved)return language==='cs'?'Zachytil se šifrovaný signál. · M otevře mapu a ukáže rádiovou zásilku':'Encrypted salvage signal marked on your map. · M to locate the relay cache';
    if(this.simulation.count('relayAccessCard')>0&&progress.stations.some(station=>station.kind==='secureCache'&&station.locked))return language==='cs'?'Karta odemyká zapečetěné zásoby u POI. · M zobrazí jejich polohu':'Use the relay access card at a secured POI cache. · M to find marked sites';
    if(this.simulation.count('rawMeat')>0){const campfire=progress.stations.find(station=>station.kind==='campfire');return campfire?(language==='cs'?'Uvař syrové maso na ohni. · Přidej dřevo + maso a nech ho 12 s hořet':'Cook raw meat at your campfire. · Add wood + meat, then leave it burning 12s'):(language==='cs'?'Syrové maso je potřeba uvařit. · Vyrob a umísti táborák':'Cook raw meat before eating it. · Craft and place a campfire');}
    if(state.structures.length>=5)return progressionHint(language,{count:item=>this.simulation.count(item),stationKinds:new Set(progress.stations.map(station=>station.kind))});
    if(state.structures.length>0)return language==='cs'?'Postav si úkryt. · Q: vybrat díl · R: otočit':'Build your shelter. · Q selects a piece · R rotates';
    if(this.simulation.count('plan'))return language==='cs'?'Vybav stavební plán. · B: stavět':'Equip your building plan. · B to build';
    if(this.simulation.count('wood')>=25&&this.simulation.count('fiber')>=10)return language==='cs'?'Máš základní suroviny. · TAB: vyrobit stavební plán':'Starter materials ready. · TAB: craft a building plan';
    return starterShoreHint(language,this.simulation.count('wood'),this.simulation.count('fiber'));
  }
  private get menuStill():boolean{return !this.settings.menuMotion||this.reducedMotionQuery.matches;}
  /** The menu shows the live island. False while something else owns the camera. */
  private get menuShown():boolean{return !this.benchmark.running&&!this.benchmark.previewCamera&&(this.screen==='menu'||(this.screen==='settings'&&!this.activeWorld));}
  private updateMenuCamera(dt=0){
    if(this.benchmark.previewCamera){const route=this.benchmark.previewCamera;this.camera.position.copy(route.positions.getPointAt(this.benchmark.previewAt));this.camera.lookAt(route.targets.getPoint(route.positions.getUtoTmapping(this.benchmark.previewAt,0)));this.camera.fov=this.benchmark.previewFov??this.camera.fov;this.camera.updateProjectionMatrix();this.benchmark.drawPreview();return;}
    const backdrop=this.settings.menuBackdrop;
    if(this.menuScene.prepare(this.environment.seed,backdrop,()=>this.benchmark.scenery(this.environment.nodes.filter(node=>node.kind==='tree'),this.environment.colliders.map(box=>({position:box.position,halfExtents:box.halfExtents}))))){this.menuScene.place(this.camera,this.menuStill?0:dt);return;}
    if(this.menuBackdropKey!==backdrop){const spawn=this.environment.spawn,focus=new THREE.Vector3(spawn.x,spawn.y,spawn.z);let cameraOffset=new THREE.Vector3(29,9,25),targetOffset=new THREE.Vector3(-25,10,-60);
      if(backdrop==='forest'){let chosen:ResourceNode|undefined,best=Infinity;for(const node of this.environment.nodes){if(node.kind!=='tree'||!this.environment.biomeAt(node.position.x,node.position.z).includes('FOREST'))continue;const distance=Math.hypot(node.position.x-spawn.x,node.position.z-spawn.z);if(distance>22&&distance<best){best=distance;chosen=node;}}if(chosen){focus.set(chosen.position.x,chosen.position.y,chosen.position.z);cameraOffset.set(20,9,24);targetOffset.set(0,4,-26);}}
      else if(backdrop==='highlands'){let highest=-Infinity;const half=this.environment.terrain.halfSize;for(let x=-half+70;x<half-70;x+=90)for(let z=-half+70;z<half-70;z+=90){const h=this.environment.heightAt(x,z);if(h>highest){highest=h;focus.set(x,h,z);}}cameraOffset.set(78,25,54);targetOffset.set(0,8,-80);}
      else if(backdrop==='wreck'){const wreck=this.worldSurvival.pois.find(poi=>poi.kind===5);if(wreck){focus.set(wreck.position.x,wreck.position.y,wreck.position.z);cameraOffset.set(27,13,32);targetOffset.set(0,6,-16);}}
      this.menuCameraPosition.set(focus.x+cameraOffset.x,this.environment.heightAt(focus.x+cameraOffset.x,focus.z+cameraOffset.z)+cameraOffset.y,focus.z+cameraOffset.z);this.menuCameraTarget.set(focus.x+targetOffset.x,focus.y+targetOffset.y,focus.z+targetOffset.z);this.menuBackdropKey=backdrop;
    }
    this.camera.position.copy(this.menuCameraPosition);if(this.settings.menuMotion){this.camera.position.x+=Math.sin(this.elapsed*.085)*.42;this.camera.position.y+=Math.sin(this.elapsed*.19)*.12;this.camera.position.z+=Math.cos(this.elapsed*.07)*.24;}this.camera.lookAt(this.menuCameraTarget);
  }
  private frame(timestamp:number){
    this.input.flushLook();if(this.menuShown&&!this.loading&&this.ui.menuPicture){const dt=Math.min(Math.max(0,timestamp-this.last)/1000,.1);this.last=timestamp;this.frameCount++;if(this.environment&&!this.worldStartFailed)this.updateAudio(dt,false);return;}if(this.menuShown&&!this.loading&&!this.menuScene.due(timestamp,this.menuStill))return;const rawInterval=this.last?timestamp-this.last:0;this.performanceMonitor.begin(timestamp,performance.now(),this.settings.vsync,this.frameLoop.spare);const dt=Math.min(rawInterval/1000,.1);this.last=timestamp;if(!this.environment||this.loading||this.worldStartFailed)return;this.frameCount++;this.elapsed+=dt;this.cooldown=Math.max(0,this.cooldown-dt);
    const playing=this.screen==='playing',running=(playing||this.screen==='inventory'||this.screen==='station')&&!this.developmentMaterialPaletteReturn;
    if(this.pendingBlow){this.pendingBlow.remaining-=dt;if(!playing)this.pendingBlow=null;else if(this.pendingBlow.remaining<=0){const {id}=this.pendingBlow;this.pendingBlow=null;this.strikeContainer(id);}}
    if(this.pendingHit){if(!playing)this.pendingHit=null;else{this.pendingHit.remaining-=dt;if(this.pendingHit.remaining<=0){const {node,strike}=this.pendingHit;this.pendingHit=null;const p=this.simulation.state.player.position;if(Math.hypot(p.x-node.position.x,p.z-node.position.z)<=PLAYER.INTERACT_DISTANCE+node.scale){this.cooldown=0;this.gather(node,false,strike);
      // A refused hit (full inventory) keeps the normal cadence instead of swinging and warning every contact.
      if(this.cooldown<=0)this.cooldown=.62;}}}}
    if(!this.activeWorld&&this.wildlife&&!this.loading)this.wildlife.showAround(this.camera.position);
    if(running&&this.activeWorld){
      this.accumulator+=this.capturePaused?0:dt;let steps=0;while(this.accumulator>=1/60&&steps<6){if(this.flyMode){this.tickFly(1/60,playing);/* boats lie on the waves for somebody who flies past, too */if(!this.craft?.driving)this.craft?.tick(1/60,false);}else{this.below=this.environment.underground?.depthAt(this.simulation.state.player.position)??-1;this.rail?.tick(1/60,playing);const sails=!!this.craft?.tick(1/60,playing),cycles=!!this.bike?.tick(1/60,playing),flies=!!this.balloon?.tick(1/60,playing),rides=!!this.horse?.tick(1/60,playing)||cycles||flies;if(!sails&&!rides&&!this.zip?.tick(1/60))this.player.tick(1/60,this.simulation.state,playing&&!this.wake.active&&!this.rail?.driving);}const water=this.player.swim,swimming=!this.flyMode&&water.swimming;this.simulation.tick(1/60,this.flyMode?false:this.player.sprinting,swimming?swimStamina(water.mode,this.player.speed>.5,this.player.sprinting):undefined);if(!this.flyMode)this.breathInWater(1/60);if(this.testMode.endlessStamina)this.simulation.state.player.stats.stamina=100;if(this.godMode){const stats=this.simulation.state.player.stats;stats.health=stats.hunger=stats.thirst=stats.stamina=100;}this.accumulator-=1/60;steps++;}
      if(playing&&!this.capturePaused&&!this.developmentIslandActive&&(!this.grownOnce||this.elapsed-this.renewedAt>3))this.renewIsland();
      if(playing)this.placePeople();if(playing&&!this.capturePaused)this.wildlife.water??={surfaceAt:(x,z)=>this.waterAt(x,z),swimming:()=>this.player.swim.swimming&&!this.sea?.inside&&!this.craft?.driving};this.wildlife.tactics??=new Tactics({way:(from,dx,dz,max)=>this.physics.legroom(from,dx,dz,max),open:(from,to)=>!this.physics.shotHit(from,to)},this.signal);if(playing&&!this.capturePaused&&this.outpost){this.outpost.update(dt);this.wildlife.sheltered=this.outpost.shelters(this.simulation.state.player.position);}if(playing&&!this.capturePaused)this.wildlife.update(dt,/* animals look for the player only on the ground they walk on */this.below>4?this.outOfReach.copy(this.simulation.state.player.position as THREE.Vector3).setZ(this.simulation.state.player.position.z+4000):this.simulation.state.player.position,this.walkedGround,(amount,sourceId,type='melee')=>{if(!this.ballistics.takes(amount,type,sourceId))this.hurtBy(amount,type,sourceId);},actor=>this.wildlifeHasLineOfSight(actor),actor=>this.scavengerRaidTarget(actor),(id)=>{if(this.defence?.strike(id))return;const structure=this.simulation.state.structures.find(entry=>entry.id===id);if(!structure)return;const grade=structureGrade(structure),result=this.damageStructure(id,scavengerRaidDamage(grade));this.audio.combat(grade==='wood'?'wood':'stone',.48,structure.position);if(result.ok&&result.removedIds?.includes(id))this.ui.notify(structure.pieceType==='door'?'Homestead door breached · hostile scavenger entered':this.settings.language==='cs'?'Nájezdníci prorazili stavbu':'Raiders broke through a wall');},(actor,hit,roll)=>this.ballistics.npc(actor,hit,roll));this.updateShots(this.capturePaused?0:dt,playing&&!this.capturePaused);
      if(playing&&!this.capturePaused&&this.defence){const p=this.simulation.state.player.position;this.defence.update(dt,{position:this.below>4?this.outOfReach.set(p.x,-9999,p.z):p,moving:this.player.speed>.4});this.player.caught=this.defence.held;}
      this.updateItems(this.capturePaused?0:dt);
      if(playing&&!this.capturePaused)this.updateHomesteadSecurity(this.elapsed);
      if(playing&&!this.capturePaused){this.ranged.updateReload(dt);if(this.ranged.flying)this.ranged.updateArrows(dt);}
      if(playing&&!this.capturePaused){const state=this.simulation.state,p=state.player.position;this.updateShelter(dt);const generation=state.worldGeneration??1,revision=state.worldRevision??1,toxic=toxicExposureAt(p,this.worldSurvival.pois,generation,revision)*(state.player.detox?LASTING.DETOX_TOXIC:1);this.currentToxicExposure=Math.max(toxic,state.player.venom?.45:0);if(toxic>0){if(!this.insideToxicZone)this.ui.notify('Contaminated battery runoff · protective hood recommended');this.insideToxicZone=true;this.toxicExposureSeconds+=dt;if(this.toxicExposureSeconds>=1){this.toxicExposureSeconds-=1;this.damagePlayer(1.6*toxic,'toxic relay contamination');}}else{if(this.insideToxicZone)this.ui.notify('Clear air · contamination exposure ended');this.insideToxicZone=false;this.toxicExposureSeconds=0;}const weather=ensureProgression(state).weather.kind,cold=coldExposureAt(this.environment.terrain.climateAt(p.x,p.z),state.timeOfDay,weather,generation,revision)*(state.player.warmth?LASTING.TEA_COLD:1)*coldLeft(ensureProgression(state).stations,p,this.shelter.roof,this.shelter.closed);this.currentColdExposure=cold;if(cold>.18){if(!this.insideColdZone)this.ui.notify(this.settings.language==='cs'?'Silný alpský chlad · doporučena zateplená bunda':'Severe alpine cold · insulated jacket recommended');this.insideColdZone=true;this.coldExposureSeconds+=dt;if(this.coldExposureSeconds>=1){this.coldExposureSeconds-=1;this.damagePlayer(1.25*cold,'cold exposure');}}else{if(this.insideColdZone)this.ui.notify(this.settings.language==='cs'?'Opustil jsi chladnou oblast · expozice skončila':'Shelter from the cold · exposure ended');this.insideColdZone=false;this.coldExposureSeconds=0;}}
      if(this.timeMultiplier!==1)this.simulation.state.timeOfDay=(this.simulation.state.timeOfDay+dt*(this.timeMultiplier-1)*24/1800)%24;
      if(this.player.grounded&&this.environment.heightAt(this.simulation.state.player.position.x,this.simulation.state.player.position.z)>.12)this.lastSafeGrounded={...this.simulation.state.player.position};
      if(this.lostBelow()){const under=this.below>=0||this.simulation.state.player.position.y>-24;this.player.teleport(under&&this.lastSafeGrounded?this.lastSafeGrounded:this.environment.spawn);if(!under)this.ui.notify('The current carried you back to shore');}
      if(this.simulation.state.player.stats.health<=0){const {thirst,hunger}=this.simulation.state.player.stats;this.handleDeathLifecycle(thirst<=0?'thirst':hunger<=0?'hunger':'survival');}
      this.player.renderCamera(this.accumulator/(1/60));this.rail?.draw(this.accumulator/(1/60));{const sway=this.settings.cameraShake&&!this.reducedMotionQuery.matches&&!this.flyMode&&!this.capturePaused?this.rail?.sway():null;if(sway){this.camera.translateX(sway.x);this.camera.translateY(sway.y);this.camera.rotateX(sway.pitch);this.camera.rotateZ(sway.roll);}}this.craft?.draw(this.accumulator/(1/60),this.capturePaused?0:dt);this.bike?.draw(this.accumulator/(1/60));this.balloon?.draw(this.accumulator/(1/60),this.capturePaused?0:dt);this.horse?.draw(this.accumulator/(1/60),this.capturePaused?0:dt);
      const hang=this.zip?.draw(this.accumulator/(1/60),this.camera,this.settings.cameraShake&&!this.reducedMotionQuery.matches?1:0,this.held.lens/Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2)))??null;this.held.pinned=!!hang;
      this.autoSave+=dt;if(this.autoSave>60){if(this.activeSaveSlot!==null)this.save(false,false);this.autoSave=0;}
      if(this.screen==='playing'){this.updateBuild();this.updatePowerLinks();this.interactionOccluders.length=0;this.interactionOccluders.push(this.groundMesh);const interactionTarget=this.interactions.current?.object;for(const object of this.structures.objects.values())if(object!==interactionTarget)this.interactionOccluders.push(object);this.interactions.update(this.camera,PLAYER.INTERACT_DISTANCE,this.interactionOccluders);if(this.leftDown&&!this.building&&(this.interactions.current?.kind==='resource'||this.interactions.current?.kind==='barrel')&&this.cooldown<=0)this.use();if(this.leftDown&&!this.building&&!this.stationPlacement&&this.cooldown<=0&&isFirearm(this.activeItem()))this.outpost?.shelters(this.simulation.state.player.position)||this.ranged.holdTrigger();this.runMachine(dt,playing);this.offerMark(dt);}
      else this.structures.preview(null);
      const bowDraw=this.ranged.drawAmount,reloadProgress=this.ranged.reloadProgress(this.activeItem());
      const inHand=this.simulation.state.inventory[this.simulation.state.activeSlot],scoped=!!aimOf(inHand)?.scope;this.held.weapon={parts:inHand?.attachments??NO_PARTS,loaded:inHand?.loadedAmmo??0,aim:scoped?0:this.aimAmount*(reloadProgress>0?0:1)};
      const pushing=this.wakeHands()||!!hang;if(hang)this.held.stroke.other=hang;this.held.stowed=this.wake.active&&!pushing||this.glassAmount>.35||scoped&&this.aimAmount>.5||!!this.rail?.driving||!!this.craft?.driving||this.onWheels;const water=this.player.swim;this.held.swim=pushing?{under:false,speed:0,vertical:0}:!this.flyMode&&water.swimming&&!this.wake.active?{under:water.headUnder,...this.player.swimMotion}:null;this.updateWake(this.screen==='playing'?dt:0);
      this.held.update(dt,this.player.speed,this.player.sprinting,this.player.crouching,bowDraw,reloadProgress);
    } else if(this.screen==='menu'||(this.screen==='settings'&&!this.activeWorld)){
      this.updateMenuCamera(dt);
    }
    if(this.developmentMaterialPaletteReturn)this.applyDevelopmentMaterialPaletteCamera();
    if(this.benchmark.running)this.benchmark.applyCamera(timestamp);
    if(!playing||this.activeItem()!=='binoculars'&&(!isFirearm(this.activeItem())||this.player.swim.swimming||this.ranged.reloading))this.projection.zooming=false;this.ui.setBinoculars(this.glassAmount);this.ui.setAim(this.aimAmount,!!aimOf(this.simulation?.state.inventory[this.simulation.state.activeSlot])?.scope);this.lookFar(dt);
    this.projection.update(dt,playing&&this.player.sprinting,this.settings.cameraShake,this.reducedMotionQuery.matches);
    if(this.birdPhoto)this.placeBirdPhoto();if(this.critterPhoto)this.placeCritterPhoto();
    this.coastShowcase?.update(this.camera.position);
    const menuState=this.menuShown?this.menuScene.advance(this.menuStill?0:dt,this.simulation.state):null,scene=menuState??this.simulation.state,hour=menuState?.timeOfDay??this.simulation.state.timeOfDay;
    markLying(this.camera.position,this.worldItems.places());this.updateUnderground(dt);this.environment.atmosphere.diveMask=this.simulation?.state.player.equipment?.head==='divingMask';this.environment.atmosphere.setSubmerged(this.inSea&&!(this.undergroundView?.buried&&!this.undergroundView.wet)&&!(!this.flyMode&&this.craft?.driving&&!this.craft.dived)?this.camera.position.y:1,this.inSea?this.seaAt(this.camera.position.x,this.camera.position.z):undefined,this.inSea&&!!this.craft?.dived||this.inSea&&!!this.sea?.isInside(this.camera.position)&&this.camera.position.y>this.seaAt(this.camera.position.x,this.camera.position.z,this.camera.position.y));this.fresh?.update(dt);this.environment.update(dt,hour,this.camera.position,this.camera.fov,this.camera);this.weather.snowSize=this.environment.worldRevision>=6?this.environment.terrain.size:0;this.crownClock-=dt;if(this.crownClock<=0){this.crownClock=.4;const c=this.camera.position,raining=(ensureProgression(scene).weather.rain??0)>.01&&this.below<0;this.weather.setCrowns(raining?this.environment.standingTrees(c.x,c.z,26).sort((a,b)=>(a.x-c.x)**2+(a.z-c.z)**2-(b.x-c.x)**2-(b.z-c.z)**2):[]);}const weather=this.weather.update(running||this.benchmark.running||(menuState&&!this.menuStill)?dt:0,scene,this.environment.atmosphere,this.camera.position,this.settings.quality,this.terrainHeightAt,this.rainSurfaceAt,this.settings.weatherEffectsQuality);this.currentWetness=weather.surfaceWetness;this.updateSnow(dt,ensureProgression(scene).weather);this.updateNature(dt,weather,!menuState&&(running||this.benchmark.running));this.weather.setView(this.renderer.domElement.height,this.camera.fov);updateSkyReflection(this.environment.atmosphere,weather.rain,this.simulation?.state.player.position??this.camera.position);this.environment.setWeatherWetness(weather.soak,weather.soak,weather.pool);this.worldSurvival.setWeatherWetness(weather.soak,weather.soak);this.stationRenderer.setWeatherWetness(weather.soak,weather.soak);this.structures.setWeatherWetness(weather.soak,weather.soak);this.environment.windStrength=weather.wind;this.testMode.updateTestBadge();this.updateBirds(running||this.benchmark.running||this.screen==='menu'?dt:0,hour,weather,!menuState);this.updateCritters(running||this.benchmark.running||this.screen==='menu'?dt:0,hour,weather,!menuState);this.audio.setWeather(menuState?0:weather.rain,menuState?0:(weather.wind-1)/1.5,menuState?0:weather.storm);this.audio.setBiome(this.environment.biomeAt(this.simulation.state.player.position.x,this.simulation.state.player.position.z));this.updateAudio(dt,playing);if(running&&this.worldSurvival.advanceEvents(this.simulation.state)){this.syncStations();this.ui.notify('Storm passed · washed-ashore salvage is marked on your map');this.save(false,false);}if(this.islandMap.isOpen){const progress=ensureProgression(this.simulation.state);this.islandMap.update(this.simulation.state.player.position,this.player.yaw,progress.waypoint,activeLostPacks(this.simulation.state).map(pack=>pack.position),progress.washedAshore?.resolved?undefined:progress.washedAshore?.position,progress.radioSignal?.resolved?undefined:progress.radioSignal?.position,progress.stations.filter(s=>s.kind==='homesteadCore').map(s=>({x:s.position.x,z:s.position.z,name:s.text??''})),this.rail?.mapFrame(),this.drop?.marker(this.simulation.state));}
    if(running&&!this.benchmark.running){this.ship?.update(dt);this.harbor?.update(dt);}this.fittings?.update(running?dt:0,this.camera.position);this.ship?.draw(this.camera.position,this.elapsed);this.drop?.update(running?dt:0,this.benchmarkStage.tour.air??this.simulation.state,this.camera.position,this.environment.atmosphere.daylightAmount,this.environment.windNow);this.power?.update(this.simulation.state.elapsed,this.environment.atmosphere.daylightAmount);this.stationRenderer.placeLampsLit=this.below<2?1-THREE.MathUtils.smoothstep(this.environment.atmosphere.daylightAmount,.12,.6):0;this.gardenView?.update(ensureProgression(this.simulation.state).stations,this.elapsed,this.camera.position,this.environment.windNow);this.structures.update(dt);this.stationRenderer.setAir(this.environment.windNow,this.environment.atmosphere.daylightAmount);this.stationRenderer.update(this.benchmarkStage.stations.length?[...ensureProgression(this.simulation.state).stations,...this.benchmarkStage.stations]:ensureProgression(this.simulation.state).stations,this.elapsed,this.camera.position,this.homesteadAlarmCores);if(this.openStation){const s=this.station(this.openStation);if(s&&this.techTreeUI.isOpen)this.techTreeUI.update(this.simulation.state);else if(s){this.stationUI.sleep=sleepHours(this.simulation.state.timeOfDay)>0;this.stationUI.update(s,this.simulation.state.inventory,ensureProgression(this.simulation.state).stations);}}this.impactFx.update(dt);this.gatheringFeedback.update(dt,this.camera);this.updateTorchLight(this.screen==='playing');this.debug.update(this.physics,this.simulation.state.structures,this.environment.colliders,this.camera.position,this.terrainHeightAt,()=>[...ensureProgression(this.simulation.state).stations.flatMap(station=>this.stationRenderer.boxes(station)),...this.simulation.state.structures.flatMap(structure=>this.structures.boxes(structure)),...this.worldSurvival.collisionBoxes()]);
    // Keep diagnostics for the complete frame, including the separate viewmodel pass.
    this.renderer.info.autoReset=false;this.renderer.info.reset();
    const px=this.camera.position.x,py=this.camera.position.y,pz=this.camera.position.z,rx=this.camera.rotation.x,ry=this.camera.rotation.y,rz=this.camera.rotation.z;
    if(playing&&this.settings.cameraShake&&this.player.sprinting){const kick=.00115;this.camera.position.x+=Math.sin(this.elapsed*13.7)*kick;this.camera.position.y+=Math.sin(this.elapsed*19.1)*kick*.45;}
    const blur=this.settings.motionBlur&&playing?Math.min(.55,Math.max(0,(this.player.speed-2)*.09)):0;this.canvas.classList.toggle('motion-blur-active',blur>.02);this.canvas.style.setProperty('--motion-blur',`${blur.toFixed(2)}px`);
    this.updateSelf(dt);this.gpuTimer?.poll();
    const gpuMeasuring=this.gpuTimer?.begin()??false;
    const renderStart=performance.now();
    try{moveClouds(dt,this.environment.windNow,weather.blend,weather.storm,this.environment.worldRevision>=6?this.environment.atmosphere.sunDirection.y:0);this.updateSurroundings(dt);this.postFX.update(hour,weather.blend,weather.storm);this.postFX.setSun(this.environment.atmosphere.sunDirection,this.environment.atmosphere.sunTint,this.environment.atmosphere.sunGlare());{const sky=this.environment.atmosphere;if(this.settings.shaderStyle!=='original')this.postFX.setAir(sky.styleAir,sky.fog.color,sky.sunTint,sky.clock);}this.postFX.render();this.camera.position.set(px,py,pz);this.camera.rotation.set(rx,ry,rz,'YXZ');if(playing){this.held.render(this.renderer);markFirstPlayingFrame(performance.now()-renderStart,this.renderer.info.render.calls,this.renderer.info.render.triangles);}}finally{if(gpuMeasuring)this.gpuTimer?.end();}
    this.fenceFrame();
    this.uiTimer+=dt;if(this.uiTimer>=.1){this.uiTimer=0;this.updateHudSnapshot(hour);}
    if(this.benchmark.running)this.benchmark.advance(timestamp,dt,this.renderer.info.render);
    this.performanceMonitor.end(performance.now());
  }
  private updateHudSnapshot(hour:number){
    const state=this.simulation.state,p=state.player.position;const stats=this.renderer.info.render,postDiag=this.postFX.diagnostics(),memInfo=this.renderer.info.memory,gpuDiag=this.gpuTimer?.snapshot();
    const telem=summarizeFrames(this.performanceMonitor.snapshot()),reading=this.performanceMonitor.recent(),c=this.candidate,slope=this.environment.terrain.slopeAt(p.x,p.z),assetLod=this.ui.diagnosticsVisible?(()=>{const trees=this.environment.generatedTreeModelStats,spatial=this.environment.vegetationSpatialStats,rocks=this.environment.generatedRockModelStats,resourceRocks=this.environment.generatedResourceRockStats,shore=this.environment.generatedShoreModelStats,pebbles=this.environment.generatedShorePebbleStats,nearby=this.environment.nearbyAssetDebug(this.camera.position);return `TREES LOD${trees.lodDistribution.join('/')} [${trees.assets.join(',')||'procedural'}] · SPATIAL ${spatial.cellSizeMeters}m ${spatial.cells} CELL · ${spatial.candidatesLastCull}/${spatial.indexedTrees} CANDIDATES · CULL ${spatial.cullCpuMs.toFixed(2)}ms · ROCKS LOD${rocks.lod} · RESOURCE ROCKS LOD${resourceRocks.lod} (${resourceRocks.instances}) · SHORE LOD${shore.lod} [${shore.asset??'procedural'}] · PEBBLES ${pebbles.batches}/3 · NEARBY ASSET ${nearby?.name??'NONE'} (${nearby?.distance.toFixed(0)??'--'}m)`;})():'';const tank=tankAir(state),hud:HUDData={oxygen:state.player.oxygen,...(tank===undefined?{}:{tank:{air:tank,full:tankCapacity()}}),stats:state.player.stats,inventory:state.inventory,activeSlot:state.activeSlot,compass:-THREE.MathUtils.radToDeg(this.player.yaw),biome:this.environment.biomeAt(p.x,p.z),timeOfDay:hour,hazards:{wetness:this.currentWetness,cold:this.currentColdExposure,toxic:this.currentToxicExposure},interaction:!this.building?this.interactions.current?.info()??null:null,build:this.building?{piece:this.buildPiece,valid:c?.valid??false,snapped:c?.snapped??false,reason:c?.reason??'Aim at the ground',cost:Object.entries(PIECES[this.buildPiece].cost).map(([id,n])=>`${n} ${itemName(id as ItemId,this.settings.language)}`).join(' · ')}:null,fps:reading.fps,performance:{...reading,averageFps:telem.averageFps,averageFrameMs:telem.averageFrameMs,onePercentLow:telem.onePercentLow,p95FrameMs:telem.p95FrameMs,drawCalls:stats.calls,triangles:stats.triangles,width:this.renderer.domElement.width,height:this.renderer.domElement.height,pixelRatio:this.renderer.getPixelRatio(),quality:`${this.settings.quality} · ${this.settings.renderScale.toFixed(2)}×`,vsync:this.settings.vsync,gpu:gpuDiag,memory:{geometries:memInfo.geometries,textures:memInfo.textures,programs:this.renderer.info.programs?.length??0},renderPath:postDiag.renderPath as 'composer'|'direct'},diagnostics:`${this.player.debugText()}\n${reading.fps.toFixed(0)} FPS  /  ${reading.frameMs.toFixed(1)} MS\n${stats.calls} DRAW CALLS  /  ${stats.triangles.toLocaleString()} TRIANGLES\nPOSITION  ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}\nWORLD GEN  ${state.worldGeneration??1} / ${this.environment.terrain.size} m / ${this.environment.terrain.resolution} GRID\nWORLD SEED  ${state.seed}\nBIOME  ${this.environment.biomeAt(p.x,p.z).toUpperCase()}\nASSET LOD  ${assetLod}\nHEIGHT ${p.y.toFixed(1)} m / SLOPE ${(slope*100).toFixed(0)}%\nLANDING ${this.player.lastLandingSpeed.toFixed(1)} m/s / ${this.player.lastFallDamage} DAMAGE\nENTITIES  ${this.environment.nodes.filter(n=>n.remaining>0).length} NODES / ${state.structures.length} STRUCTURES\nTIME  ${hour.toFixed(2)} / ×${this.timeMultiplier}\nDEV  FLY ${this.flyMode?'ON':'OFF'} / GOD ${this.godMode?'ON':'OFF'}`,tutorial:this.tutorial()};
    this.ui.update(hud,state);
  }

  /** Both modes measure the fixed island. Build it when the menu holds the player's own world. */
  private async prepareBenchmarkWorld(world?:'development'):Promise<boolean>{
    if(this.preparing)return false;
    const yard=world==='development';
    if(!this.activeWorld&&this.previewSave===null&&(yard?!!this.environment.developmentIsland:this.environment.seed===BENCHMARK_SEED&&!this.environment.developmentIsland)){await this.raiseSea();return true;}
    if(this.worldStartFailed)return false;
    if(this.activeWorld&&this.activeSaveSlot!==null&&!this.testingSessionDirty&&!this.save(false,false)){this.ui.notify(this.settings.language==='cs'?'Benchmark nezačal: svět se nepodařilo uložit.':'Benchmark not started: your world could not be saved.');return false;}
    this.terminal.close(false);this.loading=true;this.ui.closeBenchmark();this.ui.setLoading(true);
    try{
      await this.leaveDevelopmentPreviews();this.leaveTestingSession();this.ui.setTestingMode(false);this.developmentIslandActive=false;this.ui.setDevelopmentIslandActive(false);this.ui.setDevelopmentWorldPreviewActive(false);this.flyMode=false;this.godMode=false;this.timeMultiplier=1;
      this.activeWorld=false;this.activeSaveSlot=null;this.previewSave=null;this.previewNewGameSeed=null;
      await this.makeWorld(yard?DEVELOPMENT_ISLAND.seed:BENCHMARK_SEED,undefined,yard);if(yard){this.seedDevelopmentConstruction();this.seedDevelopmentYards();this.syncStructures();this.syncStations();}await this.warmUpWorld();await this.raiseSea();return true;
    }catch(error){console.error(error);this.worldStartFailed=true;this.ui.notify('The benchmark island could not be created. Reload to try again.');return false;}
    finally{this.loading=false;this.ui.setLoading(false);}
  }
  private tickFly(dt:number,active:boolean){const keys=this.settings.keybinds,state=this.simulation.state,p=state.player.position;const forward=new THREE.Vector3(-Math.sin(this.player.yaw),0,-Math.cos(this.player.yaw)),right=new THREE.Vector3(Math.cos(this.player.yaw),0,-Math.sin(this.player.yaw)),move=new THREE.Vector3();if(active){move.addScaledVector(forward,Number(this.input.down(keys.forward))-Number(this.input.down(keys.backward)));move.addScaledVector(right,Number(this.input.down(keys.right))-Number(this.input.down(keys.left)));move.y+=Number(this.input.down(keys.jump))-Number(this.input.down(keys.crouch));}if(move.lengthSq()>1)move.normalize();const fast=active&&this.input.down(keys.sprint),speed=fast?34:14,next={x:p.x+move.x*speed*dt,y:p.y+move.y*speed*dt,z:p.z+move.z*speed*dt};this.player.sprinting=fast&&move.lengthSq()>0;this.player.teleport(next);state.player.position={...next};state.player.yaw=this.player.yaw;state.player.pitch=this.player.pitch;}
  private randomWorldSeed(){const data=new Uint32Array(1);crypto.getRandomValues(data);return data[0]!%1_000_000_000;}
  private refreshSaveSlots(){this.ui?.setSaveSlots(listSaveSlots());}
  private firstFreeSaveSlot(){return listSaveSlots().find(save=>!save.exists)?.slot??1;}
  private exportSaveSlot(slot:number,older:boolean):void{
    if(!older&&this.activeWorld&&this.activeSaveSlot===slot&&!this.testingSessionDirty)this.save(false,false);const file=exportSave(slot,older);if(!file){this.ui.notify('This save could not be read');return;}
    const url=URL.createObjectURL(new Blob([file.text],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),10_000);
    if(!older)settleBackup(slot);this.refreshSaveSlots();this.ui.notify('Save exported to a file');
  }
  private async importSaveFile(file:File):Promise<void>{
    const result=file.size>12_000_000?{error:'invalid' as const}:importSave(await file.text().catch(()=>''));this.refreshSaveSlots();
    this.ui.notify('slot' in result?`Save imported to slot ${result.slot}`:result.error==='full'?'All slots are taken · delete one first':result.error==='storage'?'Storage is full or unavailable. Save could not be written.':'This file is not a Tideland save');
  }
  private backupWarned=false;
  private deleteSaveSlot(slot:number){if(this.loading)return;if(this.testingSessionDirty&&this.activeWorld&&this.activeSaveSlot===slot){this.ui.notify('Leave testing mode before deleting this world');return;}deleteSave(slot);const removed=!listSaveSlots().find(save=>save.slot===slot)?.exists;if(removed&&this.activeSaveSlot===slot)this.activeSaveSlot=null;this.refreshSaveSlots();this.ui.notify(removed?`Save slot ${slot} deleted${this.activeWorld&&this.activeSaveSlot===null?' · autosave disabled for this session':''}.`:`Save slot ${slot} could not be deleted. Browser storage may be unavailable.`);}
  private save(notify=true,allowCreate=true):boolean{if(this.loading||this.worldStartFailed)return false;if(this.testingSessionDirty){if(notify)this.ui.notify(this.settings.language==='cs'?'Testovací relace není ukládána · obnovením stránky se vrátíš k původnímu savu':'Testing session is not saved · reload to return to the original save');return false;}if(!this.activeWorld)return false;if(this.activeSaveSlot===null){if(!allowCreate)return false;this.activeSaveSlot=this.firstFreeSaveSlot();}const success=this.activeSaveSlot!==null&&saveGame(this.simulation.state,this.activeSaveSlot);if(!success&&this.activeSaveSlot!==null&&backupMissing(this.activeSaveSlot)){if(notify||!this.backupWarned)this.ui.notify('Not saved: no room to keep a copy of the older save · export it under Manage saves');this.backupWarned=true;}else if(notify)this.ui.notify(success?`World saved to slot ${this.activeSaveSlot}.`:'Storage is full or unavailable. Save could not be written.');this.refreshSaveSlots();return success;}
  /** The best preset with full textures reads the ground at 1024 px per tile. */
  private fineGround(s:Settings):boolean{return s.quality==='ultra'&&s.textureQuality>=2048;}
  private applySettings(s:Settings,persist=false){if(persist&&this.preparing){this.chosenMeanwhile={...s,keybinds:{...s.keybinds}};saveSettings(s);this.ui.setSettings(s);this.audio?.setSettings(s);return;}const previousLeafQuality=Math.min(1024,this.settings.textureQuality);this.settings={...s,keybinds:{...s.keybinds}};this.input.second=secondCrouch(s.keybinds);if(this.simulation){this.simulation.upkeep=s.upkeep;this.simulation.useChests=s.craftFromChests;}if(this.techTreeUI)this.techTreeUI.useChests=s.craftFromChests;this.environment?.transportWorks?.setLanguage(s.language);this.sea?.setLanguage(s.language==='cs');if(this.stationUI)this.stationUI.upkeep=s.upkeep;this.projection.setBaseFov(s.fov);this.renderer.toneMappingExposure=s.brightness;if(persist&&!this.testingSessionDirty)saveSettings(s);this.ui?.setSettings(s);this.islandMap?.setLanguage(s.language);this.audio?.setSettings(s);this.player?.setSettings(s);this.held.setFov(s.viewmodelFov);const qualityDpr=s.quality==='low'?1:s.quality==='medium'?Math.min(devicePixelRatio,1.25):s.quality==='high'?Math.min(devicePixelRatio,1.6):Math.min(devicePixelRatio,2);this.renderer.setPixelRatio(Math.max(.5,qualityDpr*s.renderScale));this.renderer.shadowMap.enabled=s.shadows;this.postFX.setStyle(s.shaderStyle);this.environment?.atmosphere.setShaderStyle(s.shaderStyle);this.postFX.setQuality(s.quality);this.postFX.setUserSettings(s.postProcessing,s.ambientOcclusion,s.bloom);this.environment?.setQuality(s.quality,s.modelQuality);this.critters?.setQuality(s.quality);this.worldSurvival?.setQuality(s.modelQuality);void this.environment?.setGroundDetail(this.renderer.capabilities.getMaxAnisotropy(),this.fineGround(s)).catch(error=>console.warn('Finer ground textures unavailable; keeping the current ones.',error));if(this.developmentIslandActive&&previousLeafQuality!==Math.min(1024,s.textureQuality))void this.loadDevelopmentLeafAtlases();this.applyTextureFiltering(s.textureFiltering);this.environment?.setFoliageDensity(s.foliageDensity);this.environment?.setFoliageDistance(s.foliageDistance);this.environment?.setVegetationDistance(s.vegetationDistance);this.environment?.atmosphere.setWaterQuality(s.waterQuality);this.environment?.atmosphere.setShadowSettings(s.shadows,s.shadowQuality,s.shadowDistance);if(this.loopStarted)this.configureFrameLoop();this.resize();}
  private resize(){const w=window.innerWidth,h=window.innerHeight;this.projection.resize(w/Math.max(1,h));this.renderer.setSize(w,h);this.postFX.resize(w,h,this.renderer.getPixelRatio());this.held.resize(w,h);}
  private dev(action:string,value?:number){if(!this.simulation)return;if(action==='testing'){this.simulation.testingMode=!this.simulation.testingMode;if(this.simulation.testingMode)this.testingSessionDirty=true;this.ui.setTestingMode(this.simulation.testingMode,this.testingSessionDirty);this.ui.notify(this.simulation.testingMode?(this.settings.language==='cs'?'Testing Mode zapnut · tato relace se neukládá':'Testing Mode enabled · this session will not save'):(this.settings.language==='cs'?'Testing Mode vypnut · ukládání zůstává zamčeno do obnovení stránky':'Testing Mode disabled · saving stays locked until reload'));return;}if(!this.simulation.testingMode){this.ui.notify(this.settings.language==='cs'?'Nejdřív zapni Testing Mode':'Enable Testing Mode first');return;}if(action.startsWith('cycleAsset:')){this.devCycleAsset(action.slice('cycleAsset:'.length));return;}if(action==='unlock'){ensureTech(this.simulation.state).unlocked=[...TECH_NODE_IDS];this.ui.notify(this.settings.language==='cs'?'Odemčeny všechny výzkumy':'All research unlocked');return;}if(action.startsWith('weather:')){const kind=action.slice(8);if(ALL_WEATHER.includes(kind as typeof ALL_WEATHER[number])){const weather=ensureProgression(this.simulation.state).weather;weather.kind=kind as typeof weather.kind;weather.remaining=300;this.ui.notify(`Weather: ${kind}`);}return;}if(action==='buildToggle'){this.simulation.testingFreeBuild=Boolean(value);return;}if(action==='upgradeToggle'){this.simulation.testingNoCostUpgrades=Boolean(value);return;}if(action==='repairToggle'){this.simulation.testingInstantRepair=Boolean(value);return;}if(action==='buildkit'){for(const id of ['wood','stone','fiber','metal','plan','storage','furnace','workbench1','workbench2','workbench3','campfire','bedroll','generator','powerSwitch','lamp','homesteadCore'] as ItemId[])this.simulation.addItem(id, id==='wood'||id==='stone'||id==='fiber'||id==='metal'?2000:1);this.syncHeld();this.ui.refreshInventory();return;}if(action.startsWith('station:')){const kind=action.slice(8) as StationKind,p=this.dropPosition();let station;if(kind==='recycler'&&STATION_KINDS.includes(kind)){const progress=ensureProgression(this.simulation.state);station=createStation(`station-${this.simulation.state.nextId++}`,kind,p,0);progress.stations.push(station);this.syncStations();}else station=this.placeStation(kind,new THREE.Vector3(p.x,p.y,p.z),0,true);this.ui.notify(station?`Spawned ${STATIONS[kind].name}`:'Station could not be spawned');return;}if(action.startsWith('condition:')){const id=action.slice(10);if(isItemId(id)){for(const stack of this.simulation.state.inventory)if(stack?.itemId===id&&maxDurability(id)>0)stack.condition=maxDurability(id);this.ui.refreshInventory();this.syncHeld();}return;}if(action.startsWith('equip:')){const id=action.slice(6);if(isItemId(id)){let index=this.simulation.state.inventory.findIndex(stack=>stack?.itemId===id);if(index<0){this.devGive(id,1);index=this.simulation.state.inventory.findIndex(stack=>stack?.itemId===id);}if(index>=0){const inventory=this.simulation.state.inventory,old=inventory[0];inventory[0]=inventory[index];inventory[index]=old;this.simulation.selectSlot(0);this.syncHeld();}}return;}if(action.startsWith('weapon:')){const id=action.slice(7);if(FIREARMS[id as FirearmId]){const weapon=FIREARMS[id as FirearmId];this.devGive(id,1);this.devGive(weapon.ammoItemId,weapon.magazineSize*8);const slot=this.simulation.state.inventory.find(stack=>stack?.itemId===id);if(slot){slot.loadedAmmo=weapon.magazineSize;slot.condition=maxDurability(weapon.itemId)||undefined;}this.dev(`equip:${id}`);}return;}if(action==='resources'){for(const id of ['wood','stone','fiber','ore','metal','sulfurOre','hqMetalOre','berries'] as ItemId[])this.simulation.addItem(id,id==='berries'?30:id==='hqMetalOre'?200:2000);this.ui.notify('Development resources added');}if(action==='plan'){this.simulation.addItem('plan',1);this.ui.notify('Development building plan added');this.syncHeld();}if(action==='spawn')this.devTeleport('spawn');if(action==='fly'){this.flyMode=!this.flyMode;/* nobody is left inside the soil */const p=this.simulation.state.player.position,top=this.environment.heightAt(p.x,p.z);if(!this.flyMode&&p.y<top-.3&&(this.environment.underground?.depthAt({x:p.x,y:p.y+1,z:p.z})??-1)<0){this.player.teleport({x:p.x,y:top+.3,z:p.z});this.simulation.state.player.position={x:p.x,y:top+.3,z:p.z};}this.ui.notify(this.settings.language==='cs'?`Létání ${this.flyMode?'zapnuto · WASD, Space a Ctrl, Shift rychle · K průhledná zem · N trasa metra a laboratoře · J k laboratoři a zpět':'vypnuto'}`:`Fly mode ${this.flyMode?'ON · WASD + Space/Crouch · Shift fast · K see-through ground · N metro line and laboratories · J to a laboratory and back':'OFF'}`);}if(action==='labTrip')this.labTrip();if(action==='undergroundGround'||action==='undergroundMarks'){const view=this.undergroundView;if(!this.flyMode)this.ui.notify(this.settings.language==='cs'?'Nejdřív zapni létání':'Turn on Fly mode first');else if(view&&action==='undergroundGround')this.ui.notify((this.settings.language==='cs'?{solid:'Zem: jako ve hře',glass:'Zem: průhledná',hidden:'Zem: skrytá'}:{solid:'Ground: as in the game',glass:'Ground: see-through',hidden:'Ground: hidden'})[view.cycle()]);else if(view){view.marks=!view.marks;this.ui.notify(this.settings.language==='cs'?`Trasa metra, stanice a vstupy laboratoří ${view.marks?'zapnuty':'vypnuty'}`:`Metro line, stations and entrances of laboratories ${view.marks?'on':'off'}`);}}if(action==='god'){this.godMode=!this.godMode;this.ui.notify(`God mode ${this.godMode?'ON':'OFF'}`);}this.ui.setDevModes(this.flyMode,this.godMode,this.debug.worldBounds,this.debug.grounding,this.debug.shadowCasters,this.debug.lod);if(action==='heal'||action.startsWith('restore:')){const stats=this.simulation.state.player.stats,target=action==='heal'?'all':action.slice(8);if(target==='all'||target==='health')stats.health=100;if(target==='all'||target==='food')stats.hunger=100;if(target==='all'||target==='water')stats.thirst=100;if(target==='all'||target==='stamina')stats.stamina=100;this.ui.notify(target==='all'?'Vitals restored':`${target} restored`);}if(action==='day')this.simulation.state.timeOfDay=10;if(action==='night')this.simulation.state.timeOfDay=0;if(action==='speed')this.timeMultiplier=20;if(action==='normal')this.timeMultiplier=1;if(action==='collisions')this.debug.collisions=!this.debug.collisions;if(action==='sockets')this.debug.sockets=!this.debug.sockets;if(action==='worldBounds')this.debug.worldBounds=!this.debug.worldBounds;if(action==='grounding')this.debug.grounding=!this.debug.grounding;if(action==='shadowCasters')this.debug.shadowCasters=!this.debug.shadowCasters;if(action==='lod')this.debug.lod=!this.debug.lod;this.ui.setDevModes(this.flyMode,this.godMode,this.debug.worldBounds,this.debug.grounding,this.debug.shadowCasters,this.debug.lod);}
  private devGive(itemId:string,count:number){if(!this.simulation?.testingMode||!isItemId(itemId)||!Number.isSafeInteger(count)||count<1||count>1000)return;const leftover=this.simulation.addItem(itemId,count);this.syncHeld();this.ui.refreshInventory();this.ui.notify(leftover?`Added ${count-leftover}/${count} ${ITEMS[itemId].displayName} · inventory full`:`Added ${count} ${ITEMS[itemId].displayName}`);}
  private devCycleAsset(kind:string):void{
    if(!this.simulation?.testingMode||!this.player)return;
    let targets:Vec3[]=[];
    if(kind==='rock')targets=this.environment.outcropInstances.map(instance=>instance.position);
    else if(kind==='tree')targets=this.environment.nodes.filter(node=>node.kind==='tree'&&node.remaining>0).map(node=>node.position);
    else if(kind==='shipwreck')targets=this.worldSurvival.pois.filter(poi=>poi.kind===5).map(poi=>poi.position);
    else if(kind==='station')targets=ensureProgression(this.simulation.state).stations.map(station=>station.position);else if(kind==='prop')targets=this.worldSurvival.collisionBoxes().map(box=>box.position);
    if(!targets.length){this.ui.notify(this.settings.language==='cs'?'V tomto světě není dostupný žádný takový objekt':'No matching world asset is available');return;}
    const index=((this.assetCycleIndices.get(kind)??-1)+1)%targets.length,target=targets[index]!;this.assetCycleIndices.set(kind,index);
    const offset=kind==='shipwreck'?8:kind==='tree'?4:5,x=target.x+(kind==='shipwreck'?0:offset),z=target.z+offset,p={x,y:this.environment.heightAt(x,z)+.35,z};
    this.player.teleport(p);this.simulation.state.player.position={...p};const dx=target.x-p.x,dz=target.z-p.z;this.player.yaw=Math.atan2(-dx,-dz);this.player.pitch=0;
    const label=kind==='shipwreck'?'shipwreck':kind==='prop'?'major prop':kind;this.ui.notify(`${this.settings.language==='cs'?'Testovací teleport':'Testing teleport'} · ${label} ${index+1}/${targets.length}`);
  }
  private labReturn:Vec3|null=null;
  /** While flying: into the nearest laboratory, onto the dry floor beside its pool, and back to where the flight was. */
  private labTrip():void{
    const labs=this.environment.labs,p=this.simulation.state.player.position;if(!this.flyMode||!this.simulation.testingMode){this.ui.notify(this.settings.language==='cs'?'Nejdřív zapni létání':'Turn on Fly mode first');return;}if(!labs.length||!this.sea){this.ui.notify(this.settings.language==='cs'?'Na tomhle ostrově laboratoř není':'This island has no laboratory');return;}
    let to:Vec3,yaw=this.player.yaw;if(this.labReturn&&this.sea.isInside({x:p.x,y:p.y+1,z:p.z})){to=this.labReturn;this.labReturn=null;}else{const lab=labs.reduce((a,b)=>Math.hypot(b.x-p.x,b.z-p.z)<Math.hypot(a.x-p.x,a.z-p.z)?b:a),at=labLanding(lab);this.labReturn={...p};to={x:at.x,y:at.y,z:at.z};yaw=at.yaw;this.sea.waterAt(at.x,at.y,at.z);}
    this.player.teleport(to);this.simulation.state.player.position={...to};this.simulation.state.player.yaw=this.player.yaw=yaw;this.player.renderCamera(1);this.ui.notify(this.labReturn?(this.settings.language==='cs'?'Laboratoř · J vrátí zpět':'Laboratory · J goes back'):this.settings.language==='cs'?'Zpět na místo letu':'Back to the flight');
  }
  private devTeleport(id:string){if(!this.simulation?.testingMode)return;if(id==='spawn'){const home=this.landingPoint();this.player.teleport(home);this.simulation.state.player.position={...home};return;}if(id.startsWith('biome:')){const biome=id.slice(6),node=this.environment.nodes.find(entry=>entry.kind==='tree'&&this.environment.biomeAt(entry.position.x,entry.position.z).toLowerCase().includes(biome));if(!node)return;const p=this.testMode.safeSpot(node.position.x,node.position.z)??{x:node.position.x+3,y:this.environment.heightAt(node.position.x+3,node.position.z)+.2,z:node.position.z};this.player.teleport(p);this.simulation.state.player.position=p;return;}if(id.startsWith('asset:')){const asset=id.slice(6);let target:{x:number;y:number;z:number}|undefined;if(asset==='tree'){const node=this.environment.nodes.find(entry=>entry.kind==='tree');if(node)target=node.position;}else if(asset==='rock'){const rock=this.environment.outcropInstances[0];if(rock)target=rock.position;else target=this.environment.nodes.find(entry=>['stone','metal','sulfur','hqmetal'].includes(entry.kind))?.position;}else if(asset==='shipwreck'){const poi=this.worldSurvival.pois.find(entry=>entry.kind===5);if(poi)target=poi.position;}if(!target)return;const offset=asset==='shipwreck'?8:asset==='tree'?4:5,offsetX=asset==='shipwreck'?0:offset,offsetZ=offset,p={x:target.x+offsetX,y:this.environment.heightAt(target.x+offsetX,target.z+offsetZ)+.2,z:target.z+offsetZ};this.player.teleport(p);this.simulation.state.player.position=p;const d=new THREE.Vector3(target.x-p.x,target.y-p.y,target.z-p.z);this.player.yaw=Math.atan2(-d.x,-d.z);this.player.pitch=0;return;}const poi=this.worldSurvival.pois.find(entry=>entry.id===id);if(!poi)return;const p={x:poi.position.x,y:this.environment.heightAt(poi.position.x,poi.position.z+7)+.2,z:poi.position.z+7};this.player.teleport(p);this.simulation.state.player.position=p;this.player.yaw=0;this.player.pitch=0;}
  private async launchDevelopmentIsland(){
    this.developmentStaticPropsReturn=undefined;
    await this.start(DEVELOPMENT_ISLAND.seed,undefined,null,true,true);
    if(this.environment?.developmentIsland&&this.activeWorld&&!this.simulation.state.structures.some(item=>item.id.startsWith('development-island-fixture-'))){
      this.seedDevelopmentConstruction();this.seedDevelopmentYards();this.syncStructures();
    }
    // The island opens with the art of the main island; the procedural originals stay one switch away.
    if(this.environment?.developmentIsland&&this.activeWorld)this.ui.showDevelopmentGeometry('candidate',this.setDevelopmentGeometry('candidate'));
  }
  private seedDevelopmentConstruction(){
    const center={x:64,z:61},pieces=[{pieceType:'foundation' as const,x:0,z:0,grade:'wood' as const},{pieceType:'wall' as const,x:0,z:-1.55,grade:'wood' as const},{pieceType:'doorway' as const,x:3,z:0,grade:'wood' as const},{pieceType:'roof' as const,x:0,z:0,grade:'wood' as const},{pieceType:'wall' as const,x:-6,z:0,grade:'stone' as const},{pieceType:'wall' as const,x:6,z:0,grade:'metal' as const}];
    for(const [index,piece] of pieces.entries()){const x=center.x+piece.x,z=center.z+piece.z,ground=this.environment.heightAt(x,z);this.simulation.state.structures.push({id:`development-island-fixture-${piece.grade}-${piece.pieceType}-${index+1}`,pieceType:piece.pieceType,position:{x,y:ground+.16,z},rotation:0,health:250,currentHealth:250,maxHealth:250,grade:piece.grade,createdAt:0});}
  }
  /** Every piece in every material, every station and the fires of the light zone. All of it lives only in this test session. */
  private seedDevelopmentYards(){
    const state=this.simulation.state,ground=(x:number,z:number)=>this.environment.heightAt(x,z),stations=ensureProgression(state).stations;
    (['wood','stone','metal'] as const).forEach((grade,row)=>{const z=25+row*8,y=ground(70,z)+.16,piece=(pieceType:Structure['pieceType'],x:number,dz=0,rotation=0,lift=0)=>{state.structures.push({id:`development-yard-${grade}-${state.structures.length}`,pieceType,position:{x,y:y+lift,z:z+dz},rotation,health:250,currentHealth:250,maxHealth:250,grade,createdAt:0});};
      piece('foundation',53);piece('wall',58);piece('doorway',63);const deck=BUILD.FOUNDATION_HEIGHT,top=deck+BUILD.WALL_HEIGHT;piece('foundation',68);piece('wall',68,-1.55,0,deck);piece('floor',68,0,0,top);
      // A finished hut: it must be possible to walk in, open the door and stand under the roof.
      piece('foundation',76);piece('wall',76,-1.55,0,deck);piece('wall',74.45,0,Math.PI/2,deck);piece('wall',77.55,0,Math.PI/2,deck);piece('doorway',76,1.55,0,deck);piece('door',76,1.55,0,deck);piece('roof',76,0,0,top);});
    const put=(kind:StationKind,x:number,z:number,turn=0,items:readonly (readonly [number,ItemId,number])[]=[],active=false)=>{const station=createStation(`development-yard-${kind}-${stations.length}`,kind,{x,y:ground(x,z)+.02,z},turn);for(const [slot,itemId,count] of items)station.inventory[slot]={itemId,count};station.active=active;stations.push(station);};
    const row:readonly StationKind[]=['workbench1','workbench2','workbench3','storage','bedroll','homesteadCore','powerSwitch'];row.forEach((kind,i)=>put(kind,53+i*3.6,51));
    put('furnace',78.4,51,0,[[0,'ore',40],[1,'wood',60]]);put('campfire',82,51,0,[[0,'wood',40],[1,'rawMeat',4]]);put('recycler',86,51,Math.PI);
    put('cookingBench',89.6,51,0,[[0,'wood',40],[1,'rawMeat',8],[2,'berries',12],[3,'waterBottle',4],[4,'cannedFood',4]]);put('largeStorage',93.2,51);
    put('generator',85,47,0,[[0,'wood',60]]);put('lamp',88,47);
    put('campfire',-116,171,0,[[0,'wood',200]],true);put('furnace',-111,176,Math.PI,[[0,'ore',200],[1,'wood',200]],true);put('generator',-108,170,0,[[0,'wood',200]],true);put('powerSwitch',-108,172,0,[],true);put('lamp',-110,166,0,[],true);put('lamp',-118,177,0,[],true);
    // A lamp that hangs on a wall, fed by the same generator.
    const wall={x:-104,z:174},base=ground(wall.x,wall.z)+.16;state.structures.push({id:'development-yard-lamp-wall',pieceType:'wall',position:{x:wall.x,y:base,z:wall.z},rotation:0,health:250,currentHealth:250,maxHealth:250,grade:'stone',createdAt:0});
    put('wallLamp',wall.x,wall.z,Math.PI,[],true);stations.at(-1)!.position={x:wall.x,y:base+1.9,z:wall.z-.13};
    // M: everything v0.20 brings.
    const yard=DEVELOPMENT_NEW_YARD,newStations:readonly StationKind[]=['dryingRack','repairBench','largeFurnace','campStove','fieldBed','rainCollector','windGenerator','solarPanel','batteryBank','wallLamp','woodenLadder','woodenSign','furRug','electricFurnace','mixingTable','gearLocker','woodBarricade','shotgunTrap','autoTurret'];
    newStations.forEach((kind,i)=>put(kind,36+i*3,yard.stationZ,Math.PI));
    (['wood','stone','metal','armored'] as const).forEach((grade,row)=>{const z=yard.pieceZ[row]!,y=ground(yard.x,z)+.16,piece=(pieceType:Structure['pieceType'],x:number,dz=0,rotation=0,lift=0)=>{state.structures.push({id:`development-yard-new-${grade}-${state.structures.length}`,pieceType,position:{x,y:y+lift,z:z+dz},rotation,health:250,currentHealth:250,maxHealth:250,grade,createdAt:0});};
      (['triFoundation','pileFoundation','window','halfWall','lowWall','frame','triFloor','hatchFloor','ramp'] as const).forEach((type,i)=>piece(type,37+i*4.6));piece('shutter',37+2*4.6);piece('hatch',37+7*4.6);piece('foundation',37+9*4.6);piece('stairs',37+9*4.6,0,0,BUILD.FOUNDATION_HEIGHT);});
    // The transport land: a wheel in the river, two posts of a zip line, and a barrel fire at the terminal.
    const spot={x:409,z:-27},wheel=wheelSpot(this.environment.terrain.fresh,{...spot,y:0},ground(spot.x,spot.z));if(wheel){put('waterWheel',spot.x,spot.z,wheel.rotation);stations.at(-1)!.level=wheel.flow;}
    put('zipPost',325,30);put('zipPost',345,-22);const [a,b]=stations.slice(-2) as [Station,Station];a.link=b.id;b.link=a.id;
    put('barrelFire',433,62,0,[[0,'wood',60]],true);
    // W: a hut with a porch, things in the open and under the roof; road and rails run beside it.
    {const x=433,z=27,deck=BUILD.FOUNDATION_HEIGHT,top=deck+BUILD.WALL_HEIGHT,y=ground(x,z)+.16,piece=(pieceType:Structure['pieceType'],dx:number,dz=0,rotation=0,lift=0,grade:Structure['grade']='wood')=>{state.structures.push({id:`development-yard-snow-${state.structures.length}`,pieceType,position:{x:x+dx,y:y+lift,z:z+dz},rotation,health:250,currentHealth:250,maxHealth:250,grade,createdAt:0});};
      piece('foundation',0);piece('wall',0,-1.55,0,deck);piece('wall',-1.55,0,Math.PI/2,deck);piece('window',1.55,0,Math.PI/2,deck);piece('doorway',0,1.55,0,deck);piece('roof',0,0,0,top);piece('foundation',4,0,0,0,'stone');piece('wall',4,-1.55,0,deck,'stone');piece('floor',4,0,0,top,'stone');
      put('workbench1',x+4,z+3.6);put('storage',x+1.4,z+4.4);put('rainCollector',x-3.4,z+2);put('woodenSign',x+7.4,z+3.4,Math.PI);stations.at(-1)!.text=(this.settings.language==='cs'?'SNÍH · panel: Sněžení':'SNOW · panel: Snowfall').slice(0,SIGN_LENGTH);}
    // The beach of the deep sea: a sign for each craft, gear in the chest, a bench that fills tanks, a fire for salt water.
    const cs=this.settings.language==='cs',names:readonly (readonly [keyof typeof DEVELOPMENT_LANDINGS,string,string])[]=[['kayak','KAJAK · pádlo je v bedně','KAYAK · paddle in the chest'],['motorBoat','ČLUN · palivo a náklad, L světla','BOAT · fuel and cargo, L lamps'],['speedBoat','RYCHLÝ ČLUN · široké oblouky','FAST BOAT · wide turns'],['submarine','PONORKA · MEZERNÍK nahoru, C dolů','SUBMARINE · SPACE up, C down']];
    for(const [kind,a,b] of names){const z=DEVELOPMENT_LANDINGS[kind].z+3.4;put('woodenSign',developmentShore(z,.9),z,Math.PI/2);stations.at(-1)!.text=(cs?a:b).slice(0,SIGN_LENGTH);}
    put('largeStorage',-141,-167,-Math.PI/2,[[0,'divingTank',1],[1,'divingMask',1],[2,'divingFins',1],[3,'paddle',1],[4,'fuel',20],[5,'relayAccessCard',1],[6,'wiring',12],[7,'machineParts',6],[8,'emptyCanteen',3],[9,'foldingKayak',1],[10,'pryBar',1],[11,'metal',200],[12,'hammer',1],[13,'torch',1]]);
    put('repairBench',-141,-172,-Math.PI/2);put('campfire',-146,-176,0,[[0,'wood',40],[1,'seaWater',2]],true);put('woodenSign',-138.4,-169.5,-Math.PI/2);stations.at(-1)!.text=cs?'STŮL plní lahve · V = laboratoř':'BENCH fills tanks · V = laboratory';
    put('woodenSign',116,184,Math.PI);stations.at(-1)!.text=cs?'KOLO · hráz, kopec, most (P)':'BICYCLE · causeway, hill, bridge (P)';
    for(const c of ensureProgression(state).craft?.list??[]){c.fuel=CRAFT[c.kind].tank;c.hull=100;}
    this.developmentSupply('new');this.developmentSupply('throw');this.syncStations();
  }
  private developmentSupply(kind:string){
    const state=this.simulation.state,cs=this.settings.language==='cs';
    if(kind==='throw'){const list:readonly ItemId[]=['rock','wood','stone','metal','rawMeat','berries','torch','spear'];list.forEach((itemId,i)=>{const id=`development-yard-item-${itemId}`,x=72.35+(i%4)*.44,z=152.8+Math.floor(i/4)*.4;state.drops=state.drops.filter(drop=>drop.id!==id);state.drops.push({id,stack:{itemId,count:ITEMS[itemId].maxStack>1?5:1},position:{x,y:this.environment.heightAt(66,166)+.98,z}});});this.syncWorldItems();return cs?'Věci k házení leží na stole v zóně E':'Things to throw are on the table in zone E';}
    if(kind==='new'){const yard=DEVELOPMENT_NEW_YARD,top=this.environment.heightAt(yard.x,yard.tableZ)+.98,list=([...new Set([...ICONS_V7,...ICONS_V16,...ICONS_V21])] as ItemId[]).filter(id=>!ITEMS[id].placeable);list.forEach((itemId,i)=>{const id=`development-yard-new-${itemId}`,table=yard.tables[Math.floor(i/(yard.perRow*2))]!,at=i%(yard.perRow*2);state.drops=state.drops.filter(drop=>drop.id!==id);state.drops.push({id,stack:{itemId,count:1},position:{x:table+(at%yard.perRow-(yard.perRow-1)/2)*.84,y:top,z:yard.tableZ+(at<yard.perRow?-.32:.32)}});});this.syncWorldItems();return cs?'Novinky leží na stolech v zóně M':'New things lie on the tables in zone M';}
    if(kind==='drop'){this.drop?.call(state);return cs?'Letadlo se zásobami je na cestě':'The supply plane is on its way';}
    if(kind==='refill'){for(const id of Object.keys(state.nodeChanges))delete state.nodeChanges[id];void this.launchDevelopmentIsland();return cs?'Ostrov se obnovuje':'The island is being restored';}
    const give:readonly (readonly [ItemId,number])[]=kind==='tools'?[['hatchet',1],['pickaxe',1],['torch',1],['canteen',1]]:kind==='fish'?[['fishingRod',1],['bait',20]]:kind==='sea'?[['divingTank',1],['divingMask',1],['divingFins',1],['paddle',1],['relayAccessCard',1],['wiring',8],['machineParts',4],['emptyCanteen',1]]:kind==='fuel'?[['fuel',60],['pryBar',1],['wiring',4],['machineParts',2]]:[['wood',1000],['stone',1000],['metal',500],['hammer',1]];for(const [itemId,count] of give)if(itemId in ITEMS)this.simulation.addItem(itemId,count);this.syncHeld();return cs?'Přidáno do batohu':'Added to the backpack';
  }
  private voiceTimers:number[]=[];
  /** Everything the island panel can call up. Works only in the isolated test session. */
  private developmentTool(tool:string,value:string,sound:{cue:string;metres:number}){
    if(!this.developmentIslandActive||!this.simulation?.testingMode||!this.environment?.developmentIsland)return;const state=this.simulation.state;
    if(tool==='place'){const site=this.environment.sites.find(entry=>entry.id===value);if(!site)return;const view=placeView(site),at={x:view.x,y:this.environment.heightAt(view.x,view.z)+1,z:view.z};this.player.teleport(at);state.player.position={...at};state.player.yaw=this.player.yaw=view.yaw;state.player.pitch=this.player.pitch=.08;this.player.renderCamera(1);this.ui.notify(poiName(this.settings.language,site.kind));}
    else if(tool==='sky'){const hour=({sunrise:6.35,noon:12,sunset:17.7,midnight:0} as Record<string,number>)[value];if(hour!==undefined)state.timeOfDay=hour;else{const weather=ensureProgression(state).weather;weather.kind=value as typeof weather.kind;weather.remaining=3000;}}
    else if(tool==='snow')snowStage(ensureProgression(state).weather,value);
    else if(tool==='style')this.applySettings({...this.settings,shaderStyle:value as Settings['shaderStyle']},false);
    else if(tool==='bird'){const kind=value==='all'?null:value as BirdKind;this.birds?.life.wish(kind);if(kind){const song=BIRD_KINDS[kind].song??BIRD_KINDS[kind].call;if(song)this.voiceAt(song,20,12,6);}}
    else if(tool==='critter')this.critters?.life.wish(value==='all'?null:value as CritterKind);
    else if(tool==='supply')this.ui.notify(this.developmentSupply(value));
    else if(tool==='voice'){for(const timer of this.voiceTimers.splice(0))clearTimeout(timer);if(value!=='circle'){this.voiceAt(sound.cue,Number(value),sound.metres);return;}
      for(let i=0;i<9;i++)this.voiceTimers.push(window.setTimeout(()=>{if(this.developmentIslandActive)this.voiceAt(sound.cue,i*45,sound.metres);},i*900));}
  }
  /** A sound at an angle to the view: 0 ahead, 90 to the right. */
  private voiceAt(cueId:string,degrees:number,metres:number,lift=0){const eye=this.camera.position,a=this.player.yaw-degrees*Math.PI/180,x=eye.x-Math.sin(a)*metres,z=eye.z-Math.cos(a)*metres;const position={x,y:Math.max(this.environment.heightAt(x,z)+1,eye.y+lift),z};if(this.audio.emit({cueId,position}))this.worldAudio.note(cueId,`panel ${degrees}`,position,metres);}
  private setDevelopmentStaticProps(show:boolean):string{
    if(!this.developmentIslandActive||!this.environment?.developmentIsland)return this.settings.language==='cs'?'Modely jsou dostupné pouze na Development Islandu.':'Models are available only on the Development Island.';
    const state=this.environment.setDevelopmentStaticPropsVisible(show);
    if(show&&state.visible&&!this.developmentStaticPropsReturn&&this.player&&this.simulation){this.developmentStaticPropsReturn={position:{...this.simulation.state.player.position},yaw:this.player.yaw,pitch:this.player.pitch};const x=64,z=92,p={x,y:this.environment.heightAt(x,z)+2,z};this.player.teleport(p);this.simulation.state.player.position={...p};this.player.yaw=0;this.player.pitch=-.11;this.player.renderCamera(1);}
    else if(!show&&this.developmentStaticPropsReturn&&this.player&&this.simulation){const pose=this.developmentStaticPropsReturn;this.player.teleport(pose.position);this.simulation.state.player.position={...pose.position};this.player.yaw=pose.yaw;this.player.pitch=pose.pitch;this.player.renderCamera(1);this.developmentStaticPropsReturn=undefined;}
    return this.settings.language==='cs'?`${state.visible?'Modely zobrazeny':'Modely skryty'} · ${state.ids.join(', ')} · ${state.triangles.toLocaleString()} trojúhelníků · pouze Development Island`:`${state.visible?'Models shown':'Models hidden'} · ${state.ids.join(', ')} · ${state.triangles.toLocaleString()} triangles · Development Island only`;
  }
  private teleportDevelopmentZone(id:string){if(!this.developmentIslandActive||!this.simulation?.testingMode)return;const zone=developmentZone(id);if(!zone)return;const view=zone.viewPosition??zone.position,p={x:view.x,y:zone.floor===undefined?this.environment.heightAt(view.x,view.z)+2:zone.floor+1,z:view.z};if(zone.floor!==undefined)this.sea?.waterAt(p.x,p.y,p.z);this.player.teleport(p);this.simulation.state.player.position={...p};const dx=zone.focus.x-view.x,dz=zone.focus.z-view.z;this.player.yaw=Math.atan2(-dx,-dz);this.player.pitch=Math.atan2(zone.focus.y-(p.y+PLAYER.EYE_HEIGHT),Math.hypot(dx,dz));this.simulation.state.player.yaw=this.player.yaw;this.simulation.state.player.pitch=this.player.pitch;this.player.renderCamera(1);this.ui.notify(`${this.settings.language==='cs'?'Testovací zóna':'Test zone'} · ${this.settings.language==='cs'?zone.name.cs:zone.name.en}`);}
  private cycleDevelopmentPreset(){if(!this.developmentIslandActive)return;const order:Settings['quality'][]=['low','medium','high','ultra'],index=order.indexOf(this.settings.quality),quality=order[(index+1)%order.length]!;this.applySettings({...this.settings,quality,...GRAPHICS_PRESETS[quality],keybinds:{...this.settings.keybinds}},false);this.ui.notify(`${this.settings.language==='cs'?'Dočasný grafický preset':'Runtime graphics preset'} · ${quality.toUpperCase()} · ${this.settings.renderScale.toFixed(2)}×`);}
  private setDevelopmentLighting(profile:import('../core/types').DevelopmentLightingProfile):boolean{
    if(this.loading||this.worldStartFailed||!this.developmentIslandActive||!this.testingSessionDirty||!this.environment?.developmentIsland)return false;
    return this.environment.atmosphere.setLightingPreview(profile);
  }
  private setDevelopmentShadow(profile:import('../core/types').DevelopmentLightingProfile):boolean{
    if(this.loading||this.worldStartFailed||!this.developmentIslandActive||!this.testingSessionDirty||!this.environment?.developmentIsland)return false;
    return this.environment.atmosphere.setShadowPreview(profile);
  }
  private setDevelopmentToneMapping(profile:'aces'|'agx'):boolean{
    if(this.loading||this.worldStartFailed||!this.developmentIslandActive||!this.testingSessionDirty||!this.environment?.developmentIsland)return false;
    this.renderer.toneMapping=profile==='agx'?THREE.AgXToneMapping:THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;return true;
  }
  private setDevelopmentPostProfile(kind:'ao'|'color',profile:import('../core/types').DevelopmentLightingProfile):boolean{
    if(this.loading||this.worldStartFailed||!this.developmentIslandActive||!this.testingSessionDirty||!this.environment?.developmentIsland||(profile!=='original'&&profile!=='candidate'))return false;
    if(kind==='ao')this.postFX.setAOProfile(profile);else this.postFX.setColorProfile(profile);return true;
  }
  private temporaryWorldPreviewIsActive():boolean{return !this.developmentIslandActive&&this.testingSessionDirty&&!!this.activeWorld&&this.activeSaveSlot===null&&!!this.simulation?.testingMode;}
  private setDevelopmentAtmosphereProfile(kind:'atmosphere'|'water',profile:import('../core/types').DevelopmentLightingProfile):boolean{
    if(this.loading||this.worldStartFailed||!((this.developmentIslandActive&&this.environment?.developmentIsland)||this.temporaryWorldPreviewIsActive()))return false;
    const a=this.environment.atmosphere;if(kind==='atmosphere')return a.setAtmospherePreview(profile);const accepted=a.setWaterPreview(profile);if(!accepted)return false;if(profile==='candidate')void this.loadDevelopmentWaterFoam();else this.releaseDevelopmentWaterFoam();return true;
  }
  private releaseDevelopmentWaterFoam():void{
    this.developmentWaterFoamToken++;this.environment?.atmosphere.setDevelopmentWaterFoam(null,null,null,null);this.developmentWaterFoamSets?.forEach(set=>set.dispose());this.developmentWaterFoamSets=undefined;
  }
  private async loadDevelopmentWaterFoam():Promise<void>{
    this.releaseDevelopmentWaterFoam();const token=this.developmentWaterFoamToken;this.developmentMaterialRequests++;
    try{
      const sets=await Promise.all([this.developmentTextureCache!.acquireWaterFoam('foam-001',this.settings.textureQuality,this.settings.textureFiltering),this.developmentTextureCache!.acquireWaterFoam('foam-003',this.settings.textureQuality,this.settings.textureFiltering)]) as [DevelopmentWaterFoamSet,DevelopmentWaterFoamSet];
      if(token!==this.developmentWaterFoamToken||!((this.developmentIslandActive&&this.environment?.developmentIsland)||this.temporaryWorldPreviewIsActive())){sets.forEach(set=>set.dispose());return;}
      this.developmentWaterFoamSets=sets;this.environment.atmosphere.setDevelopmentWaterFoam(sets[0].albedo,sets[0].mask,sets[1].albedo,sets[1].mask);
    }catch(error){if(token===this.developmentWaterFoamToken){this.environment?.atmosphere.setWaterPreview('original');this.ui.notify(this.settings.language==='cs'?`Mapy pěny se nepodařilo načíst · ${error instanceof Error?error.message:'chyba'}`:`Foam maps failed to load · ${error instanceof Error?error.message:'error'}`);}}
    finally{this.developmentMaterialRequests--;}
  }
  private releaseDevelopmentDetailOverlay():void{
    this.developmentDetailOverlayToken++;if(this.developmentCandidateMaterial&&this.developmentTextureSet)applyDevelopmentSurfaceDetailOverlay(this.developmentCandidateMaterial,this.developmentTextureSet.id,null);this.developmentDetailOverlaySet?.dispose();this.developmentDetailOverlaySet=undefined;
  }
  private async setDevelopmentDetailOverlay(mode:'original'|'candidate'):Promise<string>{
    if(this.loading||this.worldStartFailed||!this.developmentIslandActive||!this.testingSessionDirty||!this.environment?.developmentIsland)return this.settings.language==='cs'?'Detailní překryv je dostupný jen na Development Islandu.':'Detail overlay is available only on the Development Island.';
    if(mode==='original'){this.releaseDevelopmentDetailOverlay();return this.settings.language==='cs'?'Detailní překryv Original · SurfaceImperfections001 je vypnutý':'Detail overlay Original · SurfaceImperfections001 is off';}
    this.releaseDevelopmentDetailOverlay();const token=this.developmentDetailOverlayToken;this.developmentMaterialRequests++;
    try{
      const overlay=await this.developmentTextureCache!.acquireSurfaceDetailOverlay((this.developmentTextureSet?.quality??this.settings.textureQuality) as Settings['textureQuality'],this.settings.textureFiltering);
      if(token!==this.developmentDetailOverlayToken||!this.developmentIslandActive||!this.environment?.developmentIsland){overlay.dispose();return 'Detail overlay load superseded';}
      this.developmentDetailOverlaySet=overlay;if(this.developmentCandidateMaterial&&this.developmentTextureSet)applyDevelopmentSurfaceDetailOverlay(this.developmentCandidateMaterial,this.developmentTextureSet.id,overlay);
      return this.settings.language==='cs'?`Detailní překryv Candidate · SurfaceImperfections001 · ${overlay.quality} px · maska/normála/barva · dlaždice 0,5 m`:`Detail overlay Candidate · SurfaceImperfections001 · ${overlay.quality} px · mask/normal/color · 0.5 m tile`;
    }finally{this.developmentMaterialRequests--;}
  }
  private setDevelopmentGeometry(mode:'original'|'candidate'):string{
    if(this.loading||this.worldStartFailed||!this.developmentIslandActive||!this.testingSessionDirty||!this.environment?.developmentIsland)return this.settings.language==='cs'?'Vývojový ostrov není aktivní.':'Development Island is not active.';
    const result=this.environment.setDevelopmentGeometryMode(mode),lod=this.environment.developmentGeometryDiagnostics.lod;
    if(mode==='candidate')return this.settings.language==='cs'?`Kandidátní geometrie CP28 · ${result.instances} instancí · ${result.triangles.toLocaleString('cs-CZ')} trojúhelníků · LOD${lod}; materiál, pozice a kolize beze změny`:`CP28 candidate geometry · ${result.instances} instances · ${result.triangles.toLocaleString('en-US')} triangles · LOD${lod}; material, placement and colliders unchanged`;
    return this.settings.language==='cs'?'Původní procedurální geometrie · materiál, pozice a kolize beze změny':'Original procedural geometry · material, placement and colliders unchanged';
  }
  private releaseDevelopmentMaterialPalette():void{
    this.developmentMaterialPaletteToken++;this.environment?.setDevelopmentMaterialReview(new Map());this.environment?.setDevelopmentPlantReviewMode('original');
    if(this.developmentMaterialPaletteReturn){const pose=this.developmentMaterialPaletteReturn;this.camera.position.copy(pose.cameraPosition);this.camera.quaternion.copy(pose.cameraQuaternion);this.developmentMaterialPaletteReturn=undefined;}
    this.developmentMaterialPaletteMaterials?.forEach(material=>material.dispose());this.developmentMaterialPaletteMaterials=undefined;this.developmentMaterialPaletteSets?.forEach(set=>set.dispose());this.developmentMaterialPaletteSets=undefined;
  }
  private focusDevelopmentMaterialPalette():void{
    const view=this.environment?.developmentMaterialReviewStats.gallery;if(!view||!this.player||!this.simulation)return;
    if(!this.developmentMaterialPaletteReturn)this.developmentMaterialPaletteReturn={cameraPosition:this.camera.position.clone(),cameraQuaternion:this.camera.quaternion.clone()};
    this.input.release();this.leftDown=false;this.applyDevelopmentMaterialPaletteCamera();
  }
  private applyDevelopmentMaterialPaletteCamera():void{
    const view=this.environment?.developmentMaterialReviewStats.gallery;if(!view)return;
    this.camera.position.set(view.camera.x,view.camera.y,view.camera.z);this.camera.rotation.order='YXZ';this.camera.lookAt(view.focus.x,view.focus.y,view.focus.z);
  }
  private async setDevelopmentMaterialPalette(show:boolean):Promise<string>{
    if(show&&(!this.developmentIslandActive||this.loading||this.worldStartFailed||!this.testingSessionDirty||!this.environment||!this.developmentTextureCache))return this.settings.language==='cs'?'Přehled materiálů je dostupný pouze na izolovaném Development Islandu.':'Material review is available only on the isolated Development Island.';
    if(!show){this.releaseDevelopmentMaterialPalette();return this.settings.language==='cs'?'Přehled kandidátů skryt · původní vzorky obnoveny':'Candidate review hidden · original samples restored';}
    this.releaseDevelopmentMaterialPalette();if(this.developmentTextureSet)await this.setDevelopmentMaterial('original',this.developmentTextureSet.id,this.settings.textureQuality);
    const token=this.developmentMaterialPaletteToken,ids=DEVELOPMENT_MATERIAL_REVIEW_IDS;this.developmentMaterialRequests++;
    try{
      const results=await Promise.allSettled(ids.map(async id=>({id,set:await this.developmentTextureCache!.acquire(id,Math.min(512,this.settings.textureQuality) as Settings['textureQuality'],this.settings.textureFiltering,'webp')}))),sets=results.flatMap(result=>result.status==='fulfilled'?[result.value.set]:[]),failureIndex=results.findIndex(result=>result.status==='rejected');
      if(failureIndex>=0){sets.forEach(set=>set.dispose());const failure=results[failureIndex];if(failure.status==='rejected'){const reason=failure.reason,detail=reason instanceof Error?reason.message:typeof reason==='string'?reason:reason?.message??String(reason);throw new Error(`Material review failed for ${ids[failureIndex]}: ${detail}`,{cause:reason});}}
      if(token!==this.developmentMaterialPaletteToken||!this.developmentIslandActive||!this.environment?.developmentIsland){sets.forEach(set=>set.dispose());return 'Material review load superseded';}
      const materials=new Map<ApprovedDevelopmentMaterial,THREE.MeshStandardMaterial>(sets.map(set=>[set.id,candidateMaterial(set)]));this.environment.setDevelopmentMaterialReview(materials);const vegetation=this.environment.setDevelopmentPlantReviewMode('candidate');this.focusDevelopmentMaterialPalette();
      this.developmentMaterialPaletteSets=sets;this.developmentMaterialPaletteMaterials=materials;const memory=sets.reduce((sum,set)=>sum+set.memoryEstimateBytes,0),mb=(memory/1024/1024).toFixed(1),active=this.environment.developmentMaterialReviewStats.visibleCandidates.length;
      return this.settings.language==='cs'?`Všechny kandidátní rodiny zobrazeny · ${active} PBR vzorků · ${vegetation.assets} modelových rodin · 512 px náhled · ~${mb} MiB · vratný náhled bez zápisu do savů`:`All candidate families shown · ${active} PBR samples · ${vegetation.assets} model families · 512 px gallery · ~${mb} MiB · reversible preview; no save writes`;
    }catch(error){if(token===this.developmentMaterialPaletteToken){this.releaseDevelopmentMaterialPalette();throw error;}return 'Material review load superseded';}finally{this.developmentMaterialRequests--;}
  }
  private async setDevelopmentMaterial(mode:'original'|'candidate',id:ApprovedDevelopmentMaterial,quality:Settings['textureQuality'],encoding:DevelopmentMaterialEncoding='webp'):Promise<string>{
    if(this.developmentWorldPreviewSets){this.releaseDevelopmentWorldMaterialPreview();this.ui.setDevelopmentWorldMaterialPreviewState(false,this.settings.language==='cs'?'Společný náhled vypnut.':'Combined preview inactive.');}
    if(this.developmentMaterialPaletteSets)this.releaseDevelopmentMaterialPalette();
    const wholeWorldPreview=!this.developmentIslandActive&&this.testingSessionDirty&&this.activeWorld&&this.activeSaveSlot===null&&this.simulation.testingMode;
    if(this.loading||this.worldStartFailed||!this.testingSessionDirty||(!this.developmentIslandActive&&!wholeWorldPreview)||!this.environment||(!this.developmentIslandActive&&!['rock','bark','structure','terrain','equipment'].includes(DEVELOPMENT_MATERIAL_VARIANTS[id].surface)))return this.settings.language==='cs'?'Materiálový náhled není v této relaci dostupný.':'Material preview is unavailable in this session.';
    const token=++this.developmentTextureLoadToken;
    if(mode==='original'){this.environment.setDevelopmentMaterialPreview(id,'original',null);this.environment.setDevelopmentMaterialCandidate(id,null);this.structures.setDevelopmentConstructionMaterialCandidate(null,null);this.stationRenderer.setDevelopmentEquipmentMaterialCandidate(null,null);if(this.developmentCandidateMaterial&&this.developmentDetailOverlaySet)applyDevelopmentSurfaceDetailOverlay(this.developmentCandidateMaterial,id,null);if(!this.developmentIslandActive)this.developmentCandidateMaterial?.dispose();this.developmentCandidateMaterial=undefined;this.developmentTextureSet?.dispose();this.developmentTextureSet=undefined;const label=DEVELOPMENT_MATERIAL_VARIANTS[id].label;return this.settings.language==='cs'?`Original · ${label} · vybráno ${quality} px; původní povrchy aktivní, kandidátní mapy nenačteny`:`Original · ${label} · ${quality} px selected; original surfaces active, candidate maps unloaded`;}
    this.developmentMaterialRequests++;
    try{
      const textures=await this.developmentTextureCache!.acquire(id,Math.min(2048,quality) as Settings['textureQuality'],this.settings.textureFiltering,encoding);
      const wholeWorldPreview=!this.developmentIslandActive&&this.testingSessionDirty&&this.activeWorld&&this.activeSaveSlot===null&&this.simulation.testingMode;
      if(token!==this.developmentTextureLoadToken||(!this.developmentIslandActive&&!wholeWorldPreview)){textures.dispose();return 'Candidate load superseded';}
      const previous=this.developmentTextureSet,previousMaterial=this.developmentCandidateMaterial,material=candidateMaterial(textures);if(this.developmentCandidateMaterial&&this.developmentDetailOverlaySet&&previous)applyDevelopmentSurfaceDetailOverlay(this.developmentCandidateMaterial,previous.id,null);this.developmentCandidateMaterial=material;if(this.developmentDetailOverlaySet)applyDevelopmentSurfaceDetailOverlay(material,id,this.developmentDetailOverlaySet);const targets=this.environment.setDevelopmentMaterialCandidate(id,material),structureProfile=DEVELOPMENT_MATERIAL_VARIANTS[id],structureMeshes=(this.developmentIslandActive||wholeWorldPreview)&&structureProfile.surface==='structure'?this.structures.setDevelopmentConstructionMaterialCandidate(structureProfile.structureSlot??null,material):(this.structures.setDevelopmentConstructionMaterialCandidate(null,null),0),worldTerrainMeshes=wholeWorldPreview&&structureProfile.surface==='terrain'?this.environment.setTestWorldTerrainMaterialCandidate(material):(this.environment.setTestWorldTerrainMaterialCandidate(null),0),equipmentMeshes=(this.developmentIslandActive||wholeWorldPreview)&&structureProfile.surface==='equipment'?this.stationRenderer.setDevelopmentEquipmentMaterialCandidate(structureProfile.equipmentSlot??null,material):(this.stationRenderer.setDevelopmentEquipmentMaterialCandidate(null,null),0);this.environment.setDevelopmentMaterialPreview(id,'candidate',material);this.developmentTextureSet=textures;if(wholeWorldPreview)previousMaterial?.dispose();previous?.dispose();
      const mb=(textures.memoryEstimateBytes/1024/1024).toFixed(1),format=textures.encoding==='ktx2'?'KTX2':textures.fallbackReason?'WebP fallback':'WebP',intervals=this.performanceMonitor.snapshot().slice(-60),frameMs=intervals.length?intervals.reduce((sum,value)=>sum+value,0)/intervals.length:0,mapCount=[textures.albedo,textures.normal,textures.roughness,textures.ao,textures.metalness].filter(Boolean).length;
      const label=DEVELOPMENT_MATERIAL_VARIANTS[id].label;
      const albedoImage=textures.albedo.image as {width:number;height:number},actualSize=`${albedoImage.width} × ${albedoImage.height} px`,surfaceTargets=targets.barkInstances?`${targets.barkInstances} trunk instances`:structureMeshes?`${structureMeshes} structure meshes`:worldTerrainMeshes?`${worldTerrainMeshes} world terrain mesh`:equipmentMeshes?`${equipmentMeshes} equipment meshes`:targets.terrainPatch?'terrain patch':`${targets.rockMeshes} rock meshes`;
      return this.settings.language==='cs'?`Candidate · ${label} · ${actualSize} skutečně načteno · ${surfaceTargets} · ${textures.anisotropy}× filtrování · ${format} · ${mapCount} mapy / ${this.renderer.info.memory.textures} textur · ~${mb} MiB · FPS/frame ${frameMs?`${(1000/frameMs).toFixed(1)} / ${frameMs.toFixed(1)} ms`:'měření…'}`:`Candidate · ${label} · ${actualSize} loaded · ${surfaceTargets} · ${textures.anisotropy}× filtering · ${format} · ${mapCount} maps / ${this.renderer.info.memory.textures} textures · ~${mb} MiB · FPS/frame ${frameMs?`${(1000/frameMs).toFixed(1)} / ${frameMs.toFixed(1)} ms`:'warming up'}`;
    }catch(error){if(token===this.developmentTextureLoadToken){this.environment.setDevelopmentMaterialPreview(id,'original',null);this.environment.setDevelopmentMaterialCandidate(id,null);this.structures.setDevelopmentConstructionMaterialCandidate(null,null);this.stationRenderer.setDevelopmentEquipmentMaterialCandidate(null,null);if(!this.developmentIslandActive)this.developmentCandidateMaterial?.dispose();this.developmentCandidateMaterial=undefined;this.developmentTextureSet?.dispose();this.developmentTextureSet=undefined;releaseShadowDepthTextures(this.renderer);}throw error;}finally{this.developmentMaterialRequests--;}
  }
  private applyTextureFiltering(filtering:Settings['textureFiltering']):void{applyAnisotropicFiltering(this.scene,filtering,this.renderer.capabilities.getMaxAnisotropy());}
  private releaseDevelopmentWorldMaterialPreview():void{this.developmentWorldPreviewToken++;this.environment?.setTestWorldMaterialCandidates(new Map());this.structures?.setDevelopmentConstructionMaterialCandidates(new Map());this.stationRenderer?.setDevelopmentEquipmentMaterialCandidates(new Map());this.environment?.atmosphere.setWaterPreview('original');this.environment?.atmosphere.setDevelopmentWaterFoam(null,null,null,null);this.developmentWorldPreviewMaterials?.forEach(material=>material.dispose());this.developmentWorldPreviewMaterials=undefined;this.developmentWorldPreviewTargets=undefined;this.developmentWorldPreviewSets?.forEach(set=>set.dispose());this.developmentWorldPreviewSets=undefined;this.developmentWorldPreviewFoamSets?.forEach(set=>set.dispose());this.developmentWorldPreviewFoamSets=undefined;this.developmentWorldTerrainPair='forest-coast';}
  private async setDevelopmentWorldMaterialPreview(show:boolean):Promise<string>{
    const allowed=!this.developmentIslandActive&&this.testingSessionDirty&&!!this.activeWorld&&this.activeSaveSlot===null&&this.simulation.testingMode&&!!this.environment&&!!this.developmentTextureCache;
    if(!allowed)return this.settings.language==='cs'?'Společný náhled je dostupný jen v dočasném světě bez slotu pro ukládání.':'Combined preview is available only in the temporary no-save-slot Test World.';
    if(!show){this.releaseDevelopmentWorldMaterialPreview();return this.settings.language==='cs'?'Původní materiály obnoveny.':'Original materials restored.';}
    this.releaseDevelopmentWorldMaterialPreview();if(this.developmentTextureSet)await this.setDevelopmentMaterial('original',this.developmentTextureSet.id,this.settings.textureQuality);
    const token=this.developmentWorldPreviewToken,ids:ApprovedDevelopmentMaterial[]=['rock-boulder-dry','seaside-rock','rock-face','mossy-rock','rock-boulder-cracked','pine-bark','forest-floor','coast-sand-01','grass-001','mud-forest','snow-02','rock-path','ground-025','ground-061','ice-002','ground-056','soil-dirt','gravel-ground-01','dirt-aerial-03','ground-085','sparse-grass','withered-grass','grass-path-2','aerial-grass-rock','forrest-ground-01','snow-03','snow-field-aerial','sand-01','aerial-beach-01','wood-planks','concrete','corrugated-iron','rough-linen','fabric-leather-01'];this.developmentMaterialRequests++;
    try{
      // The whole-world view deliberately stays at the true 512 px variant so
      // every selected terrain family can be loaded together under a bounded
      // decoded-memory estimate. Individual review still exposes higher tiers.
      const quality=512 as Settings['textureQuality'],[materialResults,foamResults]=await Promise.all([Promise.allSettled(ids.map(id=>this.developmentTextureCache!.acquire(id,quality,this.settings.textureFiltering,'webp'))),Promise.allSettled([this.developmentTextureCache!.acquireWaterFoam('foam-001',quality,this.settings.textureFiltering),this.developmentTextureCache!.acquireWaterFoam('foam-003',quality,this.settings.textureFiltering)])]),sets=materialResults.flatMap(result=>result.status==='fulfilled'?[result.value]:[]),foamSets=foamResults.flatMap(result=>result.status==='fulfilled'?[result.value]:[]) as [DevelopmentWaterFoamSet,DevelopmentWaterFoamSet],failure=[...materialResults,...foamResults].find(result=>result.status==='rejected');
      if(failure?.status==='rejected'){sets.forEach(set=>set.dispose());foamSets.forEach(set=>set.dispose());throw failure.reason;}
      if(token!==this.developmentWorldPreviewToken||!this.activeWorld||this.activeSaveSlot!==null||!this.simulation.testingMode){sets.forEach(set=>set.dispose());foamSets.forEach(set=>set.dispose());return 'Combined preview load superseded';}
      const materials=new Map<ApprovedDevelopmentMaterial,THREE.MeshStandardMaterial>();
      // Adopt ownership before attaching candidates to render targets. If any
      // later step rejects, the common release path can restore the scene and
      // release every cache reference instead of leaking a partially applied set.
      this.developmentWorldPreviewSets=sets;this.developmentWorldPreviewFoamSets=foamSets;this.developmentWorldPreviewMaterials=materials;
      for(const set of sets)materials.set(set.id,candidateMaterial(set));
      const structureCandidates=new Map<'wood'|'stone'|'metal',THREE.Material>(),equipmentCandidates=new Map<'bedroll'|'lost-pack',THREE.Material>();
      for(const [id,material]of materials){const profile=DEVELOPMENT_MATERIAL_VARIANTS[id];this.environment!.prepareTestWorldPreviewMaterial(material);if(profile.surface==='structure'&&profile.structureSlot)structureCandidates.set(profile.structureSlot,material);if(profile.surface==='equipment'&&profile.equipmentSlot)equipmentCandidates.set(profile.equipmentSlot,material);}
      const targets=this.environment!.setTestWorldMaterialCandidates(materials,DEVELOPMENT_TERRAIN_PREVIEW_PAIRS[this.developmentWorldTerrainPair]),structures=this.structures.setDevelopmentConstructionMaterialCandidates(structureCandidates),equipment=this.stationRenderer.setDevelopmentEquipmentMaterialCandidates(equipmentCandidates);
      if(!this.environment!.atmosphere.setWaterPreview('candidate')||!this.environment!.atmosphere.setDevelopmentWaterFoam(foamSets[0].albedo,foamSets[0].mask,foamSets[1].albedo,foamSets[1].mask)){sets.forEach(set=>set.dispose());foamSets.forEach(set=>set.dispose());throw new Error('Temporary Test World does not allow the water candidate');}
      this.developmentWorldPreviewTargets={...targets,structures,equipment};const memory=sets.reduce((sum,set)=>sum+set.memoryEstimateBytes,0)+foamSets.reduce((sum,set)=>sum+set.memoryEstimateBytes,0),mb=(memory/1024/1024).toFixed(1);
      return this.settings.language==='cs'?`Kandidátní materiálové rodiny aktivní · ${targets.rockMeshes} skal (výchozy ${targets.rockTargets.outcrop}, útesy ${targets.rockTargets.cliff}, pobřeží ${targets.rockTargets.shore}, zdroje ${targets.rockTargets.resource}) · ${targets.trunkInstances} kmenů · ${targets.terrainMeshes} terén · ${structures} stavebních a ${equipment} výstrojních povrchů · pobřežní pěna · ~${mb} MiB · vratné, bez ukládání`:`Candidate material families active · ${targets.rockMeshes} rocks (outcrops ${targets.rockTargets.outcrop}, cliffs ${targets.rockTargets.cliff}, shore ${targets.rockTargets.shore}, resources ${targets.rockTargets.resource}) · ${targets.trunkInstances} trunks · ${targets.terrainMeshes} terrain · ${structures} construction and ${equipment} equipment surfaces · coastal foam · ~${mb} MiB · reversible, no saves`;
    }catch(error){if(token===this.developmentWorldPreviewToken){this.releaseDevelopmentWorldMaterialPreview();throw error;}return 'Combined preview load superseded';}finally{this.developmentMaterialRequests--;}
  }
  private setDevelopmentWorldTerrainPair(pair:DevelopmentTerrainPreviewPair):string{
    const allowed=!this.developmentIslandActive&&!!this.developmentWorldPreviewMaterials&&this.testingSessionDirty&&this.activeSaveSlot===null&&this.simulation.testingMode;
    if(!allowed)return this.settings.language==='cs'?'Přechod terénu lze měnit jen v aktivním náhledu dočasného světa.':'Terrain pair can only change while the temporary world preview is active.';
    if(!(pair in DEVELOPMENT_TERRAIN_PREVIEW_PAIRS))return 'Unknown terrain preview pair';
    this.developmentWorldTerrainPair=pair;const targets=this.environment.setTestWorldTerrainMaterialPair(this.developmentWorldPreviewMaterials!,DEVELOPMENT_TERRAIN_PREVIEW_PAIRS[pair]);
    if(this.developmentWorldPreviewTargets)this.developmentWorldPreviewTargets={...this.developmentWorldPreviewTargets,...targets};
    const labels:Record<DevelopmentTerrainPreviewPair,string>={'forest-coast':'forest floor + coastal sand','grass-mud':'grass + forest mud','snow-rock':'snow + rocky ground','ground-025-ground-061':'ambientCG Ground025 + Ground061','ice-002-snow':'ambientCG Ice002 + snow','ground-056-coast':'ambientCG wet Ground056 + coast sand','soil-dirt-coast':'Poly Haven dirt + coast sand','gravel-snowfield':'gravel + distant snow field','dirt-aerial-grass':'aerial dirt + sparse grass','ground-085-snow-03':'Ground085 + snow 03','withered-grass-coast':'withered grass + coast sand','grass-path-rock':'grass path + rock path','aerial-grass-rock-mud':'aerial grass/rock + forest mud','forrest-ground-coast':'forest ground + coast sand','snow-03-beach':'snow 03 + aerial beach','snowfield-grass':'snow field + sparse grass','sand-01-forest':'sand 01 + forest floor','beach-grass-path':'aerial beach + grass path'};
    return this.settings.language==='cs'?`Náhled terénu · ${labels[pair]} · skutečný svět, beze změny geometrie a ukládání`:`Terrain preview · ${labels[pair]} · live world; geometry and saves unchanged`;
  }
  /** QA/DEV only: the opt-in v0.19 coastal showcase in the ordinary world (Testing Mode, no save writes). */
  private async setCoastShowcase(enabled:boolean,unified=false):Promise<CoastShowcaseState|{active:false;reason:string}>{
    if(!(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1'))return{active:false,reason:'unavailable in this build'};
    // Loaded lazily so ordinary production bundles carry none of the showcase code.
    if(!this.coastShowcase){const {CoastShowcase}=await import('../rendering/coastShowcase');this.coastShowcase=new CoastShowcase(this.developmentTextureCache!,()=>this.settings.textureFiltering);}
    if(!enabled){this.coastShowcase?.release(this.environment,this.worldSurvival,this.temporaryWorldPreviewIsActive());return this.coastShowcase!.snapshot;}
    if(this.loading||this.worldStartFailed||!this.activeWorld||this.developmentIslandActive||!this.simulation?.testingMode||!this.environment||!this.worldSurvival)return{active:false,reason:'requires an ordinary world in Testing Mode'};
    if(this.developmentWorldPreviewSets)this.releaseDevelopmentWorldMaterialPreview();
    this.testingSessionDirty=true;return this.coastShowcase!.enable(this.environment,this.worldSurvival,undefined,this.physics,unified,this.renderer);
  }
  private releaseDevelopmentTextures():void{this.coastShowcase?.release(this.environment,this.worldSurvival);this.releaseDevelopmentWorldMaterialPreview();this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;this.releaseDevelopmentMaterialPalette();this.releaseDevelopmentWaterFoam();this.releaseDevelopmentDetailOverlay();this.developmentLeafAtlasLoadToken++;this.developmentLeafAtlasQuality=null;this.developmentTreeSmallImpostorToken++;this.developmentDiversityLoadToken++;this.developmentTextureLoadToken++;if(this.developmentTextureSet){this.environment?.setDevelopmentMaterialPreview(this.developmentTextureSet.id,'original',null);this.environment?.setDevelopmentMaterialCandidate(this.developmentTextureSet.id,null);}this.environment?.setTestWorldTerrainMaterialCandidate(null);this.structures?.setDevelopmentConstructionMaterialCandidate(null,null);this.stationRenderer?.setDevelopmentEquipmentMaterialCandidate(null,null);if(!this.developmentIslandActive)this.developmentCandidateMaterial?.dispose();this.developmentCandidateMaterial=undefined;this.developmentTextureSet?.dispose();this.developmentTextureSet=undefined;releaseShadowDepthTextures(this.renderer);}
  /**
   * CP03 viewmodel prototype (DEV/QA only, reversible). The rig module is reached
   * only through this dynamic import behind a build-time constant, so ordinary
   * production builds drop it together with its GLB assets.
   */
  private viewmodelPrototype:import('../rendering/viewmodel/ViewmodelRig').ViewmodelRig|null=null;
  private runtimeViewmodelTries=0;private runtimeViewmodelLoading=false;
  /** The hands of the published game. A failed load leaves the first hands until a world starts, then it is tried again. */
  /** The hands come from the network while the island is being built. */
  private handsAhead:ReturnType<GameApp['loadHands']>|null=null;
  private async loadHands(){const {loadRuntimeV4Viewmodel}=await import('../rendering/viewmodel/runtimeV4Viewmodel');return loadRuntimeV4Viewmodel();}
  private async ensureRuntimeV4Viewmodel():Promise<void>{
    if(!PLAY_MODE.hands||this.viewmodelPrototype||this.runtimeViewmodelLoading||this.runtimeViewmodelTries>=3)return;
    this.runtimeViewmodelTries++;this.runtimeViewmodelLoading=true;
    try{
      const ahead=this.handsAhead??this.loadHands();this.handsAhead=null;const rig=await ahead;
      this.viewmodelPrototype=rig;this.held.setOverlay(rig);rig.warmup(this.renderer,this.held.camera);this.held.warmup(this.renderer);
    }catch(error){
      console.warn('V4 first-person model unavailable; keeping the legacy viewmodel.',error);
    }finally{this.runtimeViewmodelLoading=false;}
  }
  private async setViewmodelPrototype(enabled:boolean){
    if(!(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1'))return {enabled:false,reason:'unavailable in this build'};
    const timing={loadMs:0,compileMs:0};
    if(enabled&&!this.viewmodelPrototype){
      const started=performance.now();
      const {ViewmodelRig}=await import('../rendering/viewmodel/ViewmodelRig');
      const rig=await ViewmodelRig.load();timing.loadMs=performance.now()-started;
      this.viewmodelPrototype=rig;this.held.setOverlay(rig);
      const compileStarted=performance.now();rig.warmup(this.renderer,this.held.camera);timing.compileMs=performance.now()-compileStarted;
      this.held.warmup(this.renderer);
    }else if(!enabled&&this.viewmodelPrototype){
      this.held.setOverlay(null);this.viewmodelPrototype.dispose();this.viewmodelPrototype=null;
    }
    return {enabled:!!this.viewmodelPrototype,...timing,diagnostics:this.held.diagnostics().overlay};
  }
  private installDevAPI(){
    // Mutable test fixtures are available only in the dev server or explicitly built QA artifacts.
    // Never ship the unrestricted simulation bridge in the ordinary production build.
    if(!import.meta.env.DEV&&import.meta.env.VITE_TIDELAND_QA!=='1')return;
    // Software-rendered QA may ask for fewer pixels. The page layout, the settings and every state stay as they are.
    const qaPixelScale=(window as unknown as {__TIDELAND_QA_PIXEL_SCALE?:number}).__TIDELAND_QA_PIXEL_SCALE;
    if(qaPixelScale&&qaPixelScale>0&&qaPixelScale<1){const apply=this.renderer.setPixelRatio.bind(this.renderer);this.renderer.setPixelRatio=value=>apply(value*qaPixelScale);this.renderer.setPixelRatio(this.renderer.getPixelRatio());}
    (window as unknown as {__TIDELAND:unknown}).__TIDELAND={
      setCapturePaused:(paused:boolean)=>{this.capturePaused=paused;},
      coastShowcaseForTest:(enabled:boolean)=>this.setCoastShowcase(enabled),coastShowcaseStatsForTest:()=>this.coastShowcase?.snapshot??null,coastShowcaseCollidersForTest:()=>this.coastShowcase?.colliderDiagnostics??[],
      coastShowcaseSitesForTest:()=>this.coastShowcase?.compositionDiagnostics??[],
      worldEnvironmentForTest:(enabled:boolean)=>this.setCoastShowcase(enabled,true),
      worldEnvironmentStatsForTest:()=>this.coastShowcase?.unifiedDiagnostics??null,
      // v0.19 environment-art showcase (QA/DEV only; dynamically imported, separate module and assets).
      // The ternary is constant-folded by Vite so production builds contain no reference to the module.
      envArtShowcaseForTest:(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')?async(action:'sites'|'enable'|'disable'|'stats')=>{if(!this.activeWorld||this.developmentIslandActive||!this.simulation?.testingMode||!this.environment)return{active:false,reason:'requires an ordinary world in Testing Mode'};const {EnvironmentArtShowcase}=await import('../rendering/envArt/environmentArtShowcase');const holder=this as unknown as {envArtShowcase?:InstanceType<typeof EnvironmentArtShowcase>};if(!holder.envArtShowcase){const env=this.environment,ground=env.root.getObjectByName('Island ground') as THREE.Mesh|undefined;holder.envArtShowcase=new EnvironmentArtShowcase({scene:this.scene,renderer:this.renderer,heightAt:(x,z)=>env.heightAt(x,z),biomeAt:(x,z)=>env.biomeAt(x,z),slopeAt:(x,z)=>env.terrain.slopeAt(x,z),spawn:env.spawn,pois:this.worldSurvival.pois,wind:env.windUniformsForShowcase(),wetness:((ground?.material as THREE.Material|undefined)?.userData.surfaceWetness as {value:number}|undefined)??{value:0},anisotropy:Math.min(8,this.renderer.capabilities.getMaxAnisotropy())});}const art=holder.envArtShowcase;if(action==='enable'){this.testingSessionDirty=true;return art.enable();}if(action==='disable')return art.disable();if(action==='sites')return art.sites();return art.stats();}:undefined,
      hammerOpenForTest:(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')?()=>{if(!this.simulation?.testingMode)return false;const list=this.simulation.state.structures,p=this.simulation.state.player.position;if(!list.length)list.push({id:'qa-maintenance-wall',pieceType:'wall',position:{x:p.x+3,y:p.y,z:p.z},rotation:0,health:180,currentHealth:180,maxHealth:250,grade:'wood',createdAt:0});this.setScreen('station');this.hammerMenu.open(list[0]!);return true;}:undefined,
      // v0.19 landscape art (ground, horizon, sky proposal, details). Works in Testing Mode worlds and on the Development Island.
      landscapeForTest:(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')?async(action:'enable'|'disable'|'stats'|'seating'|'layers'|'height',options?:Record<string,unknown>)=>{if(!this.activeWorld||!this.simulation?.testingMode||!this.environment)return{active:false,reason:'requires Testing Mode'};if(action==='height')return this.environment.heightAt(Number(options?.x),Number(options?.z));const {LandscapeShowcase}=await import('../rendering/envArt/landscape/landscapeShowcase');const holder=this as unknown as {landscapeArt?:InstanceType<typeof LandscapeShowcase>};if(holder.landscapeArt&&!holder.landscapeArt.belongsTo(this.environment)){holder.landscapeArt.disable();holder.landscapeArt=undefined;}if(!holder.landscapeArt)holder.landscapeArt=new LandscapeShowcase({scene:this.scene,env:this.environment,pois:this.worldSurvival?.pois??[],anisotropy:Math.min(8,this.renderer.capabilities.getMaxAnisotropy())});const art=holder.landscapeArt;if(action==='enable'){this.testingSessionDirty=true;return art.enable(options);}if(action==='disable')return art.disable();if(action==='seating')return art.seating();if(action==='layers'){art.debugLayers(options?.on!==false);return art.stats();}return art.stats();}:undefined,
      skyWeatherPresetForTest:async(scenario:'morning'|'sunset'|'storm'|'night')=>{if(!this.simulation?.testingMode)throw new Error('Sky/weather presets require Testing Mode');const {SKY_WEATHER_PRESETS}=await import('../rendering/skyWeatherOverhaul');const preset=SKY_WEATHER_PRESETS[scenario];this.simulation.state.timeOfDay=preset.timeOfDay;const weather=ensureProgression(this.simulation.state).weather;weather.kind=preset.weather;weather.remaining=300;return {...preset};},
      // QA: the player's shader style, through the same path as the settings screen but not saved.
      shaderStyleForTest:(style:Settings['shaderStyle'])=>{this.applySettings({...this.settings,shaderStyle:style,keybinds:{...this.settings.keybinds}},false);return{style:this.environment?.atmosphere.shaderStyle??null,post:this.postFX.diagnostics()};},
      // QA: real cost of one picture at full clock speed. Draws the present view again and again and waits for the graphics card each time.
      renderCostForTest:(frames=40)=>{const gl=this.renderer.getContext(),pixel=new Uint8Array(4),times:number[]=[];for(let i=0;i<frames+10;i++){const start=performance.now();this.postFX.render();this.renderer.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);if(i>=10)times.push(performance.now()-start);}times.sort((a,b)=>a-b);return{median:times[times.length>>1]!,p95:times[Math.floor(times.length*.95)]!};},
      compressedTexturesForTest:()=>compressedTextureStats(),
      graphicsPresetForTest:(quality:Settings['quality'])=>{if(!Object.hasOwn(GRAPHICS_PRESETS,quality))return false;this.applySettings({...this.settings,quality,...GRAPHICS_PRESETS[quality],keybinds:{...this.settings.keybinds}},false);return true;},
      viewmodelPrototypeForTest:(enabled=true)=>this.setViewmodelPrototype(enabled),
      viewmodelDiagnosticsForTest:()=>this.held.diagnostics(),swimHandsForTest:(at?:{phase:number;effort:number;depth:number}|null)=>{if(at!==undefined)this.held.stroke.hold(at);return this.held.swimState;},
      // QA: the primary action exactly as a left click would run it (no pointer lock in automation).
      primaryUseForTest:()=>{if(this.screen==='playing')this.use();},
      viewmodelPrototypePoseForTest:(clip:import('../rendering/viewmodel/ViewmodelAnimator').ViewmodelAnyClip|null,time=0)=>{if(!this.viewmodelPrototype)throw new Error('Viewmodel prototype is not enabled');this.viewmodelPrototype.freeze(clip,time);return this.held.diagnostics().overlay;},
      configureWildlifeForTest:(id:string,patch:Partial<WildlifeActor>)=>{const actor=this.wildlife.actors.find(entry=>entry.id===id);if(!actor)throw new Error(`Unknown wildlife actor ${id}`);Object.assign(actor,patch);},
      scavengerLineOfSightForTest:(id:string)=>{const actor=this.wildlife.actors.find(entry=>entry.id===id);if(!actor)throw new Error(`Unknown wildlife actor ${id}`);return this.wildlifeHasLineOfSight(actor);},
      developmentLightingForTest:(profile:import('../core/types').DevelopmentLightingProfile)=>this.setDevelopmentLighting(profile),developmentToneMappingForTest:(profile:'aces'|'agx')=>this.setDevelopmentToneMapping(profile),developmentGeometryForTest:(mode:'original'|'candidate')=>this.setDevelopmentGeometry(mode),developmentVegetationForTest:(mode:'original'|'candidate')=>this.environment.setDevelopmentFernMode(mode),developmentVegetationStatsForTest:()=>this.environment.developmentFernStats(),developmentShrubStatsForTest:()=>this.environment.developmentShrubStats(),developmentCelandineStatsForTest:()=>this.environment.developmentCelandineStats(),developmentSearsiaStatsForTest:()=>this.environment.developmentSearsiaStats(),developmentGrassMediumStatsForTest:()=>this.environment.developmentGrassMediumStats(),developmentTreeSmallStatsForTest:()=>this.environment.developmentTreeSmallStats(),developmentTreeSmallImpostorForTest:(enabled:boolean)=>this.environment.setDevelopmentTreeSmallImpostorEnabled(enabled),developmentDiversityForTest:(mode:'original'|'candidate')=>this.setDevelopmentDiversity(mode),developmentDiversityStatsForTest:()=>this.environment.developmentDiversityStats(),developmentIslandTreeStatsForTest:()=>this.environment.developmentIslandTreeStats(),developmentFirTreeStatsForTest:()=>this.environment.developmentFirTreeStats(),developmentLeafAtlasStatsForTest:()=>this.environment.developmentLeafAtlasStats(),developmentStaticPropsForTest:()=>this.environment.developmentStaticPropStats,developmentStaticPropsToggleForTest:(show:boolean)=>this.environment.setDevelopmentStaticPropsVisible(show),developmentShrub01StatsForTest:()=>this.environment.developmentShrub01Stats(),developmentGeometrySnapshotForTest:()=>this.environment.developmentGeometryDiagnostics,
      developmentShadowForTest:(profile:import('../core/types').DevelopmentLightingProfile)=>this.setDevelopmentShadow(profile),
      developmentPostProfileForTest:(kind:'ao'|'color',profile:import('../core/types').DevelopmentLightingProfile)=>this.setDevelopmentPostProfile(kind,profile),
      developmentAtmosphereProfileForTest:(kind:'atmosphere'|'water',profile:import('../core/types').DevelopmentLightingProfile)=>this.setDevelopmentAtmosphereProfile(kind,profile),
      developmentWaterFoamStatsForTest:()=>({active:!!this.developmentWaterFoamSets,sets:this.developmentWaterFoamSets?.map(set=>({id:set.id,quality:set.quality,tileMeters:set.tileMeters,albedo:developmentTextureUploadStatus(set.albedo),mask:developmentTextureUploadStatus(set.mask),width:(set.mask.image as {width:number}).width,height:(set.mask.image as {height:number}).height}))??[],cache:this.developmentTextureCache!.diagnostics()}),developmentSurfaceOverlayStatsForTest:()=>({active:!!this.developmentDetailOverlaySet,material:this.developmentTextureSet?.id??null,overlay:this.developmentDetailOverlaySet?{id:this.developmentDetailOverlaySet.id,quality:this.developmentDetailOverlaySet.quality,tileMeters:this.developmentDetailOverlaySet.tileMeters,albedo:developmentTextureUploadStatus(this.developmentDetailOverlaySet.albedo),normal:developmentTextureUploadStatus(this.developmentDetailOverlaySet.normal),mask:developmentTextureUploadStatus(this.developmentDetailOverlaySet.mask)}:null,materialFlag:this.developmentCandidateMaterial?.userData.developmentSurfaceDetailOverlay??null,cache:this.developmentTextureCache!.diagnostics()}),
      developmentMaterialPaletteForTest:()=>({active:!!this.developmentMaterialPaletteSets,pendingRequests:this.developmentMaterialRequests,approvedIds:DEVELOPMENT_MATERIAL_REVIEW_IDS.slice(),ids:this.developmentMaterialPaletteSets?.map(set=>set.id)??[],sampleStats:this.environment.developmentMaterialReviewStats,vegetation:this.environment.developmentPlantReviewStats,memoryEstimateBytes:this.developmentMaterialPaletteSets?.reduce((sum,set)=>sum+set.memoryEstimateBytes,0)??0,uploads:this.developmentMaterialPaletteSets?.map(set=>({id:set.id,albedo:developmentTextureUploadStatus(set.albedo),normal:developmentTextureUploadStatus(set.normal),roughness:developmentTextureUploadStatus(set.roughness)}))??[],cache:this.developmentTextureCache!.diagnostics()}),
      developmentTextureLifecycleForTest:()=>{
        let sceneMaterialReferences=0;
        this.environment.root.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])if(material.userData.developmentTextureSet)sceneMaterialReferences++;});
        return {requests:this.developmentMaterialRequests,cache:this.developmentTextureCache!.diagnostics(),sceneMaterialReferences,active:!!this.developmentTextureSet,rendererTextures:this.renderer.info.memory.textures};
      },
      musicForTest:(mood:string)=>{if(mood==='off')this.audio.director.stop();else this.audio.director.play(mood as Mood,true);},
      audioDiagnosticsForTest:()=>this.audio.diagnostics(),audioEmitForTest:(cueId:string,position?:{x:number;y:number;z:number},volume?:number)=>this.audio.emit({cueId,position,volume}),audioWarmForTest:()=>this.audio.warmCues(),audioCaptureForTest:()=>this.audio.captureStreamForTest(),
      gpuDiagnosticsForTest:()=>({gpu:this.gpuTimer?.snapshot()??null,raf:summarizeFrames(this.performanceMonitor.snapshot()),render:{drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles},memory:{geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,programs:this.renderer.info.programs?.length??0,sceneTextureEstimate:estimateSceneMaterialTextureMemory(this.scene)},renderPath:this.postFX.diagnostics().renderPath}),
      resetFrameIntervalsForTest:()=>this.performanceMonitor.reset(),
      renderedFramesForTest:()=>this.frameCount,
      frameIntervalsForTest:()=>this.performanceMonitor.snapshot(),
      startupProfileForTest:()=>({build:{version:GAME_VERSION,commit:__TIDELAND_COMMIT__},precompileTimedOut:this.precompileTimedOut,precompileDurationMs:this.precompileDurationMs,stages:this.startupStages.map(stage=>({...stage})),frameCount:this.frameCount,trace:startupTraceReport()}),
      fallingTreeStateForTest:()=>({frameCount:this.frameCount,elapsedWorldSeconds:this.elapsed,dtCapSeconds:.1,...this.environment.fallingTreeDiagnostics}),
      resetGpuMeasurementWindowForTest:()=>this.gpuTimer?.resetWindow()??false,
      setGpuSamplingIntervalForTest:(frames:number)=>this.gpuTimer?.setSampleEveryFrames(frames)??false,
      developmentPresetForTest:(quality:Settings['quality'])=>{if(!this.developmentIslandActive)return false;if(!Object.hasOwn(GRAPHICS_PRESETS,quality))return false;this.applySettings({...this.settings,quality,...GRAPHICS_PRESETS[quality],keybinds:{...this.settings.keybinds}},false);return true;},
      renderingSnapshotForTest:()=>{
        const a=this.environment.atmosphere,shadow=a.sun.shadow,c=shadow.camera,gl=this.renderer.getContext(),info=this.renderer.info;
        return {build:{version:GAME_VERSION,commit:__TIDELAND_COMMIT__},screen:this.screen,developmentIsland:this.developmentIslandActive,
          seed:this.environment.seed,worldRevision:this.environment.worldRevision,settings:graphicsSignature(this.settings),
          camera:{position:this.camera.position.toArray(),quaternion:this.camera.quaternion.toArray(),fov:this.camera.fov},
          timeOfDay:this.simulation.state.timeOfDay,weather:this.simulation.state.progression?{...this.simulation.state.progression.weather}:null,
          device:{pixelRatio:this.renderer.getPixelRatio(),width:this.renderer.domElement.width,height:this.renderer.domElement.height,maxTextureSize:this.renderer.capabilities.maxTextureSize,maxAnisotropy:this.renderer.capabilities.getMaxAnisotropy(),gpuTimerQuerySupported:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')},
          color:{outputColorSpace:this.renderer.outputColorSpace,toneMapping:this.renderer.toneMapping,tonemapper:this.renderer.toneMapping===THREE.AgXToneMapping?'agx':'aces',exposure:this.renderer.toneMappingExposure},
          light:{profile:a.lightingPreview,appliedProfile:a.appliedLightingPreview,inputs:a.appliedLightingInputs,daylight:a.daylightAmount,sunIntensity:a.sun.intensity,sunColor:a.sun.color.toArray(),sunDirection:a.sunDirection.toArray(),fillIntensity:a.fill.intensity,fillColor:a.fill.color.toArray(),groundColor:a.fill.groundColor.toArray(),fogDensity:a.fog.density,fogColor:a.fog.color.toArray()},
          shadow:{profile:a.shadowPreview,enabled:this.renderer.shadowMap.enabled&&a.sun.castShadow,configuredSize:shadow.mapSize.toArray(),allocatedSize:shadow.map?[shadow.map.width,shadow.map.height]:null,extent:[c.left,c.right,c.bottom,c.top],near:c.near,far:c.far,bias:shadow.bias,normalBias:shadow.normalBias,radius:shadow.radius},
          ...a.previewDiagnostics(),postFX:this.postFX.diagnostics(),waterDetail:a.ocean.material.uniforms.waterDetail?.value??null,
          material:{id:this.developmentTextureSet?.id??null,resolution:this.developmentTextureSet?.quality??null,anisotropy:this.developmentTextureSet?.anisotropy??null,estimateBytes:this.developmentTextureSet?.memoryEstimateBytes??0,encoding:this.developmentTextureSet?.encoding??null,compressedPayloadBytes:this.developmentTextureSet?.compressedPayloadBytes??0},
          terrainRender:this.environment.terrainRenderSnapshot(this.camera),rendererSnapshot:{textures:info.memory.textures,geometries:info.memory.geometries,calls:info.render.calls,triangles:info.render.triangles}};
      },
      benchmarkStateForTest:()=>({active:this.benchmark.running,scene:this.benchmark.current?.scene??null,phase:this.benchmark.current?.phase??null,screen:this.screen,activeWorld:this.activeWorld,seed:this.environment.seed,fixedSeed:BENCHMARK_SEED,qaMode:this.benchmark.qaMode}),
      searchBenchmarkSceneryForTest:(id:string,count?:number)=>searchScenery(CINEMATIC_SCENES.find(scene=>scene.id===id)!,this.benchmark.scenery(this.benchmark.features().trees,[...this.environment.colliders,...this.worldSurvival.collisionBoxes()]),count),previewBenchmarkSceneryForTest:(id:string,path:SceneryPath)=>{const scene=CINEMATIC_SCENES.find(item=>item.id===id)!;this.benchmark.previewScene(id);const route=sceneryRoute(scene,this.benchmark.scenery(this.benchmark.features().trees,[...this.environment.colliders,...this.worldSurvival.collisionBoxes()]),20,path);this.benchmark.previewCamera=route;return !!route;},benchmarkPreviewAtForTest:(at:number)=>{const route=this.benchmark.previewCamera;if(!route)return null;this.benchmark.previewAt=at;const p=route.positions.getPointAt(at),q=route.targets.getPoint(route.positions.getUtoTmapping(at,0));this.camera.position.copy(p);this.camera.lookAt(q);return [...p.toArray(),this.camera.rotation.x,this.camera.rotation.y];},previewBenchmarkSceneForTest:(id:string)=>this.benchmark.previewScene(id),benchmarkWorldForTest:(world?:'development')=>this.prepareBenchmarkWorld(world),restoreBenchmarkPreviewForTest:()=>this.benchmark.restorePreview(),
      birdsForTest:()=>this.birds?.flocks.map(flock=>({...flock}))??[],birdLifeForTest:()=>this.birds?{shown:{...this.birds.shown},stats:{...this.birds.life.stats},birds:this.birds.life.birds.filter(b=>b.alive).map(b=>({id:b.id,kind:b.kind,mode:b.mode,x:b.x,y:b.y,z:b.z,fold:b.fold,flock:!!b.flock,seated:b.seated}))}:null,crittersForTest:()=>this.critters?{shown:{...this.critters.shown,kinds:{...this.critters.shown.kinds}},stats:{...this.critters.life.stats},critters:this.critters.life.critters.filter(c=>c.alive).map(c=>({id:c.id,kind:c.kind,mode:c.mode,x:c.x,y:c.y,z:c.z,ground:this.environment.heightAt(c.x,c.z),size:c.size,gait:c.gait,pose:c.pose,beat:c.beat,free:!this.physics.insideSolid({x:c.x,y:Math.max(this.environment.heightAt(c.x,c.z),c.y-.2)-.27,z:c.z})}))}:null,critterWishForTest:(kind:CritterKind|null)=>this.critters?.life.wish(kind),critterPhotoForTest:(id:number|null,distance=1.5,side=.9)=>{this.critterPhoto=id===null?null:{id,distance,side};},
      birdWishForTest:(kind:import('../world/birdLife').BirdKind|null)=>this.birds?.life.wish(kind),birdPhotoForTest:(id:number|null,distance=8)=>{this.birdPhoto=id===null?null:{id,distance};},audioEarsForTest:async(cueId='impact.metal.pick')=>{
        const p=this.audioListener.clone(),f=this.audioForward.clone().setY(0).normalize(),right=new THREE.Vector3(-f.z,0,f.x),ambience=this.settings;this.audio.setSettings({...ambience,ambientVolume:0,musicVolume:0,natureVolume:0,animalVolume:0});await new Promise(r=>setTimeout(r,4000));/* a loud surf needs a while to fade out */
        const hear=async(offset:THREE.Vector3)=>{await new Promise(r=>setTimeout(r,1500));const at=p.clone().add(offset),peak={l:0,r:0};this.audio.emit({cueId,position:at,pitchJitter:0});for(let i=0;i<24;i++){await new Promise(r=>setTimeout(r,25));const e=this.audio.earLevelsForTest();peak.l=Math.max(peak.l,e.l);peak.r=Math.max(peak.r,e.r);}return peak;};
        const r=await hear(right.clone().multiplyScalar(9)),l=await hear(right.clone().multiplyScalar(-9)),near=await hear(f.clone().multiplyScalar(12)),far=await hear(f.clone().multiplyScalar(42));this.audio.setSettings(ambience);return{right:r,left:l,near:near.l+near.r,far:far.l+far.r};},wildlifeForTest:()=>this.wildlife?.actors.map(a=>({id:a.id,species:a.species,state:a.state,x:a.position.x,y:a.position.y,z:a.position.z}))??[],heardForTest:()=>this.worldAudio.heard.map(h=>({...h})),setBenchmarkQaModeForTest:(enabled:boolean)=>{if(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')this.benchmark.qaMode=enabled;},
      stationCandidate:()=>this.stationPlacement,
      airDropForTest:(act?:'call')=>{const s=this.simulation.state;if(act==='call')this.drop?.call(s);return{state:s.progression?.airDrop?{...s.progression.airDrop}:null,elapsed:s.elapsed,view:this.drop?.stats??null,power:s.progression?.placePower??null};},
      leafPartsForTest:()=>this.structures.leafParts,repeatedPropsForTest:()=>({stations:this.stationRenderer.repeatedStats,barrels:this.barrelRepeats?.stats??null}),stationSmokeForTest:()=>({puffs:this.stationRenderer.smokePuffCount,batches:this.scene.getObjectByName('Batched station smoke')?1:0}),debugForTest:()=>({collisions:!!this.scene.getObjectByName('Rapier collision debug')?.visible,worldBounds:!!this.scene.getObjectByName('World proxy bounds debug')?.visible,worldBoundsBoxCount:((this.scene.getObjectByName('World proxy bounds debug') as THREE.LineSegments|undefined)?.geometry.getAttribute('position')?.count??0)/24,environmentColliderCount:this.environment.colliders.length,grounding:!!this.scene.getObjectByName('World grounding debug')?.visible,shadowCasters:!!this.scene.getObjectByName('World shadow caster debug')?.visible,lod:!!this.scene.getObjectByName('World active LOD debug')?.visible,lodAssetCount:(this.scene.getObjectByName('World active LOD debug') as THREE.LineSegments|undefined)?.userData.assetCount??0,shadowCasterVertexCount:(this.scene.getObjectByName('World shadow caster debug') as THREE.LineSegments|undefined)?.geometry.getAttribute('position')?.count??0}),
      landmarks:()=>this.worldSurvival.pois,worldCollisionBoxesForTest:()=>this.worldSurvival.collisionBoxes(),
      authoredSurfaceFamiliesForTest:()=>{const counts:Record<string,number>={};const collect=(root:THREE.Object3D|null)=>root?.traverse(object=>{if(!(object instanceof THREE.Mesh))return;for(const material of Array.isArray(object.material)?object.material:[object.material]){const family=material.userData.tidelandSurfaceFamily;if(typeof family==='string')counts[family]=(counts[family]??0)+1;}});collect(this.worldSurvival.group);collect(this.environment.root.getObjectByName('Stranded branches')??null);return counts;},
      stationPlace:(kind:StationKind,p:Vec3)=>this.placeStation(kind,new THREE.Vector3(p.x,p.y,p.z),0,true),stationOpen:(id:string)=>{const s=ensureProgression(this.simulation.state).stations.find(x=>x.id===id);if(s){this.openStation=id;this.setScreen('station');this.showStation(s);}},stationBeaconForTest:(id:string)=>{const beacon=this.stationRenderer.objects.get(id)?.getObjectByName('homestead-beacon-light');if(!(beacon instanceof THREE.Mesh))return null;const material=beacon.material;return {color:material instanceof THREE.MeshStandardMaterial?material.emissive.getHexString():null,visible:beacon.visible};},command:(line:string)=>this.terminal.executeForTest(line),
      vegetationCellSizeEvaluationForTest:(cellSize:number)=>this.environment.vegetationCellSizeEvaluation(cellSize,this.camera.position.x,this.camera.position.z),vegetationForTest:()=>this.environment.vegetationStats,vegetationMeshesForTest:()=>this.environment.vegetationMeshes,worldArt:()=>({compressedTextures:compressedTextureStats(),landscapeGround:this.environment.landscapeGroundStats,landscapeHorizon:this.environment.landscapeHorizonStats,horizonLayers:this.environment.landscapeHorizonStats.active?3:this.environment.atmosphere.horizon.children.length,horizonTriangles:(()=>{let total=0;this.environment.atmosphere.horizon.traverse(object=>{if(object instanceof THREE.Mesh&&object.visible)total+=(object.geometry.index?.count??object.geometry.getAttribute('position').count)/3;});return total;})(),wreckHullLods:(()=>{const lod=this.worldSurvival.group.getObjectByName('Breakwater Blender shipwreck hull LOD') as THREE.LOD|undefined;return lod?lod.levels.map(level=>({distance:level.distance,visible:level.object.visible})):[];})(),wreckDetailLods:['Breakwater detached wreck section','Breakwater Blender driftwood','Breakwater Blender salvage crate','Breakwater secondary Blender hull LOD','Breakwater Blender cargo drum LOD'].map(name=>{const lod=this.worldSurvival.group.getObjectByName(name) as THREE.LOD|undefined;return{name,levels:lod?.levels.map(level=>({distance:level.distance,visible:level.object.visible}))??[]};}),marshReedShadows:(()=>{const reeds=this.environment.root.getObjectByName('Marsh reeds');return reeds?{cast:reeds.castShadow,receive:reeds.receiveShadow}:null;})(),treeCanopyMasses:(()=>{const mesh=this.environment.root.getObjectByName('Oak canopy masses') as THREE.InstancedMesh|undefined;return mesh?{instances:mesh.count,alphaTest:(mesh.material as THREE.Material).alphaTest}:null;})(),treeFoliageWeatherResponse:this.environment.treeFoliageWeatherResponse,proceduralFoliageWeatherResponse:this.environment.proceduralFoliageWeatherResponse,proceduralFoliageWindResponse:this.environment.proceduralFoliageWindResponse,grassWeatherResponse:this.environment.grassWeatherResponse,treeCanopyShadows:this.environment.root.children.filter((o):o is THREE.InstancedMesh=>o instanceof THREE.InstancedMesh&&(o.name==='Oak canopy'||o.name==='Pine canopy'||o.name==='Oak canopy masses')).some(o=>o.castShadow),generatedTreeCanopyShadows:this.environment.root.children.filter((o):o is THREE.InstancedMesh=>o instanceof THREE.InstancedMesh&&!!o.userData.generatedWorldAsset&&o.name.toLowerCase().includes('canopy')).map(o=>({name:o.name,asset:o.userData.generatedWorldAsset,castShadow:o.castShadow})),treeTrunkShadows:this.environment.root.children.filter((o):o is THREE.InstancedMesh=>o instanceof THREE.InstancedMesh&&(o.name==='Oak trunks'||o.name==='Pine trunks')).some(o=>o.castShadow),generatedTreeModels:this.environment.generatedTreeModelStats,developmentGeometry:this.environment.developmentGeometryDiagnostics,generatedRockModels:this.environment.generatedRockModelStats,generatedRockColliderBounds:this.environment.generatedRockColliderBounds,generatedCliffModels:this.environment.generatedCliffModelStats,cliffInstances:this.environment.cliffInstances,generatedCliffColliderBounds:this.environment.generatedCliffColliderBounds,resourceRockColliderBounds:this.environment.resourceRockColliderBounds,treeColliderBounds:this.environment.treeColliderBounds,generatedShoreModels:this.environment.generatedShoreModelStats,generatedShorePebbles:this.environment.generatedShorePebbleStats,generatedResourceRockModels:this.environment.generatedResourceRockStats,generatedBrokenStone:this.environment.generatedBrokenStoneStats,grassInstances:this.environment.grassInstanceCount,grassPlaces:this.environment.grassPlaces,grassChunks:this.environment.grassChunkCount,groundDecals:this.environment.groundDecalStats,outcropInstances:this.environment.outcropInstances,reedInstances:this.environment.reedInstanceCount,marshPoolCount:this.environment.marshPoolCount,rainPuddleCount:this.environment.rainPuddleCount,rainPuddleOpacity:this.environment.rainPuddleOpacity,rainPuddlePositions:this.environment.rainPuddlePositions,marshPoolPositions:this.environment.marshPoolPositions,reedLocations:this.environment.marshReedLocations,understoryLocations:this.environment.understoryLocations,shoreInstances:Object.fromEntries(['Tide-washed pebbles','Stranded branches','Tidal seaweed'].map(name=>{const meshes=this.environment.root.children.filter((object):object is THREE.InstancedMesh=>object instanceof THREE.InstancedMesh&&(object.name===name||object.name.startsWith(`${name} variant `)));return[name,meshes.reduce((count,mesh)=>count+mesh.count,0)];})),shorePebbleVariantCounts:[1,2,3].map(index=>(this.environment.root.getObjectByName(index===1?'Tide-washed pebbles':`Tide-washed pebbles variant ${index}`) as THREE.InstancedMesh|undefined)?.count??0),shorePebbleScaleRange:(()=>{const meshes=this.environment.root.children.filter((object):object is THREE.InstancedMesh=>object instanceof THREE.InstancedMesh&&(object.name==='Tide-washed pebbles'||object.name.startsWith('Tide-washed pebbles variant '))),matrix=new THREE.Matrix4(),scale=new THREE.Vector3();let min=Infinity,max=0;for(const mesh of meshes)for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);matrix.decompose(new THREE.Vector3(),new THREE.Quaternion(),scale);min=Math.min(min,scale.x);max=Math.max(max,scale.x);}return{min,max};})(),shoreLocations:Object.fromEntries(['Tide-washed pebbles','Stranded branches','Tidal seaweed'].map(name=>{const meshes=this.environment.root.children.filter((object):object is THREE.InstancedMesh=>object instanceof THREE.InstancedMesh&&(object.name===name||object.name.startsWith(`${name} variant `)));const matrix=new THREE.Matrix4(),position=new THREE.Vector3();return[name,meshes.flatMap(mesh=>Array.from({length:mesh.count},(_,i)=>{mesh.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);return{x:position.x,y:position.y,z:position.z};}))];})),renderedTrees:this.environment.renderedTreeCount,renderedTreeInstances:this.environment.renderedTreeInstanceCount,vegetationSpatial:this.environment.vegetationSpatialStats,treeCrownScales:this.environment.treeCrownScales,renderedTreeIds:this.environment.renderedTreeIds,fallingTrees:this.environment.fallingTreeCount,trees:this.environment.nodes.filter(n=>n.kind==='tree').map(n=>({id:n.id,position:{...n.position},species:this.environment.nodeObjects.get(n.id)?.userData.species,climate:this.environment.terrain.climateAt(n.position.x,n.position.z)}))}),treeLodForTest:(id:string)=>this.environment.generatedTreeLodForTest(id),wildlife:()=>this.wildlife.actors.map(actor=>({id:actor.id,species:actor.species,archetype:actor.archetype,state:actor.state,position:{...actor.position},home:{...actor.home},health:actor.health,yaw:actor.yaw,awareness:actor.awareness,alerted:actor.alerted,canSeePlayer:actor.canSeePlayer,memorySeconds:actor.memorySeconds,staggerSeconds:actor.staggerSeconds})),
      renderBudget:()=>{const meshes:{name:string;triangles:number;instances:number}[]=[];this.environment.root.traverse(object=>{if(!(object instanceof THREE.Mesh)||!object.visible)return;const materials=Array.isArray(object.material)?object.material:[object.material];if(!materials.some(material=>material.visible&&(!material.transparent||material.opacity>0)))return;const geometry=object.geometry,triangles=(geometry.index?.count??geometry.getAttribute('position')?.count??0)/3,instances=object instanceof THREE.InstancedMesh?object.count:1;if(triangles>0&&instances>0)meshes.push({name:object.name||object.type,triangles:Math.round(triangles*instances),instances});});return meshes.sort((a,b)=>b.triangles-a.triangles);},
      sceneMeshParityForTest:()=>{const meshes:{path:string;name:string;type:string;dynamicEntityId:string|null;position:[number,number,number];triangles:number;instances:number;castShadow:boolean;receiveShadow:boolean;materials:string[]}[]=[];this.scene.traverseVisible(object=>{if(!(object instanceof THREE.Mesh))return;const materials=Array.isArray(object.material)?object.material:[object.material];if(!materials.some(material=>material.visible&&(!material.transparent||material.opacity>0)))return;const geometry=object.geometry,triangles=(geometry.index?.count??geometry.getAttribute('position')?.count??0)/3,instances=object instanceof THREE.InstancedMesh?object.count:1;if(triangles<=0||instances<=0)return;object.updateWorldMatrix(true,false);const position=object.getWorldPosition(new THREE.Vector3()),path:string[]=[];for(let parent=object.parent;parent&&parent!==this.scene;parent=parent.parent)path.push(parent.name||parent.type);const dynamicEntityId=this.wildlife.actorIdForObject(object);meshes.push({path:path.reverse().join(' > ')||'Scene',name:object.name||object.type,type:object.type,dynamicEntityId,position:[position.x,position.y,position.z].map(value=>Math.round(value*1000)/1000) as [number,number,number],triangles:Math.round(triangles*instances),instances,castShadow:object.castShadow,receiveShadow:object.receiveShadow,materials:materials.map(material=>material.name)});});return meshes.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));},
      sceneBudget:()=>{const groups=new Map<string,{owner:string;name:string;triangles:number;instances:number;meshes:number;draws:number;paths:string[]}>();this.scene.traverseVisible(object=>{if(!(object instanceof THREE.Mesh))return;const materials=Array.isArray(object.material)?object.material:[object.material];if(!materials.some(material=>material.visible&&(!material.transparent||material.opacity>0)))return;const geometry=object.geometry,perInstance=(geometry.index?.count??geometry.getAttribute('position')?.count??0)/3,instances=object instanceof THREE.InstancedMesh?object.count:1;if(perInstance<=0||instances<=0)return;let owner=this.scene.name||'Scene';const ancestors:string[]=[];for(let parent=object.parent;parent&&parent!==this.scene;parent=parent.parent){ancestors.push(parent.name||parent.type);if(parent.name&&owner==='Scene')owner=parent.name;}const name=object.name||object.type,key=`${owner}\0${name}`,entry=groups.get(key)??{owner,name,triangles:0,instances:0,meshes:0,draws:0,paths:[]};entry.triangles+=Math.round(perInstance*instances);entry.instances+=instances;entry.meshes++;entry.draws+=Array.isArray(object.material)?Math.max(1,new Set(geometry.groups.map((group:{materialIndex:number})=>group.materialIndex)).size):1;const path=ancestors.reverse().join(' > ')||'Scene';if(entry.paths.length<4&&!entry.paths.includes(path))entry.paths.push(path);groups.set(key,entry);});return Array.from(groups.values()).sort((a,b)=>b.triangles-a.triangles);},
      sceneLayers:()=>this.scene.children.map((root,index)=>{let meshes=0,draws=0,triangles=0;root.traverseVisible(object=>{if(!(object instanceof THREE.Mesh))return;const materials=Array.isArray(object.material)?object.material:[object.material];if(!materials.some(material=>material.visible&&(!material.transparent||material.opacity>0)))return;const perInstance=(object.geometry.index?.count??object.geometry.getAttribute('position')?.count??0)/3,instances=object instanceof THREE.InstancedMesh?object.count:1;if(perInstance<=0||instances<=0)return;meshes++;triangles+=Math.round(perInstance*instances);draws+=Array.isArray(object.material)?Math.max(1,new Set(object.geometry.groups.map((group:{materialIndex:number})=>group.materialIndex)).size):1;});return {index,name:root.name||root.type,type:root.type,children:root.children.length,meshes,draws,triangles};}).filter(root=>root.meshes>0).sort((a,b)=>b.draws-a.draws),
      sockets:(structure:Structure)=>getSockets(structure),
      cameraDebug:()=>this.player.cameraDebug(),
      settingsForTest:(patch:Partial<Settings>)=>this.applySettings({...this.settings,...patch,keybinds:this.settings.keybinds},false),graphicsDeviceInfo:()=>{const gl=this.renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info') as {UNMASKED_RENDERER_WEBGL:number;UNMASKED_VENDOR_WEBGL:number}|null;return{renderer:String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)),vendor:String(gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL??gl.VENDOR)),browser:navigator.userAgent,platform:navigator.platform,dpr:devicePixelRatio,anisotropy:this.renderer.capabilities.getMaxAnisotropy()};},developmentMaterialStats:()=>({targets:{...this.environment.developmentMaterialTargets,structureMeshes:this.structures.developmentStructureMeshCount,equipmentMeshes:this.stationRenderer.developmentEquipmentMeshCount},surfaces:this.environment.developmentRockSurfacePositions,treePositions:this.environment.developmentTreePositions,fixtures:this.environment.root.children.filter(object=>object.userData.developmentMaterialPreview).map(object=>{const point=object.getWorldPosition(new THREE.Vector3()).project(this.camera);return{id:(object.userData.developmentMaterialPreview as {id:string}).id,mode:(object.userData.developmentMaterialPreview as {mode:string}).mode,visible:object.visible,hasColorAttribute:object instanceof THREE.Mesh&&!!object.geometry.getAttribute('color'),world:object.getWorldPosition(new THREE.Vector3()).toArray(),ndc:point.toArray()};}),candidateLoaded:!!this.developmentTextureSet,material:this.developmentTextureSet?.id??null,resolution:this.developmentTextureSet?.quality??null,anisotropy:this.developmentTextureSet?.anisotropy??null,maxAnisotropy:this.renderer.capabilities.getMaxAnisotropy(),candidateTextureCount:this.developmentTextureSet?(['albedo','normal','roughness','ao','metalness'] as const).filter(channel=>!!this.developmentTextureSet![channel]).length:0,candidateUploads:this.developmentTextureSet?(['albedo','normal','roughness','ao','metalness'] as const).filter(channel=>!!this.developmentTextureSet![channel]).map(channel=>({channel,...developmentTextureUploadStatus(this.developmentTextureSet![channel]!)})):[],dimensions:this.developmentTextureSet?(['albedo','normal','roughness','ao','metalness'] as const).filter(channel=>!!this.developmentTextureSet![channel]).map(channel=>{const texture=this.developmentTextureSet![channel]!;return{width:(texture.image as {width:number}).width,height:(texture.image as {height:number}).height};}):[],textureMemoryEstimateBytes:this.developmentTextureSet?.memoryEstimateBytes??0,encoding:this.developmentTextureSet?.encoding??null,requestedEncoding:this.developmentTextureSet?.requestedEncoding??null,fallbackReason:this.developmentTextureSet?.fallbackReason??null,compressedPayloadBytes:this.developmentTextureSet?.compressedPayloadBytes??0,rendererTextureCount:this.renderer.info.memory.textures,/** Name plates are drawn once per sample and stay, so a check for leaks has to leave them out. */sampleLabelTextureCount:(()=>{let count=0;this.scene.traverse(object=>{if(object.name!=='Material sample label')return;const map=((object as THREE.Sprite).material as THREE.SpriteMaterial).map;if(map&&(this.renderer.properties.get(map) as {__webglTexture?:unknown}).__webglTexture)count++;});return count;})()}),developmentWorldMaterialPreviewStats:()=>({active:!!this.developmentWorldPreviewSets&&!!this.developmentWorldPreviewFoamSets,terrainPair:this.developmentWorldTerrainPair,materials:[...(this.developmentWorldPreviewMaterials?.keys()??[])],targets:this.developmentWorldPreviewTargets??null,waterFoam:{enabled:!!this.developmentWorldPreviewFoamSets,ids:this.developmentWorldPreviewFoamSets?.map(set=>set.id)??[],uploads:this.developmentWorldPreviewFoamSets?.flatMap(set=>[developmentTextureUploadStatus(set.albedo),developmentTextureUploadStatus(set.mask)])??[]},memoryEstimateBytes:(this.developmentWorldPreviewSets?.reduce((sum,set)=>sum+set.memoryEstimateBytes,0)??0)+(this.developmentWorldPreviewFoamSets?.reduce((sum,set)=>sum+set.memoryEstimateBytes,0)??0)}),developmentIsland:()=>({active:this.developmentIslandActive,environmentFlag:this.environment.developmentIsland,environmentSeed:this.environment.seed,environmentName:this.environment.root.name,spawn:{...this.environment.spawn},fixtureStructures:this.simulation.state.structures.filter(item=>item.id.startsWith('development-island-fixture-')).length,allStructures:this.simulation.state.structures.map(item=>item.id),id:DEVELOPMENT_ISLAND.id,seed:DEVELOPMENT_ISLAND.seed,layoutVersion:DEVELOPMENT_ISLAND.layoutVersion,sizeMeters:DEVELOPMENT_ISLAND.sizeMeters,zones:this.environment.developmentIsland?this.environment.root.children.filter(o=>o.userData.developmentZone).map(o=>o.userData.developmentZone):[],cameraTargets:DEVELOPMENT_ZONES.map(zone=>({id:zone.id,view:zone.viewPosition??zone.position,focus:zone.focus})),materialSurfaces:DEVELOPMENT_MATERIAL_SURFACES,playerView:{yaw:this.player.yaw,pitch:this.player.pitch,position:{...this.simulation.state.player.position}},settings:{...this.settings}}),developmentTeleport:(id:string)=>this.teleportDevelopmentZone(id),renderProbeForTest:()=>{const p=this.simulation.state.player.position;return{player:{...p},camera:this.camera.position.toArray(),terrainHeight:this.environment.heightAt(p.x,p.z),waterHeight:this.environment.atmosphere.ocean.position.y,environmentVisible:this.environment.root.visible,oceanVisible:this.environment.atmosphere.ocean.visible};},cameraState:()=>({settings:{...this.settings},world:{fov:this.camera.fov,horizontalFov:horizontalFov(this.camera.fov,this.camera.aspect),aspect:this.camera.aspect,near:this.camera.near,far:this.camera.far,projection:this.camera.projectionMatrix.toArray(),position:this.camera.position.toArray(),rotation:[this.camera.rotation.x,this.camera.rotation.y,this.camera.rotation.z]},viewmodel:{...this.held.diagnostics(),fov:this.held.camera.fov,aspect:this.held.camera.aspect,projection:this.held.camera.projectionMatrix.toArray()},sprinting:this.player.sprinting}),
      /** Everything that is otherwise prepared a little in each frame, at once: on a slow test machine it would go on for minutes. */
      finishPreparationForTest:async()=>{await this.raiseSea();this.environment.finishSeaForTest();let steps=0;while(this.later.length||this.unfinished.length){this.compileLater(true);steps++;}return steps;},
      seaStonesForTest:(x:number,z:number,reach:number)=>this.sea?.garden?.stonesNear(x,z,reach)??[],
      rigForTest:(large=false)=>{const r=this.sea?.rigs.find(q=>(q.rig.size==='large')===large),w=r?.works,at=(m:THREE.Matrix4)=>new THREE.Vector3().setFromMatrixPosition(m).toArray();return r&&w?{...r.rig,landing:rigLanding(r.rig),triangles:w.triangles,solids:w.solids.length,room:r.room,vault:r.vault&&{id:r.vault.id,left:r.vault.left,open:r.vault.open,guards:r.vault.guards.map(a=>({id:a.id,health:a.health,state:a.state,position:{...a.position}}))},memory:this.simulation.state.progression?.access?.[r.room]??null,fuseBox:at(w.fuseBox),reader:at(w.reader),button:at(w.button),gate:at(w.gate),guards:this.wildlife.actors.filter(a=>a.floor&&a.state!=='dead'&&Math.hypot(a.position.x-r.rig.x,a.position.z-r.rig.z)<60).map(a=>({id:a.id,archetype:a.archetype,state:a.state,position:{...a.position}}))}:null;},
      raidForTest:(warning=0)=>{const core=ensureProgression(this.simulation.state).stations.find(s=>s.kind==='homesteadCore');return !!core&&!!this.defence?.begin(core,warning);},defenceForTest:()=>({raid:this.defence?.active??null,aims:[...this.defence?.guards.aims??[]].map(([id,w])=>({id,yaw:w.yaw,pitch:w.pitch,target:w.target?.id??null})),raiders:this.wildlife.actors.filter(a=>a.raid).map(a=>({id:a.id,role:a.archetype,state:a.state,health:a.health,position:{...a.position},goal:a.raid!.goal?.id??null,shown:!!this.wildlife.root(a.id)?.visible}))}),
      calmRigForTest:()=>{for(const a of this.wildlife.actors)if(a.floor){a.health=0;a.state='dead';this.simulation.state.nodeChanges[a.id]=0;}},
      labsForTest:()=>this.sea?.works.map(w=>({...w.lab,triangles:w.triangles,solids:w.solids.map(s=>({hulls:s.hulls!.map(h=>[...h])})),boards:w.board?new THREE.Vector3().setFromMatrixPosition(w.board).toArray():null,gates:w.gates.map(g=>new THREE.Vector3().setFromMatrixPosition(g.reader).toArray()),exits:w.gates.map(g=>new THREE.Vector3().setFromMatrixPosition(g.exit).toArray()),memory:(m=>m||this.sea?.opened(w)?{...m,open:this.sea?.opened(w)??false}:null)(this.simulation.state.progression?.labs?.[w.lab.id])}))??[],
      seaForTest:()=>this.sea?.garden?{ms:this.sea.garden.lastMs,...this.sea.garden.stats}:null,
      fishForTest:()=>this.fish?{count:this.fish.life.count,ms:this.fish.lastMs,fish:this.fish.life.frames.slice(0,this.fish.life.count).map(f=>({kind:f.kind,x:f.x,y:f.y,z:f.z,yaw:f.yaw})),schools:this.fish.life.near(this.camera.position.x,this.camera.position.z).map(s=>({...s}))}:null,
      fishNearForTest:(x:number,z:number)=>this.fish?.life.near(x,z).map(f=>({...f}))??[],
      notifyForTest:(text:string)=>this.ui.notify(text),
      iceForTest:()=>this.ice,winterForTest:(stage:string)=>{snowStage(ensureProgression(this.simulation.state).weather,stage);},freshForTest:()=>this.environment.terrain.fresh,
      weatherForTest:()=>({...this.lastWeather,leaves:this.leaves?.stats??null,strikes:this.strikeLog.slice(-12)}),collectorsForTest:()=>this.collectorPlaces.map(({id,index,group})=>({id,level:levelOf(this.waterLevels,id,this.simulation.state.seed,index),x:group.position.x,y:group.position.y,z:group.position.z,surface:group.getObjectByName('Rain collector water')?.position.y??null})),setCollectorForTest:(id:string,level:number)=>{this.waterLevels[id]=level;this.drawCollectors(true);},setWeatherForTest:(kind:'clear'|'rain'|'fog'|'storm',settled=true)=>{const w=ensureProgression(this.simulation.state).weather;w.kind=kind;w.remaining=3000;if(settled){w.blend=kind==='clear'?0:1;w.rain=kind==='rain'||kind==='storm'?1:0;w.storm=kind==='storm'?1:0;w.mist=kind==='fog'?1:0;}},holdFlashForTest:(at:{x:number;z:number}|null,seed=1,level=.95)=>this.weather.holdFlash(at&&{...at,ground:this.environment.heightAt(at.x,at.z)},this.camera.position,seed,level),setGroundWaterForTest:(soak:number,pool:number)=>this.weather.setGroundWater(soak,pool),stormPlanForTest:(seed:number|null)=>this.weather.setStormPlan(seed===null?null:{seed}),
      setHourForTest:(hour:number)=>{this.simulation.state.timeOfDay=hour;},setThirstForTest:(value:number)=>{this.simulation.state.player.stats.thirst=value;},standForTest:(x:number,z:number,yaw=0,pitch=0)=>{this.player.teleport({x,y:this.environment.heightAt(x,z)+.05,z});this.player.yaw=yaw;this.player.pitch=pitch;},
      solidAuditForTest:(reach=30)=>solidAudit(this.scene,this.camera.position,reach,(x,z)=>this.environment.heightAt(x,z),p=>this.physics.distanceToSolid(p)),
      shelterForTest:()=>({...this.shelter}),containersForTest:()=>({spots:this.containers?.spots.map(spot=>({...spot}))??[],shown:this.containers?.boxes().map(entry=>entry.id)??[],stats:this.containers?.view.stats,authored:this.containers?.view.authored,rules:CONTAINERS}),strikeContainerForTest:(id:string)=>this.strikeContainer(id),renewContainersForTest:()=>this.containers?.renew(this.player.yaw)??0,solidsForTest:()=>this.environment.solidsForTest(),insideSolidForTest:(p:Vec3)=>this.physics.insideSolid(p),
      // QA: walks the real character through a point in small steps and tells where it got; `climbed` is the highest foot above the ground.
      // QA: the same steps of the drive as in the game, without waiting for them; tells how far the driver was ever moved from the desk.
      trainNextForTest:()=>this.rail?.ahead??null,trainRunForTest:(seconds:number)=>{const r=this.rail,id=r?.engine??null;if(!r||id===null)return null;let drift=0,under=0,top=0,lost=0,metres=0;const n=this.environment.transport!.rail!.length,where=()=>{const f=findCar(r.state,id)!;return{at:carAt(f.rake,f.i),v:Math.abs(f.rake.speed)};},cab=STOCK[findCar(r.state,id)!.car.kind].engine!.cab;let at=where().at;for(let i=0;i<seconds*60;i++){this.below=this.environment.underground?.depthAt(this.simulation.state.player.position)??-1;r.tick(1/60,false);this.player.tick(1/60,this.simulation.state,false);if(this.below>=0)under++;const p=this.physics.position(),q=r.place(id,0,cab.floor,cab.to-.98)!,w=where();drift=Math.max(drift,Math.hypot(p.x-q.x,p.z-q.z));top=Math.max(top,w.v);if(r.engine!==id)lost++;let d=w.at-at;if(d<-n/2)d+=n;else if(d>n/2)d-=n;metres+=d;at=w.at;}return{drift,under:under/60,top,lost,metres,rakes:r.state.rakes.length};},
      // QA: walks through points one after another with the real collisions, from the height of the first.
      walkPathForTest:(points:Vec3[],stride=.09)=>{const first=points[0]!;this.player.teleport({x:first.x,y:Math.max(first.y,-1e3)+.15,z:first.z});let metres=0;for(let k=1;k<points.length;k++){const to=points[k]!;let stuck=0,best=Infinity;for(let i=0;i<4000;i++){const p=this.physics.position(),dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz);if(d<.35)break;if(d<best-.01){best=d;stuck=0;}else if(++stuck>90)return{ok:false,at:[p.x,p.y,p.z].map(v=>+v.toFixed(2)),left:k,metres,touching:Array.from({length:this.physics.controller.numComputedCollisions()},(_,i)=>{const hit=this.physics.controller.computedCollision(i)!;return{type:hit.collider?.shape.type,normal:[hit.normal1.x,hit.normal1.y,hit.normal1.z].map(v=>+v.toFixed(2)),above:+(hit.witness1.y-p.y).toFixed(2)};})};const step=Math.min(stride,d);this.physics.move({x:dx/d*step,y:-.05*stride/.09,z:dz/d*step});metres+=step;}const p=this.physics.position();if(Math.abs(p.y-to.y)>1.3)return{ok:false,at:[p.x,p.y,p.z].map(v=>+v.toFixed(2)),left:k,metres,want:to.y};}const p=this.physics.position();return{ok:true,at:[p.x,p.y,p.z].map(v=>+v.toFixed(2)),left:0,metres:Math.round(metres)};},
      walkThroughForTest:(from:Vec3,to:Vec3,fall=.12)=>{const start={...from,y:this.environment.heightAt(from.x,from.z)+.1};this.player.teleport(start);const distance=Math.hypot(to.x-from.x,to.z-from.z),steps=Math.ceil(distance/.09*1.5)+40,dx=(to.x-from.x)/distance*.09,dz=(to.z-from.z)/distance*.09,trace:number[][]=[];for(let i=0;i<steps;i++){this.physics.move({x:dx,y:-fall,z:dz});const p=this.physics.position();trace.push([p.x,p.y,p.z]);if(Math.hypot(p.x-from.x,p.z-from.z)>=distance)break;}return trace;},
      // QA: places of the note and the crate of an abandoned place, a try to stand somewhere looking at a point, and what the player would use now.
      outpostForTest:(id:string)=>{const site=this.environment.sites.find(entry=>entry.id===id);if(!site)return null;const crate=ensureProgression(this.simulation.state).stations.find(entry=>entry.id===`loot-${id}`)?.position,note=notePlace(site),floor=(y:number,lift:number)=>y-lift;return{note:note&&{...note,floor:site.kind===13?site.y+4.6:floor(note.y,site.kind===11?.9:.95)},loot:crate&&{...crate,y:crate.y+.4,floor:crate.y}};},
      giveForTest:(items:Partial<Record<ItemId,number>>)=>{for(const [id,n] of Object.entries(items))this.simulation.addItem(id as ItemId,n);this.syncHeld();},
      postForTest:(give?:Partial<Record<ItemId,number>>)=>{for(const [id,n] of Object.entries(give??{}))this.simulation.addItem(id as ItemId,n);const o=this.outpost;if(!o)return null;const anchors=Object.fromEntries((['recycler','bench','repair','fire','vend0','vend1','vend2','vend3','vend4','vend5','stall0','stall1','stall2','trader0','trader1','trader2','tower0','tower1','note'] as const).map(n=>[n,siteAnchor(o.site,n)]));return{...o.report(),builds:(at:Vec3[])=>at.map(p=>this.stationCanPlace('campfire',{x:p.x,y:this.environment.heightAt(p.x,p.z),z:p.z})),anchors,memory:this.simulation.state.progression?.outpost??null,stations:ensureProgression(this.simulation.state).stations.filter(q=>q.public).map(q=>({id:q.id,kind:q.kind,...q.position}))};},
      standAtForTest:(p:Vec3,look:Vec3)=>{const y=p.y+.06;if(this.physics.insideSolid({x:p.x,y,z:p.z}))return false;this.player.teleport({x:p.x,y,z:p.z});this.simulation.state.player.position={x:p.x,y,z:p.z};const eye=y+PLAYER.EYE_HEIGHT,dx=look.x-p.x,dz=look.z-p.z;this.player.yaw=Math.atan2(-dx,-dz);this.player.pitch=Math.atan2(look.y-eye,Math.hypot(dx,dz));return true;},targetForTest:()=>this.interactions.current?.id??null,
      seaClockForTest:(clock:number|null,x:number,z:number)=>{const a=this.environment.atmosphere;if(clock!==null)a.clock=clock;return{clock:a.clock,sea:a.seaHeightAt(x,z)};},
      transportForTest:()=>this.environment.transport,
      leaksForTest:(eyes:LeakEye[])=>{const e=this.environment,line=e.transport?.rail,doors:THREE.Matrix4[]=[];if(line){for(const p of portalsOf(line))doors.push(new THREE.Matrix4().makeRotationY(p.out).setPosition(p.x+Math.sin(p.out)*.86,p.y+2.6,p.z+Math.cos(p.out)*.86).scale(new THREE.Vector3(5.6,7.2,1)));for(const s of line.stops)if(s.entrance){const w=s.entrance,m=new THREE.Matrix4().makeRotationY(w.yaw).setPosition(w.x,w.y,w.z);doors.push(m.multiply(new THREE.Matrix4().makeTranslation(-s.side*1.5,1.5,-6.42)).scale(new THREE.Vector3(3.4,3.6,1)));}}
        return leakScan(this.renderer,this.scene,[...e.groundForTest(),...e.transportWorks?[e.transportWorks.root]:[],...e.caveWorks?[e.caveWorks.root]:[]],eyes.map(eye=>this.physics.insideSolid({x:eye.x,y:eye.y-.4,z:eye.z})||this.physics.insideSolid(eye)?{...eye,skip:true}:eye),eye=>e.showBelow(eye,eye.below?20:-1),doors);},
      // QA: places round the tunnel mouths, stairs and caves where no ground is drawn although no hole is meant to be.
      groundGapsForTest:()=>{const e=this.environment,t=e.terrain,n=t.resolution,index=e.terrainGeometry.index!,edge=e.groundEdge?.getAttribute('position'),out:{hole:number;x:number;z:number;along:number;side:number}[]=[],tri:number[][]=[];if(edge)for(let i=0;i<edge.count;i+=3)tri.push([edge.getX(i),edge.getZ(i),edge.getX(i+1),edge.getZ(i+1),edge.getX(i+2),edge.getZ(i+2)]);
        const holes=[...e.transport?.rail?groundHoles(e.transport.rail):[],...e.caves.map(caveHole)],within=(h:GroundHole,x:number,z:number)=>{const c=Math.cos(h.yaw),s=Math.sin(h.yaw),u=(x-h.x)*c-(z-h.z)*s,w=(x-h.x)*s+(z-h.z)*c;return Math.abs(u)<h.hx+.02&&Math.abs(w)<h.hz+.02;};
        holes.forEach((h,k)=>{const near=tri.filter(q=>Math.hypot(q[0]!-h.x,q[1]!-h.z)<30);for(let i=-26;i<=26;i++)for(let j=-26;j<=26;j++){const x=h.x+i*.5+.013,z=h.z+j*.5+.017;if(holes.some(o=>within(o,x,z)))continue;const u=(x+t.halfSize)/t.step,v=(z+t.halfSize)/t.step,a=Math.floor(u),b=Math.floor(v),half=u-a+v-b<=1?0:3,at=(b*n+a)*6+half;if(index.getX(at)!==index.getX(at+1))continue;
          if(near.some(q=>{const f=(ax:number,az:number,bx:number,bz:number)=>(bx-ax)*(z-az)-(bz-az)*(x-ax),d=[f(q[0]!,q[1]!,q[2]!,q[3]!),f(q[2]!,q[3]!,q[4]!,q[5]!),f(q[4]!,q[5]!,q[0]!,q[1]!)];return d.every(w=>w>=-1e-3)||d.every(w=>w<=1e-3);}))continue;const c=Math.cos(h.yaw),s=Math.sin(h.yaw);out.push({hole:k,x:+x.toFixed(1),z:+z.toFixed(1),side:+((x-h.x)*c-(z-h.z)*s).toFixed(1),along:+((x-h.x)*s+(z-h.z)*c).toFixed(1)});}});
        return out;},
      switchesForTest:()=>this.lights?.list??[],/** Processor time of one look for what the crosshair rests on, in milliseconds. */aimCostForTest:(n=40)=>{const t=performance.now();for(let i=0;i<n;i++)this.interactions.update(this.camera,PLAYER.INTERACT_DISTANCE,this.interactionOccluders);return{ms:(performance.now()-t)/n,on:this.interactions.current?.id??null};},shadowForTest:()=>this.playerShadow?.state??null,hidePlayerShadowForTest:(hide:boolean)=>{if(this.playerShadow)this.playerShadow.hidden=hide;},figureForTest:()=>this.figure?{ready:this.figure.ready,frames:this.figure.frames,parts:this.figure.parts,turn:this.figure.turn}:null,switchForTest:(id:string)=>this.lights?.use(id)??false,
      hangingWaterForTest:()=>this.fresh?hangingWater(this.fresh.root.children as THREE.Mesh[],(x,z)=>this.environment.heightAt(x,z)):null,cavesForTest:()=>this.environment.caves,metroForTest:()=>{const r=this.environment.transportWorks?.rail;return r?{rooms:r.rooms.map(q=>({id:q.id,kind:q.kind,m:q.m.toArray(),left:q.left,right:q.right,deep:q.deep,high:q.high})),switches:r.switches.map(s=>({id:s.id,zone:s.zone,m:s.m.toArray()})),stations:this.environment.transport!.rail!.stops}:null;},metroDoorForTest:(id:string,open:boolean)=>this.metro?.set(id,open)??false,metroDarkForTest:(ids:string[])=>{ensureProgression(this.simulation.state).darkStations=ids;},depthForTest:(p:Vec3)=>this.environment.underground?.depthAt(p)??null,undergroundViewForTest:()=>{const v=this.undergroundView,e=this.environment;if(!v)return null;const ground=e.groundForTest()[0]!,m=ground.material as THREE.Material;return{open:v.open,buried:v.buried,look:v.ground,marks:v.marks,far:this.camera.far,haze:e.atmosphere.haze,ground:{drawn:ground.layers.isEnabled(0),side:m.side,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite},covered:v.covered,metro:!!e.transportWorks?.under.visible,caves:(e.caveWorks?.insides??[]).filter(o=>o.visible).length,shells:e.transportWorks?.under.getObjectsByProperty('name','Tunnel shell').filter(o=>o.visible).length??0,signs:(this.scene.getObjectByName('Underground marks')?.visible?this.scene.getObjectByName('Underground marks')!.children:[]).map(o=>o.name),eye:this.camera.position.toArray(),depth:e.underground?.depthAt(this.camera.position)??-1,fly:this.flyMode,draws:this.renderer.info.render.calls};},underForTest:()=>({lamps:this.environment.transportWorks?.rail?.lamps??[],shown:this.shownBelow}),fishingForTest:(biteIn?:number,fish?:FishName)=>{const f=this.fishing;if(!f)return null;if(fish&&f.line.phase==='waiting')f.line.expect(biteIn??1,fish);if(biteIn!==undefined&&f.line.phase==='waiting'&&f.line.fish)f.line.expect(biteIn,f.line.fish);const plan=this.environment.terrain.fresh;return{phase:f.line.phase,tension:f.line.tension,distance:f.line.distance,fish:f.line.fish,caught:f.caught,memory:{...ensureProgression(this.simulation.state).fishing},lakes:plan?.lakes??[],streams:plan?.streams??[],inland:this.fish?.life['inland'].length??0};},solidsNearForTest:(x:number,y:number,z:number)=>[...this.environment.colliders,...this.environment.transportWorks?.underSolids??[],...this.environment.caveWorks?.underSolids??[]].filter(b=>Math.abs(b.position.x-x)<b.halfExtents.x+.8&&Math.abs(b.position.y-y)<b.halfExtents.y+.8&&Math.abs(b.position.z-z)<b.halfExtents.z+.8).slice(0,9).map(b=>({at:[b.position.x-x,b.position.y-y,b.position.z-z].map(v=>+v.toFixed(2)),node:b.nodeId,size:[b.halfExtents.x,b.halfExtents.y,b.halfExtents.z].map(v=>+v.toFixed(2))})),trainForTest:()=>this.rail?{...this.rail.state,aboard:this.rail.aboard,engine:this.rail.engine,below:this.below,cars:this.rail.report(),ready:this.rail.stock.ready}:null,cabForTest:()=>{const r=this.rail;return r?{sway:r.sway(),units:r.cabReport()}:null;},cabPivotsForTest:(id:number)=>this.rail?.cabPivots(id)??null,trainPlaceForTest:(car:number,x:number,y:number,z:number)=>this.rail?.place(car,x,y,z)??null,trainDo:(what:'drive'|'leave'|'horn'|'lights'|'points'|'refuel'|'release'|'refit',a?:number,b?:0|1)=>{const r=this.rail;return what==='horn'?r?.horn():what==='lights'?r?.lights():what==='refuel'?r?.refuel(a):what==='points'?r?.throw(a??0,b??0):what==='release'?r?.release(a!):what==='refit'?r?.refit():r?.toggle(what==='drive',a);},transportWorksForTest:()=>{const w=this.environment.transportWorks;return w?{counts:w.counts,samples:w.samples,store:w.rail?.store?new THREE.Vector3().setFromMatrixPosition(w.rail.store.m):null,solids:w.solids.length,below:w.underSolids.length,triangles:w.triangles}:null;},freshWaterForTest:()=>this.fresh?{plan:this.fresh.plan,triangles:this.fresh.triangles,pieces:this.fresh.root.children.length}:null,
      craftForTest:()=>this.craft,
      bikeForTest:()=>this.bike,balloonForTest:()=>this.balloon,heightAt:(x:number,z:number)=>this.environment.heightAt(x,z),horseForTest:()=>this.horse,shipForTest:()=>this.ship,physicsForTest:()=>this.physics,placesForTest:()=>this.environment.sites.map(({id,kind,x,y,z,yaw})=>({id,kind,x,y,z,yaw})),harborForTest:()=>this.harbor,fittingsForTest:()=>this.fittings?.report()??null,shipTimeForTest:(to:number|{lock:number})=>{const e=this.simulation.state.progression?.cargoShip;if(e){if(typeof to==='number')e.t=to;else e.lock=to.lock;}},
      roadsForTest:()=>this.environment.transport?.roads??[],
      freshPlanForTest:()=>this.environment.terrain.fresh,
      wildfireForTest:(near?:{x:number;z:number;reach:number;id?:string;heat?:number})=>{const lit=near?.id?this.wildfire?.light(near.id,near.x,near.z,near.reach,near.heat):undefined;return{lit,trees:near?this.environment.standingTrees(near.x,near.z,near.reach):[],...this.wildfire?.report()};},strikeForTest:(x:number,z:number)=>this.wildfire?.strike({x,z})??null,groundWaterForTest:(soak:number,pool:number)=>this.weather.setGroundWater(soak,pool),
      missionForTest:(shop:MissionShop,what?:'take'|'finish'|'drop')=>{if(what)this.errandDo(shop,what);return{...this.errand(shop),task:missionOf(this.simulation.state,shop)??null,says:this.speech?.text??'',plates:this.containers?.plates??0};},cargoForTest:()=>this.containers?.spots.filter(s=>s.kind==='supplyCrate').map(s=>({...s,present:containerPresent(this.simulation.state,s.id)}))??[],
      fieldForTest:()=>({seams:this.environment.oreSeams?.all??[],...this.field?.report()??{text:'',measuring:false},readings:this.field?.readings??[],notebook:this.simulation.state.progression?.notebook??null,open:!!this.notebook?.isOpen,radio:radioNews(this.simulation.state),ground:this.farGround()}),landFishForTest:()=>{const l=this.fishing?.line;if(l?.phase==='fight'){l.distance=1.5;l.tension=.4;}},marksForTest:()=>this.marks?.stats??null,tracksForTest:(put?:{species:WildlifeSpecies|'horse';from:Vec3;to:Vec3})=>{const t=this.tracks;if(!t)return null;if(put){const {from,to}=put,n=Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.1);for(let i=0;i<=n;i++){const x=from.x+(to.x-from.x)*i/n,z=from.z+(to.z-from.z)*i/n;t.walk(`qa-${put.species}`,put.species,{x,y:this.environment.heightAt(x,z),z},this.trackGround,this.terrainHeightAt);}}const p=this.simulation.state.player.position;return{count:t.count,places:TRACKS.PLACES,near:t.nearest(p.x,p.z,12),ground:this.trackGround(p.x,p.z),shown:t.mesh.visible};},shotPaceForTest:(pace:number)=>{this.shotPace=pace;},shotsForTest:()=>this.shotFx?.stats??null,shotLaneForTest:(to:Vec3)=>this.ranged.lane(to),tallyForTest:()=>({...this.ballistics.tally}),tacticsForTest:()=>this.wildlife.actors.filter(a=>a.species==='islandScavenger'&&a.state!=='dead').map(a=>({id:a.id,mode:this.wildlife.tactics?.mode(a.id),role:this.wildlife.tactics?.role(a.id),aiming:this.wildlife.tactics?.aiming(a.id),health:a.health,state:a.state,at:{...a.position},free:a.floor?a.floor({...a.position}):null})),npcShotForTest:(id:string,hit:boolean,roll=.3)=>{const actor=this.wildlife.actors.find(a=>a.id===id);if(actor)this.ballistics.npc(actor,hit,roll);return !!actor;},waterForTest:()=>{const p=this.simulation.state.player.position;return{mode:this.player.swim.mode,depth:this.player.depth,sea:this.seaAt(p.x,p.z,p.y),bed:this.environment.heightAt(p.x,p.z),feet:p.y,eye:this.camera.position.y,oxygen:this.simulation.state.player.oxygen??100,stamina:this.simulation.state.player.stats.stamina,health:this.simulation.state.player.stats.health,speed:this.player.speed,picture:this.environment.atmosphere.submerged,fx:this.waterFx?.stats??null,stowed:this.held.stowed};},
      wakeForTest:()=>({phase:this.wake.phase,rise:this.wake.rise,hands:this.held.stroke.other?[this.held.stroke.hand(1),this.held.stroke.hand(-1)]:null,ground:this.environment.heightAt(this.camera.position.x,this.camera.position.z),eye:this.camera.position.y-this.simulation.state.player.position.y,pitch:this.camera.rotation.x,roll:this.camera.rotation.z,sea:this.environment.atmosphere.seaHeightAt(this.simulation.state.player.position.x,this.simulation.state.player.position.z),feet:this.simulation.state.player.position.y,biome:this.environment.biomeAt(this.simulation.state.player.position.x,this.simulation.state.player.position.z)}),
      gatherMarkForTest:(id:string)=>this.gatheringFeedback.markForTest(id),thrownItemsForTest:()=>({moving:this.itemPhysics?.count??0,bodies:this.physics.itemCount,charge:this.throwCharge,drops:this.simulation.state.drops.map(drop=>({...drop,ground:this.environment.heightAt(drop.position.x,drop.position.z),moving:this.itemPhysics?.isMoving(drop.id)??false}))}),
      torchForTest:()=>({held:this.activeItem(),saved:!!this.simulation.state.player.torchLit,level:this.held.torch.level,light:this.torchLight.intensity>0,intensity:this.torchLight.intensity,loop:this.audio.diagnostics().loops.some(loop=>loop.id==='held:torch'&&!loop.dying)}),
      snapshot:()=>structuredClone(this.simulation.state),nodes:()=>this.environment.nodes.map(n=>({...n})),natureForTest:()=>this.environment.natureStats,itemModelsForTest:()=>this.worldItems.modelLevels,rockSeatingForTest:()=>this.environment.rockSeatingForTest(),scenePositionsForTest:(name:string,limit?:number)=>scenePositions(this.scene,name,limit),sceneInventoryForTest:()=>({world:sceneInventory([this.scene]),held:sceneInventory([this.held.scene])}),dropForTest:(itemId:ItemId,position:Vec3)=>{const id=`qa-drop-${this.simulation.state.nextId++}`;this.simulation.state.drops.push({id,stack:{itemId,count:1},position});this.syncWorldItems();return id;},walkwaysForTest:()=>developmentWalkLines().map(l=>l.map(p=>({x:p.x,y:this.environment.heightAt(p.x,p.z),z:p.z}))),sceneForTest:()=>this.scene,rendererForTest:()=>this.renderer,cameraForTest:()=>this.camera,zipForTest:()=>this.zip?.seen(this.camera)??null,sitesForTest:()=>this.environment.sites.map(site=>({...site,level:this.worldSurvival.siteLevel(site.id)})),biomeAt:(x:number,z:number)=>this.environment.biomeAt(x,z),landformsForTest:()=>this.environment.landforms.map(form=>({id:form.id,asset:form.asset,x:form.x,y:form.y,z:form.z,radius:form.radius,big:form.big})),oreForTest:(id:string)=>this.environment.oreForTest(id),rainBarrelsForTest:()=>this.rainBarrels.map(({position})=>({x:position.x,y:position.y,z:position.z})),getScreen:()=>this.screen,inputStateForTest:()=>({locked:this.input.locked,pointerLocked:document.pointerLockElement===this.canvas,lockError:this.input.lastLockError,screen:this.screen,leftDown:this.leftDown,gameplayMouseActions:this.gameplayMouseActions,diagnosticsVisible:this.ui.diagnosticsVisible,lookDevVisible:this.ui.lookDevVisible,lookDevAvailable:this.ui.lookDevAvailable}),dev:(a:string,v?:number)=>this.dev(a,v),teleport:(p:Vec3)=>{this.player.teleport(p);this.simulation.state.player.position={...p};this.camera.position.set(p.x,p.y+PLAYER.EYE_HEIGHT,p.z);},fallFrom:(height:number)=>{const p=this.simulation.state.player.position,ground=this.environment.heightAt(p.x,p.z),target={x:p.x,y:ground+Math.max(.5,Math.min(40,height)),z:p.z};this.player.teleport(target,false);this.simulation.state.player.position={...target};},lookAt:(p:Vec3)=>{const d=new THREE.Vector3(p.x,p.y,p.z).sub(this.camera.position);this.player.yaw=Math.atan2(-d.x,-d.z);this.player.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));this.camera.rotation.order='YXZ';this.camera.rotation.set(this.player.pitch,this.player.yaw,0);},candidate:()=>this.candidate,interaction:()=>this.interactions.current?.info()??null,openHammerForTest:(id:string)=>{const target=this.simulation.state.structures.find(s=>s.id===id);if(!target)return false;this.setScreen('station');this.hammerMenu.open(target);return true;},physics:()=>({position:this.physics.position(),grounded:this.player.grounded}),physicsMoveForTest:(delta:Vec3)=>this.physics.move(delta),hasStructureCollider:(id:string)=>this.physics.hasStructure(id),hasInteraction:(id:string)=>this.interactions.entries.has(id),setPiece:(p:PieceType)=>{this.buildPiece=p;this.building=true;},save:()=>this.save(false,false),strikeWildlife:(id:string)=>{this.cooldown=0;const actor=this.wildlife.actors.find(entry=>entry.id===id);if(actor)this.attackWildlife(actor);},provokeWildlife:(id:string)=>{const actor=this.wildlife.actors.find(entry=>entry.id===id);if(actor){actor.angered=true;actor.attackCooldown=0;}},drawBow:()=>this.ranged.drawBow(performance.now()-900),releaseBow:()=>this.ranged.releaseBow(),projectileCount:()=>this.ranged.flying,firearm:()=>{const stack=this.simulation.state.inventory[this.simulation.state.activeSlot],weapon=stack&&isFirearm(stack.itemId)?FIREARMS[stack.itemId]:null;return {active:this.activeItem(),loaded:stack&&weapon?loadedRounds(stack,weapon):0,reserve:weapon?this.simulation.count(weapon.ammoItemId):0,reloading:this.ranged.reloading,screen:this.screen};},fireFirearm:()=>{this.cooldown=0;this.ranged.fireFirearm();},reloadFirearm:()=>this.ranged.beginReload(),selectSlot:(slot:number)=>{this.simulation.selectSlot(slot);this.syncHeld();},bowState:()=>({screen:this.screen,item:this.activeItem(),drawing:this.ranged.drawing,slot:this.simulation.state.activeSlot,arrows:this.simulation.count('arrow')}),stats:()=>({fps:this.fps,drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,postFX:this.postFX.diagnostics(),worldGeneration:this.simulation.state.worldGeneration??1,worldSize:this.environment.terrain.size,terrainResolution:this.environment.terrain.resolution,lastLandingSpeed:this.player.lastLandingSpeed,lastFallDamage:this.player.lastFallDamage}),world:()=>({generation:this.simulation.state.worldGeneration??1,revision:this.environment.worldRevision,size:this.environment.terrain.size,sea:this.environment.terrain.seaHalf,resolution:this.environment.terrain.resolution,bounds:{...this.environment.terrain.bounds},spawn:{...this.landingPoint()},clearing:{...this.environment.spawn},satellites:this.environment.terrain.satellites.map(x=>({...x})),pois:this.worldSurvival.pois.map(x=>({...x,position:{...x.position}})),trails:this.worldSurvival.trails.map(x=>x.map(p=>({...p}))),nodes:this.environment.nodes.length}),height:(x:number,z:number)=>this.environment.heightAt(x,z),slope:(x:number,z:number)=>this.environment.terrain.slopeAt(x,z),biome:(x:number,z:number)=>this.environment.biomeAt(x,z),fallDamage:(speed:number)=>fallDamageForSpeed(speed),gather:(id:string)=>{const n=this.environment.nodes.find(n=>n.id===id);if(n){this.cooldown=0;this.gather(n);}},sim:()=>this.simulation,damagePlayer:(amount:number,cause?:string)=>this.damagePlayer(amount,cause),applyPlayerDamage:(packet:DamagePacket)=>this.applyPlayerDamage(packet),damageStructure:(id:string,amount:number)=>this.damageStructure(id,amount),placeAt:(piece:PieceType,p:Vec3,rotation=0)=>{const c=findBuildCandidate(piece,p,rotation,this.simulation.state.structures,(x,z)=>this.environment.heightAt(x,z),id=>this.simulation.count(id),this.simulation.state.player.position);const s=this.simulation.place(c);if(s)this.syncStructures();return {candidate:c,structure:s};},toggleDoor:(id:string)=>{this.simulation.toggleDoor(id);this.syncStructures();},toggleDoorLock:(id:string)=>{const result=this.simulation.toggleDoorLock(id);this.syncStructures();return result;}
    };
  }
}
