import type {Vec3} from '../core/types';
import type {BikeSpot} from './bicycle';
import {CRAFT_KINDS,type CraftSpot} from './craft';
import {labLanding,layLab,type Lab} from './labPlan';
import {DEVELOPMENT_FRESH_WATER,carveFreshWater,freshWaterDistance} from './freshWater';

export const DEVELOPMENT_ISLAND = Object.freeze({
  id: 'tideland-development-island',
  seed: 731942,
  layoutVersion: 8,
  sizeMeters: 1024,
  terrainResolution: 512,
  routeVersion: 'development-island-layout-v8',
});
/** The deep sea west of the places: middle, reach and depth below the shelf. */
export const DEVELOPMENT_SEA=Object.freeze({x:-300,z:-165,r:108,deep:15.5});
/** Fixed Ground085 surface target on the readable temperate side of the Terrain zone. */
export const DEVELOPMENT_MATERIAL_SURFACES=Object.freeze({ground085:Object.freeze({x:-46,z:-58,sizeMeters:16,uvMetersPerRepeat:2})});
/** Reserved dry clearing around the matched fern Original/Candidate display.
 * It only affects deterministic Development Island decoration placement. */
export const DEVELOPMENT_FERN_SHOWCASE=Object.freeze({x:20,z:37,radiusMeters:19});

/** Where comparison samples stand. Everything outside is ordinary landscape with the same art as the main island. */
export const DEVELOPMENT_EXHIBITS:readonly Readonly<{id:'materials'|'plants';name:{en:string;cs:string};x:number;z:number;radiusMeters:number}>[]=Object.freeze([
  {id:'materials',name:{en:'Material samples',cs:'Vzorky materiálů'},x:10,z:8,radiusMeters:14.5},
  {id:'plants',name:{en:'Plant samples',cs:'Vzorky rostlin'},x:DEVELOPMENT_FERN_SHOWCASE.x,z:DEVELOPMENT_FERN_SHOWCASE.z,radiusMeters:DEVELOPMENT_FERN_SHOWCASE.radiusMeters-1},
]);

export function isInsideDevelopmentFernShowcase(x:number,z:number,marginMeters=0):boolean {
  const radius=DEVELOPMENT_FERN_SHOWCASE.radiusMeters+Math.max(0,marginMeters);
  return Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x-DEVELOPMENT_FERN_SHOWCASE.x,z-DEVELOPMENT_FERN_SHOWCASE.z)<radius;
}

export type DevelopmentZoneId='hub'|'forest'|'terrain'|'rock'|'construction'|'coast'|'grove'|'mining'|'light'|'physics'|'styles'|'sound'|'places'|'new'|'fresh'|'trains'|'river'|'metro'|'platform'|'power'|'road'|'sea'|'lab';
export interface DevelopmentZone {
  id: DevelopmentZoneId;
  /** Letter on the sign, on the panel map and in the QA guide. */
  letter:string;
  name: {en:string;cs:string};
  /** What to try here, one line for the panel. */
  use:{en:string;cs:string};
  position: Readonly<Vec3>;
  viewPosition?: Readonly<{x:number;z:number}>;
  /** Floor to stand on where that is not the ground: the platform under the hill. */
  floor?:number;
  focus: Readonly<Vec3>;
}
/** The first six zones keep the coordinates of layout 4; the others stand on the two new meadows north and south of them. */
export const DEVELOPMENT_ZONES: readonly DevelopmentZone[] = Object.freeze([
  {id:'hub',letter:'0',name:{en:'Hub',cs:'Centrum'},use:{en:'Start, material samples',cs:'Start, vzorky materiálů'},position:{x:0,y:0,z:0},focus:{x:0,y:4,z:-24}},
  {id:'grove',letter:'A',name:{en:'Dense forest',cs:'Hustý les'},use:{en:'Wind, shadows, light through leaves, LOD',cs:'Vítr, stíny, světlo listím, LOD'},position:{x:-20,y:0,z:148},focus:{x:-20,y:7,z:176}},
  {id:'mining',letter:'B',name:{en:'Mining and felling',cs:'Těžba'},use:{en:'Every ore, stone, tree and plant; marks, particles, sounds',cs:'Všechny rudy, kameny, stromy a rostliny; stopy, částice, zvuky'},position:{x:-70,y:0,z:148},focus:{x:-70,y:3.4,z:172}},
  {id:'coast',letter:'C',name:{en:'Water',cs:'Voda'},use:{en:'Wading, swimming, diving; depth poles; rain collectors',cs:'Brodění, plavání, potápění; tyče s hloubkou; sběrače deště'},position:{x:91,y:0,z:82},focus:{x:115,y:3,z:82}},
  {id:'light',letter:'D',name:{en:'Light and weather',cs:'Světlo a počasí'},use:{en:'Fire, furnace, lamps, torch; sunrise over the sea',cs:'Oheň, pec, lampy, pochodeň; východ slunce nad mořem'},position:{x:-108,y:0,z:160},focus:{x:-124,y:4,z:172}},
  {id:'physics',letter:'E',name:{en:'Movement and physics',cs:'Pohyb a fyzika'},use:{en:'Steps, slopes, gaps, logs, big rocks, throwing',cs:'Schody, svahy, průchody, klády, velké skály, házení'},position:{x:66,y:0,z:148},focus:{x:66,y:4,z:172}},
  {id:'construction',letter:'F',name:{en:'Building',cs:'Stavění'},use:{en:'Every piece in three materials, every station',cs:'Všechny díly ve třech materiálech, všechny stanice'},position:{x:64,y:0,z:61},viewPosition:{x:52,z:56},focus:{x:67,y:7,z:36}},
  {id:'styles',letter:'G',name:{en:'Graphics styles',cs:'Grafické styly'},use:{en:'Original, Cinematic Coast, Vibrant Survival; metal, stone, wood; sunset',cs:'Original, Cinematic Coast, Vibrant Survival; kov, kámen, dřevo; západ slunce'},position:{x:104,y:0,z:150},focus:{x:116,y:4,z:166}},
  {id:'sound',letter:'H',name:{en:'Birds and sound',cs:'Ptáci a zvuk'},use:{en:'Call every bird and animal; direction and distance',cs:'Vyvolání ptáků a zvířat; směr a vzdálenost'},position:{x:26,y:0,z:148},focus:{x:26,y:6,z:172}},
  {id:'places',letter:'I',name:{en:'All places',cs:'Všechny lokace'},use:{en:'Nineteen places with loot, notes and collisions',cs:'Devatenáct lokací s kořistí, vzkazy a kolizemi'},position:{x:-20,y:0,z:-150},focus:{x:-60,y:5,z:-157}},
  {id:'terrain',letter:'J',name:{en:'Mountain',cs:'Hora'},use:{en:'Steep slopes, bare rock, forest edge',cs:'Prudké svahy, holá skála, okraj lesa'},position:{x:-76,y:0,z:-70},focus:{x:-57,y:12,z:-42}},
  {id:'rock',letter:'K',name:{en:'Rocks',cs:'Skály'},use:{en:'Large rocks: models, seating, collisions',cs:'Velké skály: modely, usazení, kolize'},position:{x:-72,y:0,z:66},focus:{x:-88,y:12,z:84}},
  // Keep the fern/material test point in the dry temperate forest instead of the submerged east shelf.
  {id:'forest',letter:'L',name:{en:'Plant samples',cs:'Vzorky rostlin'},use:{en:'Plant models side by side',cs:'Modely rostlin vedle sebe'},position:{x:20,y:0,z:30},viewPosition:{x:20,z:30},focus:{x:20,y:8,z:37}},
  {id:'new',letter:'M',name:{en:'New in v0.20',cs:'Novinky v0.20'},use:{en:'Items on tables, stations and building pieces of v0.20',cs:'Předměty na stolech, stanice a stavební díly v0.20'},position:{x:62,y:0,z:192},focus:{x:62,y:7,z:214}},
  {id:'fresh',letter:'N',name:{en:'Lake and stream',cs:'Jezero a potok'},use:{en:'Prototype: drinking, filling, swimming, sound and map of fresh water',cs:'Prototyp: pití, plnění, plavání, zvuk a mapa sladké vody'},position:{x:16,y:0,z:-60},focus:{x:35,y:3.4,z:-62}},
  // The transport land in the east. Its rails, roads, stations and water are planned and built like those of a new island.
  {id:'trains',letter:'O',name:{en:'Terminal and trains',cs:'Terminál a vlaky'},use:{en:'All engines and wagons, coupling, loading, points, signals, passing tracks',cs:'Všechny lokomotivy a vozy, spojování, nakládání, výhybky, návěstidla, výhybny'},position:{x:436,y:0,z:72},viewPosition:{x:421,z:68},floor:7.45,focus:{x:417,y:8.6,z:46}},
  {id:'river',letter:'P',name:{en:'River and bridges',cs:'Řeka a mosty'},use:{en:'River mouth, road and railway bridge, footbridge over the brook, lake without sea waves, fishing',cs:'Ústí řeky, silniční a železniční most, lávka přes potok, jezero bez mořských vln, rybaření'},position:{x:434,y:0,z:-10},viewPosition:{x:427,z:-20.5},focus:{x:448,y:3.4,z:-33}},
  {id:'metro',letter:'Q',name:{en:'Metro entrance',cs:'Vstup do metra'},use:{en:'Walk down the stairs to the platform; the tunnel leads back to the terminal',cs:'Po schodech dolů na nástupiště; tunel vede zpět k terminálu'},position:{x:268,y:0,z:22},focus:{x:281,y:20,z:0}},
  {id:'platform',letter:'R',name:{en:'Metro platform',cs:'Nástupiště metra'},use:{en:'Lit hall and tunnel, trains, map level Underground (U)',cs:'Osvětlená hala a tunel, vlaky, mapa podzemí (U)'},position:{x:289,y:0,z:12},floor:7.45,focus:{x:291.5,y:8.6,z:-14}},
  {id:'power',letter:'S',name:{en:'Power and air drop',cs:'Proud a zásilka z letadla'},use:{en:'Petrol station, substation and lighthouse with real power; call the supply plane in the panel',cs:'Benzinka, rozvodna a maják se skutečným proudem; letadlo se zásobami přivoláš v panelu'},position:{x:444,y:0,z:-70},focus:{x:456,y:9,z:-92}},
  {id:'road',letter:'T',name:{en:'Bicycle',cs:'Jízdní kolo'},use:{en:'Ride: causeway, asphalt, sand beside it, the hill, the bridge over the river in zone P',cs:'Projížďka: hráz, asfalt, písek vedle něj, kopec, most přes řeku v zóně P'},position:{x:119,y:0,z:181},focus:{x:152,y:5,z:189}},
  // The deep sea in the west: a beach with all four craft, shallows, an open bed and a small complete laboratory.
  {id:'sea',letter:'U',name:{en:'Boats and diving',cs:'Lodě a potápění'},use:{en:'Kayak, two boats, submarine, diving gear in the chest, tank refill at the repair bench, salt water and a fire to boil it',cs:'Kajak, dva čluny, ponorka, potápěčská výstroj v bedně, plnění lahve u opravářského stolu, slaná voda a oheň na převaření'},position:{x:-143,y:0,z:-163},focus:{x:-176,y:0,z:-168}},
  {id:'lab',letter:'V',name:{en:'Laboratory under the sea',cs:'Laboratoř pod mořem'},use:{en:'The pool, seven rooms, switchboard, card reader, loot; zone U leads back to the shore',cs:'Bazén, sedm místností, rozvaděč, čtečka karet, kořist; zpět na břeh vede zóna U'},position:{get x(){return labLanding(developmentLab()).x;},y:0,get z(){return labLanding(developmentLab()).z;}},get floor(){return developmentLab().floor;},focus:{get x(){return developmentLab().x;},get y(){return developmentLab().floor+.4;},get z(){return developmentLab().z;}}},
] as const);

const ease=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
/** The transport land in the east, joined to the old island by a causeway: a level shore for the open line and a hill over the metro. */
export const DEVELOPMENT_EAST=Object.freeze({x:352,z:0,rx:140,rz:212,ground:6,hill:12.5,causeway:190});
/** Two level meadows for the yards and places that do not fit on the old hill. */
const MEADOWS=[{x:-20,z:-168,rx:162,rz:76},{x:-4,z:172,rx:164,rz:74}] as const,MEADOW_HEIGHT=6;
/** Walkways. The ground wears them in and the map draws them. */
export const DEVELOPMENT_PATHS:readonly (readonly Readonly<{x:number;z:number}>[])[]=[
  ...(['terrain','rock','construction','coast'] as const).map(id=>[{x:0,z:0},DEVELOPMENT_ZONES.find(zone=>zone.id===id)!.position]),
  [{x:0,z:0},{x:-15,z:22},{x:-15,z:70},{x:-6,z:118},{x:-6,z:141}],
  [{x:-108,z:160},{x:-104,z:146},{x:-70,z:141},{x:-20,z:141},{x:26,z:141},{x:66,z:141},{x:98,z:143},{x:104,z:150}],
  [{x:31.5,z:141},{x:31.5,z:186},{x:44,z:192},{x:62,z:192}],
  [{x:-20,z:141},{x:-19,z:158},{x:-22,z:176},{x:-19,z:206}],
  [{x:0,z:0},{x:9,z:-32},{x:9,z:-80},{x:-14,z:-116},{x:-20,z:-157}],
  [{x:-134,z:-157},{x:-20,z:-156},{x:96,z:-157}],
  [{x:-134,z:-157},{x:-143,z:-163}],[{x:104,z:150},{x:113,z:168},{x:119,z:181}],
];

/** All kinds of places of the main island, each once. Buildings face the street; the wreck, the station and the pier face the sea. */
const COLUMN=[-125,-83,-41,1,43,85];
export const DEVELOPMENT_PLACES:readonly Readonly<{id:string;kind:number;x:number;z:number}>[]=[
  ...[0,1,2,3,4,7].map((kind,i)=>({kind,x:COLUMN[i]!,z:-134})),...[8,9,10,12,13,14].map((kind,i)=>({kind,x:COLUMN[i]!,z:-180})),
  ...([[5,-95,1.7],[11,-20,3],[6,60,2]] as const).map(([kind,x,height])=>{let z=-205;while(z>-245&&developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z)>height)z-=.5;return{kind,x,z};}),
  // Places of v0.20: two behind the second row, the boat shed on the shore, the sunken boat in the shallow sea to the east.
  {kind:15,x:-58,z:-212},{kind:17,x:22,z:-212},{kind:16,x:97,z:-211},{kind:18,x:126,z:-147},
].map(place=>({id:`development-place-${place.kind}`,...place}));

/** Things that stand at a marked spot so a test can always find them. */
export const DEVELOPMENT_ORES:readonly Readonly<{kind:'stone'|'metal'|'sulfur'|'hqmetal';x:number;z:number;size:number}>[]=(['stone','metal','sulfur','hqmetal'] as const).flatMap((kind,column)=>[0,1,2].map(variant=>{
  // The model of an ore follows from its place, so each column looks for a spot that shows the next of the three models.
  const x=-85+column*7;let z=158+variant*6;for(let i=0;i<200&&Math.floor(Math.abs(Math.sin(x*12.9898+z*78.233))*3)!==variant;i++)z+=.013;return{kind,x,z,size:[.85,1.1,1.35][variant]!};}));
export const DEVELOPMENT_PLANTS:readonly Readonly<{kind:'fiber'|'berries'|'wood';x:number;z:number;size:number}>[]=(['fiber','berries','wood'] as const).flatMap((kind,row)=>[0,1].map(i=>({kind,x:-57+i*3,z:158+row*5,size:1+i*.25})));
/** Yarrow and mushrooms of v0.20, one row further. */
export const DEVELOPMENT_FORAGE:readonly Readonly<{kind:'herbs'|'mushroom'|'pebbles'|'sticks'|'orebits'|'mint';x:number;z:number}>[]=(['herbs','mushroom','pebbles','sticks','orebits','mint'] as const).flatMap((kind,row)=>[0,1,2].map(i=>({kind,x:-51+row*3,z:158+i*3})));
/** One tree of every species for felling, then the grove. Species as in Environment.populateTrees. */
export const DEVELOPMENT_TREES:readonly Readonly<{x:number;z:number;scale:number;species:number}>[]=[
  ...Array.from({length:10},(_,species)=>({x:-94+(species%5)*9,z:180+Math.floor(species/5)*10,scale:.95,species})),
  ...[[16,164,1],[36,166,8],[12,182,0],[40,184,4],[26,190,1]].map(([x,z,species])=>({x:x!,z:z!,scale:1.05,species:species!})),
  ...Array.from({length:13*15},(_,i)=>{const n=(k:number)=>{const v=Math.sin(i*12.9898+k*78.233)*43758.5453;return v-Math.floor(v);},x=-46+(i%13)*4.4+(n(1)-.5)*1.7,z=154+Math.floor(i/13)*4.1+(n(2)-.5)*1.6;return{x,z,scale:.74+n(3)*.5,species:[1,8,4,1,0,2,9,3,7,1][Math.floor(n(4)*10)]!};})
    .filter(tree=>((tree.x+20)/27)**2+((tree.z-182)/29)**2<1&&Math.abs(tree.x+20-Math.sin(tree.z*.13)*1.5)>2.6),
];
/** The yard with everything v0.20 brings: tables with items, a row of stations, one row of pieces for each material. */
export const DEVELOPMENT_NEW_YARD=Object.freeze({x:62,tables:[32,44,56,68,80] as readonly number[],tableZ:197,tableWidth:8,perRow:8,stationZ:202,pieceZ:[208,214,220] as readonly number[]});
/** Big rocks stand only where they serve a test: collisions and climbing here, models and seating in the zones Rocks and Mountains. */
export const DEVELOPMENT_BOULDERS:readonly (readonly [x:number,z:number,sx:number,sy:number,sz:number])[]=[[84,160,2.6,2.3,2.4],[89,168,3.4,3,3.1],[83,176,4.1,3.6,3.9]];
export const DEVELOPMENT_BOULDER_ZONES=[{x:-80,z:76,r:46},{x:-66,z:-58,r:58}] as const;

/** Ground kept free of scattered plants, trees and rocks. */
const YARDS:readonly (readonly [x:number,z:number,rx:number,rz:number])[]=[[-72,168,24,24],[-114,170,16,18],[66,166,27,22],[106,160,15,17],[62,206,31,16],[26,160,9,14],[70,40,25,24],[64,61,12,8],[52,57,5,5],[64,92,10,6],[-148,-168,12,30],[119,182,7,6]];
export function developmentSpotFree(x:number,z:number,margin:number):boolean{
  if(YARDS.some(([cx,cz,rx,rz])=>Math.abs(x-cx)<rx+margin&&Math.abs(z-cz)<rz+margin))return false;
  if(freshWaterDistance(DEVELOPMENT_FRESH_WATER,x,z)<.6+margin*.5)return false;
  return !DEVELOPMENT_PATHS.some(path=>path.some((a,i)=>{const b=path[i+1];if(!b)return false;const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)<margin*.6+1.6;}));
}

export function developmentZone(id:string):DevelopmentZone|undefined {
  return DEVELOPMENT_ZONES.find(zone=>zone.id===id);
}

export const inDevelopmentSea=(x:number,z:number):boolean=>Math.hypot(x-DEVELOPMENT_SEA.x,z-DEVELOPMENT_SEA.z)<DEVELOPMENT_SEA.r+14&&x<-172;
let lab:Lab|null=null;
/** The one laboratory of the island. */
export const developmentLab=():Lab=>lab??=layLab('lab-0',DEVELOPMENT_ISLAND.seed,DEVELOPMENT_SEA.x,DEVELOPMENT_SEA.z,Math.PI/2,(x,z)=>developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z));
/** Where the shore of the west beach reaches a height, going out to sea. */
export function developmentShore(z:number,height:number):number{let x=-138;while(x>-200&&developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z)>height)x-=.25;return x;}
/** One landing for each craft, bow to the open sea, and the row on the beach where its sign stands. */
export const DEVELOPMENT_LANDINGS:Readonly<Record<CraftSpot['kind'],{z:number;depth:number}>>=Object.freeze({kayak:{z:-148,depth:1},motorBoat:{z:-160,depth:1.9},speedBoat:{z:-173,depth:2.5},submarine:{z:-187,depth:3.9}});
export const developmentCraftSpots=():CraftSpot[]=>CRAFT_KINDS.map((kind,id)=>{const {z,depth}=DEVELOPMENT_LANDINGS[kind];return{id,kind,x:developmentShore(z,-depth),z,yaw:Math.PI/2};});
export const DEVELOPMENT_BIKES:readonly BikeSpot[]=Object.freeze([{id:'bike-0',x:121.5,z:183.5,yaw:-1.7},{id:'bike-1',x:121.5,z:180.5,yaw:-1.7},{id:'bike-2',x:-139,z:-159,yaw:1.2}]);

function eastHeight(x:number,z:number,height:number,ripple:number):number{
  const e=DEVELOPMENT_EAST;if(x<104)return height;const way=ease((13-Math.abs(z-e.causeway))/8)*ease((x-104)/14)*ease((316-x)/20);if(way>0)height+=(Math.max(height,4.6)-height)*way;
  const dx=(x-e.x)/e.rx,dz=(z-e.z)/e.rz,bay=Math.sin(z*.047+1.2)*.022+Math.sin(x*.061-z*.019)*.018,w=ease((1-Math.pow(dx**4+dz**4,.25)-bay)/.2);
  if(w>0)height+=(Math.max(height,e.ground+ripple*.1+(e.hill+Math.sin(x*.07+z*.031)*.45+Math.sin(z*.058+1)*.6)*ease((338-x+Math.sin(z*.05)*3.5-Math.max(0,Math.abs(z)-84)**2*.009)/36)*ease((142-Math.abs(z)+Math.sin(x*.08)*2)/36))-height)*w;return height;
}

export function developmentTerrainHeight(seed:number,x:number,z:number):number {
  // A deterministic raised spine with a low coastal shelf and an ocean edge.
  const ripple=Math.sin(x*.035+seed*.00013)*1.5+Math.cos(z*.041-seed*.00009)*1.2;
  const hill=40*Math.exp(-(((x+65)/37)**2+((z+58)/48)**2));
  const ridge=18*Math.exp(-(((x+81)/27)**2+((z-70)/36)**2));
  const hubRise=8*Math.exp(-((x/54)**2+(z/54)**2));
  const terrace=6*Math.exp(-(((x-58)/43)**2+((z-61)/37)**2));
  const westShelf=4*Math.exp(-(((x+83)/46)**2+((z-67)/34)**2));
  const radius=Math.hypot(x,z),shore=Math.max(0,Math.min(1,(146-radius)/26));
  const land=shore*shore*(3-2*shore);
  let height=-5+(4+hill+ridge+hubRise+terrace+ripple+westShelf)*land;
  for(const m of MEADOWS){const dx=(x-m.x)/m.rx,dz=(z-m.z)/m.rz,bay=Math.sin(x*.052+m.z)*.035+Math.sin(x*.021+z*.045)*.045+Math.sin(z*.083+x*.017)*.03,w=ease((1-Math.pow(dx**4+dz**4,.25)-bay)/.26);height+=(Math.max(height,MEADOW_HEIGHT+ripple*.1)-height)*w;}
  height=eastHeight(x,z,height,ripple);
  const w=ease((DEVELOPMENT_SEA.r-Math.hypot(x-DEVELOPMENT_SEA.x,z-DEVELOPMENT_SEA.z))/46);if(w>0&&height<0)height-=w*(DEVELOPMENT_SEA.deep+Math.sin(x*.11+z*.03)*.5+Math.sin(z*.09-x*.04)*.7);
  // The sound between both lands is deep enough for diving.
  return carveFreshWater(DEVELOPMENT_FRESH_WATER,x,z,height-9*ease((x-122)/46)*ease((255-x)/60)*ease((120-Math.abs(z-76))/70)*ease(-height/3));
}

export function developmentIslandLayout():{id:string;seed:number;layoutVersion:number;sizeMeters:number;zones:DevelopmentZone[]} {
  return {id:DEVELOPMENT_ISLAND.id,seed:DEVELOPMENT_ISLAND.seed,layoutVersion:DEVELOPMENT_ISLAND.layoutVersion,sizeMeters:DEVELOPMENT_ISLAND.sizeMeters,zones:DEVELOPMENT_ZONES.map(zone=>({...zone,position:{...zone.position},...(zone.viewPosition?{viewPosition:{...zone.viewPosition}}:{}),focus:{...zone.focus},name:{...zone.name},use:{...zone.use}}))};
}
