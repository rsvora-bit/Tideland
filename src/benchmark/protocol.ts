export const BENCHMARK_SEED=731942;
export const CINEMATIC_ROUTE_VERSION='5.0.0';
export const SEVERE_FRAME_GAP_MS=1000;
export const isSevereFrameGap=(intervalMs:number,thresholdMs=SEVERE_FRAME_GAP_MS):boolean=>!Number.isFinite(intervalMs)||intervalMs>thresholdMs;

export type BenchmarkMode='quick'|'cinematic';
export type BenchmarkPhase='transition'|'warmup'|'measure';
export type BenchmarkWeather='clear'|'rain'|'fog'|'storm';
export interface BenchmarkSceneDefinition {
  id:string;
  name:string;
  nameCs:string;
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
  quick:{id:'quick',protocol:'tideland-quick',protocolVersion:3,measurementSeconds:5,warmupSeconds:.5,transitionSeconds:1.35},
  cinematic:{id:'cinematic',protocol:'tideland-cinematic',protocolVersion:4,measurementSeconds:20,warmupSeconds:1.5,transitionSeconds:4},
};

/**
 * Six places of the new island on one day: a morning beach, a walk under dense trees, rain, storm, a high view and an evening camp. Hours only move forward by day, so no scene
 * change passes through the night. `scenery.ts` holds each path
 * in the fixed world; anchor and offsets are the older flyover, used only when the island offers no such place.
 */
export const CINEMATIC_SCENES:readonly BenchmarkSceneDefinition[]=[
  {id:'coastal-awakening',name:'Coastal Awakening',nameCs:'Probuzení pobřeží',anchor:'coast',timeOfDay:7.1,weather:'clear',cameraOffsets:[[-88,-16,10],[-52,-8,8],[-14,-2,7],[28,8,13],[74,17,25]],targetOffsets:[[-20,0,4],[-8,0,3],[8,0,3],[18,0,8],[28,0,14]]},
  {id:'into-the-wilderness',name:'Into the Wilderness',nameCs:'Do divočiny',anchor:'forest',timeOfDay:10.4,weather:'clear',cameraOffsets:[[-54,-17,18],[-28,-9,18],[0,0,18],[29,10,19],[55,19,21]],targetOffsets:[[-18,0,7],[-8,0,8],[3,0,8],[15,0,10],[26,0,12]]},
  {id:'wetland-rain',name:'Rain over the Wetland',nameCs:'Déšť nad mokřadem',anchor:'settlement',timeOfDay:12.6,weather:'rain',cameraOffsets:[[-46,30,19],[-31,18,12],[-12,5,8],[11,-8,9],[31,-19,16]],targetOffsets:[[-9,0,4],[-5,0,4],[0,0,5],[7,0,6],[12,0,8]]},
  {id:'against-the-storm',name:'Against the Storm',nameCs:'Proti bouři',anchor:'coast',timeOfDay:14.3,weather:'storm',cameraOffsets:[[-76,23,12],[-42,15,8],[-10,5,6],[24,-5,9],[57,-15,16]],targetOffsets:[[-30,0,3],[-15,0,3],[0,0,3],[18,0,5],[30,0,10]]},
  {id:'mountain-horizon',name:'Mountain Horizon',nameCs:'Horský horizont',anchor:'highland',timeOfDay:16.8,weather:'clear',cameraOffsets:[[-112,-56,92],[-72,-35,82],[-20,-12,74],[38,16,82],[96,47,98]],targetOffsets:[[-22,0,7],[-12,0,9],[0,0,11],[15,0,10],[28,0,8]]},
  {id:'campfire-clearing',name:'Campfire Clearing',nameCs:'Ohniště na mýtině',anchor:'settlement',timeOfDay:17.35,weather:'clear',cameraOffsets:[[-54,-26,21],[-34,-15,14],[-10,-2,9],[17,13,12],[42,26,20]],targetOffsets:[[-14,0,5],[-7,0,4],[0,0,4],[8,0,6],[15,0,9]]},
];

/** Frames drawn without focus are never measured: their scene starts over. These limits decide when a run is INVALID instead. */
export const BENCHMARK_MAX_INTERRUPTIONS=3;
export const BENCHMARK_FOCUS_TIMEOUT_MS=60_000;
export interface BenchmarkInterruption {scene:string;cause:'focus'|'hidden';phase:BenchmarkPhase;awayMs:number}
export const benchmarkInterruptionReason=(cause:BenchmarkInterruption['cause']):string=>cause==='hidden'?'Browser tab was hidden':'Browser lost focus during measurement';

export function benchmarkMode(mode:BenchmarkMode):BenchmarkModeDefinition{return BENCHMARK_MODES[mode];}
export function benchmarkSceneIds():string[]{return CINEMATIC_SCENES.map(scene=>scene.id);}
