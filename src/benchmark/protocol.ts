export const BENCHMARK_SEED=731942;
export const CINEMATIC_ROUTE_VERSION='6.0.0';
export const SEVERE_FRAME_GAP_MS=1000;
export const isSevereFrameGap=(intervalMs:number,thresholdMs=SEVERE_FRAME_GAP_MS):boolean=>!Number.isFinite(intervalMs)||intervalMs>thresholdMs;

export type BenchmarkMode='quick'|'cinematic';
export type BenchmarkPhase='transition'|'warmup'|'measure';
export type BenchmarkWeather='clear'|'rain'|'fog'|'storm';
export interface BenchmarkSceneDefinition {
  id:string;
  name:string;
  nameCs:string;
  /** Also part of the short Quick run. */
  quick?:boolean;
  /** Water in the soil and standing on it when the scene begins, 0 to 1. */
  ground?:readonly [number,number];
  anchor:'coast'|'forest'|'settlement'|'highland';
  timeOfDay:number;
  weather:BenchmarkWeather;
  cameraOffsets:readonly (readonly [number,number,number])[];
  targetOffsets:readonly (readonly [number,number,number])[];
}
export interface BenchmarkModeDefinition {
  id:BenchmarkMode;
  protocol:string;
  protocolVersion:number;
  measurementSeconds:number;
  warmupSeconds:number;
  transitionSeconds:number;
}

export const BENCHMARK_MODES:Record<BenchmarkMode,BenchmarkModeDefinition>={
  quick:{id:'quick',protocol:'tideland-quick',protocolVersion:5,measurementSeconds:5,warmupSeconds:.5,transitionSeconds:1.35},
  cinematic:{id:'cinematic',protocol:'tideland-cinematic',protocolVersion:6,measurementSeconds:20,warmupSeconds:1.5,transitionSeconds:4},
};

/**
 * One day on the fixed island, from sunrise to a camp at night. Hours only move forward and only the last change passes into the night. `scenery.ts` holds each path in the
 * fixed world; anchor and offsets are the older flyover, used only when the island offers no such place. Quick shows the six scenes marked `quick`.
 */
const LOW:Pick<BenchmarkSceneDefinition,'cameraOffsets'|'targetOffsets'>={cameraOffsets:[[-54,-17,18],[-28,-9,18],[0,0,18],[29,10,19],[55,19,21]],targetOffsets:[[-18,0,7],[-8,0,8],[3,0,8],[15,0,10],[26,0,12]]};
export const CINEMATIC_SCENES:readonly BenchmarkSceneDefinition[]=[
  {id:'sunrise-shore',name:'Sunrise over the Water',nameCs:'Východ slunce nad vodou',anchor:'coast',timeOfDay:6.4,weather:'clear',...LOW},
  {id:'coastal-awakening',quick:true,name:'Coastal Awakening',nameCs:'Probuzení pobřeží',anchor:'coast',timeOfDay:7.1,weather:'clear',cameraOffsets:[[-88,-16,10],[-52,-8,8],[-14,-2,7],[28,8,13],[74,17,25]],targetOffsets:[[-20,0,4],[-8,0,3],[8,0,3],[18,0,8],[28,0,14]]},
  {id:'coast-from-above',name:'Coast from Above',nameCs:'Pobřeží z výšky',anchor:'highland',timeOfDay:9,weather:'clear',...LOW},
  {id:'into-the-wilderness',quick:true,name:'Into the Wilderness',nameCs:'Do divočiny',anchor:'forest',timeOfDay:10.4,weather:'clear',cameraOffsets:LOW.cameraOffsets,targetOffsets:LOW.targetOffsets},
  {id:'felling-and-mining',name:'Felling and Mining',nameCs:'Kácení a těžba',anchor:'forest',timeOfDay:11.2,weather:'clear',...LOW},
  {id:'old-outpost',name:'Abandoned Outpost',nameCs:'Opuštěné stanoviště',anchor:'settlement',timeOfDay:11.9,weather:'clear',...LOW},
  {id:'wetland-rain',quick:true,name:'Rain over the Wetland',nameCs:'Déšť nad mokřadem',anchor:'settlement',timeOfDay:12.6,weather:'rain',ground:[.7,.45],cameraOffsets:[[-46,30,19],[-31,18,12],[-12,5,8],[11,-8,9],[31,-19,16]],targetOffsets:[[-9,0,4],[-5,0,4],[0,0,5],[7,0,6],[12,0,8]]},
  {id:'after-the-rain',name:'After the Rain',nameCs:'Po dešti',anchor:'forest',timeOfDay:13.4,weather:'clear',ground:[1,1],...LOW},
  {id:'against-the-storm',quick:true,name:'Against the Storm',nameCs:'Proti bouři',anchor:'coast',timeOfDay:14.3,weather:'storm',ground:[.8,.6],cameraOffsets:[[-76,23,12],[-42,15,8],[-10,5,6],[24,-5,9],[57,-15,16]],targetOffsets:[[-30,0,3],[-15,0,3],[0,0,3],[18,0,5],[30,0,10]]},
  {id:'homestead',name:'Homestead',nameCs:'Osada',anchor:'settlement',timeOfDay:15.4,weather:'clear',...LOW},
  {id:'mountain-horizon',quick:true,name:'Mountain Horizon',nameCs:'Horský horizont',anchor:'highland',timeOfDay:16.8,weather:'clear',cameraOffsets:[[-112,-56,92],[-72,-35,82],[-20,-12,74],[38,16,82],[96,47,98]],targetOffsets:[[-22,0,7],[-12,0,9],[0,0,11],[15,0,10],[28,0,8]]},
  {id:'campfire-clearing',quick:true,name:'Campfire Clearing',nameCs:'Ohniště na mýtině',anchor:'settlement',timeOfDay:17.35,weather:'clear',cameraOffsets:[[-54,-26,21],[-34,-15,14],[-10,-2,9],[17,13,12],[42,26,20]],targetOffsets:[[-14,0,5],[-7,0,4],[0,0,4],[8,0,6],[15,0,9]]},
  {id:'sunset-shore',name:'Sunset over the Sea',nameCs:'Západ slunce nad mořem',anchor:'coast',timeOfDay:17.7,weather:'clear',...LOW},
  {id:'night-camp',name:'Fire and Torch at Night',nameCs:'Oheň a pochodeň v noci',anchor:'settlement',timeOfDay:21.5,weather:'clear',...LOW},
];
export const QUICK_SCENES:readonly BenchmarkSceneDefinition[]=CINEMATIC_SCENES.filter(scene=>scene.quick);
/** The places a mode walks through, in order. */
export const benchmarkScenes=(mode:BenchmarkMode):readonly BenchmarkSceneDefinition[]=>mode==='quick'?QUICK_SCENES:CINEMATIC_SCENES;

/** Frames drawn without focus are never measured: their scene starts over. These limits decide when a run is INVALID instead. */
export const BENCHMARK_MAX_INTERRUPTIONS=3;
export const BENCHMARK_FOCUS_TIMEOUT_MS=60_000;
export interface BenchmarkInterruption {scene:string;cause:'focus'|'hidden';phase:BenchmarkPhase;awayMs:number}
export const benchmarkInterruptionReason=(cause:BenchmarkInterruption['cause']):string=>cause==='hidden'?'Browser tab was hidden':'Browser lost focus during measurement';

export function benchmarkMode(mode:BenchmarkMode):BenchmarkModeDefinition{return BENCHMARK_MODES[mode];}
export function benchmarkSceneIds(mode:BenchmarkMode='cinematic'):string[]{return benchmarkScenes(mode).map(scene=>scene.id);}
