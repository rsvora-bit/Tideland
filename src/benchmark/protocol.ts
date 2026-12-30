export const BENCHMARK_SEED=731942;
export const CINEMATIC_ROUTE_VERSION='6.0.0';
export const SEVERE_FRAME_GAP_MS=1000;
export const isSevereFrameGap=(intervalMs:number,thresholdMs=SEVERE_FRAME_GAP_MS):boolean=>!Number.isFinite(intervalMs)||intervalMs>thresholdMs;

export type BenchmarkMode='quick'|'cinematic'|'grand'|'custom';
export type BenchmarkPhase='transition'|'warmup'|'measure';
export type BenchmarkWeather='clear'|'rain'|'fog'|'storm'|'snow';
export type BenchmarkGroup='day'|'transport'|'water'|'events';
/** A calm look at something that may move, a walk of the camera, or a ride with the vehicle. */
export type BenchmarkMotion='still'|'walk'|'ride';
export interface BenchmarkSceneDefinition {
  id:string;
  name:string;
  nameCs:string;
  /** Also part of the short Quick run. */
  quick?:boolean;
  /** Water in the soil and standing on it when the scene begins, 0 to 1. */
  ground?:readonly [number,number];
  /** Missing: the day on the island, on foot. */
  group?:BenchmarkGroup;
  motion?:BenchmarkMotion;
  /** The scene needs the Development Island instead of the fixed island. */
  world?:'development';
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
  grand:{id:'grand',protocol:'tideland-grand',protocolVersion:3,measurementSeconds:12,warmupSeconds:1.5,transitionSeconds:2.5},
  custom:{id:'custom',protocol:'tideland-custom',protocolVersion:1,measurementSeconds:12,warmupSeconds:1.5,transitionSeconds:2.5},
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
/**
 * Added in v0.20: the railway, the sea, snow and the other journeys. They live in the large run and in an own choice, so results of the quick and the cinematic run stay
 * comparable with older ones. `BenchmarkTour.ts` holds their ways; the offsets are only the way out on an island without the place.
 */
export const JOURNEY_SCENES:readonly BenchmarkSceneDefinition[]=[
  {id:'coastal-railway',group:'transport',motion:'still',name:'Coastal Railway',nameCs:'Pobřežní trať',anchor:'coast',timeOfDay:8.2,weather:'clear',...LOW},
  {id:'train-cab',group:'transport',motion:'ride',name:'Train Cab',nameCs:'Kabina vlaku',anchor:'coast',timeOfDay:9.6,weather:'clear',...LOW},
  {id:'railway-bridge',group:'transport',motion:'still',name:'Railway Bridge',nameCs:'Železniční most',anchor:'coast',timeOfDay:10.3,weather:'clear',...LOW},
  {id:'double-track-junction',group:'transport',motion:'still',name:'Double Track Junction',nameCs:'Dvojkolejka s výhybkou',anchor:'highland',timeOfDay:12.4,weather:'clear',...LOW},
  {id:'road-junction',group:'transport',motion:'walk',name:'Road Junction',nameCs:'Křižovatka silnic',anchor:'settlement',timeOfDay:15.2,weather:'clear',...LOW},
  {id:'underground-metro',group:'transport',motion:'still',name:'Underground Metro',nameCs:'Podzemní metro',anchor:'settlement',timeOfDay:13,weather:'clear',...LOW},
  {id:'night-metro',group:'transport',motion:'ride',name:'Night Metro',nameCs:'Noční metro',anchor:'settlement',timeOfDay:22.4,weather:'clear',...LOW},
  {id:'forest-zipline',group:'transport',motion:'ride',name:'Forest Zipline',nameCs:'Lanovka lesem',anchor:'forest',timeOfDay:14.1,weather:'clear',...LOW},
  {id:'river-estuary',group:'water',motion:'walk',name:'River Estuary',nameCs:'Ústí řeky',anchor:'coast',timeOfDay:7.2,weather:'clear',...LOW},
  {id:'river-rapids',group:'water',motion:'walk',name:'River Rapids',nameCs:'Říční peřeje',anchor:'coast',timeOfDay:11.3,weather:'clear',...LOW},
  {id:'lighthouse-coast',group:'water',motion:'walk',name:'Lighthouse Coast',nameCs:'Pobřeží s majákem',anchor:'coast',timeOfDay:17.6,weather:'clear',...LOW},
  {id:'boat-journey',group:'water',motion:'ride',name:'Boat Journey',nameCs:'Plavba člunem',anchor:'coast',timeOfDay:16.4,weather:'clear',...LOW},
  {id:'ocean-dive',group:'water',motion:'ride',name:'Ocean Dive',nameCs:'Ponor do oceánu',anchor:'coast',timeOfDay:11.8,weather:'clear',...LOW},
  {id:'underwater-lab',group:'water',motion:'walk',name:'Underwater Lab',nameCs:'Podmořská laboratoř',anchor:'coast',timeOfDay:12.6,weather:'clear',...LOW},
  {id:'mountain-snowfall',group:'events',motion:'walk',name:'Mountain Snowfall',nameCs:'Sněžení v horách',anchor:'highland',timeOfDay:13.4,weather:'snow',...LOW},
  {id:'supply-drop',group:'events',motion:'still',name:'Supply Drop',nameCs:'Shoz zásob',anchor:'settlement',timeOfDay:10.6,weather:'clear',...LOW},
  {id:'ore-stone',group:'day',motion:'walk',name:'Stone Ore',nameCs:'Kamenná ruda',anchor:'highland',timeOfDay:11,weather:'clear',...LOW},
  {id:'ore-metal',group:'day',motion:'walk',name:'Metal Ore',nameCs:'Kovová ruda',anchor:'highland',timeOfDay:11,weather:'clear',...LOW},
  {id:'ore-sulfur',group:'day',motion:'walk',name:'Sulfur Ore',nameCs:'Síra',anchor:'highland',timeOfDay:11,weather:'clear',...LOW},
  {id:'ore-hqmetal',group:'day',motion:'walk',name:'High Quality Metal Ore',nameCs:'Vysoce kvalitní kov',anchor:'highland',timeOfDay:11,weather:'clear',...LOW},
  {id:'trading-post-day',group:'events',motion:'walk',name:'Outpost by Day',nameCs:'Outpost ve dne',anchor:'coast',timeOfDay:10.5,weather:'clear',...LOW},
  {id:'trading-post-night',group:'events',motion:'walk',name:'Outpost at Night',nameCs:'Outpost v noci',anchor:'coast',timeOfDay:23,weather:'clear',...LOW},
  {id:'harbor-yard',group:'water',motion:'walk',name:'Harbor Yard',nameCs:'Nádvoří přístavu',anchor:'coast',timeOfDay:14,weather:'clear',...LOW},
  {id:'harbor-pier-night',group:'water',motion:'walk',name:'Harbor Pier at Night',nameCs:'Noční přístavní molo',anchor:'coast',timeOfDay:23,weather:'clear',...LOW},
  {id:'wreck-deep',group:'water',motion:'walk',name:'Deep Wreck',nameCs:'Hluboký vrak',anchor:'coast',timeOfDay:11,weather:'clear',...LOW},
  {id:'wreck-middle',group:'water',motion:'walk',name:'Middle Wreck',nameCs:'Středně hluboký vrak',anchor:'coast',timeOfDay:12,weather:'clear',...LOW},
  {id:'wreck-shallow',group:'water',motion:'walk',name:'Shallow Wreck',nameCs:'Mělký vrak',anchor:'coast',timeOfDay:13,weather:'clear',...LOW},
  {id:'harbor-containers',group:'water',motion:'walk',name:'Harbor Containers',nameCs:'Přístavní kontejnery',anchor:'coast',timeOfDay:11.4,weather:'clear',...LOW},
  {id:'trading-post-inside',group:'events',motion:'walk',name:'Inside the Outpost',nameCs:'Uvnitř Outpostu',anchor:'coast',timeOfDay:11,weather:'clear',...LOW},
  {id:'trading-post-inside-night',group:'events',motion:'walk',name:'Inside the Outpost at Night',nameCs:'Uvnitř Outpostu v noci',anchor:'coast',timeOfDay:23,weather:'clear',...LOW},
  {id:'storm-fire',group:'events',motion:'walk',name:'Storm over Burning Trees',nameCs:'Bouře nad hořícími stromy',anchor:'coast',timeOfDay:16.2,weather:'storm',...LOW},
  {id:'forest-animals',group:'day',motion:'walk',name:'Animals in Dense Forest',nameCs:'Zvířata v hustém lese',anchor:'coast',timeOfDay:10.4,weather:'clear',...LOW},
  {id:'near-trees',group:'day',motion:'walk',name:'Trees up Close',nameCs:'Stromy zblízka',anchor:'coast',timeOfDay:11.2,weather:'clear',...LOW},
  {id:'metro-entrance-far',group:'transport',motion:'walk',name:'Metro Entrance from Afar',nameCs:'Vchod do metra z dálky',anchor:'coast',timeOfDay:12,weather:'clear',...LOW},
  {id:'deep-station-harbor',group:'transport',motion:'walk',name:'Deep Harbor Station',nameCs:'Hluboká stanice Přístav',anchor:'coast',timeOfDay:13,weather:'clear',...LOW},
  {id:'deep-station-island',group:'transport',motion:'walk',name:'Deep Island Station',nameCs:'Hluboká ostrovní stanice',anchor:'coast',timeOfDay:13,weather:'clear',...LOW},
  {id:'undersea-ride',group:'transport',motion:'ride',name:'Ride under the Sea',nameCs:'Jízda pod mořem',anchor:'coast',timeOfDay:13,weather:'clear',...LOW},
  {id:'island-station-arrival',group:'transport',motion:'walk',name:'Arrival at an Island Station',nameCs:'Příchod k ostrovní stanici',anchor:'coast',timeOfDay:9.5,weather:'clear',...LOW},
  {id:'development-island',group:'events',motion:'walk',name:'Development Island',nameCs:'Vývojový ostrov',anchor:'settlement',timeOfDay:14.6,weather:'clear',world:'development',...LOW},
];
/** Every scene there is; the one that needs another world comes last, so the island changes once. */
export const GRAND_SCENES:readonly BenchmarkSceneDefinition[]=[...CINEMATIC_SCENES,...JOURNEY_SCENES];
/** One line about every place, for the choice before a run. */
export const SCENE_NOTES:Readonly<Record<string,{en:string;cs:string}>>={
  'sunrise-shore':{en:'Low sun and long shadows',cs:'Nízké slunce a dlouhé stíny'},
  'coastal-awakening':{en:'Morning walk along the sand',cs:'Ranní cesta po písku'},
  'coast-from-above':{en:'The widest view of the island',cs:'Nejširší výhled na ostrov'},
  'into-the-wilderness':{en:'Dense forest at eye level',cs:'Hustý les v úrovni očí'},
  'felling-and-mining':{en:'Falling trees, chips and broken rock',cs:'Padající stromy, třísky a rozbitá skála'},
  'old-outpost':{en:'Abandoned buildings and wreckage',cs:'Opuštěné budovy a vraky'},
  'wetland-rain':{en:'Rain, puddles and reeds',cs:'Déšť, louže a rákos'},
  'after-the-rain':{en:'Wet forest in the sun',cs:'Mokrý les na slunci'},
  'against-the-storm':{en:'Wind, high waves and heavy rain',cs:'Vítr, vysoké vlny a silný déšť'},
  'homestead':{en:'A house with its workshops',cs:'Dům s dílnami'},
  'mountain-horizon':{en:'The farthest view on the island',cs:'Nejdelší výhled na ostrově'},
  'campfire-clearing':{en:'Fire and smoke under the trees',cs:'Oheň a kouř pod stromy'},
  'sunset-shore':{en:'Sun in the water, reflections',cs:'Slunce ve vodě, odlesky'},
  'night-camp':{en:'Light of a fire and a torch in the dark',cs:'Světlo ohně a pochodně ve tmě'},
  'coastal-railway':{en:'A train passes above the sea',cs:'Vlak projíždí nad mořem'},
  'train-cab':{en:'Ride in the cab of a heavy engine',cs:'Jízda v kabině těžké lokomotivy'},
  'railway-bridge':{en:'A long freight train on the bridge',cs:'Dlouhý nákladní vlak na mostě'},
  'double-track-junction':{en:'Two trains meet beside the points',cs:'Dva vlaky se míjejí u výhybky'},
  'road-junction':{en:'Asphalt roads meet in the woods',cs:'Asfaltové silnice se potkávají v lese'},
  'underground-metro':{en:'A train arrives at the platform',cs:'Vlak přijíždí k nástupišti'},
  'night-metro':{en:'From the dark tunnel into the night',cs:'Z temného tunelu do noci'},
  'forest-zipline':{en:'Fast ride between the tree tops',cs:'Rychlá jízda mezi korunami'},
  'river-estuary':{en:'Fresh water meets the sea',cs:'Sladká voda se potkává s mořem'},
  'river-rapids':{en:'The steepest stream on the island',cs:'Nejprudší potok na ostrově'},
  'lighthouse-coast':{en:'The lighthouse in the evening light',cs:'Maják ve večerním světle'},
  'boat-journey':{en:'Fast boat along the coast',cs:'Rychlý člun podél pobřeží'},
  'ocean-dive':{en:'Down along the slope to the laboratory',cs:'Po svahu dolů k laboratoři'},
  'underwater-lab':{en:'Dry rooms on the sea floor',cs:'Suché místnosti na mořském dně'},
  'mountain-snowfall':{en:'Thick snow and white slopes',cs:'Husté sněžení a bílé svahy'},
  'supply-drop':{en:'Plane, parachute and smoke',cs:'Letadlo, padák a kouř'},
  'ore-stone':{en:'Close view of stone ore',cs:'Detail rudy – Kamenná ruda'},
  'ore-metal':{en:'Close view of metal ore',cs:'Detail rudy – Kovová ruda'},
  'ore-sulfur':{en:'Close view of sulfur ore',cs:'Detail rudy – Síra'},
  'ore-hqmetal':{en:'Close view of high quality metal ore',cs:'Detail rudy – Vysoce kvalitní kov'},
  'trading-post-day':{en:'Outpost by Day',cs:'Outpost ve dne'},
  'trading-post-night':{en:'Outpost at Night',cs:'Outpost v noci'},
  'harbor-yard':{en:'Harbor Yard',cs:'Nádvoří přístavu'},
  'harbor-pier-night':{en:'Harbor Pier at Night',cs:'Noční přístavní molo'},
  'wreck-deep':{en:'Deep Wreck',cs:'Hluboký vrak'},
  'wreck-middle':{en:'Middle Wreck',cs:'Středně hluboký vrak'},
  'wreck-shallow':{en:'Shallow Wreck',cs:'Mělký vrak'},
  'harbor-containers':{en:'Among stacked containers',cs:'Mezi naskládanými kontejnery'},
  'trading-post-inside':{en:'From the yard into a furnished house',cs:'Z nádvoří do zařízeného domu'},
  'trading-post-inside-night':{en:'Lamps and glass after dark',cs:'Lampy a skla po setmění'},
  'storm-fire':{en:'Rain, wind, smoke and five burning trees',cs:'Déšť, vítr, kouř a pět hořících stromů'},
  'forest-animals':{en:'Eight animated animals among the trees',cs:'Osm animovaných zvířat mezi stromy'},
  'near-trees':{en:'Bark and branches at arm\'s length',cs:'Kůra a větve na dosah ruky'},
  'metro-entrance-far':{en:'The house over the stairs grows out of the distance',cs:'Domek nad schody se blíží z dálky'},
  'deep-station-harbor':{en:'Platform of the deep metro below the Harbor',cs:'Nástupiště hlubokého metra pod Přístavem'},
  'deep-station-island':{en:'A train arrives below a small island',cs:'Vlak přijíždí pod malý ostrov'},
  'undersea-ride':{en:'The tunnel below the seabed, built ahead of the train',cs:'Tunel pod mořským dnem, který vzniká před vlakem'},
  'island-station-arrival':{en:'House, camp, trees and animals of a small island',cs:'Domek, tábor, stromy a zvířata malého ostrova'},
  'development-island':{en:'Terminal and yards of the test island',cs:'Terminál a dvory zkušebního ostrova'},
};
export const QUICK_SCENES:readonly BenchmarkSceneDefinition[]=CINEMATIC_SCENES.filter(scene=>scene.quick);
/** The places a mode walks through, in order. */
export const benchmarkScenes=(mode:BenchmarkMode,chosen:readonly string[]=[]):readonly BenchmarkSceneDefinition[]=>mode==='quick'?QUICK_SCENES:mode==='cinematic'?CINEMATIC_SCENES:mode==='grand'?GRAND_SCENES:GRAND_SCENES.filter(scene=>chosen.includes(scene.id));
/** Seconds a run takes, without the loading of a world. */
export const benchmarkSeconds=(mode:BenchmarkMode,scenes:number):number=>{const m=BENCHMARK_MODES[mode];return scenes*(m.measurementSeconds+m.warmupSeconds+m.transitionSeconds);};

/** Frames drawn without focus are never measured: their scene starts over. These limits decide when a run is INVALID instead. */
export const BENCHMARK_MAX_INTERRUPTIONS=3;
export const BENCHMARK_FOCUS_TIMEOUT_MS=60_000;
export interface BenchmarkInterruption {scene:string;cause:'focus'|'hidden';phase:BenchmarkPhase;awayMs:number}
export const benchmarkInterruptionReason=(cause:BenchmarkInterruption['cause']):string=>cause==='hidden'?'Browser tab was hidden':'Browser lost focus during measurement';

export function benchmarkMode(mode:BenchmarkMode):BenchmarkModeDefinition{return BENCHMARK_MODES[mode];}
export function benchmarkSceneIds(mode:BenchmarkMode='cinematic'):string[]{return benchmarkScenes(mode).map(scene=>scene.id);}
