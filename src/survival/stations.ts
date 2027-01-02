import {roundsFit} from '../combat/rounds';
import type {ItemId,ItemStack,Vec3} from '../core/types';
import {ITEMS,isItemId} from '../items/definitions';
import {copyInventory,insertItem,moveStack} from '../inventory/inventory';
import {DEATH,INVENTORY} from '../config/gameplay';
import {attachmentsFit} from '../combat/attachments';
import {isSalvageComponent,RECYCLE_RECIPES,type RecycleRecipe} from './economy';
import {maxDurability} from '../combat/durability';
import {finishProcess,isProcessOutput,nextProcess,PROCESS_LAYOUTS,processAccepts,processRecipe,startProcess} from './processing';
import {LEVEL_KINDS,poweredIds} from './power';
import {SIGN_LENGTH} from './comfort';
import {isPlanter,newGarden,validGarden,type Garden} from './garden';
import {lockerAccepts} from './gearLocker';
import {BARRICADE,defenceAccepts,defenceStatus,isDefence} from './defence';
import {COOK_SLOTS,cookRecipe,finishMeal,isCookOutput,isIngredient,mealFits,nextMeal,startMeal} from './cooking';

export const MAX_PLAYER_STATIONS=500;
/** What the island itself may put out. A new world of revision 15 begins with 64, and supplies from the air, the sea and the freighter come on top. */
export const MAX_WORLD_STATIONS=112;
const MAX_PERSISTED_STATIONS=MAX_PLAYER_STATIONS+MAX_WORLD_STATIONS+DEATH.MAX_LOST_PACKS;
export const STATION_KINDS=['storage','furnace','workbench1','workbench2','workbench3','campfire','bedroll','loot','secureCache','deathbag','recycler','generator','powerSwitch','lamp','homesteadCore','cookingBench','largeStorage','dryingRack','repairBench','largeFurnace','campStove','fieldBed','rainCollector','windGenerator','solarPanel','batteryBank','wallLamp','woodenLadder','woodenSign','furRug','fishTrap','barrelFire','waterWheel','zipPost','electricFurnace','mixingTable','gearLocker','woodBarricade','shotgunTrap','autoTurret','planterBox','smallPlanter'] as const;
export type StationKind=typeof STATION_KINDS[number];
/** Stations that carry words written by the player. */
export const NAMED_KINDS:readonly string[]=['woodenSign','storage','largeStorage','homesteadCore'];
export interface Station {id:string;kind:StationKind;position:Vec3;rotation:number;inventory:(ItemStack|null)[];active:boolean;job:{recipe:string;remaining:number}|null;createdAt?:number;locked?:boolean;/** 0-1: water in a collector, charge of a battery, or what wind and sun give now. */level?:number;/** The other post of a zip line. */link?:string;/** What is left of a barricade; missing means whole. */health?:number;/** Belongs to the trading post: everybody may use it, nobody may take it. */public?:true;/** Soil and plants of a planter. */garden?:Garden;/** Words on a sign, or the name the player gave to a chest or a beacon. */text?:string}
export const STATIONS:Record<StationKind,{name:string;slots:number;size:[number,number,number]}>= {
  storage:{name:'Timber storage',slots:18,size:[1.3,.75,.85]},furnace:{name:'Field processor',slots:5,size:[1.1,1.5,1.1]},
  workbench1:{name:'Workbench level 1',slots:0,size:[1.8,1,.8]},workbench2:{name:'Workbench level 2',slots:0,size:[1.8,1,.8]},workbench3:{name:'Workbench level 3',slots:0,size:[1.8,1,.8]},
  campfire:{name:'Campfire',slots:3,size:[1,.3,1]},bedroll:{name:'Sleeping roll',slots:0,size:[.85,.2,1.9]},loot:{name:'Salvage cache',slots:12,size:[1,.8,.8]},secureCache:{name:'Sealed salvage case',slots:12,size:[1.15,.86,.9]},
  deathbag:{name:'Lost Pack',slots:INVENTORY.SLOTS+12,size:[1.15,.58,.82]},recycler:{name:'SALVAGE RECYCLER',slots:6,size:[2.05,1.45,1.35]},
  generator:{name:'FIELD GENERATOR',slots:1,size:[.9,.82,.62]},powerSwitch:{name:'FIELD SWITCH',slots:0,size:[.35,.75,.25]},lamp:{name:'CAGED UTILITY LAMP',slots:0,size:[.28,1.8,.28]},homesteadCore:{name:'HOMESTEAD BEACON',slots:0,size:[.8,1.8,.8]},
  cookingBench:{name:'Field kitchen',slots:8,size:[1.8,.92,.8]},largeStorage:{name:'Reinforced chest',slots:36,size:[1.9,.98,1.02]},
  dryingRack:{name:'Drying rack',slots:7,size:[1.7,1.75,.8]},
  repairBench:{name:'Repair bench',slots:0,size:[1.4,1.36,.76]},largeFurnace:{name:'Large furnace',slots:10,size:[2.3,2.6,1.8]},campStove:{name:'Camp stove',slots:3,size:[.7,1.45,.66]},
  fieldBed:{name:'Field bed',slots:0,size:[1,.6,1.95]},rainCollector:{name:'Rain collector',slots:0,size:[1.7,1.3,1.7]},windGenerator:{name:'Wind turbine',slots:0,size:[1.1,5.2,1.1]},solarPanel:{name:'Solar panel',slots:0,size:[1.55,1.15,1.05]},
  batteryBank:{name:'Battery bank',slots:0,size:[1,.66,.52]},wallLamp:{name:'Wall lamp',slots:0,size:[.18,.34,.22]},woodenLadder:{name:'Wooden ladder',slots:0,size:[.64,2.8,.14]},woodenSign:{name:'Wooden sign',slots:0,size:[.92,1.33,.2]},furRug:{name:'Fur rug',slots:0,size:[1.55,.08,1.12]},fishTrap:{name:'Fish trap',slots:4,size:[.66,.8,1.1]},
  barrelFire:{name:'Barrel fire',slots:3,size:[.66,.89,.66]},waterWheel:{name:'Water wheel',slots:0,size:[1.7,2,1.8]},zipPost:{name:'Zip line post',slots:0,size:[.7,3.06,.7]},electricFurnace:{name:'Electric furnace',slots:5,size:[1.15,1.5,.95]},mixingTable:{name:'Mixing table',slots:6,size:[1.7,1.35,.8]},gearLocker:{name:'Gear locker',slots:15,size:[1.5,2,.62]},
  woodBarricade:{name:'Timber barricade',slots:0,size:[2.26,1.2,1]},shotgunTrap:{name:'Shotgun trap',slots:3,size:[.7,.9,.8]},autoTurret:{name:'Automatic turret',slots:4,size:[1.06,1.42,1.06]},
  planterBox:{name:'Large planter',slots:0,size:[1.8,.42,1.8]},smallPlanter:{name:'Small planter',slots:0,size:[1.8,.42,.66]},
};
export const HOMESTEAD_RADIUS=42;
export const PROCESSING={metal:{input:'ore' as ItemId,count:10,fuel:5,output:'metal' as ItemId,amount:10,seconds:8},fire:{input:'wood' as ItemId,count:0,fuel:1,output:null,amount:0,seconds:30},cook:{input:'rawMeat' as ItemId,fuel:1,output:'cookedMeat' as ItemId,amount:1,seconds:12},/** Salt stays in the pot: twice the wood and twice the time of a meal. */boil:{input:'seaWater' as ItemId,fuel:2,output:'canteen' as ItemId,amount:1,seconds:24},cookFish:{input:'rawFish' as ItemId,fuel:1,output:'cookedFish' as ItemId,amount:1,seconds:10},power:{input:'wood' as ItemId,count:1,fuel:0,output:null,amount:0,seconds:120},/** One can of petrol in the generator. */petrol:{input:'fuel' as ItemId,count:1,fuel:0,output:null,amount:0,seconds:600}};
export {POWER_RANGE} from './power';
/** A stove burns and cooks exactly as an open fire does. */
export const isFire=(s:{kind:StationKind})=>s.kind==='campfire'||s.kind==='campStove'||s.kind==='barrelFire';
/** What an open fire roasts. */
type Dish='cook'|'cookFish'|'boil';
const DISHES:readonly Dish[]=['cook','cookFish','boil'],roast=(item:ItemId|undefined):Dish|null=>DISHES.find(d=>PROCESSING[d].input===item)??null;
/** How much faster than the small furnace a station works. */
const WORK_SPEED:Partial<Record<StationKind,number>>={largeFurnace:2.5,electricFurnace:1.5};
export const secondsLeft=(s:Station)=>s.job?s.job.remaining/(WORK_SPEED[s.kind]??1):0;

export function createStation(id:string,kind:StationKind,position:Vec3,rotation=0):Station{return {id,kind,position:{...position},rotation,inventory:Array(STATIONS[kind].slots).fill(null),active:kind==='dryingRack'||kind==='fishTrap'||kind==='mixingTable'||kind==='shotgunTrap'||kind==='autoTurret',job:null,...(isPlanter(kind)?{garden:newGarden(kind)}:{})};}
export function migrateStationInventories(stations:Station[]):void{for(const station of stations)if(station.kind==='campfire'&&station.inventory.length===1)station.inventory.push(null,null);}
export const isStationInputSlot=(s:Station,index:number)=>PROCESS_LAYOUTS[s.kind]?!PROCESS_LAYOUTS[s.kind]!.outputs.includes(index):isFire(s)?index<2:s.kind==='recycler'?index<3:s.kind==='generator'?index===0:s.kind==='cookingBench'?index<COOK_SLOTS.outputs[0]:true;
export const isStationOutputSlot=(s:Station,index:number)=>PROCESS_LAYOUTS[s.kind]?PROCESS_LAYOUTS[s.kind]!.outputs.includes(index):isFire(s)?index===2:s.kind==='recycler'?index>=3:s.kind==='cookingBench'?index>=COOK_SLOTS.outputs[0]:false;
export function accepts(s:Station,index:number,item:ItemStack|null){
  if(!item)return true;
  const layout=PROCESS_LAYOUTS[s.kind];if(layout)return processAccepts(layout,index,item.itemId);
  if(isFire(s))return index===0?item.itemId==='wood':index===1&&roast(item.itemId)!==null;
  if(s.kind==='cookingBench')return index===COOK_SLOTS.fuel?item.itemId==='wood':index<COOK_SLOTS.outputs[0]&&isIngredient(item.itemId);
  if(s.kind==='generator')return index===0&&(item.itemId==='wood'||item.itemId==='fuel');
  if(s.kind==='recycler')return index<3&&isSalvageComponent(item.itemId);
  if(s.kind==='gearLocker')return lockerAccepts(index,item);
  if(isDefence(s.kind))return defenceAccepts(s.kind,index,item.itemId);
  return true;
}
export type SlotRef={container:'player'|'station';slot:number};
export function transfer(player:(ItemStack|null)[],s:Station,from:SlotRef,to:SlotRef,split:boolean,fits:(p:(ItemStack|null)[])=>boolean){
  const offset=player.length,a=from.slot+(from.container==='station'?offset:0),b=to.slot+(to.container==='station'?offset:0);
  if(from.slot<0||to.slot<0||from.slot>=(from.container==='player'?offset:s.inventory.length)||to.slot>=(to.container==='player'?offset:s.inventory.length))return false;
  const joined=[...copyInventory(player),...copyInventory(s.inventory)];if(!moveStack(joined,a,b,split))return false;
  const next=joined.slice(offset);
  for(const i of [from.container==='station'?from.slot:-1,to.container==='station'?to.slot:-1])if(i>=0&&JSON.stringify(next[i])!==JSON.stringify(s.inventory[i])&&next[i]&&!accepts(s,i,next[i])){
    const original=s.inventory[i],reduced=isStationOutputSlot(s,i)&&original?.itemId===next[i]?.itemId&&next[i]!.count<original.count;
    if(!reduced)return false;
  }
  const p=joined.slice(0,offset);if(!fits(p))return false;player.splice(0,player.length,...p);s.inventory=next;return true;
}
/** Sends a stack (or half of it) across without choosing the place: onto the same things first, then where it is accepted. */
export function sendAcross(player:(ItemStack|null)[],s:Station,from:SlotRef,half:boolean,fits:(p:(ItemStack|null)[])=>boolean):boolean{
  const source=()=>(from.container==='player'?player:s.inventory)[from.slot]??null,first=source();if(!first)return false;
  const to=from.container==='player'?'station' as const:'player' as const,target=()=>to==='player'?player:s.inventory;
  // Into the pack behind the belt first, so that loot does not push itself into the hand.
  const order=[...target().keys()];if(to==='player')order.push(...order.splice(0,INVENTORY.HOTBAR_SLOTS));
  if(half&&first.count>1){const free=order.find(i=>{const stack=target()[i];return stack?stack.itemId===first.itemId&&stack.count+Math.ceil(first.count/2)<=ITEMS[first.itemId].maxStack:to==='player'||!isStationOutputSlot(s,i)&&accepts(s,i,first);});return free!==undefined&&transfer(player,s,from,{container:to,slot:free},true,fits);}
  let moved=false;
  for(const joining of [true,false])for(const slot of order){const stack=source();if(!stack)return moved;const into=target()[slot];if(joining?into?.itemId!==stack.itemId||into.count>=ITEMS[stack.itemId].maxStack:Boolean(into))continue;if(to==='station'&&(isStationOutputSlot(s,slot)||!accepts(s,slot,stack)))continue;moved=transfer(player,s,from,{container:to,slot},false,fits)||moved;}
  return moved;
}
export function takeAll(player:(ItemStack|null)[],s:Station,fits:(p:(ItemStack|null)[])=>boolean){let moved=0;for(let i=0;i<s.inventory.length;i++){const item=s.inventory[i];if(!item)continue;const p=copyInventory(player),remaining=insertItem(p,item.itemId,item.count,item.condition,item.loadedAmmo,item.attachments);if(!fits(p))continue;moved+=item.count-remaining;player.splice(0,player.length,...p);s.inventory[i]=remaining?{...item,count:remaining}:null;}return moved;}

export function currentRecyclerRecipe(s:Station):RecycleRecipe|undefined{
  if(s.kind!=='recycler')return undefined;
  if(s.job&&isSalvageComponent(s.job.recipe))return RECYCLE_RECIPES[s.job.recipe];
  const input=s.inventory.slice(0,3).find(stack=>stack&&isSalvageComponent(stack.itemId));
  return input&&isSalvageComponent(input.itemId)?RECYCLE_RECIPES[input.itemId]:undefined;
}
function recyclerOutputsFit(s:Station,recipe:RecycleRecipe){const output=copyInventory(s.inventory.slice(3,6));return insertItem(output,'scrap',recipe.scrap)===0&&insertItem(output,'metal',recipe.metal)===0;}
function completeRecycler(s:Station,recipe:RecycleRecipe){const output=copyInventory(s.inventory.slice(3,6));if(insertItem(output,'scrap',recipe.scrap)||insertItem(output,'metal',recipe.metal))return false;s.inventory.splice(3,3,...output);return true;}

export function stationStatus(s:Station,powered=true){
  if(s.kind==='shotgunTrap'||s.kind==='autoTurret')return defenceStatus(s,powered);
  if(!s.active)return 'OFF';if(!powered)return 'BLOCKED_NO_POWER';
  const layout=PROCESS_LAYOUTS[s.kind];if(layout){if(s.job)return s.job.remaining<=0?'BLOCKED_OUTPUT_FULL':'PROCESSING';const next=nextProcess(layout,s.inventory);return 'recipe' in next?'ON':next.blocked==='input'?'BLOCKED_NO_INPUT':'BLOCKED_NO_FUEL';}
  if(s.kind==='generator')return (s.job&&s.job.remaining>0)||s.inventory[0]?'ON':'BLOCKED_NO_FUEL';
  if(s.kind==='recycler'){
    const recipe=currentRecyclerRecipe(s);if(!recipe)return 'BLOCKED_NO_INPUT';
    if(s.job&&s.job.remaining>0)return 'PROCESSING';
    return recyclerOutputsFit(s,recipe)?(s.job?'PROCESSING':'ON'):'BLOCKED_OUTPUT_FULL';
  }
  if(s.kind==='cookingBench'){
    if(s.job)return s.job.remaining<=0?'BLOCKED_OUTPUT_FULL':'PROCESSING';const meal=nextMeal(s.inventory);if(!meal)return 'BLOCKED_NO_INPUT';if((s.inventory[COOK_SLOTS.fuel]?.count??0)<meal.fuel)return 'BLOCKED_NO_FUEL';return mealFits(s.inventory,meal)?'ON':'BLOCKED_OUTPUT_FULL';
  }
  if(isFire(s)){
    if(s.job)return s.job.remaining<=0?'BLOCKED_OUTPUT_FULL':'PROCESSING';
    const dish=roast(s.inventory[1]?.itemId),ready=s.inventory[2];if(dish&&ready&&(ready.itemId!==PROCESSING[dish].output||ready.count>=ITEMS[ready.itemId].maxStack))return 'BLOCKED_OUTPUT_FULL';
    return s.inventory[0]?.itemId==='wood'&&s.inventory[0].count>=(dish?PROCESSING[dish].fuel:1)?'ON':'BLOCKED_NO_FUEL';
  }if(s.job){if(s.job.remaining<=0)return 'BLOCKED_OUTPUT_FULL';return 'PROCESSING';}return 'ON';
}

export function tickStation(s:Station,dt:number){
  if(s.kind==='fishTrap'||!s.active||!Number.isFinite(dt)||dt<=0||!['campfire','campStove','barrelFire','recycler','generator','cookingBench'].includes(s.kind)&&!PROCESS_LAYOUTS[s.kind])return;
  const layout=PROCESS_LAYOUTS[s.kind];
  let budget=Math.min(dt,3600)*(WORK_SPEED[s.kind]??1);
  for(let n=0;n<500&&budget>=0;n++){
    if(layout){
      if(!s.job){const next=nextProcess(layout,s.inventory);if(!('recipe' in next))return;startProcess(layout,s.inventory,next.recipe);s.job={recipe:next.recipe.id,remaining:next.recipe.seconds};}
      const recipe=processRecipe(layout,s.job.recipe);if(!recipe){s.job=null;return;}const used=Math.min(budget,s.job.remaining);s.job.remaining-=used;budget-=used;if(s.job.remaining>0||!finishProcess(layout,s.inventory,recipe))return;s.job=null;if(budget<=0)return;continue;
    }
    if(s.kind==='generator'){
      if(!s.job){const fuel=s.inventory[0];if(fuel?.itemId!=='wood'&&fuel?.itemId!=='fuel')return;const petrol=fuel.itemId==='fuel';if(--fuel.count===0)s.inventory[0]=null;s.job={recipe:petrol?'petrol':'power',remaining:PROCESSING[petrol?'petrol':'power'].seconds};}
      const used=Math.min(budget,s.job.remaining);s.job.remaining-=used;budget-=used;if(s.job.remaining>0)return;s.job=null;if(budget<=0)return;continue;
    }
    if(s.kind==='cookingBench'){
      if(!s.job){const meal=nextMeal(s.inventory);if(!meal||!mealFits(s.inventory,meal)||!startMeal(s.inventory,meal))return;s.job={recipe:meal.id,remaining:meal.seconds};}
      const meal=cookRecipe(s.job.recipe);if(!meal){s.job=null;return;}const used=Math.min(budget,s.job.remaining);s.job.remaining-=used;budget-=used;if(s.job.remaining>0||!finishMeal(s.inventory,meal))return;s.job=null;if(budget<=0)return;continue;
    }
    if(s.kind==='recycler'){
      let recipe=currentRecyclerRecipe(s);if(!recipe)return;
      if(!s.job){if(stationStatus(s)!=='ON'||!recyclerOutputsFit(s,recipe))return;const index=s.inventory.slice(0,3).findIndex(stack=>stack?.itemId===recipe!.input);if(index<0)return;const stack=s.inventory[index]!;if(--stack.count===0)s.inventory[index]=null;s.job={recipe:recipe.input,remaining:recipe.seconds};}
      recipe=currentRecyclerRecipe(s);if(!recipe)return;
      const used=Math.min(budget,s.job!.remaining);s.job!.remaining-=used;budget-=used;if(s.job!.remaining>0)return;
      if(!completeRecycler(s,recipe))return;s.job=null;if(budget<=0)return;continue;
    }
    const dish=s.job?DISHES.find(d=>d===s.job!.recipe)??null:roast(s.inventory[1]?.itemId),recipe=dish?PROCESSING[dish]:PROCESSING.fire;
    if(!s.job){if(stationStatus(s)!=='ON')return;if(dish){const meat=s.inventory[1]!;if(--meat.count===0)s.inventory[1]=null;}const stack=s.inventory[0];if(!stack)return;stack.count-=recipe.fuel;if(!stack.count)s.inventory[0]=null;s.job={recipe:dish??'fire',remaining:recipe.seconds};}
    const used=Math.min(budget,s.job.remaining);s.job.remaining-=used;budget-=used;if(s.job.remaining>0)return;
    if(recipe.output){const output=copyInventory([s.inventory[2]??null]);if(insertItem(output,recipe.output,recipe.amount))return;s.inventory[2]=output[0]??null;}s.job=null;if(budget<=0)return;
  }
}

export const WORKBENCH_CRAFT_RANGE=5;
export function nearbyWorkbench(stations:Station[],p:Vec3){let level=0;for(const s of stations)if(s.kind.startsWith('workbench')&&Math.hypot(p.x-s.position.x,p.y-s.position.y,p.z-s.position.z)<=WORKBENCH_CRAFT_RANGE)level=Math.max(level,Number(s.kind.slice(-1)));return level;}
export const isDisposableContainer=(s:Station)=>s.kind==='loot'||s.kind==='secureCache'||s.kind==='deathbag';
export const isWorldStation=(s:Station)=>s.kind==='loot'||s.kind==='secureCache'||s.kind==='recycler';
export const isPlayerPlaceableStationKind=(kind:StationKind)=>kind!=='loot'&&kind!=='secureCache'&&kind!=='deathbag'&&kind!=='recycler';
export const isPlaceableStationKind=isPlayerPlaceableStationKind;
export const countPlayerStations=(stations:Station[])=>stations.filter(s=>!s.public&&isPlayerPlaceableStationKind(s.kind)).length;
export function homesteadOwner(stations:Station[],position:Vec3):Station|undefined{return stations.find(s=>s.kind==='homesteadCore'&&Math.hypot(position.x-s.position.x,position.z-s.position.z)<=HOMESTEAD_RADIUS);}

export function poweredLampIds(stations:Station[]){return poweredIds(stations,['lamp','wallLamp']);}
export function poweredFurnaceIds(stations:Station[]){return poweredIds(stations,['electricFurnace']);}
export function poweredTurretIds(stations:Station[]){return poweredIds(stations,['autoTurret']);}
export function poweredHomesteadIds(stations:Station[]){return poweredIds(stations,['homesteadCore']);}

export function validateStations(value:unknown):value is Station[]{
  if(!Array.isArray(value)||value.length>MAX_PERSISTED_STATIONS)return false;
  const stations=value as Station[];
  if(countPlayerStations(stations)>MAX_PLAYER_STATIONS||stations.filter(isWorldStation).length>MAX_WORLD_STATIONS||stations.filter(s=>s.kind==='deathbag').length>DEATH.MAX_LOST_PACKS)return false;
  const ids=new Set();return stations.every(s=>{
    if(!s||typeof s.id!=='string'||s.id.length>100||ids.has(s.id)||!STATION_KINDS.includes(s.kind)||!s.position||![s.position.x,s.position.y,s.position.z,s.rotation].every(Number.isFinite)||!Array.isArray(s.inventory)||!(s.kind==='campfire'&&s.inventory.length===1||s.kind==='deathbag'&&s.inventory.length===INVENTORY.SLOTS||s.inventory.length===STATIONS[s.kind].slots)||typeof s.active!=='boolean'||s.createdAt!==undefined&&(!Number.isFinite(s.createdAt)||s.createdAt<0))return false;
    ids.add(s.id);if(s.public!==undefined&&s.public!==true)return false;if(!validGarden(s.kind,s.garden))return false;if(s.level!==undefined&&(!LEVEL_KINDS.includes(s.kind)||!Number.isFinite(s.level)||s.level<0||s.level>1)||s.text!==undefined&&(!NAMED_KINDS.includes(s.kind)||typeof s.text!=='string'||s.text.length>SIGN_LENGTH))return false;if(s.link!==undefined&&(s.kind!=='zipPost'||typeof s.link!=='string'||s.link.length>100))return false;if(s.locked!==undefined&&(s.kind!=='secureCache'||typeof s.locked!=='boolean'))return false;if(s.kind==='deathbag'&&(s.active||s.job!==null||s.createdAt===undefined))return false;
    if(!s.inventory.every(x=>x===null||(x&&isItemId(x.itemId)&&Number.isSafeInteger(x.count)&&x.count>0&&x.count<=ITEMS[x.itemId].maxStack&&(x.condition===undefined||(maxDurability(x.itemId)>0&&Number.isFinite(x.condition)&&x.condition>=1&&x.condition<=maxDurability(x.itemId)))&&(roundsFit(x)&&attachmentsFit(x)))))return false;
    const layout=PROCESS_LAYOUTS[s.kind];if(layout&&!s.inventory.every((x,i)=>!x||(layout.outputs.includes(i)?isProcessOutput(layout,x.itemId):processAccepts(layout,i,x.itemId))))return false;
    if(s.health!==undefined&&(s.kind!=='woodBarricade'||!Number.isFinite(s.health)||s.health<=0||s.health>BARRICADE.HEALTH))return false;if(isDefence(s.kind)&&!s.inventory.every((x,i)=>!x||defenceAccepts(s.kind,i,x.itemId)))return false;
    if(s.kind==='gearLocker'&&!s.inventory.every((x,i)=>!x||lockerAccepts(i,x)))return false;
    if(isFire(s)&&!s.inventory.every((x,i)=>!x||(i===0?x.itemId==='wood':i===1?roast(x.itemId)!==null:DISHES.some(d=>PROCESSING[d].output===x.itemId))))return false;
    if(s.kind==='cookingBench'&&!s.inventory.every((x,i)=>!x||(i===COOK_SLOTS.fuel?x.itemId==='wood':i<COOK_SLOTS.outputs[0]?isIngredient(x.itemId):isCookOutput(x.itemId))))return false;
    if(s.kind==='generator'&&!s.inventory.every(x=>!x||x.itemId==='wood'||x.itemId==='fuel'))return false;
    if(s.kind==='recycler'&&!s.inventory.every((x,i)=>!x||(i<3?isSalvageComponent(x.itemId):x.itemId==='scrap'||x.itemId==='metal')))return false;
    if(s.job===null)return true;
    if(!Number.isFinite(s.job.remaining)||s.job.remaining<0)return false;
    if(layout){const recipe=processRecipe(layout,s.job.recipe);return !!recipe&&s.job.remaining<=recipe.seconds;}
    if(isFire(s))return s.job.recipe==='fire'&&s.job.remaining<=PROCESSING.fire.seconds||DISHES.some(d=>d===s.job!.recipe&&s.job!.remaining<=PROCESSING[d].seconds);
    if(s.kind==='generator')return s.job.recipe==='power'&&s.job.remaining<=PROCESSING.power.seconds||s.job.recipe==='petrol'&&s.job.remaining<=PROCESSING.petrol.seconds;
    if(s.kind==='cookingBench'){const meal=cookRecipe(s.job.recipe);return !!meal&&s.job.remaining<=meal.seconds;}
    if(s.kind==='recycler'&&isSalvageComponent(s.job.recipe))return s.job.remaining<=RECYCLE_RECIPES[s.job.recipe].seconds;
    return false;
  });
}
