import type {GameState,ItemId,Vec3} from '../core/types';
import type {Station,StationKind} from './stations';
import {insertItem} from '../inventory/inventory';
import {randomSource} from '../world/noise';
import {ensureProgression} from './progression';

export const ECONOMY_VERSION=1;
export const SALVAGE_COMPONENTS=['wiring','gears','machineParts','techParts','semiAutoBody','smgBody','rifleBody'] as const satisfies readonly ItemId[];
export type SalvageComponent=typeof SALVAGE_COMPONENTS[number];

export interface RecycleRecipe {input:SalvageComponent;scrap:number;metal:number;seconds:number}
export const RECYCLE_RECIPES:Record<SalvageComponent,RecycleRecipe>={
  wiring:{input:'wiring',scrap:6,metal:4,seconds:1.5},
  gears:{input:'gears',scrap:10,metal:10,seconds:2},
  machineParts:{input:'machineParts',scrap:16,metal:14,seconds:2.5},
  techParts:{input:'techParts',scrap:28,metal:8,seconds:3},
  semiAutoBody:{input:'semiAutoBody',scrap:22,metal:18,seconds:3},
  smgBody:{input:'smgBody',scrap:26,metal:22,seconds:3},
  rifleBody:{input:'rifleBody',scrap:32,metal:28,seconds:3.5},
};

export const isSalvageComponent=(value:unknown):value is SalvageComponent=>typeof value==='string'&&SALVAGE_COMPONENTS.includes(value as SalvageComponent);

export type LootTier='common'|'decent'|'lucky';
/** Riskier, more specialized POIs yield better ordinary crates; field loot keeps its original distribution. */
export function rollPoiLootTier(kind:number,rand:()=>number):LootTier{
  const roll=rand();
  if(kind===4||kind===5)return roll<.2?'common':roll<.8?'decent':'lucky';
  if(kind===1||kind===2)return roll<.35?'common':roll<.85?'decent':'lucky';
  return roll<.6?'common':roll<.92?'decent':'lucky';
}
export const SALVAGE_LOOT:Record<LootTier,{item:ItemId;min:number;max:number;chance:number}[]>={
  common:[{item:'scrap',min:4,max:15,chance:.72},{item:'wiring',min:1,max:2,chance:.48},{item:'gears',min:1,max:1,chance:.12},{item:'wood',min:25,max:90,chance:.82},{item:'stone',min:20,max:75,chance:.72},{item:'fiber',min:10,max:40,chance:.58},{item:'berries',min:2,max:8,chance:.34},{item:'ore',min:8,max:28,chance:.30}],
  decent:[{item:'scrap',min:10,max:30,chance:.88},{item:'wiring',min:1,max:4,chance:.75},{item:'gears',min:1,max:3,chance:.48},{item:'machineParts',min:1,max:2,chance:.25},{item:'ore',min:28,max:75,chance:.88},{item:'metal',min:8,max:28,chance:.72},{item:'sulfurOre',min:15,max:55,chance:.68},{item:'bandage',min:1,max:3,chance:.48},{item:'canteen',min:1,max:2,chance:.35},{item:'hatchet',min:1,max:1,chance:.18},{item:'pickaxe',min:1,max:1,chance:.18}],
  lucky:[{item:'scrap',min:25,max:60,chance:.96},{item:'gears',min:1,max:5,chance:.82},{item:'wiring',min:2,max:5,chance:.68},{item:'machineParts',min:1,max:3,chance:.72},{item:'techParts',min:1,max:2,chance:.28},{item:'hqMetalOre',min:8,max:28,chance:.95},{item:'sulfurOre',min:45,max:130,chance:.92},{item:'ore',min:65,max:180,chance:.92},{item:'metal',min:20,max:65,chance:.85},{item:'bandage',min:2,max:5,chance:.68},{item:'canteen',min:1,max:3,chance:.55},{item:'pickaxe',min:1,max:1,chance:.42},{item:'hatchet',min:1,max:1,chance:.36}],
};

export function fillSalvageLoot(station:Station,tier:LootTier,rand:()=>number){
  let added=0,salvage=0;for(const entry of SALVAGE_LOOT[tier]){if(rand()>entry.chance)continue;const amount=entry.min+Math.floor(rand()*(entry.max-entry.min+1));if(insertItem(station.inventory,entry.item,amount)<amount){added++;if(entry.item==='scrap'||isSalvageComponent(entry.item))salvage++;}}
  if(!salvage)insertItem(station.inventory,tier==='common'?'wiring':'scrap',tier==='common'?1:tier==='decent'?12:30);if(!added)insertItem(station.inventory,'wood',45);
}

/** New-world POI caches have a light loot identity; existing saved stations are never rerolled. */
export function fillPoiLoot(station:Station,kind:number,tier:LootTier,rand:()=>number){
  const relay:[ItemId,number,number,number][]=[['scrap',8,24,.78],['wiring',1,4,.78],['gears',1,2,.46],['machineParts',1,2,.31],['techParts',1,1,.10],['pistolAmmo',2,4,.22],['bandage',1,2,.16],['glassPane',1,1,.22],['spring',1,1,.18],['fuel',1,1,.16]];
  const quarry:[ItemId,number,number,number][]=[['metal',10,34,.74],['ore',24,86,.84],['sulfurOre',12,54,.42],['gears',1,3,.42],['machineParts',1,2,.22],['shotgunShells',1,2,.18],['scrap',6,20,.52],['metalPipe',1,3,.32],['sheetMetal',1,2,.26],['fuel',1,1,.24]];
  const coast:[ItemId,number,number,number][]=[['scrap',5,18,.62],['wiring',1,3,.48],['wood',30,100,.78],['fiber',12,42,.65],['berries',2,8,.38],['canteen',1,2,.34],['bandage',1,2,.20],['rope',1,2,.32],['tarp',1,1,.24],['cannedFish',1,2,.26],['glassPane',1,1,.12]];
  const camp:[ItemId,number,number,number][]=[['wood',35,110,.84],['fiber',16,48,.75],['berries',3,10,.58],['bandage',1,3,.43],['canteen',1,2,.40],['scrap',4,14,.34],['rope',1,2,.30],['cloth',1,3,.30],['cannedFruit',1,2,.24]];
  const stormwatch:[ItemId,number,number,number][]=[['wiring',2,6,.88],['machineParts',1,3,.52],['gears',1,2,.38],['scrap',10,28,.62],['techParts',1,1,.16],['pistolAmmo',2,4,.26],['bandage',1,2,.22],['canteen',1,2,.30],['glassPane',1,2,.34],['spring',1,2,.20],['fuel',1,2,.28]];
  const wreck:[ItemId,number,number,number][]=[['scrap',8,26,.76],['machineParts',1,3,.38],['gears',1,2,.31],['wiring',1,4,.42],['shotgunShells',2,6,.34],['pistolAmmo',2,5,.26],['canteen',1,2,.48],['cookedMeat',1,2,.32],['wood',25,80,.55],['tarp',1,2,.46],['rope',1,3,.38],['cannedFish',1,3,.36],['fuel',1,1,.24]];
  const garage:[ItemId,number,number,number][]=[['gears',1,3,.72],['spring',1,2,.55],['sheetMetal',1,3,.55],['metalPipe',1,3,.5],['machineParts',1,3,.48],['fuel',1,3,.62],['scrap',10,30,.7],['wiring',1,4,.42]];
  const boatShed:[ItemId,number,number,number][]=[['rope',1,4,.8],['tarp',1,2,.62],['wood',40,120,.72],['cannedFish',1,3,.5],['cloth',1,4,.42],['fuel',1,2,.34],['scrap',5,18,.4],['spring',1,1,.2]];
  const clinic:[ItemId,number,number,number][]=[['bandage',2,5,.92],['herbs',2,6,.7],['cloth',2,5,.62],['canteen',1,2,.42],['cannedFruit',1,3,.42],['glassPane',1,1,.2],['wiring',1,2,.22]];
  const sunken:[ItemId,number,number,number][]=[['bandage',2,4,.7],['machineParts',1,3,.55],['gears',1,3,.5],['cannedFish',2,4,.55],['rope',1,3,.5],['shotgunShells',2,6,.36],['pistolAmmo',3,7,.34],['techParts',1,1,.18],['sheetMetal',1,3,.36]];
  const lighthouse:[ItemId,number,number,number][]=[['rope',1,3,.7],['tarp',1,2,.5],['cannedFish',1,3,.55],['glassPane',1,2,.5],['wiring',2,4,.6],['fuel',1,1,.35],['bandage',1,2,.35],['scrap',5,18,.45]];
  const petrol:[ItemId,number,number,number][]=[['fuel',1,2,.7],['cannedFruit',1,3,.6],['cannedFish',1,2,.45],['canteen',1,2,.4],['cloth',1,3,.4],['scrap',8,22,.6],['spring',1,2,.3],['bandage',1,2,.3]];
  const substation:[ItemId,number,number,number][]=[['wiring',2,5,.9],['scrap',8,26,.7],['machineParts',1,2,.45],['metalPipe',1,2,.35],['sheetMetal',1,2,.35],['techParts',1,1,.14],['gears',1,2,.3]];
  const table=kind===19?lighthouse:kind===20?petrol:kind===21?substation:kind===15?garage:kind===16?boatShed:kind===17?clinic:kind===18?sunken:kind===24?wreck:kind===1||kind===9||kind===13?relay:kind===2||kind===10?quarry:kind===3||kind===8||kind===12?camp:kind===4?stormwatch:kind===5?wreck:coast;
  const scale=tier==='lucky'?1.45:tier==='decent'?1.2:1;
  let total=0;
  for(const [item,min,max,chance] of table){if(rand()>Math.min(.97,chance*scale))continue;const amount=Math.max(1,Math.round((min+Math.floor(rand()*(max-min+1))*scale))),uninserted=insertItem(station.inventory,item,amount),inserted=amount-uninserted;if(inserted>0&&(['scrap','wiring','gears','machineParts','techParts'] as ItemId[]).includes(item))total+=inserted;}
  if(!total)insertItem(station.inventory,kind===1||kind===4?'wiring':'scrap',kind===1||kind===4?2:tier==='lucky'?24:tier==='decent'?12:5);
  if(station.inventory.every(slot=>slot===null))insertItem(station.inventory,'wood',40);
}

/** Locked Gen5 cases lead with a guaranteed POI signature; generic salvage fills remaining space. */
export function fillSecureCacheLoot(station:Station,kind:number,rand:()=>number){
  const signature:Record<number,[ItemId,number,number][]>= {
    1:[['wiring',4,6],['pistolAmmo',3,5]],
    2:[['hqMetalOre',16,28],['shotgunShells',3,5],['machineParts',1,2]],
    4:[['techParts',1,1],['canteen',1,2],['gears',2,4]],
    10:[['machineParts',2,3],['gears',2,3],['metal',20,40]],
    11:[['canteen',1,2],['bandage',2,3],['wiring',2,4]],
    14:[['techParts',1,1],['bandage',2,3],['wiring',3,5]],
    15:[['machineParts',2,3],['spring',2,3],['fuel',2,3]],
    16:[['rope',3,5],['tarp',2,3],['machineParts',1,2]],
    17:[['bandage',4,6],['herbs',5,8],['techParts',1,1]],
    18:[['techParts',1,2],['machineParts',2,4],['bandage',3,5]],
    19:[['techParts',1,1],['rope',2,4],['pistolAmmo',4,8]],
    20:[['fuel',3,4],['spring',2,3],['bandage',2,3]],
    21:[['techParts',1,2],['wiring',4,7],['machineParts',1,2]],
    5:[['machineParts',2,4],['shotgunShells',4,8],['canteen',1,2],['cookedMeat',1,2]],
  };
  for(const [item,min,max] of signature[kind]??[])insertItem(station.inventory,item,min+Math.floor(rand()*(max-min+1)));
  fillSalvageLoot(station,'lucky',rand);
}

interface EconomyLandmark {id:string;position:Vec3;kind:number}
type StationFactory=(id:string,kind:StationKind,position:Vec3,rotation?:number)=>Station;
export function initializeWorldEconomy(state:GameState,pois:EconomyLandmark[],heightAt:(x:number,z:number)=>number,seed:number,factory:StationFactory,legacy=ensureProgression(state).lootGenerated&&ensureProgression(state).economyVersion===undefined,place:(poi:EconomyLandmark)=>{position:Vec3;rotation:number}|null=()=>null):Vec3[]{
  const progress=ensureProgression(state),existing=new Set(progress.stations.map(s=>s.id));
  if(legacy)for(let index=0;index<Math.min(3,pois.length);index++){const poi=pois[index]!,id=`salvage-v079-${index}`,angle=index*2.17+.45,x=poi.position.x+Math.cos(angle)*6,z=poi.position.z+Math.sin(angle)*6,pos={x,y:heightAt(x,z)+.02,z},rand=randomSource(seed+79000+index*421);if(!existing.has(id)){const station=factory(id,'loot',pos,rand()*Math.PI*2);fillSalvageLoot(station,index===2?'lucky':index===1?'decent':'common',rand);progress.stations.push(station);existing.add(id);}}
  const targets=[pois.find(p=>p.kind===0),pois.find(p=>p.kind===2)].filter((p):p is EconomyLandmark=>!!p);for(const poi of pois)if(targets.length<2&&!targets.includes(poi))targets.push(poi);
  const positions:Vec3[]=[];for(let index=0;index<Math.min(2,targets.length);index++){const poi=targets[index]!,side=index?-1:1,x=poi.position.x+side*5.6,z=poi.position.z+4.7,at=place(poi),pos=at?.position??{x,y:heightAt(x,z)+.02,z},id=`world-recycler-${index}`;positions.push(pos);if(!existing.has(id)){progress.stations.push(factory(id,'recycler',pos,at?.rotation??(index?Math.PI*.82:-Math.PI*.18)));existing.add(id);}}
  progress.economyVersion=ECONOMY_VERSION;return positions;
}
