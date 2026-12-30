import type {ItemId,ItemStack,ResourceNode,Vec3} from '../core/types';
import {DRINK} from './rainCollectors';

/** What grows in a planter. Growth, water and frost follow the time of the game only, so a pause and the clock of the computer change nothing. */
export type CropId='berries'|'herbs'|'flax';
export interface Crop{seed:ItemId;output:ItemId;/** Seconds of play from the seed to the harvest, watered and without frost. */seconds:number;/** Harvest of a healthy plant: twice what a wild one gives. */amount:number}
export const CROPS:Readonly<Record<CropId,Crop>>={
  herbs:{seed:'herbSeeds',output:'herbs',seconds:1500,amount:6},
  berries:{seed:'berrySeeds',output:'berries',seconds:1920,amount:8},
  flax:{seed:'flaxSeeds',output:'fiber',seconds:2400,amount:50},
};
export const CROP_IDS=Object.keys(CROPS) as CropId[];
export interface Plot{crop:CropId;/** 0 to 1; at 1 the plant is ripe and waits. */growth:number;/** `GARDEN.WEAK` to 1. A dry plant weakens and gives less, it never dies. */health:number}
export interface Garden{/** 0 to 1 for the soil of the whole planter. */water:number;plots:(Plot|null)[]}
export type PlanterKind='planterBox'|'smallPlanter';
export const PLANTERS:Readonly<Record<PlanterKind,{columns:number;rows:number;pitch:number}>>={planterBox:{columns:3,rows:3,pitch:.54},smallPlanter:{columns:3,rows:1,pitch:.54}};
export const GARDEN={/** Seconds a full bed lasts under growing plants. */DRY:1500,/** Seconds of steady rain that fill it. */RAIN:240,/** Seconds without water until a plant is at its weakest. */WITHER:900,/** Seconds with water until it has recovered. */RECOVER:240,WEAK:.35,/** Metres from which a rain collector waters by itself, and the moisture at which it does. */DRIP:6,DRIP_AT:.3,/** Soil one drink of water moistens. */POUR:.34,/** One wild plant in four holds seeds. */SEED_CHANCE:.25,MAX:24,STAGES:4,/** Height of the soil above the ground. */SOIL:.36} as const;
/** Air over a planter: a roof keeps the rain out, frost stops the growth. */
export interface GardenAir{roof:boolean;frost:boolean}
interface GardenStation{id:string;kind:string;position:Vec3;rotation:number;level?:number;garden?:Garden}

export const isPlanter=(kind:string):kind is PlanterKind=>Object.hasOwn(PLANTERS,kind);
export const plotCount=(kind:PlanterKind):number=>PLANTERS[kind].columns*PLANTERS[kind].rows;
export const newGarden=(kind:PlanterKind):Garden=>({water:0,plots:Array<Plot|null>(plotCount(kind)).fill(null)});
/** A planter always has its garden; one without it is empty and dry. */
export function gardenOf(s:GardenStation):Garden|null{return isPlanter(s.kind)?s.garden??=newGarden(s.kind):null;}
export const cropOfSeed=(item:ItemId|undefined):CropId|null=>CROP_IDS.find(id=>CROPS[id].seed===item)??null;
/** 0 to 3: sprout, young plant, in flower, ripe. */
export const stageOf=(growth:number):number=>growth>=1?3:Math.min(2,Math.floor(growth*3));
export const isRipe=(plot:Plot|null):plot is Plot=>!!plot&&plot.growth>=1;
/** Middle of one plot, on the ground, in the space of the planter. */
export function plotAt(kind:PlanterKind,index:number):{x:number;z:number}{const {columns,rows,pitch}=PLANTERS[kind];return{x:(index%columns-(columns-1)/2)*pitch,z:(Math.floor(index/columns)-(rows-1)/2)*pitch};}

/** Moves one garden on by `dt` seconds of the game. Long steps give the same as many short ones, because water, thirst and growth are cut where they meet. */
export function tickGarden(garden:Garden,dt:number,rain:number,air:GardenAir):void{
  if(!(dt>0)||!Number.isFinite(dt))return;
  const falling=air.roof?0:Math.max(0,rain)/GARDEN.RAIN,thirsty=garden.plots.some(plot=>plot&&plot.growth<1)&&!air.frost;let left=dt;
  for(let step=0;step<4&&left>1e-9;step++){
    const change=falling-(thirsty?1/GARDEN.DRY:0),dry=garden.water<=1e-9&&change<=0;let span=left;
    if(!dry&&change<0)span=Math.min(span,garden.water/-change);
    if(!dry)garden.water=Math.min(1,Math.max(0,garden.water+change*span));
    if(garden.water<1e-9)garden.water=0;
    // Frost only pauses: a sleeping plant neither grows nor suffers.
    if(!air.frost)for(const plot of garden.plots){
      if(!plot||plot.growth>=1)continue;
      if(dry)plot.health=Math.max(GARDEN.WEAK,plot.health-span/GARDEN.WITHER);
      else{plot.growth=Math.min(1,plot.growth+span/CROPS[plot.crop].seconds);plot.health=Math.min(1,plot.health+span/GARDEN.RECOVER);}
    }
    left-=span;
  }
}
/** All planters of the player. A collector nearby gives one drink whenever the soil is getting dry. */
export function tickGardens(stations:readonly GardenStation[],dt:number,rain:number,airAt:(s:GardenStation)=>GardenAir):void{
  let collectors:GardenStation[]|null=null;
  for(const s of stations){
    const garden=isPlanter(s.kind)?gardenOf(s):null;if(!garden)continue;const air=airAt(s);
    if(garden.water<GARDEN.DRIP_AT&&!air.frost&&garden.plots.some(plot=>plot&&plot.growth<1)){
      collectors??=stations.filter(c=>c.kind==='rainCollector');
      const source=collectors.find(c=>(c.level??0)>=DRINK&&Math.hypot(c.position.x-s.position.x,c.position.z-s.position.z)<=GARDEN.DRIP&&Math.abs(c.position.y-s.position.y)<4);
      if(source){source.level=Math.max(0,source.level!-DRINK);garden.water=Math.min(1,garden.water+GARDEN.POUR);}
    }
    tickGarden(garden,dt,rain,air);
  }
}
/** Pours drinks into the soil until it is full; returns how many were used. */
export function pour(garden:Garden,drinks:number):number{let used=0;while(used<drinks&&garden.water<.97){garden.water=Math.min(1,garden.water+GARDEN.POUR);used++;}return used;}
export function sow(garden:Garden,index:number,crop:CropId):boolean{if(!Number.isInteger(index)||index<0||index>=garden.plots.length||garden.plots[index])return false;garden.plots[index]={crop,growth:0,health:1};return true;}
/** Harvest of one ripe plant: more from a healthy one, and always the seed for the next. */
export function harvestOf(plot:Plot):ItemStack[]{const crop=CROPS[plot.crop];return[{itemId:crop.output,count:Math.max(1,Math.round(crop.amount*plot.health))},{itemId:crop.seed,count:plot.health>=.8?2:1}];}
const WILD:Partial<Record<ResourceNode['kind'],ItemId>>={berries:'berrySeeds',herbs:'herbSeeds',mint:'herbSeeds',fiber:'flaxSeeds'};
/** The seed in a wild plant. It follows from the plant and the day, so looking again does not change it. */
export function wildSeed(node:Pick<ResourceNode,'id'|'kind'>,elapsed:number):ItemId|null{
  const seed=WILD[node.kind];if(!seed)return null;let hash=2166136261^Math.floor(elapsed/600);for(let i=0;i<node.id.length;i++)hash=Math.imul(hash^node.id.charCodeAt(i),16777619);
  hash^=hash>>>13;hash=Math.imul(hash,1540483477);return((hash^hash>>>15)>>>0)/4294967296<GARDEN.SEED_CHANCE?seed:null;
}
export function validGarden(kind:string,value:unknown):boolean{
  if(value===undefined)return true;if(!isPlanter(kind)||!value||typeof value!=='object')return false;
  const garden=value as Garden,part=(n:unknown,min=0):boolean=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=1;
  return part(garden.water)&&Array.isArray(garden.plots)&&garden.plots.length===plotCount(kind)&&garden.plots.every(plot=>plot===null||!!plot&&typeof plot==='object'&&Object.hasOwn(CROPS,plot.crop)&&part(plot.growth)&&part(plot.health));
}
