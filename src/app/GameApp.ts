import {updateSkyReflection} from '../rendering/skyReflection';
import {compressedTextureStats} from '../rendering/envArt/compressedTextures';
import type {UiV19} from '../ui/v19/UiV19';
import {AmbientBirds} from '../rendering/AmbientBirds';
import {chooseLanding} from '../world/landing';
import {blendHour,routePosition,sceneryRoute,searchScenery,type SceneryPath} from '../benchmark/scenery';
import {rainCollector} from '../rendering/campProps';
import {FrameLoop} from './FrameLoop';
import {createTerrainRaycastMesh} from '../terrain/raycast';
import {WorldSurvival,IslandMap} from '../survival/WorldSurvival';
import {Weather,WEATHER} from '../survival/Weather';
import {countPlayerStations,createStation,homesteadOwner,isPlaceableStationKind,MAX_PLAYER_STATIONS,STATIONS,STATION_KINDS,transfer,takeAll,poweredHomesteadIds,type Station,type StationKind} from '../survival/stations';
import {homesteadIntrusions} from '../survival/security';
import {ensureProgression} from '../survival/progression';
import {isRadioSignalStationId,isWashedAshoreStationId,resolveRadioSignalEvent,resolveWashedAshoreEvent} from '../survival/events';
import {activeLostPacks,consumeEmptyContainer,handlePlayerDeath,resolveRespawnBedroll,respawnPlayerState} from '../survival/death';
import {StationRenderer} from '../survival/StationRenderer';
import {StationUI} from '../survival/StationUI';
import {TechTreeUI} from '../crafting/TechTreeUI';
import {TECH_NODE_IDS,ensureTech} from '../crafting/techTree';
import {poiName} from '../crafting/craftingGuidance';
import {DevTerminal} from '../survival/DevTerminal';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {FirstPersonProjection,horizontalFov} from '../camera/FirstPersonProjection';
import {Environment} from '../rendering/environment';
import {disposeObject3DResources} from '../rendering/resourceOwnership';
import {createAtlasCoverageTexture} from '../rendering/alphaCoverageMipmaps';
import {createV4LodAdapter,createV4TreeAdapters} from '../rendering/envArt/v4TreeAdapters';
import {disposeWorldSession} from './worldSessionLifecycle';
import {terrainTileCellsFromSearch} from '../rendering/terrainTiles';
import type {CoastShowcase,CoastShowcaseState} from '../rendering/coastShowcase';
import {DEVELOPMENT_MATERIAL_VARIANTS,DEVELOPMENT_MATERIAL_REVIEW_IDS,MaterialVariantCache,candidateMaterial,applyDevelopmentSurfaceDetailOverlay,developmentTextureUploadStatus,type ApprovedDevelopmentMaterial,type DevelopmentTextureSet,type DevelopmentMaterialEncoding,type DevelopmentWaterFoamSet,type DevelopmentSurfaceDetailOverlaySet} from '../rendering/developmentMaterialVariants';
import {applyAnisotropicFiltering} from '../rendering/textureFiltering';
import {PhysicsWorld,initPhysics,type CollisionBox} from '../physics/PhysicsWorld';
import {PlayerController} from '../player/PlayerController';
import {Input} from '../input/Input';
import {IntentionalPointerUnlock,shouldPauseAfterPointerUnlock} from '../input/IntentionalPointerUnlock';
import {GameSimulation} from '../simulation/GameSimulation';
import {UI,GRAPHICS_PRESETS} from '../ui/UI';
import {LOST_PACK_HINT_SECONDS,lostPackHint,progressionHint} from '../ui/progressionOnboarding';
import {starterShoreHint} from '../ui/survivalOnboarding';
import {urgentSurvivalHint} from '../ui/survivalStatusGuidance';
import {keyLabel} from '../ui/i18n';
import {AudioMixer,type FootstepSurface,type GatherTool} from '../audio/AudioMixer';
import {WorldAudio} from '../audio/worldAudio';
import {HeldItem} from '../rendering/HeldItem';
import {ImpactFX} from '../rendering/ImpactFX';
import {WorldPostFX} from '../rendering/WorldPostFX';
import {GatheringFeedback,type GatherStrike} from '../rendering/GatheringFeedback';
import {StructureRenderer} from '../building/StructureRenderer';
import {HammerMenu} from '../building/HammerMenu';
import {structureCurrentHealth,structureGrade,structureMaxHealth} from '../building/grades';
import {findBuildCandidate,PIECES,getSockets} from '../building/rules';
import {InteractionSystem} from '../entities/InteractionSystem';
import {WorldItems} from '../entities/WorldItems';
import {DebugView} from '../diagnostics/DebugView';
import {GpuTimerQuery} from '../diagnostics/GpuTimerQuery';
import {attachShadowDepthGuards,releaseShadowDepthTextures} from '../rendering/shadowDepthGuard';
import {estimateSceneMaterialTextureMemory} from '../rendering/sceneTextureMemoryEstimate';
import {beginSpan,endSpan,markFirstPlayingFrame,measureAsync,measureSync,recordLoadingStageYield,recordStartupSnapshot,resetStartupTrace,setSpanMeta,startupTraceReport} from '../benchmark/startupTrace';
import {BENCHMARK_PROTOCOL,BENCHMARK_PROTOCOL_VERSION,QUICK_BENCHMARK_PROTOCOL,QUICK_BENCHMARK_PROTOCOL_VERSION,summarizeFrames,compareBenchmarks} from '../benchmark/metrics';
import {readBenchmarkHistory,storeBenchmarkRecord,importBenchmarkRecords} from '../benchmark/history';
import {FrameIntervalMonitor} from '../benchmark/FrameIntervalMonitor';
import {graphicsSignature} from '../benchmark/graphicsSignature';
import {BENCHMARK_MODES,BENCHMARK_SEED,CINEMATIC_ROUTE_VERSION,CINEMATIC_SCENES,isSevereFrameGap,BENCHMARK_FOCUS_TIMEOUT_MS,BENCHMARK_MAX_INTERRUPTIONS,benchmarkInterruptionReason,type BenchmarkInterruption,type BenchmarkMode,type BenchmarkPhase,type BenchmarkSceneDefinition} from '../benchmark/protocol';
import {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {planMenuPreview,PREVIEW_ATTEMPT_KEY} from './menuPreview';
import {createWorldCameraRoute,type WorldCameraRoute} from '../benchmark/routes';
import {MenuScene} from './menu/MenuScene';
import {DISPLAY_BUILD,DISPLAY_VERSION,GAME_VERSION} from '../config/version';
import {saveGame,loadGame,listSaveSlots,latestSaveSlot,deleteSave,resetSave,loadSettings,saveSettings} from '../save/storage';
import {ITEMS,isItemId} from '../items/definitions';
import {itemName} from '../items/localization';
import {GATHERING} from '../config/gameplay';
import {randomSource} from '../world/noise';
import {DEVELOPMENT_ISLAND,DEVELOPMENT_MATERIAL_SURFACES,DEVELOPMENT_ZONES,developmentZone} from '../world/developmentIsland';
import {PLAYER,WORLD,BUILD} from '../config/balance';
import {fallDamageForSpeed} from '../player/fallDamage';
import {damageTypeForCause,type DamagePacket,type DamageResult} from '../combat/damage';
import {MELEE_WEAPONS,resolveMeleeHit} from '../combat/melee';
import {FIREARMS,consumeLoadedRound,firearmDoorDamage,firearmShotDirection,firearmSpreadScale,isFirearm,loadedRounds,roundsToLoad} from '../combat/firearms';
import {itemCondition,maxDurability} from '../combat/durability';
import {advanceArrow,arrowLaunchVelocity,bowStrength,segmentWildlifeHit,type ArrowFlight} from '../combat/projectile';
import {WildlifeSystem,wildlifeBody,wildlifeYield,scavengerRaidDamage,wildlifeDefinition,type WildlifeActor,type WildlifeRaidTarget,type WildlifeSpecies} from '../combat/wildlife';
import {alertScavengersToNoise} from '../combat/noise';
import {coldExposureAt,toxicExposureAt} from '../survival/hazards';
import {LATEST_WORLD_REVISION} from '../core/types';
import {LandmarkModels} from '../rendering/landmarkModels';
import {loadGroundCover,loadLandforms} from './world/natureLoading';
import type {BuildCandidate,DevelopmentTerrainPreviewPair,GameState,HUDData,ItemId,PieceType,ResourceNode,Screen,Settings,Structure,Vec3} from '../core/types';
interface LiveArrow {flight:ArrowFlight;mesh:THREE.Group;strength:number}
interface BenchmarkPrior {time:number;weather:any;weatherVisual:ReturnType<Weather['captureBenchmarkState']>;cameraPosition:number[];cameraQuaternion:number[];cameraFov:number;cameraUp:number[];capturePaused:boolean;}
interface BenchmarkRun {mode:BenchmarkMode;scene:number;phase:BenchmarkPhase;phaseStartedAt:number;lastTimestamp:number;lastUiUpdate:number;completedSeconds:number;transitionSeconds:number;warmupSeconds:number;measurementSeconds:number;samples:number[];allSamples:number[];drawSamples:number[];triangleSamples:number[];results:any[];routes:WorldCameraRoute[];prior:BenchmarkPrior;captureScreenshots:boolean;screenshots:{sceneId:string;name:string;width:number;height:number;dataUrl:string}[];interruptions:BenchmarkInterruption[];waitingSince:number|null;invalid?:string;}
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
const TEST_BIOMES:Readonly<Record<string,RegExp>>={forest:/FOREST/,meadow:/GRASSLAND/,marsh:/MARSH/,coast:/COAST/,arid:/ARID/,mountain:/MOUNTAIN/,alpine:/ALPINE/};
export class GameApp {
  readonly scene=new THREE.Scene();readonly camera=new THREE.PerspectiveCamera(60,1,.075,1700);private readonly projection=new FirstPersonProjection(this.camera);readonly renderer:THREE.WebGLRenderer;
  private readonly reducedMotionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly terrainHeightAt=(x:number,z:number)=>this.environment.heightAt(x,z);
  private readonly rainSurfaceAt=(x:number,z:number,point:THREE.Vector3,normal:THREE.Vector3)=>this.physics.rainSurfaceAt(x,z,this.camera.position.y+24,64,point,normal);
  readonly ui:UI;readonly input:Input;readonly audio:AudioMixer;readonly worldAudio:WorldAudio;private audioForward=new THREE.Vector3();private audioListener=new THREE.Vector3();private audioTorch=new THREE.Vector3();readonly held=new HeldItem();readonly impactFx:ImpactFX;readonly gatheringFeedback:GatheringFeedback;readonly postFX:WorldPostFX;readonly torchLight=new THREE.PointLight(0xffd0a0,0,14,2);readonly interactions=new InteractionSystem();
  environment!:Environment;physics!:PhysicsWorld;player!:PlayerController;simulation!:GameSimulation;structures!:StructureRenderer;worldItems!:WorldItems;debug:DebugView;
  private settings:Settings=loadSettings();private screen:Screen='menu';private activeWorld=false;private activeSaveSlot:number|null=null;private building=false;private buildPiece:PieceType='foundation';private buildRotation=0;private candidate:BuildCandidate|null=null;
  private ray=new THREE.Raycaster();private screenCenter=new THREE.Vector2();private groundMesh!:THREE.Mesh;private targetPoint=new THREE.Vector3();private direction=new THREE.Vector3();private wildlifeSightOrigin=new THREE.Vector3();private wildlifeSightDirection=new THREE.Vector3();private readonly wildlifeSightBlockers:THREE.Object3D[]=[];private readonly wildlifeSightHits:THREE.Intersection[]=[];private readonly interactionOccluders:THREE.Object3D[]=[];private readonly buildCollisionCandidates:CollisionBox[]=[];
  private pendingHit:{node:ResourceNode;remaining:number;strike:GatherStrike}|null=null;
  private bowDrawStarted:number|null=null;private arrows:LiveArrow[]=[];
  private readonly arrowShaftGeometry=new THREE.CylinderGeometry(.012,.018,.72,6);private readonly arrowHeadGeometry=new THREE.ConeGeometry(.045,.14,6);
  private readonly arrowShaftMaterial=new THREE.MeshStandardMaterial({color:0x8e7957,roughness:.9});private readonly arrowHeadMaterial=new THREE.MeshStandardMaterial({color:0x858b83,roughness:.75,metalness:.35});
  private coastShowcase?:CoastShowcase;
  private capturePaused=false;private testingSessionDirty=false;private diagnosticsUnlockPending=false;private terminalUnlockPending=false;private readonly screenTransitionUnlock=new IntentionalPointerUnlock();private worldStartFailed=false;private developmentIslandActive=false;private developmentTextureCache?:MaterialVariantCache;private developmentTextureSet?:DevelopmentTextureSet;private developmentTextureLoadToken=0;private developmentMaterialRequests=0;private developmentWorldPreviewToken=0;private developmentWorldTerrainPair:DevelopmentTerrainPreviewPair='forest-coast';private developmentWorldPreviewSets?:DevelopmentTextureSet[];private developmentWorldPreviewFoamSets?:[DevelopmentWaterFoamSet,DevelopmentWaterFoamSet];private developmentWorldPreviewMaterials?:Map<ApprovedDevelopmentMaterial,THREE.MeshStandardMaterial>;private developmentWorldPreviewTargets?:{rockMeshes:number;trunkInstances:number;terrainMeshes:number;structures:number;equipment:number};private developmentMaterialPaletteSets?:DevelopmentTextureSet[];private developmentMaterialPaletteMaterials?:Map<ApprovedDevelopmentMaterial,THREE.MeshStandardMaterial>;private developmentMaterialPaletteToken=0;private developmentMaterialPaletteReturn?:{cameraPosition:THREE.Vector3;cameraQuaternion:THREE.Quaternion};private developmentStaticPropsReturn?:{position:Vec3;yaw:number;pitch:number};private developmentWaterFoamSets?:[DevelopmentWaterFoamSet,DevelopmentWaterFoamSet];private developmentWaterFoamToken=0;private developmentDetailOverlaySet?:DevelopmentSurfaceDetailOverlaySet;private developmentDetailOverlayToken=0;private developmentCandidateMaterial?:THREE.MeshStandardMaterial;private developmentTreeSmallImpostorToken=0;private developmentDiversityLoadToken=0;
  private readonly performanceMonitor=new FrameIntervalMonitor(600);
  private gpuTimer:GpuTimerQuery|null=null;
  private qaBenchmarkMode=import.meta.env.DEV&&new URLSearchParams(location.search).get('qa-benchmark')==='1';
  private readonly menuScene=new MenuScene();
  private benchmarkRun:BenchmarkRun|null=null;private birds:AmbientBirds|null=null;
  private benchmarkPreviewPrior:BenchmarkPrior|null=null;
  private benchmarkPreviewRoutes:WorldCameraRoute[]|null=null;
  private benchmarkPreviewCamera:WorldCameraRoute|null=null;
  private worldSurvival!:WorldSurvival;private weather!:Weather;private islandMap!:IslandMap;private wildlife!:WildlifeSystem;private uiContainer:HTMLElement;private readonly assetCycleIndices=new Map<string,number>();
  private hammerMenu:HammerMenu;private terminalReturn:Screen='menu';private terminalScreenChange=false;
  private worldArtPreview:import('../rendering/envArt/environmentArtShowcase').EnvironmentArtShowcase|undefined;
  private stationRenderer!:StationRenderer;private stationUI:StationUI;private techTreeUI:TechTreeUI;private terminal:DevTerminal;private openStation:string|null=null;private stationIds=new Set<string>();private stationPlacement:{kind:StationKind;position:THREE.Vector3;valid:boolean}|null=null;private homesteadAlarmKeys=new Set<string>();private poweredHomesteadCores=new Set<string>();private poweredHomesteadStations:Station[]=[];private homesteadAlarmCores=new Set<string>();private scavengerRaidTargets=new Map<string,WildlifeRaidTarget|null>();private lastHomesteadPowerRefresh=-1;
  private lastSafeGrounded:Vec3|null=null;private toxicExposureSeconds=0;private insideToxicZone=false;private coldExposureSeconds=0;private insideColdZone=false;private currentToxicExposure=0;private currentColdExposure=0;private currentWetness=0;

  private last=0;private frameCount=0;private startupOriginMs=performance.now();private lastStageMs=this.startupOriginMs;private lastYieldMs=0;private startupStages:{progress:number;status:string;elapsedMs:number;deltaMs:number}[]=[];private precompileTimedOut=false;private precompileDurationMs=0;private accumulator=0;private uiTimer=0;private elapsed=0;private autoSave=0;private cooldown=0;private reloadRemaining=0;private reloadSlot=-1;private firearmShotSequence=0;private fps=60;private frameMs=16.7;private timeMultiplier=1;private loading=false;private leftDown=false;private gameplayMouseActions=0;private loopStarted=false;private readonly frameLoop:FrameLoop;private knownStructures=new Map<string,string>();private rainBarrels:THREE.Group[]=[];private flyMode=false;private godMode=false;private menuBackdropKey='';private menuCameraPosition=new THREE.Vector3();private menuCameraTarget=new THREE.Vector3();
  constructor(private canvas:HTMLCanvasElement,uiRoot:HTMLElement){
    resetStartupTrace();
    this.uiContainer=uiRoot;
    this.canvas.tabIndex=0;
    const sWebgl=beginSpan('boot.webglAndPostFX','boot');
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});this.initGpuTimer();this.developmentTextureCache=new MaterialVariantCache(this.renderer);this.frameLoop=new FrameLoop({setAnimationLoop:callback=>this.renderer.setAnimationLoop(callback),now:()=>performance.now(),createChannel:()=>new MessageChannel()},timestamp=>this.frame(timestamp),timestamp=>{this.last=timestamp;this.accumulator=0;});this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.postFX=new WorldPostFX(this.renderer,this.scene,this.camera);
    endSpan(sWebgl);
    const sAudio=beginSpan('boot.audioAndFx','boot');
    this.input=new Input(canvas,()=>this.screen==='playing');this.audio=new AudioMixer(this.settings);this.worldAudio=new WorldAudio(this.audio);this.impactFx=new ImpactFX(this.scene);this.gatheringFeedback=new GatheringFeedback(this.scene);this.scene.add(this.torchLight);this.debug=new DebugView(this.scene);
    endSpan(sAudio);
    const sUi=beginSpan('boot.ui','boot');
    this.ui=new UI(uiRoot,{
      respawn:()=>this.respawn(),
      newGame:(seed,slot)=>{const target=slot??this.firstFreeSaveSlot();void this.start(seed??this.previewNewGameSeed??this.randomWorldSeed(),undefined,target);},continueGame:slot=>{const target=slot??latestSaveSlot();if(target!==null&&!this.testingSessionDirty&&this.activeWorld&&this.activeSaveSlot===target&&!this.loading&&this.screen==='menu'&&this.simulation.state.player.stats.health>0){this.resumeActiveWorld(target);return;}const saved=target!==null?loadGame(target):null;if(saved&&target!==null)void this.start(saved.seed,saved,target);else this.ui.notify('No valid save was found. Start a new island.');},testWorld:()=>{void this.start(this.environment?.seed??WORLD.SEED,undefined,null,true);},startDevelopmentIsland:()=>{void this.launchDevelopmentIsland();},developmentZone:id=>this.teleportDevelopmentZone(id),resetDevelopmentIsland:()=>{if(this.developmentIslandActive)void this.launchDevelopmentIsland();},exitDevelopmentIsland:()=>{if(this.developmentIslandActive)location.reload();},developmentTime:time=>{if(this.developmentIslandActive)this.simulation.state.timeOfDay=time==='day'?10:0;},developmentPreset:()=>this.cycleDevelopmentPreset(),developmentLighting:profile=>this.setDevelopmentLighting(profile),developmentShadow:profile=>this.setDevelopmentShadow(profile),developmentAO:profile=>this.setDevelopmentPostProfile('ao',profile),developmentColor:profile=>this.setDevelopmentPostProfile('color',profile),developmentToneMapping:profile=>this.setDevelopmentToneMapping(profile),developmentAtmosphere:profile=>this.setDevelopmentAtmosphereProfile('atmosphere',profile),developmentWater:profile=>this.setDevelopmentAtmosphereProfile('water',profile),developmentDetailOverlay:mode=>this.setDevelopmentDetailOverlay(mode),developmentGeometry:mode=>this.setDevelopmentGeometry(mode),developmentVegetation:(mode,asset='fern_02')=>{this.environment.setDevelopmentFernMode('original');this.environment.setDevelopmentShrub01Mode('original');this.environment.setDevelopmentShrubMode('original');this.environment.setDevelopmentCelandineMode('original');this.environment.setDevelopmentSearsiaMode('original');this.environment.setDevelopmentGrassMediumMode('original');this.environment.setDevelopmentTreeSmallImpostorEnabled(false);this.environment.setDevelopmentTreeSmallMode('original');this.environment.setDevelopmentIslandTreeMode('original');this.environment.setDevelopmentFirTreeMode('original');if(asset==='tree_small_02_impostor'&&mode==='candidate')this.environment.setDevelopmentTreeSmallImpostorEnabled(true);const state=asset==='shrub_01'?this.environment.setDevelopmentShrub01Mode(mode):asset==='shrub_02'?this.environment.setDevelopmentShrubMode(mode):asset==='celandine_01'?this.environment.setDevelopmentCelandineMode(mode):asset==='searsia_lucida'?this.environment.setDevelopmentSearsiaMode(mode):asset==='grass_medium_01'?this.environment.setDevelopmentGrassMediumMode(mode):asset==='island_tree_01'?this.environment.setDevelopmentIslandTreeMode(mode):asset==='fir_tree_01'?this.environment.setDevelopmentFirTreeMode(mode):asset==='tree_small_02'||asset==='tree_small_02_impostor'?this.environment.setDevelopmentTreeSmallMode(mode):this.environment.setDevelopmentFernMode(mode);return state.instances?`${mode==='candidate'?asset:'Original'} · LOD${state.lod} · ${state.triangles.toLocaleString()} triangles · ${state.instances} instances`:`${asset} unavailable`; },developmentMaterial:(mode,material,quality,encoding)=>this.setDevelopmentMaterial(mode,material,quality,encoding),developmentMaterialPalette:mode=>this.setDevelopmentMaterialPalette(mode==='show'),developmentWorldMaterialPreview:mode=>this.setDevelopmentWorldMaterialPreview(mode==='show'),developmentWorldTerrainPair:pair=>this.setDevelopmentWorldTerrainPair(pair),developmentStaticProps:show=>this.setDevelopmentStaticProps(show),developmentDiversity:mode=>this.setDevelopmentDiversity(mode),startBenchmark:(mode,captureScreenshots)=>{void this.startBenchmark(mode,captureScreenshots);},cancelBenchmark:()=>this.cancelBenchmark('Cancelled by user'),importBenchmark:records=>importBenchmarkRecords(JSON.stringify(records)),resume:()=>this.setScreen('playing',false),save:()=>this.save(),mainMenu:()=>{if(this.activeWorld&&this.activeSaveSlot!==null)this.save(false,false);else if(this.temporaryWorldPreviewIsActive()){this.releaseDevelopmentWorldMaterialPreview();this.environment?.atmosphere.setTemporaryWorldPreviewAllowed(false);}this.setScreen('menu');},resetSave:()=>{if(this.loading)return;resetSave();this.activeSaveSlot=null;this.refreshSaveSlots();this.ui.notify('All saved worlds removed');},deleteSave:slot=>this.deleteSaveSlot(slot),settings:s=>this.applySettings(s,!this.testingSessionDirty),setScreen:s=>this.setScreen(s),
      moveItem:(from,to,split)=>{this.simulation.moveItem(from,to,split);this.syncHeld();},dropItem:slot=>{const p=this.dropPosition();this.simulation.dropItem(slot,p);this.syncWorldItems();this.syncHeld();},consume:slot=>{if(this.simulation.consume(slot))this.audio.play('eat');this.syncHeld();},equip:slot=>{if(this.simulation.equip(slot)){this.save(false,false);this.ui.refreshInventory();}else{this.simulation.selectSlot(slot);this.syncHeld();}},repairTool:slot=>{const result=this.simulation.repairTool(slot);if(result.ok)this.save(false,false);else this.ui.notify(result.reason==='workbench'?'Repair requires a workbench':result.reason==='resources'?'Not enough repair materials':result.reason==='full'?'Tool is already in good condition':'This item cannot be repaired');this.ui.refreshInventory();},craft:id=>{this.simulation.craft(id);},canCraft:id=>this.simulation?.canCraft(id)??false,selectSlot:slot=>{this.simulation.selectSlot(slot);this.syncHeld();},selectPiece:piece=>{this.buildPiece=piece;this.building=true;},dev:(a,v)=>this.dev(a,v),devGive:(item,count)=>this.devGive(item,count),devTeleport:id=>this.devTeleport(id)
    });
    this.interfaceReady=this.installUiCandidate().catch(error=>{uiRoot.classList.add('base-interface');console.warn('v0.19 interface unavailable; keeping the base interface.',error);});
    this.stationUI=new StationUI(uiRoot,{move:(id,a,b,split)=>{const station=this.station(id);if(!station)return;const moved=transfer(this.simulation.state.inventory,station,a,b,split,p=>this.simulation.fitsQueue(p));if(!moved){this.ui.notify('Transfer blocked: slot type, capacity or reserved crafting space');return;}this.consumeDisposable(station);},takeAll:id=>{const s=this.station(id);if(!s)return;const hadLoot=s.inventory.some(Boolean),moved=takeAll(this.simulation.state.inventory,s,p=>this.simulation.fitsQueue(p));if(hadLoot&&moved>0)this.consumeDisposable(s);},toggle:id=>{const s=this.station(id);if(s)s.active=!s.active;},spawn:id=>{ensureProgression(this.simulation.state).spawnId=id;this.ui.notify('Respawn point set');},openTechTree:id=>this.openTechTree(id),close:()=>{this.stationUI.close();this.openStation=null;this.setScreen('playing',false);}});
    this.techTreeUI=new TechTreeUI(uiRoot,{research:id=>{const result=this.simulation.researchTech(id);if(result.ok){this.ui.notify(`Research complete · ${result.node?.displayName} unlocked`);this.save(false,false);}return result;},close:()=>this.closeTechTree()});
    this.hammerMenu=new HammerMenu(uiRoot,{state:()=>this.simulation.state,structure:id=>this.simulation.state.structures.find(s=>s.id===id),upgrade:id=>this.applyHammerAction(id,'upgrade'),repair:id=>this.applyHammerAction(id,'repair'),rotate:id=>this.applyHammerAction(id,'rotate'),demolish:id=>this.applyHammerAction(id,'demolish'),toggleLock:id=>{const result=this.simulation.toggleDoorLock(id);if(result)this.syncStructures();return result;},notify:message=>this.ui.notify(message),close:()=>{if(this.screen==='station')this.setScreen('playing',false);}});
    this.terminal=new DevTerminal(uiRoot,(open,restore)=>this.onTerminalToggled(open,restore),()=>({testing:!!this.activeWorld&&!this.loading&&!!this.simulation?.testingMode&&this.testingSessionDirty,saveLocked:this.testingSessionDirty}),()=>this.settings.language);this.registerCommands();
    this.input.onLook=(x,y)=>{if(this.screen==='playing'&&this.player){this.player.look(x,y);this.held.look(x,y);}};this.input.onKey=(code,shift)=>this.onKey(code,shift);
    this.input.onClick=button=>{if(this.screen!=='playing'||this.ui.developerToolsInteractive)return;if(!this.input.locked){void this.input.lock();return;}this.gameplayMouseActions++;if(button===0){this.leftDown=true;this.use();}if(button===2){if(this.activeItem()==='hammer'&&this.openHammerMenu())return;this.building=false;this.candidate=null;this.structures.preview(null);}};
    this.input.onWheel=dir=>{if(this.screen!=='playing'||this.ui.developerToolsInteractive)return;if(this.building)this.cyclePiece(dir);else{this.simulation.selectSlot((this.simulation.state.activeSlot+dir+6)%6);this.syncHeld();}};
    this.input.onLockChange=locked=>{if(locked){this.terminalUnlockPending=false;return;}if(!locked){this.leftDown=false;if(this.terminalUnlockPending){this.terminalUnlockPending=false;return;}if(this.diagnosticsUnlockPending){this.diagnosticsUnlockPending=false;return;}if(shouldPauseAfterPointerUnlock(this.screenTransitionUnlock,locked,this.screen==='playing',this.loading,this.ui.developerToolsInteractive))this.setScreen('pause');}};
    window.addEventListener('mouseup',()=>{this.leftDown=false;this.releaseBow();});window.addEventListener('resize',()=>{this.resize();if(this.benchmarkRun)this.cancelBenchmark('Window resized during measurement');});window.addEventListener('blur',()=>this.interruptBenchmark('focus'));document.addEventListener('visibilitychange',()=>{if(document.hidden){this.performanceMonitor.breakSequence();this.interruptBenchmark('hidden');}if(document.hidden&&this.screen==='playing')this.setScreen('pause');});
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.gpuTimer?.handleContextLost();if(this.benchmarkRun)this.cancelBenchmark('WebGL context was interrupted');this.setScreen('pause');this.ui.notify('Graphics context interrupted. Restoring…');});canvas.addEventListener('webglcontextrestored',()=>{this.initGpuTimer();this.applySettings(this.settings,false);this.ui.notify('Graphics restored. Resume when ready.');});
    // Unload must respect the same sticky Testing Mode lock as manual saves.
    // During a world transition, the simulation may already belong to another slot.
    window.addEventListener('beforeunload',event=>{
      // Crouching holds Ctrl, so Ctrl+W while walking closes the tab. Ask before leaving live play that way.
      if(this.activeWorld&&this.screen==='playing'&&this.input.down('ControlLeft','ControlRight')){event.preventDefault();event.returnValue='';}
      if(!this.loading&&!this.testingSessionDirty&&this.activeWorld&&this.activeSaveSlot!==null)saveGame(this.simulation.state,this.activeSaveSlot);});
    this.ui.setSettings(this.settings);this.refreshSaveSlots();this.ui.setLoading(true);this.projection.setBaseFov(this.settings.fov);this.resize();
    endSpan(sUi);
  }
  private initGpuTimer():void{
    this.gpuTimer?.dispose();this.gpuTimer=null;
    const gl=this.renderer.getContext() as WebGL2RenderingContext|null;
    if(gl&&typeof gl.createQuery==='function')this.gpuTimer=new GpuTimerQuery(gl);
  }
  async init(){
    await measureAsync('app.init','init',async()=>{
      // The interface chunk restyles the loading screen; wait for it so the player sees one loading screen, not two.
      await measureAsync('init.interface','init',()=>this.interfaceReady);
      this.ui.setLoading(true);
      await this.loadingStage(3,'Bootstrapping renderer','Creating the WebGL pipeline and interface');
      await this.loadingStage(8,'Starting physics engine','Loading Rapier and preparing collision workers');
      // Opening the audio device blocks for 130-400 ms on macOS. Do it behind the loading screen; the
      // context stays suspended until the first gesture, when start() only has to resume it.
      measureSync('init.audioContext','init',()=>{void this.audio.start();});
      await measureAsync('init.physics','init',()=>initPhysics());
      await this.loadingStage(13,'Preparing preview island','Generating a ready-to-play world behind the main menu');
      await measureAsync('init.makeWorld','init',()=>this.makePreviewWorld());
      // Load and link the V4 hands behind the loading screen, not in the first second of play.
      await measureAsync('init.viewmodel','init',()=>this.ensureRuntimeV4Viewmodel());
      recordStartupSnapshot('after-makeWorld',{geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,programs:this.renderer.info.programs?.length??0});
      const qaWarmupSkip=import.meta.env.DEV&&new URLSearchParams(location.search).get('qa-benchmark')==='1';
      if(!qaWarmupSkip)await measureAsync('init.warmUpWorld','warmup',()=>this.warmUpWorld());else{this.frameMs=16.7;this.fps=60;this.last=performance.now();this.accumulator=0;}
      recordStartupSnapshot('after-warmUpWorld',{geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,programs:this.renderer.info.programs?.length??0});
      this.activeWorld=false;this.ui.setLoading(false);this.setScreen('menu');this.installDevAPI();this.loopStarted=true;this.configureFrameLoop();
    });
  }
  /** Build the island the player will most likely enter, so Continue or the first New Game does not load twice. */
  private async makePreviewWorld(){
    const parameters=new URLSearchParams(location.search),qa=import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1',plan=planMenuPreview({fixed:qa&&parameters.get('menu-island')!=='player',previousAttemptFailed:sessionStorage.getItem(PREVIEW_ATTEMPT_KEY)!==null,latestSlot:latestSaveSlot(),load:loadGame,randomSeed:()=>this.randomWorldSeed(),defaultSeed:WORLD.SEED});
    if(plan.kind==='save'){
      // A save that breaks world creation must not lock the player out of the menu: the next load falls back.
      sessionStorage.setItem(PREVIEW_ATTEMPT_KEY,String(plan.slot));
      try{await this.makeWorld(plan.state.seed,plan.state);}catch(error){console.error(error);location.reload();await new Promise<never>(()=>{});}
      this.previewSave={slot:plan.slot,fingerprint:plan.fingerprint};
    }else{await this.makeWorld(plan.seed);if(plan.kind==='new')this.previewNewGameSeed=plan.seed;}
    sessionStorage.removeItem(PREVIEW_ATTEMPT_KEY);
  }
  private configureFrameLoop(){this.frameLoop.configure(this.settings.vsync);}
  private async makeWorld(seed:number,saved?:GameState,developmentIsland=false){
    measureSync('world.disposePrevious','world',()=>{
    this.menuBackdropKey='';this.menuScene.worldChanged();
    this.homesteadAlarmKeys.clear();this.poweredHomesteadCores.clear();this.poweredHomesteadStations=[];this.homesteadAlarmCores.clear();this.scavengerRaidTargets.clear();this.lastHomesteadPowerRefresh=-1;
    this.bowDrawStarted=null;for(const arrow of this.arrows)arrow.mesh.removeFromParent();this.arrows=[];
    this.coastShowcase?.release(this.environment,this.worldSurvival);
    this.birds?.dispose();this.birds=null;disposeWorldSession({renderer:this.renderer,wildlife:this.wildlife,worldSurvival:this.worldSurvival,weather:this.weather,islandMap:this.islandMap,stationRenderer:this.stationRenderer,stationIds:this.stationIds,stationUI:this.stationUI,closeStationState:()=>{this.openStation=null;},interactions:this.interactions,gatheringFeedback:this.gatheringFeedback,knownStructures:this.knownStructures,rainBarrels:this.rainBarrels,groundMesh:this.groundMesh,structures:this.structures,worldItems:this.worldItems,physics:this.physics,environment:this.environment});
    });
    await this.loadingStage(17,'Shaping terrain heightfield','Generating beaches, valleys, slopes and the player spawn');
    this.environment=measureSync('world.envConstruct','world',()=>new Environment(this.scene,seed,saved ? saved.worldGeneration ?? 1 : 5,true,saved ? saved.worldRevision ?? 1 : developmentIsland ? 6 : LATEST_WORLD_REVISION,developmentIsland,terrainTileCellsFromSearch(location.search,import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')));
    await measureAsync('world.populateAsync','world',()=>this.environment.populateAsync((progress,status,detail)=>this.loadingStage(progress,status,detail)));
    await this.loadingStage(66,'Applying landscape materials','Preparing biome-aware PBR ground on the existing terrain');
    try{await measureAsync('world.landscapeGround','world',()=>this.environment.applyLandscapeGround(this.renderer.capabilities.getMaxAnisotropy(),this.fineGround(this.settings)));}catch(error){console.warn('[landscape] PBR terrain load failed, keeping the original terrain material',error);}try{await measureAsync('world.landscapeHorizon','world',()=>this.environment.applyLandscapeHorizon());}catch(error){console.warn('[landscape] horizon load failed, keeping the original distant horizon',error);}
    await this.loadingStage(67,'Setting stone and fallen trees','Placing crags, ledges, sea stacks and boulders with their colliders');await loadLandforms(this.environment,this.surfaceLibrary());
    measureSync('world.simulation','world',()=>{const landing=!saved&&!developmentIsland?chooseLanding(seed,{spawn:this.environment.spawn,halfSize:this.environment.terrain.halfSize,heightAt:(x,z)=>this.environment.heightAt(x,z),slopeAt:(x,z)=>this.environment.terrain.slopeAt(x,z),biomeAt:(x,z)=>this.environment.biomeAt(x,z),nodes:this.environment.nodes,colliders:this.environment.colliders,landmarks:this.environment.layout?.pois??[]}):undefined;this.simulation=new GameSimulation(seed,landing??this.environment.spawn,saved);if(!saved)this.simulation.state.worldRevision=this.environment.worldRevision;if(landing)ensureProgression(this.simulation.state).landing=landing;this.simulation.testingMode=this.testingSessionDirty;this.simulation.onNotify=msg=>this.ui.notify(msg);});
    this.birds=developmentIsland||this.environment.worldRevision<6?null:new AmbientBirds(this.scene,seed,this.environment.terrain.halfSize,(x,z)=>this.environment.heightAt(x,z),(x,z)=>this.environment.biomeAt(x,z));
    await this.loadingStage(68,'Restoring resource state','Applying depleted nodes and saved world mutations');this.environment.syncNodes(this.simulation.state.nodeChanges);
    await this.loadingStage(72,'Preparing environment assets','Preparing original trees, rocks, landmarks and physical world bounds');
    await this.loadingStage(80,'Placing landmarks','Populating survival points of interest and weather systems');measureSync('world.worldSurvival','world',()=>{this.worldSurvival=new WorldSurvival(this.environment,this.scene,seed);this.worldSurvival.populate(this.simulation.state);});const testBiomes=[['forest','Forest'],['marsh','Marsh'],['alpine','Alpine'],['coast','Coast']].flatMap(([id,name])=>this.environment.nodes.some(node=>node.kind==='tree'&&this.environment.biomeAt(node.position.x,node.position.z).toLowerCase().includes(id))?[{id:`biome:${id}`,name:`${name} sample`}]:[]),testAssets=[...(this.environment.nodes.some(node=>node.kind==='tree')?[{id:'asset:tree',name:'World asset · tree'}]:[]),...(this.environment.outcropInstances.length?[{id:'asset:rock',name:'World asset · rock outcrop'}]:[]),...(this.worldSurvival.pois.some(poi=>poi.kind===5)?[{id:'asset:shipwreck',name:'World asset · shipwreck'}]:[])];this.ui.setTestingOptions([...this.worldSurvival.pois,...testBiomes,...testAssets]);if(this.environment.terrain.generation===5&&this.environment.worldRevision>=6){const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const loadAsset=async(name:string)=>loader.loadAsync(new URL(`assets/world/${name}.glb`,document.baseURI).toString());try{const[hull,fragment,driftwood,crate,secondaryHull,drum]=await measureAsync('world.glbWreck','world',()=>Promise.all([loadAsset('shipwreck_hull_a'),loadAsset('wreck_section_a'),loadAsset('driftwood_a'),loadAsset('salvage_crate_a'),loadAsset('shipwreck_hull_b'),loadAsset('coastal_drum_a')]));this.worldSurvival.useGeneratedWreckHull(hull.scene);this.environment.useGeneratedShoreDriftwood(driftwood.scene);this.worldSurvival.useGeneratedWreckDetails(fragment.scene,driftwood.scene,crate.scene,secondaryHull.scene,drum.scene);}catch(error){console.warn('Original Blender Breakwater asset could not be loaded; keeping the built-in landmark visuals.',error);}try{const v4Ids=['oak','beech','birch','spruce','fir','pine','palm'],v4=await measureAsync('world.glbV4Trees','world',()=>Promise.all(v4Ids.map(async id=>[id,(await loader.loadAsync(new URL(`assets/world-art/models-v4/${id}.glb`,document.baseURI).toString())).scene] as const))),adapters=createV4TreeAdapters(Object.fromEntries(v4)),atlasImage=await new THREE.TextureLoader().loadAsync(new URL('assets/world-art/textures-v4/foliage-atlas/albedo-alpha-1024.webp',document.baseURI).toString());atlasImage.colorSpace=THREE.SRGBColorSpace;atlasImage.flipY=false;atlasImage.anisotropy=4;const foliageAtlas=measureSync('world.foliageAtlasMips','world',()=>createAtlasCoverageTexture(atlasImage,4,.42));try{const integrated=this.environment.useGeneratedTreeModels(adapters,{collision:'v4',foliageAtlas});if(integrated===0)throw new Error('V4 tree adapter did not replace any existing tree instances');console.info(`V4 biome-mapped tree visuals ready · ${integrated} existing tree instances · existing IDs kept, collisions follow the V4 trunks`);}finally{for(const root of Object.values(adapters))root.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of(Array.isArray(object.material)?object.material:[object.material]))material.dispose();});for(const[,root]of v4)disposeObject3DResources(root,this.environment.activeTextureUuids());}}catch(error){console.warn('V4 Blender tree visuals unavailable; keeping the existing instanced tree visuals.',error);try{const ids=['broadleaf_a','broadleaf_b','broadleaf_c','conifer_a','conifer_b','conifer_c','alpine_conifer','marsh_tree','coastal_tree','palm_tree_a'],assets=await measureAsync('world.glbTreesFallback','world',()=>Promise.all(ids.map(async id=>[id,(await loadAsset(id)).scene] as const))),integrated=this.environment.useGeneratedTreeModels(Object.fromEntries(assets));console.info(`Original instanced tree models fallback ready · ${integrated} trees`);}catch(fallbackError){console.warn('Original Blender tree models could not be loaded; keeping built-in tree visuals.',fallbackError);}}if(this.environment.developmentIsland)try{const ids=['large_boulder_a','large_boulder_b','large_boulder_c','coastal_rock','alpine_rock','cliff_slab_a','cliff_slab_b','small_rock_a','small_rock_b','small_rock_c','medium_rock_a','medium_rock_b','medium_rock_c','broken_stone'],assets=await measureAsync('world.glbRocksDev','world',()=>Promise.all(ids.map(async id=>[id,(await loadAsset(id)).scene] as const))),integrated=this.environment.useGeneratedRockModels(Object.fromEntries(assets));console.info(`Development Island candidate rock geometry loaded · ${integrated} test placements · ${ids.length} variants`);}catch(error){console.warn('Development Island candidate rock models could not be loaded; keeping original geometry active.',error);}else try{const ids=["large_boulder_a","large_boulder_b","large_boulder_c","coastal_rock","alpine_rock","cliff_slab_a","cliff_slab_b","small_rock_a","small_rock_b","small_rock_c","medium_rock_a","medium_rock_b","medium_rock_c","broken_stone"],assets=await measureAsync('world.glbRocksLegacy','world',()=>Promise.all(ids.map(async id=>[id,(await loader.loadAsync(new URL(`assets/world/legacy-v0.16/${id}.glb`,document.baseURI).toString())).scene] as const))),integrated=this.environment.useLegacyGeneratedRockModels(Object.fromEntries(assets));console.info(`Legacy v0.16 authored rock library ready · ${integrated} placements · ${ids.length} exact variants`);}catch(error){console.warn('Legacy v0.16 authored rock library could not be loaded; keeping built-in fallback geometry.',error);}try{const families=['boulders','mountain','coastal','ore_stone','ore_metal','ore_sulfur','ore_hqmetal'] as const,loaded=await measureAsync('world.glbV4Natural','world',()=>Promise.all(families.map(async family=>[family,(await loader.loadAsync(new URL(`assets/world-art/${family.startsWith('ore_')?'models-v5':'models-v4'}/${family}.glb`,document.baseURI).toString())).scene] as const))),source=Object.fromEntries(loaded),models:Record<string,THREE.Object3D>={large_boulder_a:createV4LodAdapter(source.boulders!,'boulder_a','large_boulder_a'),large_boulder_b:createV4LodAdapter(source.boulders!,'boulder_b','large_boulder_b'),large_boulder_c:createV4LodAdapter(source.boulders!,'boulder_c','large_boulder_c'),coastal_rock:createV4LodAdapter(source.boulders!,'boulder_d','coastal_rock'),alpine_rock:createV4LodAdapter(source.boulders!,'boulder_e','alpine_rock'),cliff_slab_a:createV4LodAdapter(source.mountain!,'crag_a','cliff_slab_a'),cliff_slab_b:createV4LodAdapter(source.mountain!,'crag_b','cliff_slab_b')};const resourceModelIds={stone:['v4_ore_stone_a','v4_ore_stone_b','v4_ore_stone_c'],metal:['v4_ore_metal_a','v4_ore_metal_b','v4_ore_metal_c'],sulfur:['v4_ore_sulfur_a','v4_ore_sulfur_b','v4_ore_sulfur_c'],hqmetal:['v4_ore_hqmetal_a','v4_ore_hqmetal_b','v4_ore_hqmetal_c']} as const;for(const kind of ['stone','metal','sulfur','hqmetal'] as const){const family=source[`ore_${kind}`]!;for(const variant of ['a','b','c'] as const){const id=`v4_ore_${kind}_${variant}`,nodeId=`node_${kind}_${variant}`;models[id]=createV4LodAdapter(family,nodeId,id);}}const integrated=this.environment.useGeneratedRockModels(models,{resourceModelIds,orePair:await this.surfaceLibrary().pair('stone')});console.info(`V4 natural forms ready · ${integrated} existing outcrop, cliff and ore visuals · world placements and collision arrays retained`);for(const root of Object.values(models))root.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of(Array.isArray(object.material)?object.material:[object.material]))material.dispose();});for(const[,root]of loaded)disposeObject3DResources(root,this.environment.activeTextureUuids());}catch(error){console.warn('V4 natural-form candidates unavailable; retaining authored fallback rock and ore visuals.',error);}this.environment.setDevelopmentGeometryMode('original');if(this.environment.developmentIsland){const candidates=[['fern_02','assets/development-island/vegetation/fern-02/fern_02_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentFernModel(asset)],['shrub_01','assets/development-island/vegetation/shrub-01/shrub-01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentShrub01Model(asset)],['shrub_02','assets/development-island/vegetation/shrub-02/shrub_02_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentShrubModel(asset)],['celandine_01','assets/development-island/vegetation/celandine-01/celandine_01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentCelandineModel(asset)],['searsia_lucida','assets/development-island/vegetation/searsia-lucida/searsia_lucida_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentSearsiaModel(asset)],['grass_medium_01','assets/development-island/vegetation/grass-medium-01/grass_medium_01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentGrassMediumModel(asset)],['tree_small_02','assets/development-island/vegetation/tree-small-02/tree_small_02_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentTreeSmallModel(asset)],['island_tree_01','assets/development-island/vegetation/island-tree-01/island_tree_01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentIslandTreeModel(asset)],['fir_tree_01','assets/development-island/vegetation/fir-tree-01/fir_tree_01_lods.gltf',(asset:THREE.Object3D)=>this.environment.useDevelopmentFirTreeModel(asset)]] as const;await Promise.all(candidates.map(async([id,path,install])=>{try{const asset=await loader.loadAsync(new URL(path,document.baseURI).toString());try{await install(asset.scene);if(id==='celandine_01'||id==='shrub_01'||id==='shrub_02'||id==='searsia_lucida'||id==='grass_medium_01')this.environment.useDevelopmentDiversityFlora(id,asset.scene);}finally{disposeObject3DResources(asset.scene,this.environment.activeTextureUuids());}}catch(error){console.warn(`Development Island ${id} candidate unavailable; keeping procedural vegetation.`,error);}}));const diversityLandmarks=['coastal_boulder_a','driftwood_a','alpine_rock','cliff_slab_a'] as const;await Promise.all(diversityLandmarks.map(async id=>{try{const loaded=(await loadAsset(id)).scene;try{this.environment.useDevelopmentDiversityLandmark(id,loaded);}finally{disposeObject3DResources(loaded,this.environment.activeTextureUuids());}}catch(error){console.warn(`Development Island diversity landmark ${id} unavailable.`,error);}}));const props=[['barrel_03','barrel-03'],['wooden_crate_01','wooden-crate-01'],['old_military_crate','old-military-crate'],['plastic_crate_01','plastic-crate-01'],['metal_jerrycan','metal-jerrycan'],['sand_rocks_small_01','sand-rocks-small-01']] as const;await Promise.all(props.map(async([id,slug])=>{try{const file=id==='sand_rocks_small_01'?'sand_rocks_small_01_lods.gltf':`${id}_1k.gltf`,asset=await loader.loadAsync(new URL(`assets/development-island/props/${slug}/${file}`,document.baseURI).toString()),model=id==='sand_rocks_small_01'?createSandRockPreviewLod(asset.scene):asset.scene;this.environment.useDevelopmentStaticPropModel(id,model);}catch(error){console.warn(`Development Island static prop ${id} candidate unavailable.`,error);}}));await this.loadDevelopmentLeafAtlases();await this.loadDevelopmentTreeSmallImpostor();}}measureSync('world.seatRocks','world',()=>{const seated=this.environment.seatRocks();this.environment.restoreOreStages();setSpanMeta('world.seatRocks',seated);});this.environment.enableDistanceDetail();await this.loadingStage(82,'Building collision world','Creating proxies from the final rendered trees, rocks and landmarks');measureSync('world.physicsConstruct','world',()=>{this.physics=new PhysicsWorld(this.environment.terrainGeometry,this.environment.colliders,this.simulation.state.player.position);this.environment.onOreCollider=(id,bounds)=>this.physics.resizeNodeCollider(id,bounds);for(const node of this.environment.nodes)if((this.simulation.state.nodeChanges[node.id]??node.remaining)<=0)this.physics.removeNodeCollider(node.id);this.player=new PlayerController(this.physics,this.camera,this.input,this.settings,this.simulation.state);this.player.onStep=speed=>this.audio.footstep(this.footstepSurface(),speed);this.player.onLand=speed=>{this.audio.land(speed,this.footstepSurface());const damage=fallDamageForSpeed(speed);this.player.lastFallDamage=speed;this.player.lastFallDamage=damage;if(damage>0&&!this.flyMode){this.damagePlayer(damage,'fall');this.audio.play('error');if(this.simulation.state.player.stats.health>0)this.ui.notify(`Hard landing · ${damage} health lost`);}};this.physics.setStructure('landmarks',this.worldSurvival.collisionBoxes());});measureSync('world.weatherAndWildlife','world',()=>{this.weather=new Weather(this.scene);this.wildlife=new WildlifeSystem(this.scene,{seed,generation:this.simulation.state.worldGeneration??1,spawn:this.landingPoint(),halfSize:this.environment.terrain.halfSize,heightAt:(x,z)=>this.environment.heightAt(x,z),biomeAt:(x,z)=>this.environment.biomeAt(x,z),temperatureAt:(x,z)=>this.environment.terrain.climateAt(x,z).temperature,moistureAt:(x,z)=>this.environment.terrain.climateAt(x,z).moisture,slopeAt:(x,z)=>this.environment.terrain.slopeAt(x,z),scavengerSites:this.worldSurvival.pois.filter(p=>p.kind===1||p.kind===2||p.kind===4||p.kind===5).map(p=>p.position),fauna:this.environment.developmentIsland?undefined:this.environment.worldRevision>=7?'varied-with-bears':'varied',nodeChanges:this.simulation.state.nodeChanges});});
    await this.loadAuthoredUnderstory();await loadGroundCover(this.environment,this.surfaceLibrary());
    await this.loadAuthoredWildlife();
    const stationModels=await this.loadV4StationModels();await this.applyLandmarkSurfaces();const collector=await this.loadCampProps();
    await this.loadingStage(84,'Preparing map and stations','Building navigation, station renderers and interaction data');measureSync('world.mapAndStations','world',()=>{this.islandMap=new IslandMap(this.uiContainer,this.worldSurvival,this.environment,p=>{const progress=ensureProgression(this.simulation.state);if(p)progress.waypoint=p;else delete progress.waypoint;},()=>{this.islandMap.close();this.setScreen('playing',false);});if(this.uiCandidate)this.uiCandidate.attachMap(this.islandMap);
    this.stationRenderer=new StationRenderer(this.scene,stationModels);this.syncStations();});
    const constructionModels=await this.loadV4ConstructionModels();
    measureSync('world.structuresAndApply','world',()=>{
    this.structures=new StructureRenderer(this.scene,(x,z)=>this.environment.heightAt(x,z),constructionModels);this.worldItems=new WorldItems(this.scene,()=>this.loadItemModels());
    this.groundMesh=createTerrainRaycastMesh(this.environment.terrain.geometry);
    this.registerNodes();this.registerWildlife();this.createWaterSources(collector);this.syncStructures();this.syncWorldItems();this.syncHeld(true);this.applySettings(this.settings);this.player.tick(1/60,this.simulation.state,false);this.lastSafeGrounded={...this.simulation.state.player.position};this.accumulator=0;this.autoSave=0;this.building=false;this.candidate=null;attachShadowDepthGuards(this.scene);
    });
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
    try{model=(await measureAsync('world.glbV4Understory','world',()=>loader.loadAsync(new URL('assets/world-art/models-v4/understory.glb',document.baseURI).toString()))).scene;const instances=measureSync('world.v4Understory','world',()=>this.environment.useAuthoredUnderstory(model!));console.info(`V4 ground cover ready · ${instances} existing plants · placements and resource nodes unchanged`);}
    catch(error){console.warn('V4 ground cover unavailable; keeping the procedural plants.',error);}finally{if(model)disposeObject3DResources(model);}
  }
  private async applyLandmarkSurfaces():Promise<void>{
    if(this.environment.developmentIsland||this.environment.terrain.generation!==5||this.environment.worldRevision<6||!this.v4Surfaces)return;
    if(this.environment.sites.length){
      let models:LandmarkModels;try{models=await measureAsync('world.landmarkModels','world',()=>LandmarkModels.load(this.environment.sites,this.v4Surfaces!,this.environment.wetness,this.settings.modelQuality));}catch(error){console.warn('Landmark models unavailable; drawing their plain shapes.',error);models=LandmarkModels.plain(this.environment.sites);}
      this.worldSurvival.useLandmarkModels(models);return;
    }
    try{const library=this.v4Surfaces,[wood,metal,rust,paint]=await Promise.all((['wood','steel','rust','paint'] as const).map(slot=>library.pair(slot)));const meshes=this.worldSurvival.useAuthoredSurfaces({wood:wood!,metal:metal!,rust:rust!,paint:paint!});console.info(`V4 landmark surfaces ready · ${meshes} batches · layout and colliders unchanged`);}
    catch(error){console.warn('V4 landmark surfaces unavailable; keeping the procedural materials.',error);}
  }
  private async loadItemModels():Promise<THREE.Object3D>{
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const [model,kits]=(await Promise.all(['models-v4/items.glb','models-v5/kits.glb'].map(file=>loader.loadAsync(new URL(`assets/world-art/${file}`,document.baseURI).toString())))).map(gltf=>gltf.scene);model!.add(kits!);
    try{await this.applyV4Surfaces([model!],'prop');return model!;}catch(error){disposeObject3DResources(model!);throw error;}
  }
  /** Swap only wildlife visuals to the authored V4 GLBs. Actor state, IDs and hit/collision volumes remain simulation-owned. */
  private async loadAuthoredWildlife():Promise<void>{
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
    const older=['islandWolf','coastalBoar','islandDeer','islandScavenger'],species=[...new Set(this.wildlife.actors.map(actor=>actor.species))];
    const loaded:Awaited<ReturnType<typeof loader.loadAsync>>[]=[];
    try{
      const entries=await measureAsync('world.glbV4Wildlife','world',()=>Promise.all(species.map(async id=>{
        const gltf=await loader.loadAsync(new URL(`assets/world-art/models-${older.includes(id)?'v4':'v5'}/${id}.glb`,document.baseURI).toString());loaded.push(gltf);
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
  private async loadV4ConstructionModels():Promise<Partial<Record<'wood'|'stone'|'metal',THREE.Object3D>>>{
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const grades=['wood','stone','metal'] as const,loaded:THREE.Object3D[]=[];
    try{
      const entries=await measureAsync('world.glbV4Buildings','world',()=>Promise.all(grades.map(async grade=>{const gltf=await loader.loadAsync(new URL(`assets/world-art/models-v4/building_${grade}.glb`,document.baseURI).toString());loaded.push(gltf.scene);return[grade,gltf.scene] as const;})));
      await measureAsync('world.v4BuildingSurfaces','world',()=>this.applyV4Surfaces(loaded,'prop'));
      console.info('V4 structural model families ready · wood, stone and metal · analytic placement and collision rules retained');
      return Object.fromEntries(entries) as unknown as Partial<Record<'wood'|'stone'|'metal',THREE.Object3D>>;
    }catch(error){for(const root of loaded)disposeObject3DResources(root);console.warn('V4 building models unavailable; retaining the procedural structure renderer.',error);return{};}
  }
  private async loadV4StationModels():Promise<THREE.Object3D|undefined>{
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
    try{const model=await measureAsync('world.glbV4Stations','world',()=>loader.loadAsync(new URL('assets/world-art/models-v4/stations.glb',document.baseURI).toString()));await measureAsync('world.v4StationSurfaces','world',()=>this.applyV4Surfaces([model.scene],'prop'));console.info('V4 station model family ready · existing station IDs, inventories, interactions and cached collision bounds retained');return model.scene;}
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
    if(this.loading)return;if(this.worldStartFailed){this.ui.notify('Reload the page before creating another island');return;}this.loading=true;this.terminal.close(false);const tested=this.testingSessionDirty;if(!testing)this.leaveTestingSession();const normalized=Number.isFinite(seed)?Math.trunc(seed):WORLD.SEED,prepared=!tested&&!developmentIsland&&!this.activeWorld&&this.environment?.seed===normalized&&(saved?this.previewSave!==null&&this.previewSave.slot===slot&&this.previewSave.fingerprint===JSON.stringify(saved):this.previewSave===null);await this.leaveDevelopmentPreviews();this.lastYieldMs=0;this.testingSessionDirty=this.testingSessionDirty||testing;this.developmentIslandActive=developmentIsland;this.ui.setDevelopmentIslandActive(developmentIsland);this.ui.setDevelopmentWorldPreviewActive(testing&&!developmentIsland);this.flyMode=false;this.godMode=false;this.endlessStamina=false;this.debug.grounding=false;this.debug.shadowCasters=false;this.debug.lod=false;this.timeMultiplier=1;this.ui.setTestingMode(testing);this.ui.setDevModes(false,false,false,false,false,false);if(!prepared)this.ui.setLoading(true);void this.audio.start();if(!testing&&!this.ui.developerToolsInteractive)void this.input.lock();
    try {await measureAsync('app.start','start',async()=>{await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));setSpanMeta('app.start',{prepared,seed:normalized,saved:!!saved,developmentIsland});if(prepared)await this.loadingStage(82,'Using prepared island','The menu preview already contains this seed, so the world can be reused');else{await measureAsync('start.makeWorld','start',()=>this.makeWorld(normalized,saved,developmentIsland));await measureAsync('start.warmUpWorld','warmup',()=>this.warmUpWorld());}measureSync('start.finalize','start',()=>{this.environment?.atmosphere.setTemporaryWorldPreviewAllowed(testing&&!developmentIsland&&slot===null);if(this.developmentIslandActive&&this.environment.developmentIsland&&this.simulation.state.structures.length===0){this.seedDevelopmentConstruction();this.syncStructures();}this.simulation.testingMode=testing;this.activeWorld=true;this.activeSaveSlot=slot;this.ui.setTestingMode(testing);this.refreshSaveSlots();if(this.simulation.state.player.stats.health<=0)this.handleDeathLifecycle('legacy-save');else{this.setScreen('playing',false);this.ui.notify(testing?'Test world · all changes are temporary':saved?`Welcome back · save slot ${slot}.`:`Washed ashore · save slot ${slot}.`);}if(!saved&&!testing&&slot!==null){if(!saveGame(this.simulation.state,slot))this.ui.notify(this.settings.language==='cs'?'Nový svět se zatím nepodařilo uložit · předchozí save zůstává zachován':'New world could not be saved yet · the previous save remains intact');this.refreshSaveSlots();}});this.previewSave=null;this.previewNewGameSeed=null;recordStartupSnapshot('after-start',{geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,programs:this.renderer.info.programs?.length??0});});await this.ensureRuntimeV4Viewmodel();}
    catch(error){console.error(error);this.activeWorld=false;this.activeSaveSlot=null;this.worldStartFailed=true;this.ui.notify('The island could not be created. Reload to try again.');this.setScreen('menu');}
    finally{this.loading=false;this.ui.setLoading(false);}
  }
  private async loadingStage(progress:number,status:string,detail?:string){const now=performance.now();this.startupStages.push({progress,status,elapsedMs:Math.round(now-this.startupOriginMs),deltaMs:Math.round(now-this.lastStageMs)});this.lastStageMs=now;this.ui.setLoadingProgress(progress,status,detail);if(this.lastYieldMs===0||now-this.lastYieldMs>=14||progress>=97){const rafStart=performance.now();await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));const after=performance.now();this.lastYieldMs=after;recordLoadingStageYield(after-rafStart);}}
  private async warmUpWorld(){
    await this.loadingStage(91,'Compiling GPU shaders','Preparing terrain, foliage, lighting and first-person materials before gameplay');
    const precompileStart=performance.now();this.precompileTimedOut=false;
    const timeOfDay=this.simulation?.state?.timeOfDay??9.4;
    this.environment.update(0,timeOfDay,this.camera.position,this.camera.fov,this.camera);
    this.postFX.update(timeOfDay,0,0);
    measureSync('warmup.precompile','warmup',()=>{
      const programsBefore=this.renderer.info.programs?.length??0;
      const timeoutMs=this.environment.worldRevision>=6?2000:8000;
      try{
        // Program keys include the output target and the number of visible lights. Compile for the
        // composer's target when it is active, once with and once without the torch, so neither the
        // first menu/gameplay frame nor equipping the torch has to link shaders.
        const torchVisible=this.torchLight.visible,previousTarget=this.renderer.getRenderTarget(),offscreen=this.postFX.diagnostics().renderPath==='composer'?new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType}):null;
        try{
          if(offscreen)this.renderer.setRenderTarget(offscreen);
          for(const lit of [true,false]){this.torchLight.visible=lit;this.renderer.compile(this.scene,this.camera);}
        }finally{this.renderer.setRenderTarget(previousTarget);offscreen?.dispose();this.torchLight.visible=torchVisible;}
      }catch{ /* Warm-up renders below still initialize the pipeline. */ }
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
    const torchVisible=this.torchLight.visible;this.torchLight.visible=false;
    await measureAsync('warmup.viewsLoop','warmup',async()=>{
      let renderCpuMs=0,rafWaitMs=0;
      for(let i=0;i<8;i++){const turn=new THREE.Quaternion().setFromAxisAngle(up,i*Math.PI/4);this.camera.quaternion.copy(original).premultiply(turn);const r0=performance.now();this.postFX.render();renderCpuMs+=performance.now()-r0;this.ui.setLoadingProgress(94+(i+1)*.32,'Uploading visible geometry',`Warm-up view ${i+1} / 8`);if(i%2===1){const w0=performance.now();await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));rafWaitMs+=performance.now()-w0;}}
      // First use of a linked program still costs a status query; spend it on the torch variants here too.
      {const r0=performance.now();this.torchLight.visible=true;this.postFX.render();this.torchLight.visible=false;renderCpuMs+=performance.now()-r0;}
      if(!this.loopStarted){
        this.updateMenuCamera();
        this.environment.update(0,9.4,this.camera.position,this.camera.fov,this.camera);
        const r0=performance.now();this.postFX.render();renderCpuMs+=performance.now()-r0;
        this.camera.position.copy(originalPosition);this.camera.quaternion.copy(original);
        this.environment.update(0,timeOfDay,this.camera.position,this.camera.fov,this.camera);
      }
      setSpanMeta('warmup.viewsLoop',{views:8,renderCpuMs:Number(renderCpuMs.toFixed(2)),rafWaitMs:Number(rafWaitMs.toFixed(2)),programsAfter:this.renderer.info.programs?.length??0});
    });
    this.camera.position.copy(originalPosition);this.camera.quaternion.copy(original);
    await this.loadingStage(97,'Stabilizing frame pacing','Waiting for startup shader compilation and asset uploads to leave the live frame budget');
    await measureAsync('warmup.stabilizeLoop','warmup',async()=>{
      let stable=0,previous=performance.now(),iterations=0,renderCpuMs=0,rafWaitMs=0;for(let i=0;i<8&&stable<2;i++){iterations++;const w0=performance.now();await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));const now=performance.now();rafWaitMs+=now-w0;const frame=now-previous;previous=now;stable=frame<34?stable+1:0;const r0=performance.now();this.postFX.render();renderCpuMs+=performance.now()-r0;this.ui.setLoadingProgress(97+Math.min(2.4,(i+1)*.3),'Stabilizing frame pacing',`Stable frames ${stable} / 2 · last ${frame.toFixed(1)} ms`);}
      setSpanMeta('warmup.stabilizeLoop',{iterations,stable,renderCpuMs:Number(renderCpuMs.toFixed(2)),rafWaitMs:Number(rafWaitMs.toFixed(2))});
    });
    this.torchLight.visible=torchVisible;
    this.ui.setLoadingProgress(100,'Ready','Renderer warm-up complete · entering the island with clean FPS timing');
    this.frameMs=16.7;this.fps=60;this.last=performance.now();this.accumulator=0;
  }
  private uiCandidate:UiV19|null=null;private interfaceReady:Promise<void>=Promise.resolve();
  /** Save the menu island was built from, and the unused random seed it was built with. */
  private previewSave:{slot:number;fingerprint:string}|null=null;private previewNewGameSeed:number|null=null;
  /** v0.19 interface dresses the existing screens; actions and save ownership remain in UI.ts. */
  private async installUiCandidate():Promise<void>{
    const {UiV19}=await import('../ui/v19/UiV19');
    this.uiCandidate=new UiV19(this.ui.candidateHost(),{canvas:this.canvas,heading:()=>this.player?-THREE.MathUtils.radToDeg(this.player.yaw):null,active:()=>this.activeWorld&&!this.loading&&!this.benchmarkRun,toolsOpen:()=>this.ui.developerToolsInteractive||this.terminal.isOpen,
      openMap:()=>{if(!this.activeWorld)return;this.islandMap.show();this.setScreen('station');},openInventory:()=>{if(!this.activeWorld)return;this.islandMap?.close();this.setScreen('inventory');}});
    this.ui.candidate=this.uiCandidate;if(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')(window as unknown as {__TIDELAND_UI?:UiV19}).__TIDELAND_UI=this.uiCandidate;if(this.islandMap)this.uiCandidate.attachMap(this.islandMap);
  }
  /** The console pauses play while it is open. Closing it returns to play with the mouse, unless the player has moved on to another screen. */
  private onTerminalToggled(open:boolean,restore:boolean){
    if(open){
      this.terminalReturn=this.screen;this.terminalUnlockPending=this.input.locked||document.pointerLockElement===this.canvas;
      if(this.screen==='playing'){this.terminalScreenChange=true;try{this.setScreen('pause');}finally{this.terminalScreenChange=false;}}
      return;
    }
    if(!restore)return;
    if(this.terminalReturn==='playing'&&this.screen==='pause')this.setScreen('playing');else this.canvas.focus({preventScroll:true});
  }
  private setScreen(screen:Screen,requestPointerLock=true){if(screen==='playing'&&!this.activeWorld)return;if(!this.terminalScreenChange&&this.terminal?.isOpen)this.terminal.close(false);const previous=this.screen;if(screen!=='playing')this.screenTransitionUnlock.expect(this.input.locked||document.pointerLockElement===this.canvas);else if(previous!=='playing'&&requestPointerLock)this.screenTransitionUnlock.expectNext();this.screen=screen;this.ui.setScreen(screen);this.input.keys.clear();this.leftDown=false;if(screen==='playing'||screen==='pause')this.canvas.focus({preventScroll:true});if(screen==='playing'){void this.audio.start();if(this.environment&&this.simulation){this.uiTimer=0;this.updateHudSnapshot(this.simulation.state.timeOfDay);}if(requestPointerLock&&!this.ui.developerToolsInteractive)void this.input.lock();}else{this.input.release();this.structures?.preview(null);}this.refreshSaveSlots();}
  private onKey(code:string,shift=false){
    if(code==='Escape'&&this.benchmarkRun){this.cancelBenchmark('Cancelled by user');return;}
    const keys=this.settings.keybinds;
    if(this.screen==='dead')return;
    if((code===keys.map||code==='Escape')&&this.islandMap?.isOpen){this.islandMap.close();this.setScreen('playing',code!=='Escape');return;}
    if(code===keys.map&&this.screen==='playing'){this.islandMap.show();this.setScreen('station');return;}
    if(code==='F1'||code==='F10'||code==='Backquote'){if(!this.loading)this.terminal.toggle();return;}
    if(this.terminal.isOpen){if(code==='Escape')this.terminal.close();return;}
    if(code==='Escape'&&this.techTreeUI?.isOpen){this.closeTechTree();return;}
    if(code==='Escape'&&this.stationUI.isOpen){this.stationUI.close();this.openStation=null;this.setScreen('playing',false);return;}
    if(code===keys.maintenance&&this.screen==='playing'){if(this.activeItem()==='hammer')this.openHammerMenu();else this.ui.notify('Equip a builder\'s hammer, aim at a structure and use RMB');return;}
    if(code==='Escape'&&this.screen==='settings'){this.ui.backFromSettings();return;}
    if(code==='F3'){if(shift)this.toggleDiagnostics();else this.ui.toggleCompactDiagnostics();return;}
    if(code==='F4'){const opening=this.ui.toggleLookDev();if(opening&&this.input.locked){this.diagnosticsUnlockPending=true;this.input.release();}return;}
    if(code==='Escape'){if(this.screen==='playing'||this.screen==='inventory')this.setScreen('pause');else if(this.screen==='pause')this.setScreen('playing',false);else if(this.screen==='settings')this.setScreen(this.activeWorld?'pause':'menu');return;}
    if(code===keys.inventory){if(this.screen==='playing')this.setScreen('inventory');else if(this.screen==='inventory')this.setScreen('playing');return;}
    if(this.screen!=='playing')return;
    if(code==='KeyR'&&isFirearm(this.activeItem())&&!this.building&&!this.stationPlacement){this.beginReload();return;}
    if(/^Digit[1-6]$/.test(code)){this.simulation.selectSlot(Number(code.slice(-1))-1);this.building=false;this.syncHeld();}
    if(code===keys.jump)this.player.jump();
    if(code===keys.autoRun){const enabled=this.player.toggleAutoRun();this.ui.notify(this.settings.language==='cs'?(enabled?'Automatický běh zapnut':'Automatický běh vypnut'):(enabled?'Auto-run enabled':'Auto-run disabled'));}
    if(code===keys.inspect)this.held.inspect();
    if(code===keys.interact)this.interactions.trigger();
    if(code===keys.build)this.toggleBuild();
    if(code===keys.rotate&&(this.building||this.stationPlacement))this.buildRotation+=Math.PI/2;
    if(code===keys.cycleBuild&&this.building)this.cyclePiece(1);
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
  private cyclePiece(direction:number){const pieces:PieceType[]=['foundation','wall','doorway','door','floor','roof'];this.buildPiece=pieces[(pieces.indexOf(this.buildPiece)+direction+pieces.length)%pieces.length];}
  private syncHeld(immediate=false){if(!this.simulation)return;const item=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId??null;this.held.set(item,immediate);if(item==='plan')this.building=true;else this.building=false;}
  private activeItem(){return this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId??null;}
  private updateTorchLight(playing:boolean){
    if(!this.simulation){this.torchLight.intensity=0;return;}
    const active=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId;
    const lit=playing&&active==='torch';this.torchLight.visible=lit;
    if(!lit){this.torchLight.intensity=0;return;}
    this.camera.getWorldDirection(this.direction);
    this.torchLight.position.copy(this.camera.position).addScaledVector(this.direction,.42);this.torchLight.position.y-=.65;
    // The physical light is intentionally broader than the flame mesh: a
    // small warm pool keeps night navigation readable without flattening the
    // moonlit silhouettes at the edge of the player's reach.
    this.torchLight.intensity=13+Math.sin(this.elapsed*3.7)*.65+Math.sin(this.elapsed*7.1)*.35;this.torchLight.distance=14+Math.sin(this.elapsed*2.3)*.35;
  }
  private registerNodes(){
    for(const node of this.environment.nodes){const object=this.environment.nodeObjects.get(node.id);if(!object)continue;const pickup=['fiber','berries','wood'].includes(node.kind);
      this.interactions.register({id:node.id,kind:'resource',object,position:()=>node.position,enabled:()=>node.remaining>0,info:()=>pickup?{title:GATHERING[node.kind].label,action:'PICK UP',key:keyLabel(this.settings.keybinds.interact),detail:`${ITEMS[GATHERING[node.kind].itemId].displayName.toUpperCase()} · ${Math.ceil(node.remaining)} REMAINING`,progress:node.remaining/node.capacity}:{title:GATHERING[node.kind].label,action:'',key:'',detail:`${Math.ceil(node.remaining)} / ${Math.ceil(node.capacity)} HP`,progress:node.remaining/node.capacity},interact:()=>{if(pickup)this.gather(node,true,this.resourceStrike(node,object));}});
    }
  }
  private registerWildlife(){for(const actor of this.wildlife.actors){const object=this.wildlife.root(actor.id);if(!object)continue;const definition=wildlifeDefinition(actor.species),humanName=actor.archetype==='guard'?'Armored scavenger guard':actor.archetype==='lookout'?'Scavenger lookout':definition.name,role=actor.archetype==='guard'?'FIREARM':actor.archetype==='lookout'?'BOW':'';this.interactions.register({id:actor.id,kind:'wildlife',object,position:()=>actor.position,enabled:()=>actor.state!=='dead',info:()=>({title:humanName,action:isFirearm(this.activeItem())||this.activeItem()==='bow'?'SHOOT':'STRIKE',key:'LMB',detail:`${role?`${role} · `:''}${Math.ceil(actor.health)} / ${actor.maxHealth} HEALTH`,progress:actor.health/actor.maxHealth}),interact:()=>this.attackWildlife(actor)});}}
  private wildlifeHasLineOfSight(actor:WildlifeActor){
    this.wildlifeSightOrigin.set(actor.position.x,actor.position.y+1.25,actor.position.z);
    this.wildlifeSightDirection.subVectors(this.camera.position,this.wildlifeSightOrigin);const distance=this.wildlifeSightDirection.length();if(distance<=.2){this.scavengerRaidTargets.set(actor.id,null);return true;}
    const blockers=this.wildlifeSightBlockers;blockers.length=0;blockers.push(this.groundMesh);for(const object of this.structures.objects.values())blockers.push(object);for(const object of this.environment.nodeObjects.values())blockers.push(object);blockers.push(this.worldSurvival.group);
    this.ray.set(this.wildlifeSightOrigin,this.wildlifeSightDirection.multiplyScalar(1/distance));this.ray.near=0;this.ray.far=distance-.2;const hits=this.wildlifeSightHits;hits.length=0;this.ray.intersectObjects(blockers,true,hits);const first=hits[0],id=first?.object.userData.structureId;
    if(typeof id==='string'){const structure=this.simulation.state.structures.find(entry=>entry.id===id);this.scavengerRaidTargets.set(actor.id,structure?.pieceType==='door'&&structure.locked&&!structure.open&&homesteadOwner(ensureProgression(this.simulation.state).stations,structure.position)?{id,position:{...structure.position}}:null);}
    else this.scavengerRaidTargets.set(actor.id,null);
    return !first;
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
    const hit=resolveMeleeHit(weapon,origin,{x:this.direction.x,y:this.direction.y,z:this.direction.z},target,blocker?.distance??Infinity);
    this.cooldown=weapon.cooldown;if(!hit.hit){this.audio.combat('swing');if(hit.reason==='occluded')this.impactFx.burst({x:blocker!.point.x,y:blocker!.point.y,z:blocker!.point.z},'stone',.24);this.save(false,false);return;}
    const condition=this.simulation.state.inventory[this.simulation.state.activeSlot],maxCondition=condition?maxDurability(condition.itemId):0,conditionScale=condition&&maxCondition>0 ? .55+.45*itemCondition(condition)/maxCondition : 1;
    const broken=this.simulation.wearItem(this.simulation.state.activeSlot,weapon.durabilityCost);const damage=actor.takeDamage({amount:Math.round(weapon.damage*conditionScale),type:'melee',sourceId:'player'});this.simulation.state.nodeChanges[actor.id]=damage.healthAfter;if(broken)this.syncHeld();this.held.impact();this.audio.combat('flesh',weapon.damage/36,{x:actor.position.x,y:actor.position.y+.8,z:actor.position.z});this.impactFx.burst(actor.position,'fiber',.7);
    if(damage.killed)this.defeatWildlife(actor);this.emitCombatNoise(7,2.4);this.save(false,false);
  }
  private beginReload(){
    const slot=this.simulation.state.activeSlot,stack=this.simulation.state.inventory[slot],item=stack?.itemId;if(!stack||!isFirearm(item))return;
    const weapon=FIREARMS[item],missing=weapon.magazineSize-loadedRounds(stack,weapon),available=this.simulation.count(weapon.ammoItemId);
    if(this.reloadRemaining>0)return;if(missing<=0){this.ui.notify('Magazine is already full');return;}if(available<=0){this.ui.notify(`No ${ITEMS[weapon.ammoItemId].displayName.toLowerCase()} in reserve`);this.audio.play('error');return;}
    this.reloadSlot=slot;this.reloadRemaining=weapon.reloadSeconds;this.audio.combat('reload');this.ui.notify('Reloading salvage revolver · press Escape to pause');
  }
  private fireFirearm(){
    if(this.cooldown>0||this.reloadRemaining>0)return;const slot=this.simulation.state.activeSlot,stack=this.simulation.state.inventory[slot];if(!stack||!isFirearm(stack.itemId))return;
    const weapon=FIREARMS[stack.itemId];if(!consumeLoadedRound(stack,weapon)){this.ui.notify('Empty magazine · press R to reload');this.audio.play('error');this.cooldown=.2;return;}
    const maxCondition=maxDurability(stack.itemId),spreadScale=firearmSpreadScale(itemCondition(stack),maxCondition),origin={x:this.camera.position.x,y:this.camera.position.y,z:this.camera.position.z};this.camera.getWorldDirection(this.direction);const forward={x:this.direction.x,y:this.direction.y,z:this.direction.z},obstructionObjects=[this.groundMesh,...this.structures.objects.values(),...this.environment.nodeObjects.values()],hits=new Map<WildlifeActor,{damage:number;point:Vec3;headshot:boolean}>(),doorHits=new Map<string,number>();let obstaclePoint:Vec3|null=null;
    for(let pellet=0;pellet<weapon.pellets;pellet++){
      const direction=firearmShotDirection(forward,this.firearmShotSequence++,weapon,spreadScale),to={x:origin.x+direction.x*weapon.range,y:origin.y+direction.y*weapon.range,z:origin.z+direction.z*weapon.range};this.ray.set(this.camera.position,new THREE.Vector3(direction.x,direction.y,direction.z));this.ray.far=weapon.range;const blocker=this.ray.intersectObjects(obstructionObjects,true)[0];
      let target:{actor:WildlifeActor;fraction:number;point:Vec3;headshot:boolean;damageMultiplier:number}|null=null;for(const actor of this.wildlife.actors){if(actor.state==='dead')continue;const hit=segmentWildlifeHit(origin,to,actor.position,actor.species==='islandScavenger'?.95:wildlifeBody(actor.species,.68,.55).height,actor.species==='islandScavenger'?.62:wildlifeBody(actor.species,.68,.55).radius,actor.species==='islandScavenger');if(hit.hit&&(!target||hit.fraction<target.fraction))target={actor,fraction:hit.fraction,point:hit.point,headshot:hit.zone==='head',damageMultiplier:hit.damageMultiplier};}
      if(target&&(!blocker||target.fraction*weapon.range<blocker.distance)){const distance=target.fraction*weapon.range,falloff=Math.max(.5,1-distance/weapon.range*.5),entry=hits.get(target.actor);if(entry){entry.damage+=weapon.damage*falloff*target.damageMultiplier;entry.headshot||=target.headshot;}else hits.set(target.actor,{damage:weapon.damage*falloff*target.damageMultiplier,point:target.point,headshot:target.headshot});}
      else if(blocker){const structureId=blocker.object.userData.structureId,structure=typeof structureId==='string'?this.simulation.state.structures.find(entry=>entry.id===structureId):undefined;if(structure?.pieceType==='door')doorHits.set(structure.id,(doorHits.get(structure.id)??0)+firearmDoorDamage(weapon,blocker.distance,structureGrade(structure)));if(!obstaclePoint)obstaclePoint={x:blocker.point.x,y:blocker.point.y,z:blocker.point.z};}
    }
    for(const [actor,hit] of hits){const result=actor.takeDamage({amount:Math.round(hit.damage),type:'projectile',sourceId:`player-${weapon.itemId}`});this.simulation.state.nodeChanges[actor.id]=result.healthAfter;this.impactFx.burst(hit.point,result.absorbed>0?'metal':'stone',result.absorbed>0?1.6:hit.headshot?1.48:1.05);if(hit.headshot)this.ui.notify(this.settings.language==='cs'?'Zásah do hlavy':'Headshot');if(result.killed)this.defeatWildlife(actor);}
    for(const [id,damage] of doorHits){const result=this.damageStructure(id,Math.max(1,Math.round(damage)));if(result.ok&&result.removedIds?.includes(id))this.ui.notify('Door breached · passage open');}
    if(!hits.size&&!doorHits.size&&obstaclePoint)this.impactFx.burst(obstaclePoint,'stone',.7);
    const broken=this.simulation.wearItem(slot,weapon.durabilityPerShot);if(broken)this.syncHeld();this.held.firearmShot();this.held.hit();this.held.impact();this.player.pitch=Math.min(1.45,this.player.pitch+weapon.recoil);this.audio.firearm(weapon.itemId==='fieldShotgun'?1.42:1);this.emitCombatNoise(weapon.itemId==='fieldShotgun'?48:36,5);this.cooldown=weapon.fireInterval;this.save(false,false);
  }
  private defeatWildlife(actor:WildlifeActor){
    this.simulation.state.nodeChanges[actor.id]=0;const scavenger=actor.species==='islandScavenger',deer=actor.species==='islandDeer',guard=actor.archetype==='guard',rewards:readonly (readonly [ItemId,number])[]=guard?[['scrap',16],['wiring',4],['machineParts',2]]:scavenger?[['scrap',12],['wiring',2],['relayAccessCard',1]]:[['rawMeat',wildlifeYield(actor.species).rawMeat],['hide',wildlifeYield(actor.species).hide]];
    for(const [itemId,count] of rewards){const overflow=this.simulation.addItem(itemId,count);if(overflow)this.simulation.state.drops.push({id:`drop-${this.simulation.state.nextId++}`,stack:{itemId,count:overflow},position:{x:actor.position.x,y:actor.position.y,z:actor.position.z}});}
    const signal=guard&&this.worldSurvival.triggerRadioSignal(this.simulation.state,actor.position);if(signal)this.syncStations();const object=this.wildlife.root(actor.id);if(object)object.visible=false;this.syncWorldItems();this.ui.notify(signal?(this.settings.language==='cs'?'Strážce poražen · signál zachycen na mapě':'Guard down · encrypted relay signal marked on map'):guard?'Guard down · recovered industrial salvage':scavenger?'Scavenger down · recovered salvage and access card':deer?(this.settings.language==='cs'?'Jelen uloven · získáno maso a kůže':'Deer down · recovered venison and hide'):'Wildlife down · recovered meat and hide');
  }
  private releaseBow(){
    if(this.bowDrawStarted===null)return;const started=this.bowDrawStarted;this.bowDrawStarted=null;
    if(this.screen!=='playing'||this.activeItem()!=='bow')return;
    const bow=this.simulation.state.inventory[this.simulation.state.activeSlot],maxCondition=bow?maxDurability(bow.itemId):0,conditionScale=bow&&maxCondition>0?.55+.45*itemCondition(bow)/maxCondition:1;
    if(!this.simulation.removeItem('arrow',1)){this.ui.notify('No arrows left');this.audio.play('error');return;}
    const strength=bowStrength((performance.now()-started)/1000);this.camera.getWorldDirection(this.direction);
    const origin={x:this.camera.position.x+this.direction.x*.42,y:this.camera.position.y+this.direction.y*.42,z:this.camera.position.z+this.direction.z*.42};
    const velocity=arrowLaunchVelocity({x:this.direction.x,y:this.direction.y,z:this.direction.z},strength),mesh=new THREE.Group();
    const shaft=new THREE.Mesh(this.arrowShaftGeometry,this.arrowShaftMaterial),head=new THREE.Mesh(this.arrowHeadGeometry,this.arrowHeadMaterial);shaft.rotation.z=-Math.PI/2;head.rotation.z=-Math.PI/2;head.position.x=.39;mesh.add(shaft,head);mesh.position.set(origin.x,origin.y,origin.z);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(velocity.x,velocity.y,velocity.z).normalize());this.scene.add(mesh);
    this.arrows.push({flight:{position:origin,velocity,age:0},mesh,strength:strength*conditionScale});const bowBroken=this.simulation.wearItem(this.simulation.state.activeSlot,1);if(bowBroken)this.syncHeld();this.held.hit();this.audio.combat('bow',strength);this.emitCombatNoise(10+strength*7,2.8);this.cooldown=.25;this.syncHeld();
  }
  private dropArrow(position:Vec3){this.simulation.state.drops.push({id:`drop-${this.simulation.state.nextId++}`,stack:{itemId:'arrow',count:1},position:{x:position.x,y:Math.max(this.environment.heightAt(position.x,position.z),position.y),z:position.z}});this.syncWorldItems();this.save(false,false);}
  private updateArrows(dt:number){
    for(let i=this.arrows.length-1;i>=0;i--){const arrow=this.arrows[i]!,segment=advanceArrow(arrow.flight,dt),from=new THREE.Vector3(segment.from.x,segment.from.y,segment.from.z),to=new THREE.Vector3(segment.to.x,segment.to.y,segment.to.z),delta=to.clone().sub(from),length=delta.length();arrow.mesh.position.copy(to);if(length>1e-6){this.ray.set(from,delta.normalize());this.ray.far=length;arrow.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(arrow.flight.velocity.x,arrow.flight.velocity.y,arrow.flight.velocity.z).normalize());}
      let actorHit:{actor:WildlifeActor;fraction:number;point:Vec3;headshot:boolean;damageMultiplier:number}|null=null;
      for(const actor of this.wildlife.actors){if(actor.state==='dead')continue;const hit=segmentWildlifeHit(segment.from,segment.to,actor.position,wildlifeBody(actor.species,.62,0).height,wildlifeBody(actor.species,0,wildlifeDefinition(actor.species).radius*.88).radius,actor.species==='islandScavenger');if(hit.hit&&(!actorHit||hit.fraction<actorHit.fraction))actorHit={actor,fraction:hit.fraction,point:hit.point,headshot:hit.zone==='head',damageMultiplier:hit.damageMultiplier};}
      const blocker=length>1e-6?this.ray.intersectObjects([this.groundMesh,...this.structures.objects.values()],true)[0]:undefined;
      if(actorHit&&(!blocker||actorHit.fraction*length<blocker.distance)){const {actor,point,headshot,damageMultiplier}=actorHit,damage=actor.takeDamage({amount:Math.round((28+44*arrow.strength)*damageMultiplier),type:'projectile',sourceId:'player-arrow'});this.simulation.state.nodeChanges[actor.id]=damage.healthAfter;this.impactFx.burst(point,damage.absorbed>0?'metal':'fiber',damage.absorbed>0?1.6:headshot?1.3:.9);this.audio.combat('flesh',arrow.strength*(headshot?1.18:1),point);if(headshot)this.ui.notify(this.settings.language==='cs'?'Zásah do hlavy':'Headshot');if(damage.killed)this.defeatWildlife(actor);else this.save(false,false);arrow.flight.position=point;this.dropArrow(point);this.removeArrow(i);continue;}
      if(blocker||arrow.flight.age>7||to.y<=this.environment.heightAt(to.x,to.z)){const point=blocker?{x:blocker.point.x,y:blocker.point.y,z:blocker.point.z}:segment.to;this.impactFx.burst(point,'fiber',.45);this.dropArrow(point);this.removeArrow(i);}
    }
  }
  private removeArrow(index:number){this.arrows[index]!.mesh.removeFromParent();this.arrows.splice(index,1);}
  private resourceStrike(node:ResourceNode,object?:THREE.Object3D):GatherStrike{
    this.ray.setFromCamera(this.screenCenter,this.camera);this.ray.far=PLAYER.INTERACT_DISTANCE+1;
    const hit=object?this.ray.intersectObject(object,true)[0]:undefined;
    const fallback=new THREE.Vector3(node.position.x,node.position.y+(node.kind==='tree'?1.8:.55)*node.scale,node.position.z);
    let normal:THREE.Vector3|undefined;
    if(hit?.face){normal=hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();if(normal.dot(this.ray.ray.direction)>0)normal.negate();}
    return {...this.gatheringFeedback.capture(node,this.ray.ray,hit?.point??fallback),normal};
  }
  private gather(node:ResourceNode,animate=true,strike?:GatherStrike){
    if(this.cooldown>0)return;const actual=strike??this.resourceStrike(node,this.environment.nodeObjects.get(node.id));const active=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId;
    const result=this.simulation.gather(node,actual.weakSpot);if(result.amount<=0)return;if(['tree','stone','metal','sulfur','hqmetal'].includes(node.kind))this.projection.triggerImpact(actual.weakSpot?1.15:.8);this.syncHeld();
    this.cooldown=['fiber','berries','wood'].includes(node.kind)?.22:.62;if(animate)this.held.hit();if(['tree','stone','metal','sulfur','hqmetal','wood'].includes(node.kind))this.held.impact();
    const kind=node.kind==='tree'||node.kind==='wood'?'wood':node.kind==='stone'?'stone':node.kind==='metal'||node.kind==='sulfur'||node.kind==='hqmetal'?'metal':node.kind as 'fiber'|'berries';
    this.impactFx.burst(actual.point,kind,actual.weakSpot?1.55:1);this.ui.resourceHit(node.kind,result.amount,result.depleted,actual.weakSpot);
    if(['tree','stone','metal','sulfur','hqmetal'].includes(node.kind))this.audio.gather((active==='rock'||active==='hatchet'||active==='pickaxe'?active:null) as GatherTool|null,(node.kind==='sulfur'||node.kind==='hqmetal'?'metal':node.kind) as 'tree'|'stone'|'metal',actual.weakSpot,{x:node.position.x,y:node.position.y+1,z:node.position.z});else this.audio.play('pickup');
    if(result.depleted&&node.kind==='tree'){this.impactFx.burst(node.position,'dust',1.5);this.environment.fallTree(node.id,this.simulation.state.player.position);this.audio.treeFall({x:node.position.x,y:node.position.y+2,z:node.position.z});}else if(!result.depleted)this.environment.hitNode(node.id,actual.weakSpot?1.45:1);
    this.environment.syncNodes(this.simulation.state.nodeChanges);if(result.depleted)this.physics.removeNodeCollider(node.id);
    // Marks go on the rock as it looks after this strike.
    this.gatheringFeedback.onHit(node,actual.point,actual.weakSpot,result.depleted,actual.normal,this.environment.nodeObjects.get(node.id));
  }
  private use(){
    if(this.cooldown>0)return;
    if(this.stationPlacement){this.placeStation(this.stationPlacement.kind,this.stationPlacement.position,this.buildRotation);return;}
    if(this.building){if(this.candidate){const s=this.simulation.place(this.candidate);if(s){if(this.secureHomesteadDoor(s))this.ui.notify('Property door secured by the homestead beacon');this.syncStructures();this.impactFx.burst(this.candidate.position,'build');this.audio.play('build',this.candidate.position);this.held.hit();this.cooldown=.28;}else this.audio.play('error');}return;}
    if(this.activeItem()==='bow'){if(this.simulation.count('arrow')<=0){this.ui.notify('Craft arrows before drawing the bow');this.audio.play('error');return;}this.bowDrawStarted??=performance.now();return;}
    if(isFirearm(this.activeItem())){this.fireFirearm();return;}
    const target=this.interactions.current;
    if(target?.kind==='wildlife'){const actor=this.wildlife.actors.find(entry=>entry.id===target.id);if(actor)this.attackWildlife(actor);return;}
    if(target?.kind==='resource'){const node=this.environment.nodes.find(n=>n.id===target.id);if(node&&['tree','stone','metal','sulfur','hqmetal'].includes(node.kind)){const active=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId;if(active==='rock'||active==='hatchet'||active==='pickaxe'){this.held.hit();this.pendingHit={node,remaining:.13,strike:this.resourceStrike(node,target.object)};this.cooldown=.62;return;}if(!active||!ITEMS[active].consumable){this.held.hit();this.cooldown=.62;this.ui.notify(this.settings.language==='cs'?'Vezmi do ruky kámen, sekeru nebo krumpáč':'Equip a rock, hatchet or pickaxe');return;}}else{target.interact();return;}}else if(target){target.interact();return;}
    const slot=this.simulation.state.activeSlot,item=this.simulation.state.inventory[slot]?.itemId;
    if(item&&ITEMS[item].consumable){if(this.consumeSlot(slot))this.cooldown=.7;}else{this.held.hit();this.cooldown=.5;}
  }
  /** One path for hotkey and mouse so eating, drinking and healing always move the hand. */
  private consumeSlot(slot:number):boolean{
    if(!this.simulation.consume(slot))return false;
    this.held.hit();this.audio.play('eat');this.syncHeld();return true;
  }
  private syncStructures(){
    const state=this.simulation.state;for(const id of this.knownStructures.keys())if(!state.structures.some(s=>s.id===id)){this.physics.removeStructure(id);this.interactions.remove(id);this.knownStructures.delete(id);}this.structures.sync(state.structures);this.environment.coverGrass(state.structures);
    for(const s of state.structures){const signature=`${s.open??false}|${s.flipped??false}|${structureGrade(s)}`;if(!this.knownStructures.has(s.id)||this.knownStructures.get(s.id)!==signature){this.physics.setStructure(s.id,this.structures.boxes(s));this.knownStructures.set(s.id,signature);}
      const existing=this.interactions.entries.get(s.id);if(existing)existing.object=this.structures.objects.get(s.id)!;else this.interactions.register({id:s.id,kind:'structure',object:this.structures.objects.get(s.id)!,position:()=>s.position,enabled:()=>this.activeItem()==='hammer'||s.pieceType==='door',info:()=>this.activeItem()==='hammer'?{title:s.pieceType.toUpperCase(),action:'',key:'RMB',structure:{grade:structureGrade(s),currentHealth:structureCurrentHealth(s),maxHealth:structureMaxHealth(s)}}:{title:'Timber door',action:s.locked?'LOCKED':s.open?'CLOSE':'OPEN',key:keyLabel(this.settings.keybinds.interact),detail:s.locked?'Unlock with the builder’s hammer':''},interact:()=>{if(this.activeItem()==='hammer')return;if(s.locked){this.ui.notify('Door is locked · use the builder’s hammer to unlock it');return;}if(this.simulation.toggleDoor(s.id)){this.syncStructures();this.audio.play('door',s.position);}}});}
  }
  private secureHomesteadDoor(structure:Structure):boolean{if(structure.pieceType!=='door'||!homesteadOwner(ensureProgression(this.simulation.state).stations,structure.position))return false;structure.open=false;structure.locked=true;return true;}
  private syncWorldItems(){this.worldItems.sync(this.simulation.state.drops);for(const [id,entry] of this.interactions.entries)if(entry.kind==='drop'&&!this.worldItems.objects.has(id))this.interactions.remove(id);for(const drop of this.simulation.state.drops){if(this.interactions.entries.has(drop.id))continue;this.interactions.register({id:drop.id,kind:'drop',object:this.worldItems.objects.get(drop.id)!,position:()=>drop.position,enabled:()=>true,info:()=>({title:ITEMS[drop.stack.itemId].displayName,action:`PICK UP ×${drop.stack.count}`,key:keyLabel(this.settings.keybinds.interact)}),interact:()=>{if(this.simulation.pickup(drop.id)){this.audio.play('pickup');this.syncWorldItems();this.syncHeld();}}});}}
  private dropPosition():Vec3{this.camera.getWorldDirection(this.direction);const p=this.simulation.state.player.position;const x=p.x+this.direction.x*1.4,z=p.z+this.direction.z*1.4;return {x,y:Math.max(p.y,this.environment.heightAt(x,z))+.05,z};}
  private updateBuild(){
    if(this.updateStationPreview()){this.candidate=null;this.structures.preview(null);return;}
    if(!this.building){this.candidate=null;this.structures.preview(null);return;}
    this.ray.setFromCamera(this.screenCenter,this.camera);this.ray.far=BUILD.MAX_DISTANCE;const hits=this.ray.intersectObjects([this.groundMesh,...this.structures.objects.values()],true);
    if(hits.length)this.targetPoint.copy(hits[0].point);else{this.camera.getWorldDirection(this.direction);this.targetPoint.copy(this.camera.position).addScaledVector(this.direction,5);this.targetPoint.y=this.environment.heightAt(this.targetPoint.x,this.targetPoint.z);}
    const c=findBuildCandidate(this.buildPiece,this.targetPoint,this.buildRotation,this.simulation.state.structures,(x,z)=>this.environment.heightAt(x,z),id=>this.simulation.count(id),this.simulation.state.player.position);
    if(!hits.length&&this.camera.getWorldDirection(this.direction).y>.16){c.valid=false;c.reason='Aim at the ground or an attachment socket';}
    if(c.valid&&c.pieceType==='foundation'){
      const obstacles=this.buildCollisionCandidates;obstacles.length=0;for(const prop of this.environment.colliders)obstacles.push(prop);for(const station of ensureProgression(this.simulation.state).stations)for(const prop of this.stationRenderer.boxes(station))obstacles.push(prop);for(const prop of this.worldSurvival.collisionBoxes())obstacles.push(prop);
      for(const prop of obstacles){if(prop.nodeId&&this.simulation.state.nodeChanges[prop.nodeId]===0)continue;if(Math.abs(prop.position.x-c.position.x)<BUILD.SIZE/2+prop.halfExtents.x-.15&&Math.abs(prop.position.z-c.position.z)<BUILD.SIZE/2+prop.halfExtents.z-.15&&prop.position.y+prop.halfExtents.y>c.position.y&&prop.position.y-prop.halfExtents.y<c.position.y+BUILD.FOUNDATION_HEIGHT+1){c.valid=false;c.reason='Obstructed by a tree or rock';break;}}
    }
    this.candidate=c;this.structures.preview(c);
  }
  private station(id:string){return ensureProgression(this.simulation.state).stations.find(s=>s.id===id);}
  private openTechTree(id:string){const station=this.station(id);if(!station||!station.kind.startsWith('workbench'))return;this.techTreeUI.open(station,this.simulation.state);this.input.release();}
  private closeTechTree(){this.techTreeUI.close();this.input.release();}
  private consumeDisposable(s:Station):void{
    const removed=consumeEmptyContainer(this.simulation.state,s.id);if(!removed)return;
    const eventResolved=resolveWashedAshoreEvent(this.simulation.state,s.id),signalResolved=resolveRadioSignalEvent(this.simulation.state,s.id);this.stationUI.close();this.openStation=null;this.stationRenderer.collapseContainer(s.id);this.syncStations();this.audio.play('pickup');this.ui.notify(removed.kind==='deathbag'?'Lost Pack recovered':eventResolved?'Washed-ashore cargo recovered':signalResolved?(this.settings.language==='cs'?'Zásoby z rádiového signálu zajištěny':'Relay signal cache recovered'):'Salvage cache emptied');this.save(false,false);
    if(this.screen==='station')this.setScreen('playing');
  }
  private stationPoi(s:Station){return this.worldSurvival.pois.find(poi=>s.id.endsWith(poi.id))??null;}
  private stationPoiLabel(s:Station){const poi=this.stationPoi(s);return poi?poiName(this.settings.language,poi.kind):null;}
  private stationPromptInfo(s:Station){
    const cs=this.settings.language==='cs',poi=this.stationPoiLabel(s),radio=isRadioSignalStationId(s.id),washed=isWashedAshoreStationId(s.id),occupied=s.inventory.filter(Boolean).length;
    const title=radio?(cs?'Rádiová zásilka':'Encrypted relay cache'):washed?(cs?'Náklad vyplavený na břeh':'Washed-ashore cargo'):s.kind==='loot'?(cs?'Polní zásobník':'Field salvage cache'):s.kind==='secureCache'?(cs?'Zapečetěná zásobní schránka':'Sealed salvage case'):s.kind==='deathbag'?(cs?'Ztracený batoh':'Lost Pack'):STATIONS[s.kind].name;
    const detail=radio?(cs?'Zachycený signál · technické součástky':'Recovered transmission · technical salvage'):washed?(cs?'Trosky po bouři · cenná kořist':'Storm debris · high-value salvage'):s.kind==='secureCache'&&s.locked?(cs?`${poi?`${poi} · `:''}Je potřeba přístupová karta z rádiového stanoviště`:`${poi?`${poi} · `:''}Requires a relay access card`):s.kind==='loot'?(cs?`${poi?`${poi} · `:''}${occupied}/${s.inventory.length} míst obsazeno`:`${poi?`${poi} · `:''}${occupied}/${s.inventory.length} slots occupied`):s.kind==='secureCache'?(cs?`${poi?`${poi} · `:''}Odemčeno · ${occupied}/${s.inventory.length} míst obsazeno`:`${poi?`${poi} · `:''}Unlocked · ${occupied}/${s.inventory.length} slots occupied`):s.kind==='deathbag'?(cs?`${occupied}/${s.inventory.length} míst obsazeno`:`${occupied}/${s.inventory.length} slots occupied`):s.kind==='homesteadCore'?(cs?'Zajištěné území · zamyká dveře samo':'Claimed area · auto-secures doors'):'';
    return {title,action:radio||washed?'RECOVER':s.kind==='secureCache'&&s.locked?(this.simulation.count('relayAccessCard')?'UNLOCK':'LOCKED'):s.kind==='homesteadCore'?(cs?'ZOBRAZIT MAJETEK':'VIEW PROPERTY'):cs?'OTEVŘÍT':'OPEN',key:keyLabel(this.settings.keybinds.interact),detail};
  }
  private syncStations(){const stations=ensureProgression(this.simulation.state).stations,ids=new Set(stations.map(s=>s.id));for(const id of [...this.stationIds])if(!ids.has(id)){this.stationIds.delete(id);this.environment.uncoverArea('station:'+id);this.interactions.remove(id);this.physics?.removeStructure(id);}this.stationRenderer.sync(stations);for(const s of stations)if(!this.stationIds.has(s.id)){this.stationIds.add(s.id);const size=STATIONS[s.kind].size;this.environment.coverArea('station:'+s.id,s.position,size[0]+.25,size[2]+.25,s.rotation);this.physics.setStructure(s.id,this.stationRenderer.boxes(s));this.interactions.register({id:s.id,kind:'station',object:this.stationRenderer.objects.get(s.id)!,position:()=>s.position,enabled:()=>true,info:()=>this.stationPromptInfo(s),interact:()=>{if(s.kind==='secureCache'&&s.locked){if(this.simulation.testingMode)s.locked=false;else{if(!this.simulation.removeItem('relayAccessCard',1)){this.ui.notify('Sealed case · recover a relay access card from a scavenger');return;}s.locked=false;this.ui.notify('Relay case unlocked');this.save(false,false);}}this.openStation=s.id;this.setScreen('station');this.stationUI.open(s,this.simulation.state.inventory,ensureProgression(this.simulation.state).stations,this.simulation.state.structures,this.stationPoiLabel(s));}});}}
  private updateStationPreview(){const item=this.simulation.state.inventory[this.simulation.state.activeSlot]?.itemId;const kind=item&&STATION_KINDS.includes(item as StationKind)?item as StationKind:null;if(!kind||!isPlaceableStationKind(kind)){this.stationPlacement=null;this.stationRenderer.preview(null);return false;}this.ray.setFromCamera(this.screenCenter,this.camera);this.ray.far=5;const hit=this.ray.intersectObjects([this.groundMesh,...this.structures.objects.values()],true)[0];const position=hit?.point.clone()??this.camera.position.clone().addScaledVector(this.camera.getWorldDirection(this.direction),3);const valid=!!hit&&hit.face!==null&&Math.abs(hit.face?.normal.y??0)>.7&&this.stationCanPlace(kind,position);this.stationPlacement={kind,position,valid};this.stationRenderer.preview(kind,position,this.buildRotation,valid);return true;}
  private stationCanPlace(kind:StationKind,p:Vec3){const [w,h,d]=STATIONS[kind].size;if(p.y<0||Math.hypot(p.x-this.simulation.state.player.position.x,p.z-this.simulation.state.player.position.z)<1.1)return false;for(const s of ensureProgression(this.simulation.state).stations){const size=STATIONS[s.kind].size;if(Math.hypot(s.position.x-p.x,s.position.z-p.z)<Math.hypot(w,d)/2+Math.hypot(size[0],size[2])/2&&Math.abs(s.position.y-p.y)<h)return false;}for(const c of [...this.environment.colliders,...this.simulation.state.structures.flatMap(s=>this.structures.boxes(s)),...this.worldSurvival.collisionBoxes()]){if(c.nodeId&&this.simulation.state.nodeChanges[c.nodeId]===0)continue;if(Math.abs(c.position.x-p.x)<w/2+c.halfExtents.x&&Math.abs(c.position.z-p.z)<d/2+c.halfExtents.z&&c.position.y+c.halfExtents.y>p.y+.15&&c.position.y-c.halfExtents.y<p.y+h)return false;}return true;}
  private placeStation(kind:StationKind,p:THREE.Vector3,rotation=0,dev=false){if(!STATION_KINDS.includes(kind)||!isPlaceableStationKind(kind))return null;if(!dev&&(!this.stationPlacement?.valid||!this.stationCanPlace(kind,p))){this.ui.notify('Cannot place: aim at an unobstructed surface');return null;}const state=this.simulation.state,progress=ensureProgression(state);if(kind==='homesteadCore'&&progress.stations.some(s=>s.kind==='homesteadCore')){this.ui.notify('This island already has a homestead beacon');return null;}if(countPlayerStations(progress.stations)>=MAX_PLAYER_STATIONS){this.ui.notify('Station limit reached');return null;}if(!dev){const slot=state.inventory[state.activeSlot];if(slot?.itemId!==kind)return null;if(--slot.count===0)state.inventory[state.activeSlot]=null;}const station=createStation(`station-${state.nextId++}`,kind,p,rotation);progress.stations.push(station);if(kind==='homesteadCore'){for(const structure of state.structures)this.secureHomesteadDoor(structure);this.syncStructures();this.ui.notify('Homestead claimed · nearby doors secured');}this.syncStations();this.syncHeld();this.audio.play('build');this.cooldown=.3;return station;}
  private respawn(){const state=this.simulation.state;if(ensureProgression(state).death?.phase!=='dead')return;const target=this.respawnLocation();if(!respawnPlayerState(state))return;this.pendingHit=null;this.cooldown=0;this.building=false;this.candidate=null;this.stationPlacement=null;this.structures.preview(null);this.stationRenderer.preview(null);if(this.hammerMenu.isOpen)this.hammerMenu.close();this.stationUI.close();this.openStation=null;this.flyMode=false;this.ui.setDevModes(this.flyMode,this.godMode,this.debug.worldBounds,this.debug.grounding,this.debug.shadowCasters,this.debug.lod);this.held.set(null);this.player.resetForRespawn(target.position);state.player.position={...target.position};this.lastSafeGrounded={...target.position};this.syncHeld();this.audio.play('ui');this.setScreen('playing');this.ui.playRespawnFade();this.save(false);}
  private safeDeathPosition():Vec3{
    const p=this.simulation.state.player.position,half=this.environment.terrain.halfSize,valid=[p.x,p.y,p.z].every(Number.isFinite)&&Math.abs(p.x)<=half&&Math.abs(p.z)<=half;
    if(valid){const ground=this.environment.heightAt(p.x,p.z);if(ground>.12)return {x:p.x,y:this.player.grounded?Math.max(ground+.06,p.y):ground+.06,z:p.z};}
    if(this.lastSafeGrounded)return {...this.lastSafeGrounded};return {...this.environment.spawn};
  }
  private respawnCandidate(origin:Vec3,ignoreStation?:string):Vec3|null{
    const half=this.environment.terrain.halfSize;if(![origin.x,origin.z].every(Number.isFinite)||Math.abs(origin.x)>half||Math.abs(origin.z)>half)return null;const terrain=this.environment.heightAt(origin.x,origin.z);if(terrain<.12||this.environment.terrain.slopeAt(origin.x,origin.z)>.7)return null;const y=Math.max(terrain+.06,origin.y);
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
  private updateDeathContext(){const progress=ensureProgression(this.simulation.state),bed=resolveRespawnBedroll(this.simulation.state),pack=progress.death?.packId?this.station(progress.death.packId):undefined,origin=bed?.position??this.landingPoint();this.ui.setDeathContext({atBedroll:!!bed,lostPack:!!pack,...(pack?{distance:Math.hypot(pack.position.x-origin.x,pack.position.z-origin.z)}:{})});}
  private handleDeathLifecycle(cause='survival'){
    if(this.godMode){this.simulation.state.player.stats.health=100;return null;}const result=handlePlayerDeath(this.simulation.state,this.safeDeathPosition(),cause);this.pendingHit=null;this.leftDown=false;this.building=false;this.candidate=null;this.stationPlacement=null;this.structures.preview(null);this.stationRenderer.preview(null);if(this.hammerMenu.isOpen)this.hammerMenu.close();this.stationUI.close();this.openStation=null;this.held.set(null);this.syncStations();this.updateDeathContext();this.audio.play('error');this.setScreen('dead');this.save(false,false);return result;
  }
  /** Typed entrypoint shared by future wildlife, hazards and weapon attacks. */
  applyPlayerDamage(packet:DamagePacket):DamageResult{
    if(!Number.isFinite(packet.amount)||packet.amount<=0)return this.simulation.takeDamage(packet);
    if(this.godMode){const health=this.simulation.state.player.stats.health;return {ok:true,type:packet.type,requested:packet.amount,applied:0,absorbed:packet.amount,healthBefore:health,healthAfter:health,killed:false,...(packet.sourceId?{sourceId:packet.sourceId.slice(0,96)}:{})};}
    const result=this.simulation.takeDamage(packet);if(result.killed)this.handleDeathLifecycle(result.sourceId??result.type);return result;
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
    if(result.ok){this.syncStructures();if(position&&action!=='rotate')this.impactFx.burst(position,'build',action==='demolish'?1.45:1);this.audio.play(action==='rotate'?'door':'build',position??undefined);this.held.hit();}
    return result;
  }
  /** Stable future entrypoint for raids, NPC attacks and decay. */
  damageStructure(id:string,amount:number){const target=this.simulation.state.structures.find(s=>s.id===id),position=target?{...target.position}:null,result=this.simulation.damageStructure(id,amount);if(result.ok){this.syncStructures();if(position)this.impactFx.burst(position,'build',result.removedIds?.length?1.5:.65);}return result;}
  private endlessStamina=false;private testBadge:HTMLElement|null=null;private testBadgeText='';
  /**
   * One switch for testing in any world. In a saved world the slot is written first and never again until the mode ends, and
   * leaving loads that slot back, so nothing done while testing can reach the player's save.
   */
  private async testMode(action:string):Promise<string>{
    const cs=this.settings.language==='cs';if(!['on','off','status'].includes(action))throw Error('Use testmode on, off or status');
    if(action==='status')return this.simulation?.testingMode&&this.testingSessionDirty?`${cs?'Testovací režim zapnutý':'Test mode on'} · ${this.testPowers()||'—'}`:cs?'Testovací režim vypnutý. Zapneš ho příkazem testmode on.':'Test mode off. Turn it on with testmode on.';
    if(!this.activeWorld||this.loading||!this.simulation)throw Error(cs?'Nejdřív vstup do světa.':'Enter a world first.');
    if(action==='on'){
      if(this.simulation.state.player.stats.health<=0)throw Error(cs?'Nejdřív se probuď po smrti.':'Respawn first.');
      if(!this.testingSessionDirty){if(this.activeSaveSlot!==null&&!this.save(false,false))throw Error(cs?'Svět se nepodařilo uložit, testovací režim nezačal.':'Your world could not be saved, so test mode did not start.');this.testingSessionDirty=true;}
      this.simulation.testingMode=true;this.ui.setTestingMode(true,true);if(!this.godMode)this.dev('god');this.endlessStamina=true;
      return cs?'Testovací režim zapnutý: nesmrtelnost a nekonečná výdrž. Létání: fly. Čas: time. Počasí: weather. Přesun: tp. Hra se teď neukládá.\nKonec: testmode off':'Test mode on: god mode and endless stamina. Flight: fly. Time: time. Weather: weather. Travel: tp. Nothing is saved now.\nEnd: testmode off';
    }
    if(!this.testingSessionDirty)return cs?'Testovací režim už je vypnutý.':'Test mode is already off.';
    this.flyMode=false;this.godMode=false;this.endlessStamina=false;this.timeMultiplier=1;this.ui.setDevModes(false,false);
    const slot=this.activeSaveSlot;if(slot===null)return cs?'Schopnosti vypnuté. Tento svět je dočasný a neukládá se, vrať se do menu.':'Powers off. This world is temporary and is never saved; go back to the menu.';
    const saved=loadGame(slot);if(!saved)throw Error(cs?'Uložený svět nejde načíst.':'The saved world could not be loaded.');
    this.terminal.close(false);await this.start(saved.seed,saved,slot);return cs?'Testovací režim vypnutý. Tvůj uložený svět je zpátky.':'Test mode off. Your saved world is back.';
  }
  private testPowers():string{const cs=this.settings.language==='cs';return [this.godMode&&(cs?'nesmrtelnost':'god mode'),this.endlessStamina&&(cs?'nekonečná výdrž':'endless stamina'),this.flyMode&&(cs?'létání':'flight'),this.timeMultiplier!==1&&`${cs?'čas':'time'} ${this.timeMultiplier}×`].filter(Boolean).join(', ');}
  /** Always on screen while a session cannot be saved. */
  private updateTestBadge():void{
    const on=!!this.activeWorld&&this.testingSessionDirty&&!!this.simulation?.testingMode&&!this.developmentIslandActive,cs=this.settings.language==='cs',text=on?`${cs?'TESTOVACÍ REŽIM':'TEST MODE'}|${cs?'neukládá se':'not saved'}${this.testPowers()?` · ${this.testPowers()}`:''}`:'';
    if(text===this.testBadgeText)return;this.testBadgeText=text;if(!this.testBadge){this.testBadge=document.createElement('div');this.testBadge.className='test-badge v9';this.testBadge.setAttribute('role','status');this.uiContainer.append(this.testBadge);}
    const [title='',detail='']=text.split('|'),strong=document.createElement('strong'),span=document.createElement('span');strong.textContent=title;span.textContent=detail;this.testBadge.replaceChildren(strong,span);this.testBadge.hidden=!on;
  }
  /** Nearest dry spot next to a place where the player fits. */
  private safeSpot(x:number,z:number):Vec3|null{for(const r of [0,2.5,4,6,9,13,18,25,34,45])for(let i=0;i<(r?12:1);i++){const a=i/12*Math.PI*2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,spot=this.respawnCandidate({x:px,y:this.environment.heightAt(px,pz)+.1,z:pz});if(spot)return spot;}return null;}
  private testTeleport(place:string):string{
    if(!this.activeWorld||!this.player)throw Error('Enter a world first');const here=this.simulation.state.player.position,poi=this.worldSurvival.pois.find(entry=>entry.id.toLowerCase()===place);let target:Vec3|null=null,look:Vec3|null=null,label=place;
    if(place==='spawn'){const home=this.landingPoint();target=this.safeSpot(home.x,home.z)??{...home};}
    else if(poi){target=this.safeSpot(poi.position.x,poi.position.z+7);look=poi.position;label=poi.name;}
    else if(Object.hasOwn(TEST_BIOMES,place)){
      const pattern=TEST_BIOMES[place]!,half=this.environment.terrain.halfSize,options:{x:number;z:number;far:number}[]=[];
      for(let x=-half+20;x<half;x+=20)for(let z=-half+20;z<half;z+=20){const h=this.environment.heightAt(x,z);if(h<1||(place!=='mountain'&&this.environment.terrain.slopeAt(x,z)>.45)||!(place==='mountain'?[[0,0]]:[[0,0],[14,0],[-14,0],[0,14],[0,-14]]).every(([dx,dz])=>pattern.test(this.environment.biomeAt(x+dx!,z+dz!))))continue;options.push({x,z,far:Math.hypot(x-here.x,z-here.z)});}
      options.sort((a,b)=>a.far-b.far);for(const option of options.slice(0,40))if((target=this.safeSpot(option.x,option.z)))break;if(!target)throw Error(`This island has no ${place}`);
    }else throw Error('Unknown place. Type places for the list.');
    if(!target)throw Error('No free spot there');
    this.player.teleport(target);this.simulation.state.player.position={...target};if(look){this.player.yaw=Math.atan2(target.x-look.x,target.z-look.z);this.player.pitch=0;}return `→ ${label} (${target.x.toFixed(0)}, ${target.z.toFixed(0)})`;
  }
  private registerCommands(){
    const t=this.terminal;
    const test={access:'testing' as const};
    const fixture={...test,qaFixture:true};
    const items=()=>Object.keys(ITEMS);
    const join=async(target:string)=>{
      if(this.loading||this.worldStartFailed)throw Error('World is unavailable');
      if(target!=='island'&&target!=='test')throw Error('Use join island or join test');
      this.terminal.close(false);
      if(target==='island')await this.launchDevelopmentIsland();
      else await this.start(this.environment?.seed??WORLD.SEED,undefined,null,true);
    };
    t.register('camdebug','on | off',args=>{this.ui.setDiagnostics(args[0]!=='off');return this.player.debugText();},{suggest:(_args,index)=>index===0?['on','off']:[]});
    t.register('fov','60–100',args=>{const value=Number(args[0]);if(!Number.isFinite(value)||value<60||value>100)throw Error('FOV must be 60–100');this.applySettings({...this.settings,fov:value});});
    t.register('join','island | test',args=>join(args[0]??''),{suggest:(_args,index)=>index===0?['island','test']:[]});
    t.register('join.island','Development Island',()=>join('island'));
    t.register('join.test','Temporary Test World',()=>join('test'));
    const onOff=(value:string|undefined,current:boolean)=>{if(value===undefined)return !current;if(value!=='on'&&value!=='off')throw Error('Use on or off');return value==='on';},switches=()=>['on','off'];
    t.register('testmode','on | off | status · flight, god mode, endless stamina, time, weather, teleport',args=>this.testMode(args[0]??'status'),{suggest:(_args,index)=>index===0?['on','off','status']:[]});
    t.register('fly','on | off · fly with WASD, Space up, Crouch down, Shift fast',args=>{const on=onOff(args[0],this.flyMode);if(on!==this.flyMode)this.dev('fly');return on?'Flight on':'Flight off';},{...test,suggest:switches});
    t.register('stamina','on | off · endless stamina',args=>{this.endlessStamina=onOff(args[0],this.endlessStamina);return this.endlessStamina?'Endless stamina on':'Endless stamina off';},{...test,suggest:switches});
    t.register('time','0–24 | dawn | day | noon | evening | sunset | night',args=>{const hours:Record<string,number>={dawn:6.4,day:10,noon:12,evening:17.5,sunset:17.7,night:0},value=args[0]??'',hour=Object.hasOwn(hours,value)?hours[value]!:value===''?NaN:Number(value.replace(':30','.5').replace(':00',''));if(!Number.isFinite(hour)||hour<0||hour>24)throw Error('Use 0–24, dawn, day, noon, evening, sunset or night');this.simulation.state.timeOfDay=hour%24;},{...fixture,suggest:(_args,index)=>index===0?['dawn','day','noon','evening','sunset','night']:[]});
    t.register('timespeed','0–200 · 1 is normal, 0 stops the day',args=>{const value=Number(args[0]);if(args[0]===undefined||!Number.isFinite(value)||value<0||value>200)throw Error('Use 0–200');this.timeMultiplier=value;return `Day runs ${value}×`;},{...test,suggest:(_args,index)=>index===0?['0','1','20','100']:[]});
    t.register('day','Set daytime',()=>this.dev('day'),test);
    t.register('night','Set nighttime',()=>this.dev('night'),test);
    t.register('give','<item> [1–1000] | resources | buildkit',args=>{
      if(args[0]==='resources'){for(const id of ['wood','stone','fiber','ore','metal'] as ItemId[])this.simulation.addItem(id,2000);}
      else if(args[0]==='buildkit'){for(const id of ['plan','storage','furnace','workbench1','workbench2','workbench3','campfire','bedroll','generator','powerSwitch','lamp'] as ItemId[])this.simulation.addItem(id,1);}
      else{const id=items().find(item=>item.toLowerCase()===(args[0]??'').toLowerCase()),count=args[1]===undefined?1:Number(args[1]);if(!id||!isItemId(id)||!Number.isSafeInteger(count)||count<1||count>1000||args.length>2)throw Error('Use give <item> [1–1000]');this.devGive(id,count);return;}
      this.syncHeld();this.ui.refreshInventory();
    },{...fixture,suggest:(args,index)=>index===0?[...items(),'resources','buildkit']:index===1&&args[0]!=='resources'&&args[0]!=='buildkit'?['1','10','100','1000']:[]});
    t.register('spawn','<station>',args=>{if(!STATION_KINDS.includes(args[0] as StationKind))throw Error('Unknown station');const p=this.dropPosition();return this.placeStation(args[0] as StationKind,new THREE.Vector3(p.x,p.y,p.z),0,true)?.id;},{...fixture,suggest:(_args,index)=>index===0?STATION_KINDS:[]});
    const places=(_args:readonly string[],index:number)=>index===0?['spawn',...Object.keys(TEST_BIOMES),...(this.worldSurvival?.pois??[]).map(p=>p.id)]:[];
    const teleport=(args:string[])=>this.testTeleport((args[0]??'').toLowerCase());
    t.register('teleport','spawn | <biome> | <landmark> · names: places',teleport,{...fixture,suggest:places});
    t.register('tp','spawn | <biome> | <landmark> · short for teleport',teleport,{...test,suggest:places});
    t.register('places','Landmarks and biomes you can teleport to',()=>{const here=this.simulation.state.player.position,rows=this.worldSurvival.pois.map(poi=>({poi,far:Math.hypot(poi.position.x-here.x,poi.position.z-here.z)})).sort((a,b)=>a.far-b.far).map(({poi,far})=>`${poi.id}  ${poi.name} · ${far.toFixed(0)} m`);return ['spawn',`biomes: ${Object.keys(TEST_BIOMES).join(', ')}`,...rows].join('\n');},test);
    t.register('weather','clear | rain | fog | storm',args=>{if(!WEATHER.includes(args[0] as typeof WEATHER[number]))throw Error('Unknown weather');const w=ensureProgression(this.simulation.state).weather;w.kind=args[0] as typeof w.kind;w.remaining=300;},{...fixture,suggest:(_args,index)=>index===0?WEATHER:[]});
    t.register('heal','Restore all vitals',()=>this.dev('heal'),test);
    t.register('god','on | off · no damage, hunger or thirst',args=>{const on=onOff(args[0],this.godMode);if(on!==this.godMode)this.dev('god');return on?'God mode on':'God mode off';},{...test,suggest:switches});
    t.register('noclip','Toggle flight mode',()=>this.dev('fly'),test);
    t.register('status','Version and session',()=>`Tideland ${DISPLAY_VERSION} · ${DISPLAY_BUILD} · ${this.testingSessionDirty?'SAVES LOCKED':'Normal session'}`);
    t.register('worldart','sites | enable | disable | stats · temporary v4 world-art preview',async args=>{
      const action=args[0]??'stats';
      if(action==='go'){
        if(args.length<2||args.length>3)throw Error('Use worldart go <site> [view]');
        this.testingSessionDirty=true;await this.setWorldArtPreview('enable');
        const sites=await this.setWorldArtPreview('sites') as unknown as {id:string;biome:string;views:{id:string;from:{x:number;y:number;z:number};to:{x:number;y:number;z:number}}[]}[];
        const site=sites.find(candidate=>candidate.id===args[1]);if(!site)throw Error(`Unknown site. Available: ${sites.map(candidate=>candidate.id).join(', ')}`);
        const view=site.views.find(candidate=>candidate.id===args[2])??(args[2]?undefined:site.views[0]);if(!view)throw Error(`Unknown view. Available: ${site.views.map(candidate=>candidate.id).join(', ')}`);
        this.player.teleport({x:view.from.x,y:view.from.y-PLAYER.EYE_HEIGHT,z:view.from.z});this.simulation.state.player.position={x:view.from.x,y:view.from.y-PLAYER.EYE_HEIGHT,z:view.from.z};
        const dx=view.to.x-view.from.x,dy=view.to.y-view.from.y,dz=view.to.z-view.from.z;this.player.yaw=Math.atan2(-dx,-dz);this.player.pitch=Math.atan2(dy,Math.hypot(dx,dz));this.player.renderCamera(1);
        return `World art · ${site.id} · ${view.id} · ${site.biome}`;
      }
      if(args.length>1||!['sites','enable','disable','stats'].includes(action))throw Error('Use worldart sites, enable, disable, stats or go <site> [view]');
      if(!this.activeWorld||this.developmentIslandActive||!this.simulation.testingMode||!this.environment)throw Error('World art preview requires the isolated Temporary Test World');
      if(action==='enable')this.testingSessionDirty=true;
      return JSON.stringify(await this.setWorldArtPreview(action as 'sites'|'enable'|'disable'|'stats'));
    },{...test,suggest:(args,index)=>index===0?['sites','enable','disable','stats','go']:index===1&&args[0]==='go'?['forest','coast','meadow','camp','workshop','alpine','arid']:[]});
    t.register('save','Save current world',()=>this.save()?'Saved':'Save refused');
    t.register('load','Continue saved world',async()=>{const slot=latestSaveSlot(),saved=slot!==null?loadGame(slot):null;if(!saved||slot===null)throw Error('No valid save');this.terminal.close(false);await this.start(saved.seed,saved,slot);});
  }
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
    try{const library=this.v4Surfaces,[wood,steel,bark]=await Promise.all((['wood','steel','bark'] as const).map(slot=>library.pair(slot)));this.environment.useAuthoredDriftwood(wood!,bark!);return rainCollector({wood:wood!,steel:steel!,stone:this.environment.campStone()},this.environment.windUniformsForShowcase().time,this.environment.wetness);}
    catch(error){console.warn('Driftwood and rain barrel surfaces unavailable; keeping the simple models.',error);return undefined;}
  }
  private createWaterSources(collector?:()=>THREE.Group){
    const rand=randomSource(this.simulation.state.seed+40391),positions:Vec3[]=[];
    const tryAdd=(x:number,z:number)=>{const y=this.environment.heightAt(x,z);if(y<2||y>31||this.environment.terrain.slopeAt(x,z)>.5||positions.some(p=>Math.hypot(p.x-x,p.z-z)<34))return false;positions.push({x,y,z});return true;};
    const p=this.environment.spawn,nearAngle=rand()*Math.PI*2;tryAdd(p.x+Math.cos(nearAngle)*10,p.z+Math.sin(nearAngle)*10);
    const span=this.environment.terrain.generation===5?this.environment.terrain.size*.78:510,target=this.environment.terrain.generation===5?14:9;
    for(let tries=0;tries<6000&&positions.length<target;tries++){const x=(rand()-.5)*span,z=(rand()-.5)*span;if(Math.hypot(x-p.x,z-p.z)<28)continue;tryAdd(x,z);}
    positions.forEach((position,index)=>{
      const g=new THREE.Group();g.position.set(position.x,position.y,position.z);g.rotation.y=rand()*Math.PI*2;
      if(collector){g.add(collector());g.name='Rain collector';this.scene.add(g);this.rainBarrels.push(g);}else{
      const barrelMat=new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(.51,.12,.34+rand()*.08),roughness:.84,metalness:.22}),ringMat=new THREE.MeshStandardMaterial({color:'#444943',metalness:.62,roughness:.48});
      const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.43,.4,.88,20,1,true),barrelMat);barrel.position.y=.44;barrel.castShadow=true;g.add(barrel);
      for(const h of [.08,.78]){const ring=new THREE.Mesh(new THREE.TorusGeometry(.415,.024,6,20),ringMat);ring.rotation.x=Math.PI/2;ring.position.y=h;g.add(ring);}
      const water=new THREE.Mesh(new THREE.CircleGeometry(.39,20),new THREE.MeshStandardMaterial({color:'#6096a3',roughness:.15,metalness:.35}));water.rotation.x=-Math.PI/2;water.position.y=.70;g.add(water);this.scene.add(g);this.rainBarrels.push(g);}
      const id=`rain-collector-${index}`;this.physics.setStructure(id,[{position:{x:position.x,y:position.y+.44,z:position.z},halfExtents:{x:.43,y:.44,z:.43},rotation:g.rotation.y}]);this.interactions.register({id,kind:'water',object:g,position:()=>g.position,enabled:()=>true,info:()=>({title:'Rain collector',action:'DRINK FRESH WATER',key:keyLabel(this.settings.keybinds.interact),detail:'A little kindness left behind.'}),interact:()=>{this.simulation.state.player.stats.thirst=Math.min(100,this.simulation.state.player.stats.thirst+35);this.ui.notify('Hydration +35');this.audio.play('eat');}});
    });
  }
  /** CP04: listener from the world camera, world emitters, shore probe and wildlife vocals. Reads state only; never writes gameplay or save data. */
  private updateAudio(dt:number,playing:boolean){
    this.camera.getWorldPosition(this.audioListener);this.camera.getWorldDirection(this.audioForward);
    this.audio.setListener(this.audioListener,this.audioForward);
    const world=!!this.activeWorld&&!!this.wildlife;this.audio.setWorldActive(world);
    if(world){
      this.audio.setOcclusionSampler(this.terrainHeightAt);
      const torchLit=playing&&this.activeItem()==='torch';if(torchLit)this.torchLight.getWorldPosition(this.audioTorch);
      this.worldAudio.update({dt,listener:this.audioListener,stations:ensureProgression(this.simulation.state).stations,actors:this.wildlife.actors,heightAt:this.terrainHeightAt,torchLit,torchPosition:torchLit?this.audioTorch:undefined});
    }else{this.audio.setOcclusionSampler(null);this.worldAudio.reset();}
    this.audio.update(dt);
  }
  private footstepSurface():FootstepSurface{
    const p=this.simulation.state.player.position;
    // Player-built floors/foundations get a dry timber transient; natural ground
    // maps the procedural biome to distinct sand/grass/forest/rock profiles.
    const onTimber=this.simulation.state.structures.some(s=>{if(!['foundation','floor','roof'].includes(s.pieceType))return false;const dx=Math.abs(s.position.x-p.x),dz=Math.abs(s.position.z-p.z);return dx<1.55&&dz<1.55&&Math.abs(p.y-s.position.y)<1.25;});
    if(onTimber)return 'wood';
    const biome=this.environment.biomeAt(p.x,p.z);
    if(biome==='COAST')return 'sand';
    if(biome==='ROCKY UPLAND'||biome==='ROCKY MOUNTAIN'||biome==='SNOW / ALPINE')return 'rock';
    if(biome==='FOREST'||biome==='TEMPERATE FOREST')return 'forest';
    return 'grass';
  }
  private tutorial(){
    const state=this.simulation.state,progress=ensureProgression(state),waypoint=progress.waypoint,language=this.settings.language;
    const urgent=urgentSurvivalHint(language,{water:state.player.stats.thirst,food:state.player.stats.hunger,cold:this.currentColdExposure});
    if(urgent)return urgent;
    if(this.stationPlacement)return language==='cs'?`${STATIONS[this.stationPlacement.kind].name} · LMB: umístit · R: otočit · ${this.stationPlacement.valid?'HOTOVO':'Zamiř na volné místo'}`:`${STATIONS[this.stationPlacement.kind].name} · LMB place · R rotate · ${this.stationPlacement.valid?'READY':'Aim at a clear surface'}`;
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
  private get menuShown():boolean{return !this.benchmarkRun&&!this.benchmarkPreviewCamera&&(this.screen==='menu'||(this.screen==='settings'&&!this.activeWorld));}
  private updateMenuCamera(dt=0){
    if(this.benchmarkPreviewCamera){const route=this.benchmarkPreviewCamera;this.camera.position.copy(route.positions.getPointAt(.2));this.camera.lookAt(route.targets.getPointAt(.2));this.camera.fov=this.benchmarkPreviewPrior?.cameraFov??this.camera.fov;this.camera.updateProjectionMatrix();return;}
    const backdrop=this.settings.menuBackdrop;
    if(this.menuScene.prepare(this.environment.seed,backdrop,()=>this.benchmarkScenery(this.environment.nodes.filter(node=>node.kind==='tree'),this.environment.colliders.map(box=>({position:box.position,halfExtents:box.halfExtents}))))){this.menuScene.place(this.camera,this.menuStill?0:dt);return;}
    if(this.menuBackdropKey!==backdrop){const spawn=this.environment.spawn,focus=new THREE.Vector3(spawn.x,spawn.y,spawn.z);let cameraOffset=new THREE.Vector3(29,9,25),targetOffset=new THREE.Vector3(-25,10,-60);
      if(backdrop==='forest'){let chosen:ResourceNode|undefined,best=Infinity;for(const node of this.environment.nodes){if(node.kind!=='tree'||!this.environment.biomeAt(node.position.x,node.position.z).includes('FOREST'))continue;const distance=Math.hypot(node.position.x-spawn.x,node.position.z-spawn.z);if(distance>22&&distance<best){best=distance;chosen=node;}}if(chosen){focus.set(chosen.position.x,chosen.position.y,chosen.position.z);cameraOffset.set(20,9,24);targetOffset.set(0,4,-26);}}
      else if(backdrop==='highlands'){let highest=-Infinity;const half=this.environment.terrain.halfSize;for(let x=-half+70;x<half-70;x+=90)for(let z=-half+70;z<half-70;z+=90){const h=this.environment.heightAt(x,z);if(h>highest){highest=h;focus.set(x,h,z);}}cameraOffset.set(78,25,54);targetOffset.set(0,8,-80);}
      else if(backdrop==='wreck'){const wreck=this.worldSurvival.pois.find(poi=>poi.kind===5);if(wreck){focus.set(wreck.position.x,wreck.position.y,wreck.position.z);cameraOffset.set(27,13,32);targetOffset.set(0,6,-16);}}
      this.menuCameraPosition.set(focus.x+cameraOffset.x,this.environment.heightAt(focus.x+cameraOffset.x,focus.z+cameraOffset.z)+cameraOffset.y,focus.z+cameraOffset.z);this.menuCameraTarget.set(focus.x+targetOffset.x,focus.y+targetOffset.y,focus.z+targetOffset.z);this.menuBackdropKey=backdrop;
    }
    this.camera.position.copy(this.menuCameraPosition);if(this.settings.menuMotion){this.camera.position.x+=Math.sin(this.elapsed*.085)*.42;this.camera.position.y+=Math.sin(this.elapsed*.19)*.12;this.camera.position.z+=Math.cos(this.elapsed*.07)*.24;}this.camera.lookAt(this.menuCameraTarget);
  }
  private frame(timestamp:number){
    if(this.menuShown&&!this.loading&&!this.menuScene.due(timestamp,this.menuStill))return;const rawInterval=this.last?timestamp-this.last:0;this.performanceMonitor.push(timestamp);const dt=Math.min(rawInterval/1000,.1);this.last=timestamp;if(!this.environment||this.loading||this.worldStartFailed)return;this.frameCount++;this.elapsed+=dt;this.frameMs=THREE.MathUtils.lerp(this.frameMs,dt*1000,.04);this.fps=1000/Math.max(this.frameMs,1);this.cooldown=Math.max(0,this.cooldown-dt);
    const playing=this.screen==='playing',running=(playing||this.screen==='inventory'||this.screen==='station')&&!this.developmentMaterialPaletteReturn;
    if(this.pendingHit){if(!playing)this.pendingHit=null;else{this.pendingHit.remaining-=dt;if(this.pendingHit.remaining<=0){const {node,strike}=this.pendingHit;this.pendingHit=null;const p=this.simulation.state.player.position;if(Math.hypot(p.x-node.position.x,p.z-node.position.z)<=PLAYER.INTERACT_DISTANCE+node.scale){this.cooldown=0;this.gather(node,false,strike);
      // A refused hit (full inventory) keeps the normal cadence instead of swinging and warning every contact.
      if(this.cooldown<=0)this.cooldown=.62;}}}}
    if(running&&this.activeWorld){
      if(this.reloadRemaining>0&&playing&&!this.capturePaused){const slot=this.reloadSlot,stack=this.simulation.state.inventory[slot];if(slot!==this.simulation.state.activeSlot||!stack||!isFirearm(stack.itemId)){this.reloadRemaining=0;this.reloadSlot=-1;}else{this.reloadRemaining=Math.max(0,this.reloadRemaining-dt);if(this.reloadRemaining===0){const weapon=FIREARMS[stack.itemId],amount=roundsToLoad(stack,this.simulation.count(weapon.ammoItemId),weapon);if(amount>0&&this.simulation.removeItem(weapon.ammoItemId,amount)){stack.loadedAmmo=loadedRounds(stack,weapon)+amount;this.ui.notify(`Reloaded · ${loadedRounds(stack,weapon)} / ${weapon.magazineSize}`);this.save(false,false);}else this.ui.notify('Reload interrupted · no reserve ammunition');this.reloadSlot=-1;}}}
      this.accumulator+=this.capturePaused?0:dt;let steps=0;while(this.accumulator>=1/60&&steps<6){if(this.flyMode)this.tickFly(1/60,playing);else this.player.tick(1/60,this.simulation.state,playing);this.simulation.tick(1/60,this.flyMode?false:this.player.sprinting);if(this.endlessStamina)this.simulation.state.player.stats.stamina=100;if(this.godMode){const stats=this.simulation.state.player.stats;stats.health=stats.hunger=stats.thirst=stats.stamina=100;}this.accumulator-=1/60;steps++;}
      if(playing&&!this.capturePaused)this.wildlife.update(dt,this.simulation.state.player.position,(x,z)=>this.environment.heightAt(x,z),(amount,sourceId,type='melee')=>{const result=this.applyPlayerDamage({amount,type,sourceId});if(result.ok&&!result.killed)this.audio.play('error');},actor=>this.wildlifeHasLineOfSight(actor),actor=>this.scavengerRaidTarget(actor),(id)=>{const structure=this.simulation.state.structures.find(entry=>entry.id===id);if(!structure)return;const grade=structureGrade(structure),result=this.damageStructure(id,scavengerRaidDamage(grade));this.audio.combat(grade==='wood'?'wood':'stone',.48,structure.position);if(result.ok&&result.removedIds?.includes(id))this.ui.notify('Homestead door breached · hostile scavenger entered');});
      if(playing&&!this.capturePaused)this.updateHomesteadSecurity(this.elapsed);
      if(playing&&!this.capturePaused&&this.arrows.length)this.updateArrows(dt);
      if(playing&&!this.capturePaused){const state=this.simulation.state,p=state.player.position,generation=state.worldGeneration??1,revision=state.worldRevision??1,toxic=toxicExposureAt(p,this.worldSurvival.pois,generation,revision);this.currentToxicExposure=toxic;if(toxic>0){if(!this.insideToxicZone)this.ui.notify('Contaminated battery runoff · protective hood recommended');this.insideToxicZone=true;this.toxicExposureSeconds+=dt;if(this.toxicExposureSeconds>=1){this.toxicExposureSeconds-=1;this.damagePlayer(1.6*toxic,'toxic relay contamination');}}else{if(this.insideToxicZone)this.ui.notify('Clear air · contamination exposure ended');this.insideToxicZone=false;this.toxicExposureSeconds=0;}const weather=ensureProgression(state).weather.kind,cold=coldExposureAt(this.environment.terrain.climateAt(p.x,p.z),state.timeOfDay,weather,generation,revision);this.currentColdExposure=cold;if(cold>.18){if(!this.insideColdZone)this.ui.notify(this.settings.language==='cs'?'Silný alpský chlad · doporučena zateplená bunda':'Severe alpine cold · insulated jacket recommended');this.insideColdZone=true;this.coldExposureSeconds+=dt;if(this.coldExposureSeconds>=1){this.coldExposureSeconds-=1;this.damagePlayer(1.25*cold,'cold exposure');}}else{if(this.insideColdZone)this.ui.notify(this.settings.language==='cs'?'Opustil jsi chladnou oblast · expozice skončila':'Shelter from the cold · exposure ended');this.insideColdZone=false;this.coldExposureSeconds=0;}}
      if(this.timeMultiplier!==1)this.simulation.state.timeOfDay=(this.simulation.state.timeOfDay+dt*(this.timeMultiplier-1)*24/1800)%24;
      if(this.player.grounded&&this.environment.heightAt(this.simulation.state.player.position.x,this.simulation.state.player.position.z)>.12)this.lastSafeGrounded={...this.simulation.state.player.position};
      if(!this.godMode&&this.simulation.state.player.position.y<-.5)this.simulation.damagePlayer(dt*3,'deep-water');
      if(this.simulation.state.player.position.y<-9){this.player.teleport(this.environment.spawn);this.ui.notify('The current carried you back to shore');}
      if(this.simulation.state.player.stats.health<=0)this.handleDeathLifecycle('survival');
      this.player.renderCamera(this.accumulator/(1/60));
      this.autoSave+=dt;if(this.autoSave>60){if(this.activeSaveSlot!==null)this.save(false,false);this.autoSave=0;}
      if(this.screen==='playing'){this.updateBuild();this.interactionOccluders.length=0;this.interactionOccluders.push(this.groundMesh);const interactionTarget=this.interactions.current?.object;for(const object of this.structures.objects.values())if(object!==interactionTarget)this.interactionOccluders.push(object);this.interactions.update(this.camera,PLAYER.INTERACT_DISTANCE,this.interactionOccluders);if(this.leftDown&&!this.building&&this.interactions.current?.kind==='resource'&&this.cooldown<=0)this.use();}
      else this.structures.preview(null);
      const bowDraw=this.bowDrawStarted===null?0:Math.min(1,(performance.now()-this.bowDrawStarted)/1150),reloadProgress=this.reloadRemaining>0?1-this.reloadRemaining/(FIREARMS[this.activeItem() as keyof typeof FIREARMS]?.reloadSeconds??1):0;
      this.held.update(dt,this.player.speed,this.player.sprinting,this.player.crouching,bowDraw,reloadProgress);
    } else if(this.screen==='menu'||(this.screen==='settings'&&!this.activeWorld)){
      this.updateMenuCamera(dt);
    }
    if(this.developmentMaterialPaletteReturn)this.applyDevelopmentMaterialPaletteCamera();
    if(this.benchmarkRun)this.applyBenchmarkCamera(timestamp);
    this.projection.update(dt,playing&&this.player.sprinting,this.settings.cameraShake,this.reducedMotionQuery.matches);
    this.coastShowcase?.update(this.camera.position);
    const menuState=this.menuShown?this.menuScene.advance(this.menuStill?0:dt,this.simulation.state):null,scene=menuState??this.simulation.state,hour=menuState?.timeOfDay??this.simulation.state.timeOfDay;
    this.environment.atmosphere.setSubmerged(this.activeWorld?this.camera.position.y:1);this.environment.update(dt,hour,this.camera.position,this.camera.fov,this.camera);const weather=this.weather.update(running||!!this.benchmarkRun||(menuState&&!this.menuStill)?dt:0,scene,this.environment.atmosphere,this.camera.position,this.settings.quality,this.terrainHeightAt,this.rainSurfaceAt,this.settings.weatherEffectsQuality);this.currentWetness=weather.surfaceWetness;this.weather.setView(this.renderer.domElement.height,this.camera.fov);updateSkyReflection(this.environment.atmosphere,weather.rain,this.simulation?.state.player.position??this.camera.position);this.environment.setWeatherWetness(weather.surfaceWetness,weather.storm);this.worldSurvival.setWeatherWetness(weather.surfaceWetness,weather.storm);this.stationRenderer.setWeatherWetness(weather.surfaceWetness,weather.storm);this.structures.setWeatherWetness(weather.surfaceWetness,weather.storm);this.environment.windStrength=weather.wind;this.updateTestBadge();this.birds?.update(running||!!this.benchmarkRun||this.screen==='menu'?dt:0,this.environment.atmosphere.daylightAmount,weather.storm,this.camera.position);this.audio.setWeather(menuState?0:weather.rain,menuState?0:(weather.wind-1)/1.5,menuState?0:weather.storm);this.audio.setBiome(this.environment.biomeAt(this.simulation.state.player.position.x,this.simulation.state.player.position.z));this.updateAudio(dt,playing);if(running&&this.worldSurvival.advanceEvents(this.simulation.state)){this.syncStations();this.ui.notify('Storm passed · washed-ashore salvage is marked on your map');this.save(false,false);}if(this.islandMap.isOpen){const progress=ensureProgression(this.simulation.state);this.islandMap.update(this.simulation.state.player.position,this.player.yaw,progress.waypoint,activeLostPacks(this.simulation.state).map(pack=>pack.position),progress.washedAshore?.resolved?undefined:progress.washedAshore?.position,progress.radioSignal?.resolved?undefined:progress.radioSignal?.position);}this.stationRenderer.update(ensureProgression(this.simulation.state).stations,this.elapsed,this.camera.position,this.homesteadAlarmCores);if(this.openStation){const s=this.station(this.openStation);if(s)this.stationUI.update(s,this.simulation.state.inventory,ensureProgression(this.simulation.state).stations);}this.impactFx.update(dt);this.gatheringFeedback.update(dt,this.camera);this.updateTorchLight(this.screen==='playing');this.debug.update(this.physics,this.simulation.state.structures,this.environment.colliders,this.camera.position,this.terrainHeightAt,()=>[...ensureProgression(this.simulation.state).stations.flatMap(station=>this.stationRenderer.boxes(station)),...this.simulation.state.structures.flatMap(structure=>this.structures.boxes(structure)),...this.worldSurvival.collisionBoxes()]);
    // Keep diagnostics for the complete frame, including the separate viewmodel pass.
    this.renderer.info.autoReset=false;this.renderer.info.reset();
    const px=this.camera.position.x,py=this.camera.position.y,pz=this.camera.position.z,rx=this.camera.rotation.x,ry=this.camera.rotation.y,rz=this.camera.rotation.z;
    if(playing&&this.settings.cameraShake&&this.player.sprinting){const kick=.00115;this.camera.position.x+=Math.sin(this.elapsed*13.7)*kick;this.camera.position.y+=Math.sin(this.elapsed*19.1)*kick*.45;}
    const blur=this.settings.motionBlur&&playing?Math.min(.55,Math.max(0,(this.player.speed-2)*.09)):0;this.canvas.classList.toggle('motion-blur-active',blur>.02);this.canvas.style.setProperty('--motion-blur',`${blur.toFixed(2)}px`);
    this.gpuTimer?.poll();
    const gpuMeasuring=this.gpuTimer?.begin()??false;
    const renderStart=performance.now();
    try{this.postFX.update(hour,weather.blend,weather.storm);this.postFX.setSun(this.environment.atmosphere.sunDirection,this.environment.atmosphere.sunTint,this.environment.atmosphere.sunGlare());this.postFX.render();this.camera.position.set(px,py,pz);this.camera.rotation.set(rx,ry,rz,'YXZ');if(playing){this.held.render(this.renderer);markFirstPlayingFrame(performance.now()-renderStart,this.renderer.info.render.calls,this.renderer.info.render.triangles);}}finally{if(gpuMeasuring)this.gpuTimer?.end();}
    this.uiTimer+=dt;if(this.uiTimer>=.1){this.uiTimer=0;this.updateHudSnapshot(hour);}
    if(this.benchmarkRun)this.advanceBenchmark(timestamp,dt,this.renderer.info.render);
  }
  private updateHudSnapshot(hour:number){
    const state=this.simulation.state,p=state.player.position;const stats=this.renderer.info.render,postDiag=this.postFX.diagnostics(),memInfo=this.renderer.info.memory,gpuDiag=this.gpuTimer?.snapshot();
    const telem=summarizeFrames(this.performanceMonitor.snapshot()),c=this.candidate,slope=this.environment.terrain.slopeAt(p.x,p.z),assetLod=this.ui.diagnosticsVisible?(()=>{const trees=this.environment.generatedTreeModelStats,spatial=this.environment.vegetationSpatialStats,rocks=this.environment.generatedRockModelStats,resourceRocks=this.environment.generatedResourceRockStats,shore=this.environment.generatedShoreModelStats,pebbles=this.environment.generatedShorePebbleStats,nearby=this.environment.nearbyAssetDebug(this.camera.position);return `TREES LOD${trees.lodDistribution.join('/')} [${trees.assets.join(',')||'procedural'}] · SPATIAL ${spatial.cellSizeMeters}m ${spatial.cells} CELL · ${spatial.candidatesLastCull}/${spatial.indexedTrees} CANDIDATES · CULL ${spatial.cullCpuMs.toFixed(2)}ms · ROCKS LOD${rocks.lod} · RESOURCE ROCKS LOD${resourceRocks.lod} (${resourceRocks.instances}) · SHORE LOD${shore.lod} [${shore.asset??'procedural'}] · PEBBLES ${pebbles.batches}/3 · NEARBY ASSET ${nearby?.name??'NONE'} (${nearby?.distance.toFixed(0)??'--'}m)`;})():'';const hud:HUDData={stats:state.player.stats,inventory:state.inventory,activeSlot:state.activeSlot,compass:-THREE.MathUtils.radToDeg(this.player.yaw),biome:this.environment.biomeAt(p.x,p.z),timeOfDay:hour,hazards:{wetness:this.currentWetness,cold:this.currentColdExposure,toxic:this.currentToxicExposure},interaction:!this.building?this.interactions.current?.info()??null:null,build:this.building?{piece:this.buildPiece,valid:c?.valid??false,snapped:c?.snapped??false,reason:c?.reason??'Aim at the ground',cost:Object.entries(PIECES[this.buildPiece].cost).map(([id,n])=>`${n} ${itemName(id as ItemId,this.settings.language)}`).join(' · ')}:null,fps:this.fps,performance:{averageFps:telem.averageFps,averageFrameMs:telem.averageFrameMs,onePercentLow:telem.onePercentLow,p95FrameMs:telem.p95FrameMs,drawCalls:stats.calls,triangles:stats.triangles,width:this.renderer.domElement.width,height:this.renderer.domElement.height,pixelRatio:this.renderer.getPixelRatio(),quality:`${this.settings.quality} · ${this.settings.renderScale.toFixed(2)}×`,vsync:this.settings.vsync,gpu:gpuDiag,memory:{geometries:memInfo.geometries,textures:memInfo.textures,programs:this.renderer.info.programs?.length??0},renderPath:postDiag.renderPath as 'composer'|'direct'},diagnostics:`${this.player.debugText()}\n${this.fps.toFixed(0)} FPS  /  ${this.frameMs.toFixed(1)} MS\n${stats.calls} DRAW CALLS  /  ${stats.triangles.toLocaleString()} TRIANGLES\nPOSITION  ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}\nWORLD GEN  ${state.worldGeneration??1} / ${this.environment.terrain.size} m / ${this.environment.terrain.resolution} GRID\nWORLD SEED  ${state.seed}\nBIOME  ${this.environment.biomeAt(p.x,p.z).toUpperCase()}\nASSET LOD  ${assetLod}\nHEIGHT ${p.y.toFixed(1)} m / SLOPE ${(slope*100).toFixed(0)}%\nLANDING ${this.player.lastLandingSpeed.toFixed(1)} m/s / ${this.player.lastFallDamage} DAMAGE\nENTITIES  ${this.environment.nodes.filter(n=>n.remaining>0).length} NODES / ${state.structures.length} STRUCTURES\nTIME  ${hour.toFixed(2)} / ×${this.timeMultiplier}\nDEV  FLY ${this.flyMode?'ON':'OFF'} / GOD ${this.godMode?'ON':'OFF'}`,tutorial:this.tutorial()};
    this.ui.update(hud,state);
  }

  private benchmarkTiming(mode:BenchmarkMode){const timing=BENCHMARK_MODES[mode];return this.qaBenchmarkMode?{...timing,transitionSeconds:.02,warmupSeconds:.02,measurementSeconds:.08}:{...timing};}
  private benchmarkPrior():BenchmarkPrior{return {time:this.simulation.state.timeOfDay,weather:structuredClone(ensureProgression(this.simulation.state).weather),weatherVisual:this.weather.captureBenchmarkState(),cameraPosition:this.camera.position.toArray(),cameraQuaternion:this.camera.quaternion.toArray(),cameraFov:this.camera.fov,cameraUp:this.camera.up.toArray(),capturePaused:this.capturePaused};}
  private benchmarkFeatures(){
    const terrain=this.environment.terrain,pois=this.worldSurvival.pois,spawn=this.environment.spawn,trees=this.environment.nodes.filter(node=>node.kind==='tree'),coast=pois.filter(poi=>poi.kind===5||poi.kind===6).sort((a,b)=>Math.hypot(a.position.x-spawn.x,a.position.z-spawn.z)-Math.hypot(b.position.x-spawn.x,b.position.z-spawn.z))[0]??pois.find(poi=>this.environment.biomeAt(poi.position.x,poi.position.z)==='COAST')??{position:spawn,name:'Starter shore',id:'starter-shore',kind:0},settlement=pois.find(poi=>poi.kind!==5&&poi.kind!==6)??coast;
    const forest=trees.filter(node=>this.environment.biomeAt(node.position.x,node.position.z)==='TEMPERATE FOREST');let forestAnchor=forest[Math.floor(forest.length/2)]??trees[0];if(forest.length){let best=-1;for(let i=0;i<forest.length;i+=Math.max(1,Math.floor(forest.length/96))){const candidate=forest[i]!,nearby=forest.reduce((count,node)=>count+(Math.abs(node.position.x-candidate.position.x)<32&&Math.abs(node.position.z-candidate.position.z)<32?1:0),0);if(nearby>best){best=nearby;forestAnchor=candidate;}}}
    let high={x:spawn.x,y:this.environment.heightAt(spawn.x,spawn.z),z:spawn.z},max=-Infinity;for(let x=-terrain.halfSize+60;x<terrain.halfSize-60;x+=48)for(let z=-terrain.halfSize+60;z<terrain.halfSize-60;z+=48){const y=this.environment.heightAt(x,z);if(y>max){max=y;high={x,y,z};}}
    return {coast:coast.position,forest:forestAnchor?.position??spawn,settlement:settlement.position,highland:high,trees};
  }
  private benchmarkDirection(scene:BenchmarkSceneDefinition,anchor:Vec3,index:number):{x:number;z:number}{
    if(scene.anchor==='coast'||scene.anchor==='highland'){const length=Math.hypot(anchor.x,anchor.z);if(length>1){const inward=scene.anchor==='coast'?-1:1;return{x:anchor.x/length*inward,z:anchor.z/length*inward};}}
    const angle=(BENCHMARK_SEED*.000173+index*1.791)%(Math.PI*2);return{x:Math.cos(angle),z:Math.sin(angle)};
  }
  private benchmarkScenery(trees:ResourceNode[],colliders:{position:Vec3;halfExtents:Vec3}[]){return {halfSize:this.environment.terrain.halfSize,heightAt:(x:number,z:number)=>this.environment.heightAt(x,z),biomeAt:(x:number,z:number)=>this.environment.biomeAt(x,z),trees:trees.map(node=>({position:node.position,scale:node.scale})),colliders};}
  private buildBenchmarkRoutes(mode:BenchmarkMode,duration=this.benchmarkTiming(mode).measurementSeconds):WorldCameraRoute[]{
    const features=this.benchmarkFeatures(),colliders=[...this.environment.colliders,...this.worldSurvival.collisionBoxes(),...ensureProgression(this.simulation.state).stations.flatMap(station=>this.stationRenderer.boxes(station)),...this.simulation.state.structures.flatMap(structure=>this.structures.boxes(structure))].map(box=>({position:box.position,halfExtents:box.halfExtents}));
    const scenery=this.benchmarkScenery(features.trees,colliders);
    return CINEMATIC_SCENES.map((scene,index)=>sceneryRoute(scene,scenery,duration)??createWorldCameraRoute({scene,anchor:features[scene.anchor],direction:this.benchmarkDirection(scene,features[scene.anchor],index),durationSeconds:duration,halfSize:this.environment.terrain.halfSize,heightAt:(x,z)=>this.environment.heightAt(x,z),trees:features.trees.map(node=>({position:node.position,scale:node.scale})),colliders}));
  }
  /** The hour and weather move to the next scene during its transition only; warm-up and measurement see them fixed. */
  private blendBenchmarkEnvironment(run:BenchmarkRun,timestamp:number){
    const to=CINEMATIC_SCENES[run.scene]!,from=run.scene?CINEMATIC_SCENES[run.scene-1]!:null;if(run.phase!=='transition'||!from){if(this.simulation.state.timeOfDay!==to.timeOfDay)this.setBenchmarkSceneEnvironment(to);return;}
    const t=THREE.MathUtils.smoothstep((timestamp-run.phaseStartedAt)/1000,0,run.transitionSeconds*.9),mix=(a:boolean,b:boolean)=>THREE.MathUtils.lerp(Number(a),Number(b),t),wet=(scene:BenchmarkSceneDefinition)=>scene.weather==='rain'||scene.weather==='storm';
    if(t>=1){this.setBenchmarkSceneEnvironment(to);return;}this.simulation.state.timeOfDay=blendHour(from.timeOfDay,to.timeOfDay,t);
    const weather=ensureProgression(this.simulation.state).weather;weather.kind=t<.5?from.weather:to.weather;weather.remaining=9999;weather.blend=mix(from.weather!=='clear',to.weather!=='clear');weather.rain=mix(wet(from),wet(to));weather.storm=mix(from.weather==='storm',to.weather==='storm');weather.mist=mix(from.weather==='fog',to.weather==='fog');
  }
  private setBenchmarkSceneEnvironment(scene:BenchmarkSceneDefinition){this.simulation.state.timeOfDay=scene.timeOfDay;const weather=ensureProgression(this.simulation.state).weather;weather.kind=scene.weather;weather.remaining=9999;weather.blend=scene.weather==='clear'?0:1;weather.rain=scene.weather==='rain'||scene.weather==='storm'?1:0;weather.storm=scene.weather==='storm'?1:0;weather.mist=scene.weather==='fog'?1:0;}
  /** Both modes measure the fixed island. Build it when the menu holds the player's own world. */
  private async prepareBenchmarkWorld():Promise<boolean>{
    if(!this.activeWorld&&this.environment.seed===BENCHMARK_SEED&&this.previewSave===null)return true;
    if(this.worldStartFailed)return false;
    if(this.activeWorld&&this.activeSaveSlot!==null&&!this.testingSessionDirty&&!this.save(false,false)){this.ui.notify(this.settings.language==='cs'?'Benchmark nezačal: svět se nepodařilo uložit.':'Benchmark not started: your world could not be saved.');return false;}
    this.terminal.close(false);this.loading=true;this.ui.closeBenchmark();this.ui.setLoading(true);
    try{
      await this.leaveDevelopmentPreviews();this.leaveTestingSession();this.ui.setTestingMode(false);this.developmentIslandActive=false;this.ui.setDevelopmentIslandActive(false);this.ui.setDevelopmentWorldPreviewActive(false);this.flyMode=false;this.godMode=false;this.timeMultiplier=1;
      this.activeWorld=false;this.activeSaveSlot=null;this.previewSave=null;this.previewNewGameSeed=null;
      await this.makeWorld(BENCHMARK_SEED);await this.warmUpWorld();return true;
    }catch(error){console.error(error);this.worldStartFailed=true;this.ui.notify('The benchmark island could not be created. Reload to try again.');return false;}
    finally{this.loading=false;this.ui.setLoading(false);}
  }
  private async startBenchmark(mode:BenchmarkMode,captureScreenshots=false){
    if(this.screen!=='menu'||this.benchmarkRun||this.loading)return;
    if(!await this.prepareBenchmarkWorld())return;
    try{const prior=this.benchmarkPrior(),timing=this.benchmarkTiming(mode),routes=this.buildBenchmarkRoutes(mode);this.benchmarkRun={mode,scene:0,phase:'transition',phaseStartedAt:performance.now(),lastTimestamp:0,lastUiUpdate:0,completedSeconds:0,transitionSeconds:timing.transitionSeconds,warmupSeconds:timing.warmupSeconds,measurementSeconds:timing.measurementSeconds,samples:[],allSamples:[],drawSamples:[],triangleSamples:[],results:[],routes,prior,captureScreenshots,screenshots:[],interruptions:[],waitingSince:null};this.capturePaused=true;if(!document.hasFocus())this.interruptBenchmark('focus');this.setBenchmarkSceneEnvironment(CINEMATIC_SCENES[0]!);this.updateBenchmarkProgress(performance.now(),0);}
    catch(error){this.ui.notify(`Benchmark could not prepare the seeded world route: ${error instanceof Error?error.message:String(error)}`);}
  }
  private applyBenchmarkCamera(timestamp:number){const run=this.benchmarkRun;if(!run)return;const route=run.routes[run.scene]!,seconds=Math.max(0,(timestamp-run.phaseStartedAt)/1000),before=run.transitionSeconds+run.warmupSeconds,t=run.phase==='measure'?routePosition('measure',seconds,before,run.measurementSeconds):routePosition('before',run.phase==='transition'?Math.min(seconds,run.transitionSeconds):run.transitionSeconds+seconds,before,run.measurementSeconds);this.blendBenchmarkEnvironment(run,timestamp);this.camera.position.copy(route.positions.getPointAt(t));this.camera.lookAt(route.targets.getPointAt(t));this.camera.fov=run.prior.cameraFov;this.camera.up.fromArray(run.prior.cameraUp);this.camera.updateProjectionMatrix();}
  private updateBenchmarkProgress(timestamp:number,interval:number){const run=this.benchmarkRun;if(!run)return;const definition=CINEMATIC_SCENES[run.scene]!,elapsed=Math.max(0,(timestamp-run.phaseStartedAt)/1000),phaseDuration=run.phase==='transition'?run.transitionSeconds:run.phase==='warmup'?run.warmupSeconds:run.measurementSeconds,totalSeconds=CINEMATIC_SCENES.length*(run.transitionSeconds+run.warmupSeconds+run.measurementSeconds),progress=(run.completedSeconds+Math.min(elapsed,phaseDuration))/totalSeconds,remaining=totalSeconds-run.completedSeconds-Math.min(elapsed,phaseDuration),average=summarizeFrames(run.samples).averageFps;this.ui.showBenchmarkProgress(this.settings.language==='cs'?definition.nameCs:definition.name,run.scene,CINEMATIC_SCENES.length,run.phase,remaining,progress,interval>0?1000/interval:0,average,interval,run.mode);}
  private advanceBenchmark(timestamp:number,_dt:number,renderStats:THREE.WebGLInfo['render']){
    const run=this.benchmarkRun;if(!run)return;if(run.waitingSince!==null&&!this.resumeBenchmark(timestamp))return;
    const elapsed=Math.max(0,(timestamp-run.phaseStartedAt)/1000),definition=CINEMATIC_SCENES[run.scene]!;
    if(run.phase==='measure'){
      const interval=run.lastTimestamp?timestamp-run.lastTimestamp:0;run.lastTimestamp=timestamp;
      if(isSevereFrameGap(interval,this.qaBenchmarkMode?10_000:1000)){this.finishBenchmark(`Severe frame interruption: ${interval.toFixed(0)} ms`);return;}
      if(interval>0){run.samples.push(interval);run.drawSamples.push(renderStats.calls);run.triangleSamples.push(renderStats.triangles);}
    }
    if(timestamp-run.lastUiUpdate>=100||run.lastUiUpdate===0){this.updateBenchmarkProgress(timestamp,run.samples.at(-1)??0);run.lastUiUpdate=timestamp;}
    const phaseDuration=run.phase==='transition'?run.transitionSeconds:run.phase==='warmup'?run.warmupSeconds:run.measurementSeconds;if(elapsed<phaseDuration)return;
    if(run.phase==='transition'){run.phase='warmup';run.phaseStartedAt=timestamp;this.updateBenchmarkProgress(timestamp,0);return;}
    if(run.phase==='warmup'){const cover=this.ui.benchmarkCover();if(cover){this.finishBenchmark(`Scene hidden by the ${cover}`);return;}run.phase='measure';run.phaseStartedAt=timestamp;run.lastTimestamp=timestamp;run.samples=[];run.drawSamples=[];run.triangleSamples=[];this.updateBenchmarkProgress(timestamp,0);return;}
    const metrics=summarizeFrames(run.samples),route=run.routes[run.scene]!;run.allSamples.push(...run.samples);run.results.push({id:definition.id,name:this.settings.language==='cs'?definition.nameCs:definition.name,weather:definition.weather,timeOfDay:definition.timeOfDay,durationSeconds:run.measurementSeconds,metrics,drawCalls:Math.round(run.drawSamples.reduce((a,b)=>a+b,0)/Math.max(1,run.drawSamples.length)),triangles:Math.round(run.triangleSamples.reduce((a,b)=>a+b,0)/Math.max(1,run.triangleSamples.length)),routeLength:route.length,cameraSpeed:route.speed,minimumTerrainClearance:route.minimumTerrainClearance,minimumObstacleClearance:route.minimumObstacleClearance,correctedSamples:route.correctedSamples});
    this.ui.keepBenchmarkPicture(definition.id,this.renderer.domElement);if(run.captureScreenshots)this.captureBenchmarkScene(definition);run.completedSeconds+=run.transitionSeconds+run.warmupSeconds+run.measurementSeconds;
    if(run.scene+1<CINEMATIC_SCENES.length){this.ui.dissolveBenchmark(this.renderer.domElement,Math.min(1.1,run.transitionSeconds*.75));run.scene++;run.phase='transition';run.phaseStartedAt=timestamp;run.lastTimestamp=0;this.updateBenchmarkProgress(timestamp,0);return;}
    this.finishBenchmark();
  }
  private captureBenchmarkScene(scene:BenchmarkSceneDefinition){const run=this.benchmarkRun;if(!run)return;try{const source=this.renderer.domElement,scale=Math.min(1,960/source.width),capture=document.createElement('canvas');capture.width=Math.max(1,Math.round(source.width*scale));capture.height=Math.max(1,Math.round(source.height*scale));const context=capture.getContext('2d');if(!context)throw new Error('2D canvas unavailable');context.drawImage(source,0,0,capture.width,capture.height);const dataUrl=capture.toDataURL('image/webp',.68);if(dataUrl.length<=700_000)run.screenshots.push({sceneId:scene.id,name:this.settings.language==='cs'?scene.nameCs:scene.name,width:capture.width,height:capture.height,dataUrl});}
    catch(error){console.warn(`Optional ${scene.id} capture could not be retained`,error);}}
  private finishBenchmark(invalid?:string){
    const run=this.benchmarkRun;if(!run)return;const prior=run.prior;this.simulation.state.timeOfDay=prior.time;Object.assign(ensureProgression(this.simulation.state).weather,prior.weather);this.weather.restoreBenchmarkState(prior.weatherVisual);this.camera.position.fromArray(prior.cameraPosition);this.camera.quaternion.fromArray(prior.cameraQuaternion);this.camera.fov=prior.cameraFov;this.camera.up.fromArray(prior.cameraUp);this.camera.updateProjectionMatrix();this.capturePaused=prior.capturePaused;this.benchmarkRun=null;
    const protocol=run.mode==='quick'?QUICK_BENCHMARK_PROTOCOL:BENCHMARK_PROTOCOL,protocolVersion=run.mode==='quick'?QUICK_BENCHMARK_PROTOCOL_VERSION:BENCHMARK_PROTOCOL_VERSION,sceneIds=CINEMATIC_SCENES.map(scene=>scene.id).join(','),width=this.renderer.domElement.width,height=this.renderer.domElement.height,pixelRatio=this.renderer.getPixelRatio(),gl=this.renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info') as {UNMASKED_RENDERER_WEBGL:number;UNMASKED_VENDOR_WEBGL:number}|null,renderer=String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)??'Unknown WebGL renderer'),vendor=String(gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL??gl.VENDOR)??'Unknown vendor'),rendererClass=/swiftshader|llvmpipe|softpipe|software/i.test(`${renderer} ${vendor}`)?'software':'hardware-unverified',browser=navigator.userAgent,hardwareSignature=`${navigator.platform}|${vendor}|${renderer}|${browser}`,graphics=graphicsSignature(this.settings),settings=JSON.stringify(graphics),summary=summarizeFrames(run.allSamples),history=readBenchmarkHistory();
    const base:any={id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,protocol,protocolVersion,mode:run.mode,seed:BENCHMARK_SEED,routeVersion:CINEMATIC_ROUTE_VERSION,sceneIds,width,height,pixelRatio,settings,renderer,createdAt:new Date().toISOString(),results:run.results,summary,gameVersion:GAME_VERSION,commit:__TIDELAND_COMMIT__,renderScale:this.settings.renderScale,graphicsPreset:this.settings.quality,vsync:this.settings.vsync,browser,hardwareSignature,rendererClass,measurementType:'animation-frame',classification:rendererClass==='software'?'software-qa':'hardware-unverified',capStatus:this.settings.vsync?'Refresh-capped or unknown · VSync enabled':'Uncapped requested · browser/display scheduling may still cap FPS',validity:invalid?`INVALID · ${invalid}`:this.qaBenchmarkMode?'QA ONLY · accelerated functional run':`VALID · all ${CINEMATIC_SCENES.length} ${run.mode} scenes completed${run.interruptions.length?` · ${run.interruptions.length} interrupted and measured again`:''}`,interruptions:run.interruptions,...(this.qaBenchmarkMode?{qaOnly:true}:{}),...(run.screenshots.length?{screenshots:run.screenshots}:{})};
    if(invalid){this.ui.showBenchmarkResults(base,history);return;}if(this.qaBenchmarkMode){this.ui.showBenchmarkResults(base,history);return;}
    const previous=[...history].reverse().find(record=>record.protocol===base.protocol&&record.protocolVersion===base.protocolVersion&&record.routeVersion===base.routeVersion&&record.mode===base.mode&&record.sceneIds===base.sceneIds&&record.width===base.width&&record.height===base.height&&record.pixelRatio===base.pixelRatio&&record.settings===base.settings&&record.renderer===base.renderer&&record.browser===base.browser&&record.hardwareSignature===base.hardwareSignature),comparison=previous?compareBenchmarks(previous as any,base as any):null;if(comparison)base.comparison={previousId:previous!.id,...comparison};
    storeBenchmarkRecord(base);this.ui.showBenchmarkResults(base,readBenchmarkHistory());
  }
  /**
   * Frames drawn without focus say nothing about the game. Their scene is thrown away and measured again from the start
   * once the player is back, and the report lists it. Too many interruptions, or no return, end the run as INVALID.
   */
  private interruptBenchmark(cause:BenchmarkInterruption['cause']){
    const run=this.benchmarkRun;if(!run||run.waitingSince!==null)return;
    run.waitingSince=performance.now();run.interruptions.push({scene:CINEMATIC_SCENES[run.scene]!.id,cause,phase:run.phase,awayMs:0});
    run.samples=[];run.drawSamples=[];run.triangleSamples=[];run.lastTimestamp=0;
    if(run.interruptions.length>BENCHMARK_MAX_INTERRUPTIONS){this.finishBenchmark(benchmarkInterruptionReason(cause));return;}
    this.ui.setBenchmarkWaiting(true);
  }
  /** True once the run may go on. The current scene starts over, including its warm-up. */
  private resumeBenchmark(timestamp:number):boolean{
    const run=this.benchmarkRun!,last=run.interruptions.at(-1)!,now=performance.now();last.awayMs=Math.round(now-run.waitingSince!);
    if(document.hidden||!document.hasFocus()){if(last.awayMs>BENCHMARK_FOCUS_TIMEOUT_MS)this.finishBenchmark(benchmarkInterruptionReason(last.cause));return false;}
    run.waitingSince=null;run.phase='transition';run.phaseStartedAt=timestamp;run.lastTimestamp=0;this.ui.setBenchmarkWaiting(false);this.updateBenchmarkProgress(timestamp,0);return true;
  }
  private cancelBenchmark(reason:string){if(this.benchmarkRun)this.finishBenchmark(reason);}
  private previewBenchmarkSceneForTest(sceneId:string){
    if(!(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')||this.activeWorld||this.screen!=='menu')throw new Error('Benchmark previews are available only in the isolated development menu world');
    const index=CINEMATIC_SCENES.findIndex(scene=>scene.id===sceneId);if(index<0)throw new Error(`Unknown benchmark scene: ${sceneId}`);
    if(!this.benchmarkPreviewPrior)this.benchmarkPreviewPrior=this.benchmarkPrior();
    const routes=this.benchmarkPreviewRoutes??(this.benchmarkPreviewRoutes=this.buildBenchmarkRoutes('cinematic',BENCHMARK_MODES.cinematic.measurementSeconds)),definition=CINEMATIC_SCENES[index]!,route=routes[index]!;
    this.benchmarkPreviewCamera=route;this.setBenchmarkSceneEnvironment(definition);this.camera.position.copy(route.positions.getPointAt(.2));this.camera.lookAt(route.targets.getPointAt(.2));this.camera.fov=this.benchmarkPreviewPrior.cameraFov;this.camera.updateProjectionMatrix();
    return {sceneId,seed:this.environment.seed,routeVersion:CINEMATIC_ROUTE_VERSION,timeOfDay:this.simulation.state.timeOfDay,weather:ensureProgression(this.simulation.state).weather.kind,routeLength:route.length,cameraSpeed:route.speed,cameraPosition:this.camera.position.toArray(),minimumTerrainClearance:route.minimumTerrainClearance,minimumObstacleClearance:route.minimumObstacleClearance,correctedSamples:route.correctedSamples};
  }
  private restoreBenchmarkPreviewForTest(){if(!this.benchmarkPreviewPrior)return;const prior=this.benchmarkPreviewPrior;this.simulation.state.timeOfDay=prior.time;Object.assign(ensureProgression(this.simulation.state).weather,prior.weather);this.weather.restoreBenchmarkState(prior.weatherVisual);this.camera.position.fromArray(prior.cameraPosition);this.camera.quaternion.fromArray(prior.cameraQuaternion);this.camera.fov=prior.cameraFov;this.camera.up.fromArray(prior.cameraUp);this.camera.updateProjectionMatrix();this.benchmarkPreviewPrior=null;this.benchmarkPreviewRoutes=null;this.benchmarkPreviewCamera=null;}
  private tickFly(dt:number,active:boolean){const keys=this.settings.keybinds,state=this.simulation.state,p=state.player.position;const forward=new THREE.Vector3(-Math.sin(this.player.yaw),0,-Math.cos(this.player.yaw)),right=new THREE.Vector3(Math.cos(this.player.yaw),0,-Math.sin(this.player.yaw)),move=new THREE.Vector3();if(active){move.addScaledVector(forward,Number(this.input.down(keys.forward))-Number(this.input.down(keys.backward)));move.addScaledVector(right,Number(this.input.down(keys.right))-Number(this.input.down(keys.left)));move.y+=Number(this.input.down(keys.jump))-Number(this.input.down(keys.crouch));}if(move.lengthSq()>1)move.normalize();const fast=active&&this.input.down(keys.sprint),speed=fast?34:14,next={x:p.x+move.x*speed*dt,y:p.y+move.y*speed*dt,z:p.z+move.z*speed*dt};this.player.sprinting=fast&&move.lengthSq()>0;this.player.teleport(next);state.player.position={...next};state.player.yaw=this.player.yaw;state.player.pitch=this.player.pitch;}
  private randomWorldSeed(){const data=new Uint32Array(1);crypto.getRandomValues(data);return data[0]!%1_000_000_000;}
  private refreshSaveSlots(){this.ui?.setSaveSlots(listSaveSlots());}
  private firstFreeSaveSlot(){return listSaveSlots().find(save=>!save.exists)?.slot??1;}
  private deleteSaveSlot(slot:number){if(this.loading)return;if(this.testingSessionDirty&&this.activeWorld&&this.activeSaveSlot===slot){this.ui.notify('Leave testing mode before deleting this world');return;}deleteSave(slot);const removed=!listSaveSlots().find(save=>save.slot===slot)?.exists;if(removed&&this.activeSaveSlot===slot)this.activeSaveSlot=null;this.refreshSaveSlots();this.ui.notify(removed?`Save slot ${slot} deleted${this.activeWorld&&this.activeSaveSlot===null?' · autosave disabled for this session':''}.`:`Save slot ${slot} could not be deleted. Browser storage may be unavailable.`);}
  private save(notify=true,allowCreate=true):boolean{if(this.loading||this.worldStartFailed)return false;if(this.testingSessionDirty){if(notify)this.ui.notify(this.settings.language==='cs'?'Testovací relace není ukládána · obnovením stránky se vrátíš k původnímu savu':'Testing session is not saved · reload to return to the original save');return false;}if(!this.activeWorld)return false;if(this.activeSaveSlot===null){if(!allowCreate)return false;this.activeSaveSlot=this.firstFreeSaveSlot();}const success=this.activeSaveSlot!==null&&saveGame(this.simulation.state,this.activeSaveSlot);if(notify)this.ui.notify(success?`World saved to slot ${this.activeSaveSlot}.`:'Storage is full or unavailable. Save could not be written.');this.refreshSaveSlots();return success;}
  /** The best preset with full textures reads the ground at 1024 px per tile. */
  private fineGround(s:Settings):boolean{return s.quality==='ultra'&&s.textureQuality>=2048;}
  private applySettings(s:Settings,persist=false){const previousLeafQuality=Math.min(1024,this.settings.textureQuality);this.settings={...s,keybinds:{...s.keybinds}};this.projection.setBaseFov(s.fov);this.renderer.toneMappingExposure=s.brightness;if(persist&&!this.testingSessionDirty)saveSettings(s);this.ui?.setSettings(s);this.islandMap?.setLanguage(s.language);this.audio?.setSettings(s);this.player?.setSettings(s);this.held.setFov(s.viewmodelFov);const qualityDpr=s.quality==='low'?1:s.quality==='medium'?Math.min(devicePixelRatio,1.25):s.quality==='high'?Math.min(devicePixelRatio,1.6):Math.min(devicePixelRatio,2);this.renderer.setPixelRatio(Math.max(.5,qualityDpr*s.renderScale));this.renderer.shadowMap.enabled=s.shadows;this.postFX.setQuality(s.quality);this.postFX.setUserSettings(s.postProcessing,s.ambientOcclusion,s.bloom);this.environment?.setQuality(s.quality,s.modelQuality);this.worldSurvival?.setQuality(s.modelQuality);void this.environment?.setGroundDetail(this.renderer.capabilities.getMaxAnisotropy(),this.fineGround(s)).catch(error=>console.warn('Finer ground textures unavailable; keeping the current ones.',error));if(this.developmentIslandActive&&previousLeafQuality!==Math.min(1024,s.textureQuality))void this.loadDevelopmentLeafAtlases();this.applyTextureFiltering(s.textureFiltering);this.environment?.setFoliageDensity(s.foliageDensity);this.environment?.setFoliageDistance(s.foliageDistance);this.environment?.atmosphere.setWaterQuality(s.waterQuality);this.environment?.atmosphere.setShadowSettings(s.shadows,s.shadowQuality,s.shadowDistance);if(this.loopStarted)this.configureFrameLoop();this.resize();}
  private resize(){const w=window.innerWidth,h=window.innerHeight;this.projection.resize(w/Math.max(1,h));this.renderer.setSize(w,h);this.postFX.resize(w,h,this.renderer.getPixelRatio());this.held.resize(w,h);}
  private dev(action:string,value?:number){if(!this.simulation)return;if(action==='testing'){this.simulation.testingMode=!this.simulation.testingMode;if(this.simulation.testingMode)this.testingSessionDirty=true;this.ui.setTestingMode(this.simulation.testingMode,this.testingSessionDirty);this.ui.notify(this.simulation.testingMode?(this.settings.language==='cs'?'Testing Mode zapnut · tato relace se neukládá':'Testing Mode enabled · this session will not save'):(this.settings.language==='cs'?'Testing Mode vypnut · ukládání zůstává zamčeno do obnovení stránky':'Testing Mode disabled · saving stays locked until reload'));return;}if(!this.simulation.testingMode){this.ui.notify(this.settings.language==='cs'?'Nejdřív zapni Testing Mode':'Enable Testing Mode first');return;}if(action.startsWith('cycleAsset:')){this.devCycleAsset(action.slice('cycleAsset:'.length));return;}if(action==='unlock'){ensureTech(this.simulation.state).unlocked=[...TECH_NODE_IDS];this.ui.notify(this.settings.language==='cs'?'Odemčeny všechny výzkumy':'All research unlocked');return;}if(action.startsWith('weather:')){const kind=action.slice(8);if(WEATHER.includes(kind as typeof WEATHER[number])){const weather=ensureProgression(this.simulation.state).weather;weather.kind=kind as typeof weather.kind;weather.remaining=300;this.ui.notify(`Weather: ${kind}`);}return;}if(action==='buildToggle'){this.simulation.testingFreeBuild=Boolean(value);return;}if(action==='upgradeToggle'){this.simulation.testingNoCostUpgrades=Boolean(value);return;}if(action==='repairToggle'){this.simulation.testingInstantRepair=Boolean(value);return;}if(action==='buildkit'){for(const id of ['wood','stone','fiber','metal','plan','storage','furnace','workbench1','workbench2','workbench3','campfire','bedroll','generator','powerSwitch','lamp','homesteadCore'] as ItemId[])this.simulation.addItem(id, id==='wood'||id==='stone'||id==='fiber'||id==='metal'?2000:1);this.syncHeld();this.ui.refreshInventory();return;}if(action.startsWith('station:')){const kind=action.slice(8) as StationKind,p=this.dropPosition();let station;if(kind==='recycler'&&STATION_KINDS.includes(kind)){const progress=ensureProgression(this.simulation.state);station=createStation(`station-${this.simulation.state.nextId++}`,kind,p,0);progress.stations.push(station);this.syncStations();}else station=this.placeStation(kind,new THREE.Vector3(p.x,p.y,p.z),0,true);this.ui.notify(station?`Spawned ${STATIONS[kind].name}`:'Station could not be spawned');return;}if(action.startsWith('condition:')){const id=action.slice(10);if(isItemId(id)){for(const stack of this.simulation.state.inventory)if(stack?.itemId===id&&maxDurability(id)>0)stack.condition=maxDurability(id);this.ui.refreshInventory();this.syncHeld();}return;}if(action.startsWith('equip:')){const id=action.slice(6);if(isItemId(id)){let index=this.simulation.state.inventory.findIndex(stack=>stack?.itemId===id);if(index<0){this.devGive(id,1);index=this.simulation.state.inventory.findIndex(stack=>stack?.itemId===id);}if(index>=0){const inventory=this.simulation.state.inventory,old=inventory[0];inventory[0]=inventory[index];inventory[index]=old;this.simulation.selectSlot(0);this.syncHeld();}}return;}if(action.startsWith('weapon:')){const id=action.slice(7);if(id==='salvageRevolver'||id==='fieldShotgun'){const weapon=FIREARMS[id];this.devGive(id,1);this.devGive(weapon.ammoItemId,weapon.magazineSize*8);const slot=this.simulation.state.inventory.find(stack=>stack?.itemId===id);if(slot){slot.loadedAmmo=weapon.magazineSize;slot.condition=maxDurability(id)||undefined;}this.dev(`equip:${id}`);}return;}if(action==='resources'){for(const id of ['wood','stone','fiber','ore','metal','sulfurOre','hqMetalOre','berries'] as ItemId[])this.simulation.addItem(id,id==='berries'?30:id==='hqMetalOre'?200:2000);this.ui.notify('Development resources added');}if(action==='plan'){this.simulation.addItem('plan',1);this.ui.notify('Development building plan added');this.syncHeld();}if(action==='spawn')this.devTeleport('spawn');if(action==='fly'){this.flyMode=!this.flyMode;this.ui.notify(`Fly mode ${this.flyMode?'ON':'OFF'} · WASD + Space/Crouch · Shift fast`);}if(action==='god'){this.godMode=!this.godMode;this.ui.notify(`God mode ${this.godMode?'ON':'OFF'}`);}this.ui.setDevModes(this.flyMode,this.godMode,this.debug.worldBounds,this.debug.grounding,this.debug.shadowCasters,this.debug.lod);if(action==='heal'||action.startsWith('restore:')){const stats=this.simulation.state.player.stats,target=action==='heal'?'all':action.slice(8);if(target==='all'||target==='health')stats.health=100;if(target==='all'||target==='food')stats.hunger=100;if(target==='all'||target==='water')stats.thirst=100;if(target==='all'||target==='stamina')stats.stamina=100;this.ui.notify(target==='all'?'Vitals restored':`${target} restored`);}if(action==='day')this.simulation.state.timeOfDay=10;if(action==='night')this.simulation.state.timeOfDay=0;if(action==='speed')this.timeMultiplier=20;if(action==='normal')this.timeMultiplier=1;if(action==='collisions')this.debug.collisions=!this.debug.collisions;if(action==='sockets')this.debug.sockets=!this.debug.sockets;if(action==='worldBounds')this.debug.worldBounds=!this.debug.worldBounds;if(action==='grounding')this.debug.grounding=!this.debug.grounding;if(action==='shadowCasters')this.debug.shadowCasters=!this.debug.shadowCasters;if(action==='lod')this.debug.lod=!this.debug.lod;this.ui.setDevModes(this.flyMode,this.godMode,this.debug.worldBounds,this.debug.grounding,this.debug.shadowCasters,this.debug.lod);}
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
  private devTeleport(id:string){if(!this.simulation?.testingMode)return;if(id==='spawn'){const home=this.landingPoint();this.player.teleport(home);this.simulation.state.player.position={...home};return;}if(id.startsWith('biome:')){const biome=id.slice(6),node=this.environment.nodes.find(entry=>entry.kind==='tree'&&this.environment.biomeAt(entry.position.x,entry.position.z).toLowerCase().includes(biome));if(!node)return;const p=this.safeSpot(node.position.x,node.position.z)??{x:node.position.x+3,y:this.environment.heightAt(node.position.x+3,node.position.z)+.2,z:node.position.z};this.player.teleport(p);this.simulation.state.player.position=p;return;}if(id.startsWith('asset:')){const asset=id.slice(6);let target:{x:number;y:number;z:number}|undefined;if(asset==='tree'){const node=this.environment.nodes.find(entry=>entry.kind==='tree');if(node)target=node.position;}else if(asset==='rock'){const rock=this.environment.outcropInstances[0];if(rock)target=rock.position;else target=this.environment.nodes.find(entry=>['stone','metal','sulfur','hqmetal'].includes(entry.kind))?.position;}else if(asset==='shipwreck'){const poi=this.worldSurvival.pois.find(entry=>entry.kind===5);if(poi)target=poi.position;}if(!target)return;const offset=asset==='shipwreck'?8:asset==='tree'?4:5,offsetX=asset==='shipwreck'?0:offset,offsetZ=offset,p={x:target.x+offsetX,y:this.environment.heightAt(target.x+offsetX,target.z+offsetZ)+.2,z:target.z+offsetZ};this.player.teleport(p);this.simulation.state.player.position=p;const d=new THREE.Vector3(target.x-p.x,target.y-p.y,target.z-p.z);this.player.yaw=Math.atan2(-d.x,-d.z);this.player.pitch=0;return;}const poi=this.worldSurvival.pois.find(entry=>entry.id===id);if(!poi)return;const p={x:poi.position.x,y:this.environment.heightAt(poi.position.x,poi.position.z+7)+.2,z:poi.position.z+7};this.player.teleport(p);this.simulation.state.player.position=p;this.player.yaw=0;this.player.pitch=0;}
  private async launchDevelopmentIsland(){
    this.developmentStaticPropsReturn=undefined;
    await this.start(DEVELOPMENT_ISLAND.seed,undefined,null,true,true);
    if(this.environment?.developmentIsland&&this.activeWorld&&!this.simulation.state.structures.some(item=>item.id.startsWith('development-island-fixture-'))){
      this.seedDevelopmentConstruction();this.syncStructures();
    }
    // The island opens with the art of the main island; the procedural originals stay one switch away.
    if(this.environment?.developmentIsland&&this.activeWorld)this.ui.showDevelopmentGeometry('candidate',this.setDevelopmentGeometry('candidate'));
  }
  private seedDevelopmentConstruction(){
    const center={x:64,z:61},pieces=[{pieceType:'foundation' as const,x:0,z:0,grade:'wood' as const},{pieceType:'wall' as const,x:0,z:-1.55,grade:'wood' as const},{pieceType:'doorway' as const,x:3,z:0,grade:'wood' as const},{pieceType:'roof' as const,x:0,z:0,grade:'wood' as const},{pieceType:'wall' as const,x:-6,z:0,grade:'stone' as const},{pieceType:'wall' as const,x:6,z:0,grade:'metal' as const}];
    for(const [index,piece] of pieces.entries()){const x=center.x+piece.x,z=center.z+piece.z,ground=this.environment.heightAt(x,z);this.simulation.state.structures.push({id:`development-island-fixture-${piece.grade}-${piece.pieceType}-${index+1}`,pieceType:piece.pieceType,position:{x,y:ground+.16,z},rotation:0,health:250,currentHealth:250,maxHealth:250,grade:piece.grade,createdAt:0});}
  }
  private setDevelopmentStaticProps(show:boolean):string{
    if(!this.developmentIslandActive||!this.environment?.developmentIsland)return this.settings.language==='cs'?'Modely jsou dostupné pouze na Development Islandu.':'Models are available only on the Development Island.';
    const state=this.environment.setDevelopmentStaticPropsVisible(show);
    if(show&&state.visible&&!this.developmentStaticPropsReturn&&this.player&&this.simulation){this.developmentStaticPropsReturn={position:{...this.simulation.state.player.position},yaw:this.player.yaw,pitch:this.player.pitch};const x=64,z=92,p={x,y:this.environment.heightAt(x,z)+2,z};this.player.teleport(p);this.simulation.state.player.position={...p};this.player.yaw=0;this.player.pitch=-.11;this.player.renderCamera(1);}
    else if(!show&&this.developmentStaticPropsReturn&&this.player&&this.simulation){const pose=this.developmentStaticPropsReturn;this.player.teleport(pose.position);this.simulation.state.player.position={...pose.position};this.player.yaw=pose.yaw;this.player.pitch=pose.pitch;this.player.renderCamera(1);this.developmentStaticPropsReturn=undefined;}
    return this.settings.language==='cs'?`${state.visible?'Modely zobrazeny':'Modely skryty'} · ${state.ids.join(', ')} · ${state.triangles.toLocaleString()} trojúhelníků · pouze Development Island`:`${state.visible?'Models shown':'Models hidden'} · ${state.ids.join(', ')} · ${state.triangles.toLocaleString()} triangles · Development Island only`;
  }
  private teleportDevelopmentZone(id:string){if(!this.developmentIslandActive||!this.simulation?.testingMode)return;const zone=developmentZone(id);if(!zone)return;const view=zone.viewPosition??zone.position,p={x:view.x,y:this.environment.heightAt(view.x,view.z)+2,z:view.z};this.player.teleport(p);this.simulation.state.player.position={...p};const dx=zone.focus.x-view.x,dz=zone.focus.z-view.z;this.player.yaw=Math.atan2(-dx,-dz);this.player.pitch=Math.atan2(zone.focus.y-(p.y+PLAYER.EYE_HEIGHT),Math.hypot(dx,dz));this.simulation.state.player.yaw=this.player.yaw;this.simulation.state.player.pitch=this.player.pitch;this.player.renderCamera(1);this.ui.notify(`${this.settings.language==='cs'?'Testovací zóna':'Test zone'} · ${this.settings.language==='cs'?zone.name.cs:zone.name.en}`);}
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
  private runtimeViewmodelAttempted=false;
  /** Production-only V4 viewmodel. A failed asset load leaves the legacy hands untouched. */
  private async ensureRuntimeV4Viewmodel():Promise<void>{
    const qaBuild=import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1';
    // QA builds compare against the legacy hands unless a suite asks for the shipped ones.
    if(this.runtimeViewmodelAttempted||qaBuild&&new URLSearchParams(location.search).get('viewmodel')!=='production')return;
    this.runtimeViewmodelAttempted=true;
    try{
      const {loadRuntimeV4Viewmodel}=await import('../rendering/viewmodel/runtimeV4Viewmodel');
      const rig=await loadRuntimeV4Viewmodel();
      this.viewmodelPrototype=rig;this.held.setOverlay(rig);rig.warmup(this.renderer,this.held.camera);this.held.warmup(this.renderer);
    }catch(error){
      console.warn('V4 first-person model unavailable; keeping the legacy viewmodel.',error);
    }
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
      viewmodelPrototypeForTest:(enabled=true)=>this.setViewmodelPrototype(enabled),
      viewmodelDiagnosticsForTest:()=>this.held.diagnostics(),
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
      audioDiagnosticsForTest:()=>this.audio.diagnostics(),audioEmitForTest:(cueId:string,position?:{x:number;y:number;z:number},volume?:number)=>this.audio.emit({cueId,position,volume}),audioWarmForTest:()=>this.audio.warmCues(),audioCaptureForTest:()=>this.audio.captureStreamForTest(),
      gpuDiagnosticsForTest:()=>({gpu:this.gpuTimer?.snapshot()??null,raf:summarizeFrames(this.performanceMonitor.snapshot()),render:{drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles},memory:{geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,programs:this.renderer.info.programs?.length??0,sceneTextureEstimate:estimateSceneMaterialTextureMemory(this.scene)},renderPath:this.postFX.diagnostics().renderPath}),
      resetFrameIntervalsForTest:()=>this.performanceMonitor.reset(),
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
      benchmarkStateForTest:()=>({active:!!this.benchmarkRun,scene:this.benchmarkRun?.scene??null,phase:this.benchmarkRun?.phase??null,screen:this.screen,activeWorld:this.activeWorld,seed:this.environment.seed,fixedSeed:BENCHMARK_SEED,qaMode:this.qaBenchmarkMode}),
      searchBenchmarkSceneryForTest:(id:string,count?:number)=>searchScenery(CINEMATIC_SCENES.find(scene=>scene.id===id)!,this.benchmarkScenery(this.benchmarkFeatures().trees,[...this.environment.colliders,...this.worldSurvival.collisionBoxes()]),count),previewBenchmarkSceneryForTest:(id:string,path:SceneryPath)=>{const scene=CINEMATIC_SCENES.find(item=>item.id===id)!;this.previewBenchmarkSceneForTest(id);this.benchmarkPreviewCamera=sceneryRoute(scene,this.benchmarkScenery(this.benchmarkFeatures().trees,[...this.environment.colliders,...this.worldSurvival.collisionBoxes()]),20,path);},previewBenchmarkSceneForTest:(id:string)=>this.previewBenchmarkSceneForTest(id),restoreBenchmarkPreviewForTest:()=>this.restoreBenchmarkPreviewForTest(),
      birdsForTest:()=>this.birds?.flocks.map(flock=>({...flock}))??[],setBenchmarkQaModeForTest:(enabled:boolean)=>{if(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')this.qaBenchmarkMode=enabled;},
      stationCandidate:()=>this.stationPlacement,
      stationSmokeForTest:()=>({puffs:this.stationRenderer.smokePuffCount,batches:this.scene.getObjectByName('Batched station smoke')?1:0}),debugForTest:()=>({collisions:!!this.scene.getObjectByName('Rapier collision debug')?.visible,worldBounds:!!this.scene.getObjectByName('World proxy bounds debug')?.visible,worldBoundsBoxCount:((this.scene.getObjectByName('World proxy bounds debug') as THREE.LineSegments|undefined)?.geometry.getAttribute('position')?.count??0)/24,environmentColliderCount:this.environment.colliders.length,grounding:!!this.scene.getObjectByName('World grounding debug')?.visible,shadowCasters:!!this.scene.getObjectByName('World shadow caster debug')?.visible,lod:!!this.scene.getObjectByName('World active LOD debug')?.visible,lodAssetCount:(this.scene.getObjectByName('World active LOD debug') as THREE.LineSegments|undefined)?.userData.assetCount??0,shadowCasterVertexCount:(this.scene.getObjectByName('World shadow caster debug') as THREE.LineSegments|undefined)?.geometry.getAttribute('position')?.count??0}),
      landmarks:()=>this.worldSurvival.pois,worldCollisionBoxesForTest:()=>this.worldSurvival.collisionBoxes(),
      authoredSurfaceFamiliesForTest:()=>{const counts:Record<string,number>={};const collect=(root:THREE.Object3D|null)=>root?.traverse(object=>{if(!(object instanceof THREE.Mesh))return;for(const material of Array.isArray(object.material)?object.material:[object.material]){const family=material.userData.tidelandSurfaceFamily;if(typeof family==='string')counts[family]=(counts[family]??0)+1;}});collect(this.worldSurvival.group);collect(this.environment.root.getObjectByName('Stranded branches')??null);return counts;},
      stationPlace:(kind:StationKind,p:Vec3)=>this.placeStation(kind,new THREE.Vector3(p.x,p.y,p.z),0,true),stationOpen:(id:string)=>{const s=ensureProgression(this.simulation.state).stations.find(x=>x.id===id);if(s){this.openStation=id;this.setScreen('station');this.stationUI.open(s,this.simulation.state.inventory,ensureProgression(this.simulation.state).stations,this.simulation.state.structures,this.stationPoiLabel(s));}},stationBeaconForTest:(id:string)=>{const beacon=this.stationRenderer.objects.get(id)?.getObjectByName('homestead-beacon-light');if(!(beacon instanceof THREE.Mesh))return null;const material=beacon.material;return {color:material instanceof THREE.MeshStandardMaterial?material.emissive.getHexString():null,visible:beacon.visible};},command:(line:string)=>this.terminal.executeForTest(line),
      vegetationCellSizeEvaluationForTest:(cellSize:number)=>this.environment.vegetationCellSizeEvaluation(cellSize,this.camera.position.x,this.camera.position.z),worldArt:()=>({compressedTextures:compressedTextureStats(),landscapeGround:this.environment.landscapeGroundStats,landscapeHorizon:this.environment.landscapeHorizonStats,horizonLayers:this.environment.landscapeHorizonStats.active?3:this.environment.atmosphere.horizon.children.length,horizonTriangles:(()=>{let total=0;this.environment.atmosphere.horizon.traverse(object=>{if(object instanceof THREE.Mesh&&object.visible)total+=(object.geometry.index?.count??object.geometry.getAttribute('position').count)/3;});return total;})(),wreckHullLods:(()=>{const lod=this.worldSurvival.group.getObjectByName('Breakwater Blender shipwreck hull LOD') as THREE.LOD|undefined;return lod?lod.levels.map(level=>({distance:level.distance,visible:level.object.visible})):[];})(),wreckDetailLods:['Breakwater detached wreck section','Breakwater Blender driftwood','Breakwater Blender salvage crate','Breakwater secondary Blender hull LOD','Breakwater Blender cargo drum LOD'].map(name=>{const lod=this.worldSurvival.group.getObjectByName(name) as THREE.LOD|undefined;return{name,levels:lod?.levels.map(level=>({distance:level.distance,visible:level.object.visible}))??[]};}),marshReedShadows:(()=>{const reeds=this.environment.root.getObjectByName('Marsh reeds');return reeds?{cast:reeds.castShadow,receive:reeds.receiveShadow}:null;})(),treeCanopyMasses:(()=>{const mesh=this.environment.root.getObjectByName('Oak canopy masses') as THREE.InstancedMesh|undefined;return mesh?{instances:mesh.count,alphaTest:(mesh.material as THREE.Material).alphaTest}:null;})(),treeFoliageWeatherResponse:this.environment.treeFoliageWeatherResponse,proceduralFoliageWeatherResponse:this.environment.proceduralFoliageWeatherResponse,proceduralFoliageWindResponse:this.environment.proceduralFoliageWindResponse,grassWeatherResponse:this.environment.grassWeatherResponse,treeCanopyShadows:this.environment.root.children.filter((o):o is THREE.InstancedMesh=>o instanceof THREE.InstancedMesh&&(o.name==='Oak canopy'||o.name==='Pine canopy'||o.name==='Oak canopy masses')).some(o=>o.castShadow),generatedTreeCanopyShadows:this.environment.root.children.filter((o):o is THREE.InstancedMesh=>o instanceof THREE.InstancedMesh&&!!o.userData.generatedWorldAsset&&o.name.toLowerCase().includes('canopy')).map(o=>({name:o.name,asset:o.userData.generatedWorldAsset,castShadow:o.castShadow})),treeTrunkShadows:this.environment.root.children.filter((o):o is THREE.InstancedMesh=>o instanceof THREE.InstancedMesh&&(o.name==='Oak trunks'||o.name==='Pine trunks')).some(o=>o.castShadow),generatedTreeModels:this.environment.generatedTreeModelStats,developmentGeometry:this.environment.developmentGeometryDiagnostics,generatedRockModels:this.environment.generatedRockModelStats,generatedRockColliderBounds:this.environment.generatedRockColliderBounds,generatedCliffModels:this.environment.generatedCliffModelStats,cliffInstances:this.environment.cliffInstances,generatedCliffColliderBounds:this.environment.generatedCliffColliderBounds,resourceRockColliderBounds:this.environment.resourceRockColliderBounds,treeColliderBounds:this.environment.treeColliderBounds,generatedShoreModels:this.environment.generatedShoreModelStats,generatedShorePebbles:this.environment.generatedShorePebbleStats,generatedResourceRockModels:this.environment.generatedResourceRockStats,generatedBrokenStone:this.environment.generatedBrokenStoneStats,grassInstances:this.environment.grassInstanceCount,grassChunks:this.environment.grassChunkCount,groundDecals:this.environment.groundDecalStats,outcropInstances:this.environment.outcropInstances,reedInstances:this.environment.reedInstanceCount,marshPoolCount:this.environment.marshPoolCount,rainPuddleCount:this.environment.rainPuddleCount,rainPuddleOpacity:this.environment.rainPuddleOpacity,rainPuddlePositions:this.environment.rainPuddlePositions,marshPoolPositions:this.environment.marshPoolPositions,reedLocations:this.environment.marshReedLocations,understoryLocations:this.environment.understoryLocations,shoreInstances:Object.fromEntries(['Tide-washed pebbles','Stranded branches','Tidal seaweed'].map(name=>{const meshes=this.environment.root.children.filter((object):object is THREE.InstancedMesh=>object instanceof THREE.InstancedMesh&&(object.name===name||object.name.startsWith(`${name} variant `)));return[name,meshes.reduce((count,mesh)=>count+mesh.count,0)];})),shorePebbleVariantCounts:[1,2,3].map(index=>(this.environment.root.getObjectByName(index===1?'Tide-washed pebbles':`Tide-washed pebbles variant ${index}`) as THREE.InstancedMesh|undefined)?.count??0),shorePebbleScaleRange:(()=>{const meshes=this.environment.root.children.filter((object):object is THREE.InstancedMesh=>object instanceof THREE.InstancedMesh&&(object.name==='Tide-washed pebbles'||object.name.startsWith('Tide-washed pebbles variant '))),matrix=new THREE.Matrix4(),scale=new THREE.Vector3();let min=Infinity,max=0;for(const mesh of meshes)for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);matrix.decompose(new THREE.Vector3(),new THREE.Quaternion(),scale);min=Math.min(min,scale.x);max=Math.max(max,scale.x);}return{min,max};})(),shoreLocations:Object.fromEntries(['Tide-washed pebbles','Stranded branches','Tidal seaweed'].map(name=>{const meshes=this.environment.root.children.filter((object):object is THREE.InstancedMesh=>object instanceof THREE.InstancedMesh&&(object.name===name||object.name.startsWith(`${name} variant `)));const matrix=new THREE.Matrix4(),position=new THREE.Vector3();return[name,meshes.flatMap(mesh=>Array.from({length:mesh.count},(_,i)=>{mesh.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);return{x:position.x,y:position.y,z:position.z};}))];})),renderedTrees:this.environment.renderedTreeCount,renderedTreeInstances:this.environment.renderedTreeInstanceCount,vegetationSpatial:this.environment.vegetationSpatialStats,treeCrownScales:this.environment.treeCrownScales,renderedTreeIds:this.environment.renderedTreeIds,fallingTrees:this.environment.fallingTreeCount,trees:this.environment.nodes.filter(n=>n.kind==='tree').map(n=>({id:n.id,position:{...n.position},species:this.environment.nodeObjects.get(n.id)?.userData.species,climate:this.environment.terrain.climateAt(n.position.x,n.position.z)}))}),treeLodForTest:(id:string)=>this.environment.generatedTreeLodForTest(id),wildlife:()=>this.wildlife.actors.map(actor=>({id:actor.id,species:actor.species,archetype:actor.archetype,state:actor.state,position:{...actor.position},home:{...actor.home},health:actor.health,yaw:actor.yaw,awareness:actor.awareness,alerted:actor.alerted,canSeePlayer:actor.canSeePlayer,memorySeconds:actor.memorySeconds,staggerSeconds:actor.staggerSeconds})),
      renderBudget:()=>{const meshes:{name:string;triangles:number;instances:number}[]=[];this.environment.root.traverse(object=>{if(!(object instanceof THREE.Mesh)||!object.visible)return;const materials=Array.isArray(object.material)?object.material:[object.material];if(!materials.some(material=>material.visible&&(!material.transparent||material.opacity>0)))return;const geometry=object.geometry,triangles=(geometry.index?.count??geometry.getAttribute('position')?.count??0)/3,instances=object instanceof THREE.InstancedMesh?object.count:1;if(triangles>0&&instances>0)meshes.push({name:object.name||object.type,triangles:Math.round(triangles*instances),instances});});return meshes.sort((a,b)=>b.triangles-a.triangles);},
      sceneMeshParityForTest:()=>{const meshes:{path:string;name:string;type:string;dynamicEntityId:string|null;position:[number,number,number];triangles:number;instances:number;castShadow:boolean;receiveShadow:boolean;materials:string[]}[]=[];this.scene.traverseVisible(object=>{if(!(object instanceof THREE.Mesh))return;const materials=Array.isArray(object.material)?object.material:[object.material];if(!materials.some(material=>material.visible&&(!material.transparent||material.opacity>0)))return;const geometry=object.geometry,triangles=(geometry.index?.count??geometry.getAttribute('position')?.count??0)/3,instances=object instanceof THREE.InstancedMesh?object.count:1;if(triangles<=0||instances<=0)return;object.updateWorldMatrix(true,false);const position=object.getWorldPosition(new THREE.Vector3()),path:string[]=[];for(let parent=object.parent;parent&&parent!==this.scene;parent=parent.parent)path.push(parent.name||parent.type);const dynamicEntityId=this.wildlife.actorIdForObject(object);meshes.push({path:path.reverse().join(' > ')||'Scene',name:object.name||object.type,type:object.type,dynamicEntityId,position:[position.x,position.y,position.z].map(value=>Math.round(value*1000)/1000) as [number,number,number],triangles:Math.round(triangles*instances),instances,castShadow:object.castShadow,receiveShadow:object.receiveShadow,materials:materials.map(material=>material.name)});});return meshes.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));},
      sceneBudget:()=>{const groups=new Map<string,{owner:string;name:string;triangles:number;instances:number;meshes:number;draws:number;paths:string[]}>();this.scene.traverseVisible(object=>{if(!(object instanceof THREE.Mesh))return;const materials=Array.isArray(object.material)?object.material:[object.material];if(!materials.some(material=>material.visible&&(!material.transparent||material.opacity>0)))return;const geometry=object.geometry,perInstance=(geometry.index?.count??geometry.getAttribute('position')?.count??0)/3,instances=object instanceof THREE.InstancedMesh?object.count:1;if(perInstance<=0||instances<=0)return;let owner=this.scene.name||'Scene';const ancestors:string[]=[];for(let parent=object.parent;parent&&parent!==this.scene;parent=parent.parent){ancestors.push(parent.name||parent.type);if(parent.name&&owner==='Scene')owner=parent.name;}const name=object.name||object.type,key=`${owner}\0${name}`,entry=groups.get(key)??{owner,name,triangles:0,instances:0,meshes:0,draws:0,paths:[]};entry.triangles+=Math.round(perInstance*instances);entry.instances+=instances;entry.meshes++;entry.draws+=Array.isArray(object.material)?Math.max(1,new Set(geometry.groups.map((group:{materialIndex:number})=>group.materialIndex)).size):1;const path=ancestors.reverse().join(' > ')||'Scene';if(entry.paths.length<4&&!entry.paths.includes(path))entry.paths.push(path);groups.set(key,entry);});return Array.from(groups.values()).sort((a,b)=>b.triangles-a.triangles);},
      sceneLayers:()=>this.scene.children.map((root,index)=>{let meshes=0,draws=0,triangles=0;root.traverseVisible(object=>{if(!(object instanceof THREE.Mesh))return;const materials=Array.isArray(object.material)?object.material:[object.material];if(!materials.some(material=>material.visible&&(!material.transparent||material.opacity>0)))return;const perInstance=(object.geometry.index?.count??object.geometry.getAttribute('position')?.count??0)/3,instances=object instanceof THREE.InstancedMesh?object.count:1;if(perInstance<=0||instances<=0)return;meshes++;triangles+=Math.round(perInstance*instances);draws+=Array.isArray(object.material)?Math.max(1,new Set(object.geometry.groups.map((group:{materialIndex:number})=>group.materialIndex)).size):1;});return {index,name:root.name||root.type,type:root.type,children:root.children.length,meshes,draws,triangles};}).filter(root=>root.meshes>0).sort((a,b)=>b.draws-a.draws),
      sockets:(structure:Structure)=>getSockets(structure),
      cameraDebug:()=>this.player.cameraDebug(),
      settingsForTest:(patch:Partial<Settings>)=>this.applySettings({...this.settings,...patch,keybinds:this.settings.keybinds},false),graphicsDeviceInfo:()=>{const gl=this.renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info') as {UNMASKED_RENDERER_WEBGL:number;UNMASKED_VENDOR_WEBGL:number}|null;return{renderer:String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)),vendor:String(gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL??gl.VENDOR)),browser:navigator.userAgent,platform:navigator.platform,dpr:devicePixelRatio,anisotropy:this.renderer.capabilities.getMaxAnisotropy()};},developmentMaterialStats:()=>({targets:{...this.environment.developmentMaterialTargets,structureMeshes:this.structures.developmentStructureMeshCount,equipmentMeshes:this.stationRenderer.developmentEquipmentMeshCount},surfaces:this.environment.developmentRockSurfacePositions,treePositions:this.environment.developmentTreePositions,fixtures:this.environment.root.children.filter(object=>object.userData.developmentMaterialPreview).map(object=>{const point=object.getWorldPosition(new THREE.Vector3()).project(this.camera);return{id:(object.userData.developmentMaterialPreview as {id:string}).id,mode:(object.userData.developmentMaterialPreview as {mode:string}).mode,visible:object.visible,hasColorAttribute:object instanceof THREE.Mesh&&!!object.geometry.getAttribute('color'),world:object.getWorldPosition(new THREE.Vector3()).toArray(),ndc:point.toArray()};}),candidateLoaded:!!this.developmentTextureSet,material:this.developmentTextureSet?.id??null,resolution:this.developmentTextureSet?.quality??null,anisotropy:this.developmentTextureSet?.anisotropy??null,maxAnisotropy:this.renderer.capabilities.getMaxAnisotropy(),candidateTextureCount:this.developmentTextureSet?(['albedo','normal','roughness','ao','metalness'] as const).filter(channel=>!!this.developmentTextureSet![channel]).length:0,candidateUploads:this.developmentTextureSet?(['albedo','normal','roughness','ao','metalness'] as const).filter(channel=>!!this.developmentTextureSet![channel]).map(channel=>({channel,...developmentTextureUploadStatus(this.developmentTextureSet![channel]!)})):[],dimensions:this.developmentTextureSet?(['albedo','normal','roughness','ao','metalness'] as const).filter(channel=>!!this.developmentTextureSet![channel]).map(channel=>{const texture=this.developmentTextureSet![channel]!;return{width:(texture.image as {width:number}).width,height:(texture.image as {height:number}).height};}):[],textureMemoryEstimateBytes:this.developmentTextureSet?.memoryEstimateBytes??0,encoding:this.developmentTextureSet?.encoding??null,requestedEncoding:this.developmentTextureSet?.requestedEncoding??null,fallbackReason:this.developmentTextureSet?.fallbackReason??null,compressedPayloadBytes:this.developmentTextureSet?.compressedPayloadBytes??0,rendererTextureCount:this.renderer.info.memory.textures}),developmentWorldMaterialPreviewStats:()=>({active:!!this.developmentWorldPreviewSets&&!!this.developmentWorldPreviewFoamSets,terrainPair:this.developmentWorldTerrainPair,materials:[...(this.developmentWorldPreviewMaterials?.keys()??[])],targets:this.developmentWorldPreviewTargets??null,waterFoam:{enabled:!!this.developmentWorldPreviewFoamSets,ids:this.developmentWorldPreviewFoamSets?.map(set=>set.id)??[],uploads:this.developmentWorldPreviewFoamSets?.flatMap(set=>[developmentTextureUploadStatus(set.albedo),developmentTextureUploadStatus(set.mask)])??[]},memoryEstimateBytes:(this.developmentWorldPreviewSets?.reduce((sum,set)=>sum+set.memoryEstimateBytes,0)??0)+(this.developmentWorldPreviewFoamSets?.reduce((sum,set)=>sum+set.memoryEstimateBytes,0)??0)}),developmentIsland:()=>({active:this.developmentIslandActive,environmentFlag:this.environment.developmentIsland,environmentSeed:this.environment.seed,environmentName:this.environment.root.name,spawn:{...this.environment.spawn},fixtureStructures:this.simulation.state.structures.filter(item=>item.id.startsWith('development-island-fixture-')).length,allStructures:this.simulation.state.structures.map(item=>item.id),id:DEVELOPMENT_ISLAND.id,seed:DEVELOPMENT_ISLAND.seed,layoutVersion:DEVELOPMENT_ISLAND.layoutVersion,sizeMeters:DEVELOPMENT_ISLAND.sizeMeters,zones:this.environment.developmentIsland?this.environment.root.children.filter(o=>o.userData.developmentZone).map(o=>o.userData.developmentZone):[],cameraTargets:DEVELOPMENT_ZONES.map(zone=>({id:zone.id,view:zone.viewPosition??zone.position,focus:zone.focus})),materialSurfaces:DEVELOPMENT_MATERIAL_SURFACES,playerView:{yaw:this.player.yaw,pitch:this.player.pitch,position:{...this.simulation.state.player.position}},settings:{...this.settings}}),developmentTeleport:(id:string)=>this.teleportDevelopmentZone(id),renderProbeForTest:()=>{const p=this.simulation.state.player.position;return{player:{...p},camera:this.camera.position.toArray(),terrainHeight:this.environment.heightAt(p.x,p.z),waterHeight:this.environment.atmosphere.ocean.position.y,environmentVisible:this.environment.root.visible,oceanVisible:this.environment.atmosphere.ocean.visible};},cameraState:()=>({settings:{...this.settings},world:{fov:this.camera.fov,horizontalFov:horizontalFov(this.camera.fov,this.camera.aspect),aspect:this.camera.aspect,near:this.camera.near,far:this.camera.far,projection:this.camera.projectionMatrix.toArray(),position:this.camera.position.toArray(),rotation:[this.camera.rotation.x,this.camera.rotation.y,this.camera.rotation.z]},viewmodel:{...this.held.diagnostics(),fov:this.held.camera.fov,aspect:this.held.camera.aspect,projection:this.held.camera.projectionMatrix.toArray()},sprinting:this.player.sprinting}),
      snapshot:()=>structuredClone(this.simulation.state),nodes:()=>this.environment.nodes.map(n=>({...n})),natureForTest:()=>this.environment.natureStats,itemModelsForTest:()=>this.worldItems.modelLevels,dropForTest:(itemId:ItemId,position:Vec3)=>{const id=`qa-drop-${this.simulation.state.nextId++}`;this.simulation.state.drops.push({id,stack:{itemId,count:1},position});this.syncWorldItems();return id;},sitesForTest:()=>this.environment.sites.map(site=>({...site,level:this.worldSurvival.siteLevel(site.id)})),biomeAt:(x:number,z:number)=>this.environment.biomeAt(x,z),landformsForTest:()=>this.environment.landforms.map(form=>({id:form.id,asset:form.asset,x:form.x,y:form.y,z:form.z,radius:form.radius,big:form.big})),oreForTest:(id:string)=>this.environment.oreForTest(id),rainBarrelsForTest:()=>this.rainBarrels.map(({position})=>({x:position.x,y:position.y,z:position.z})),getScreen:()=>this.screen,inputStateForTest:()=>({locked:this.input.locked,pointerLocked:document.pointerLockElement===this.canvas,lockError:this.input.lastLockError,screen:this.screen,leftDown:this.leftDown,gameplayMouseActions:this.gameplayMouseActions,diagnosticsVisible:this.ui.diagnosticsVisible,lookDevVisible:this.ui.lookDevVisible,lookDevAvailable:this.ui.lookDevAvailable}),dev:(a:string,v?:number)=>this.dev(a,v),teleport:(p:Vec3)=>{this.player.teleport(p);this.simulation.state.player.position={...p};this.camera.position.set(p.x,p.y+PLAYER.EYE_HEIGHT,p.z);},fallFrom:(height:number)=>{const p=this.simulation.state.player.position,ground=this.environment.heightAt(p.x,p.z),target={x:p.x,y:ground+Math.max(.5,Math.min(40,height)),z:p.z};this.player.teleport(target,false);this.simulation.state.player.position={...target};},lookAt:(p:Vec3)=>{const d=new THREE.Vector3(p.x,p.y,p.z).sub(this.camera.position);this.player.yaw=Math.atan2(-d.x,-d.z);this.player.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));this.camera.rotation.order='YXZ';this.camera.rotation.set(this.player.pitch,this.player.yaw,0);},candidate:()=>this.candidate,interaction:()=>this.interactions.current?.info()??null,openHammerForTest:(id:string)=>{const target=this.simulation.state.structures.find(s=>s.id===id);if(!target)return false;this.setScreen('station');this.hammerMenu.open(target);return true;},physics:()=>({position:this.physics.position(),grounded:this.player.grounded}),physicsMoveForTest:(delta:Vec3)=>this.physics.move(delta),hasStructureCollider:(id:string)=>this.physics.hasStructure(id),hasInteraction:(id:string)=>this.interactions.entries.has(id),setPiece:(p:PieceType)=>{this.buildPiece=p;this.building=true;},save:()=>this.save(false,false),strikeWildlife:(id:string)=>{this.cooldown=0;const actor=this.wildlife.actors.find(entry=>entry.id===id);if(actor)this.attackWildlife(actor);},provokeWildlife:(id:string)=>{const actor=this.wildlife.actors.find(entry=>entry.id===id);if(actor){actor.angered=true;actor.attackCooldown=0;}},drawBow:()=>{this.bowDrawStarted=performance.now()-900;},releaseBow:()=>this.releaseBow(),projectileCount:()=>this.arrows.length,firearm:()=>{const stack=this.simulation.state.inventory[this.simulation.state.activeSlot],weapon=stack&&isFirearm(stack.itemId)?FIREARMS[stack.itemId]:null;return {active:this.activeItem(),loaded:stack&&weapon?loadedRounds(stack,weapon):0,reserve:weapon?this.simulation.count(weapon.ammoItemId):0,reloading:this.reloadRemaining>0,screen:this.screen};},fireFirearm:()=>{this.cooldown=0;this.fireFirearm();},reloadFirearm:()=>this.beginReload(),selectSlot:(slot:number)=>{this.simulation.selectSlot(slot);this.syncHeld();},bowState:()=>({screen:this.screen,item:this.activeItem(),drawing:this.bowDrawStarted!==null,slot:this.simulation.state.activeSlot,arrows:this.simulation.count('arrow')}),stats:()=>({fps:this.fps,drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,postFX:this.postFX.diagnostics(),worldGeneration:this.simulation.state.worldGeneration??1,worldSize:this.environment.terrain.size,terrainResolution:this.environment.terrain.resolution,lastLandingSpeed:this.player.lastLandingSpeed,lastFallDamage:this.player.lastFallDamage}),world:()=>({generation:this.simulation.state.worldGeneration??1,revision:this.environment.worldRevision,size:this.environment.terrain.size,resolution:this.environment.terrain.resolution,bounds:{...this.environment.terrain.bounds},spawn:{...this.landingPoint()},clearing:{...this.environment.spawn},satellites:this.environment.terrain.satellites.map(x=>({...x})),pois:this.worldSurvival.pois.map(x=>({...x,position:{...x.position}})),trails:this.worldSurvival.trails.map(x=>x.map(p=>({...p}))),nodes:this.environment.nodes.length}),height:(x:number,z:number)=>this.environment.heightAt(x,z),slope:(x:number,z:number)=>this.environment.terrain.slopeAt(x,z),biome:(x:number,z:number)=>this.environment.biomeAt(x,z),fallDamage:(speed:number)=>fallDamageForSpeed(speed),gather:(id:string)=>{const n=this.environment.nodes.find(n=>n.id===id);if(n){this.cooldown=0;this.gather(n);}},sim:()=>this.simulation,damagePlayer:(amount:number,cause?:string)=>this.damagePlayer(amount,cause),applyPlayerDamage:(packet:DamagePacket)=>this.applyPlayerDamage(packet),damageStructure:(id:string,amount:number)=>this.damageStructure(id,amount),placeAt:(piece:PieceType,p:Vec3,rotation=0)=>{const c=findBuildCandidate(piece,p,rotation,this.simulation.state.structures,(x,z)=>this.environment.heightAt(x,z),id=>this.simulation.count(id),this.simulation.state.player.position);const s=this.simulation.place(c);if(s)this.syncStructures();return {candidate:c,structure:s};},toggleDoor:(id:string)=>{this.simulation.toggleDoor(id);this.syncStructures();},toggleDoorLock:(id:string)=>{const result=this.simulation.toggleDoorLock(id);this.syncStructures();return result;}
    };
  }
}
