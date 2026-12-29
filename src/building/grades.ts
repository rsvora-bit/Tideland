import type {GameState,ItemId,PieceType,Structure,StructureGrade} from '../core/types';
import {getSockets,normalizeRotation,PIECES} from './rules';
import {MIN_SUPPORT,supportValues} from './support';
import {copyInventory,deductCosts,itemCount} from '../inventory/inventory';

export interface GradeDefinition {health:number;label:string;resource:ItemId}
export const BUILDING_GRADES:Record<StructureGrade,GradeDefinition>={
  wood:{health:250,label:'Wood',resource:'wood'},
  stone:{health:600,label:'Stone',resource:'stone'},
  metal:{health:1000,label:'Metal',resource:'metal'},
  /** Plates of high quality metal over the metal piece. */
  armored:{health:2000,label:'Armored',resource:'hqMetal'},
};

export type UpgradeGrade=Exclude<StructureGrade,'wood'>;
const UPGRADE_COSTS:Record<PieceType,Record<UpgradeGrade,number>>={
  foundation:{stone:160,metal:140,armored:25},wall:{stone:100,metal:90,armored:20},doorway:{stone:90,metal:80,armored:16},
  floor:{stone:120,metal:110,armored:22},roof:{stone:120,metal:110,armored:22},door:{stone:60,metal:55,armored:12},
  triFoundation:{stone:80,metal:70,armored:13},pileFoundation:{stone:180,metal:150,armored:28},triFloor:{stone:60,metal:55,armored:11},window:{stone:90,metal:80,armored:16},shutter:{stone:25,metal:25,armored:5},
  halfWall:{stone:50,metal:45,armored:10},lowWall:{stone:35,metal:32,armored:7},frame:{stone:50,metal:45,armored:9},hatchFloor:{stone:105,metal:95,armored:19},hatch:{stone:30,metal:30,armored:6},stairs:{stone:120,metal:105,armored:21},ramp:{stone:80,metal:70,armored:14},
};
const WOOD_REPAIR_BASE:Record<PieceType,number>={foundation:60,wall:45,doorway:35,floor:45,roof:45,door:35,
  triFoundation:30,pileFoundation:110,triFloor:25,window:40,shutter:15,halfWall:25,lowWall:18,frame:25,hatchFloor:40,hatch:20,stairs:60,ramp:35};

export interface StructureActionResult {ok:boolean;reason:'ok'|'missing-resources'|'max-grade'|'full-health'|'not-found'|'has-dependents'|'rotation-unavailable'|'invalid';cost?:Partial<Record<ItemId,number>>;removedIds?:string[]}

export function structureGrade(structure:Structure):StructureGrade{return structure.grade??'wood';}
export function structureMaxHealth(structure:Structure):number{return BUILDING_GRADES[structureGrade(structure)].health;}
export function structureCurrentHealth(structure:Structure):number{
  const max=structureMaxHealth(structure),value=Number.isFinite(structure.currentHealth)&&Number.isFinite(structure.health)?Math.min(structure.currentHealth!,structure.health):structure.currentHealth??structure.health;
  return Math.max(0,Math.min(max,Number.isFinite(value)?value:max));
}

/** Canonicalizes a legacy building piece in place while retaining the old health mirror. */
export function migrateStructure(structure:Structure):Structure{
  structure.grade=structureGrade(structure);structure.maxHealth=structureMaxHealth(structure);
  structure.currentHealth=structureCurrentHealth(structure);structure.health=structure.currentHealth;
  if(structure.pieceType!=='door')delete structure.flipped;
  return structure;
}

export function nextGrade(structure:Structure):StructureGrade|null{const grade=structureGrade(structure);return grade==='wood'?'stone':grade==='stone'?'metal':grade==='metal'?'armored':null;}
export function upgradeCost(structure:Structure):Partial<Record<ItemId,number>>|null{const next=nextGrade(structure);return next?{[BUILDING_GRADES[next].resource]:UPGRADE_COSTS[structure.pieceType][next as UpgradeGrade]}:null;}
export function resourceCount(state:GameState,cost:Partial<Record<ItemId,number>>):{required:number;have:number;item:ItemId}{const [item,required]=Object.entries(cost)[0] as [ItemId,number];return {item,required,have:itemCount(state.inventory,item)};}

/** Validate on a copy, then consume once and apply. Failed upgrades never mutate inventory or structure state. */
export function upgradeStructure(state:GameState,structure:Structure):StructureActionResult{
  const next=nextGrade(structure),cost=upgradeCost(structure);if(!next||!cost)return {ok:false,reason:'max-grade'};
  const inventory=copyInventory(state.inventory);if(!deductCosts(inventory,cost))return {ok:false,reason:'missing-resources',cost};
  state.inventory=inventory;structure.grade=next;structure.maxHealth=BUILDING_GRADES[next].health;structure.currentHealth=structure.maxHealth;structure.health=structure.currentHealth;
  return {ok:true,reason:'ok',cost};
}

/** Material of a full repair of a piece in its grade. */
export function maintenanceBase(structure:Structure):number{const grade=structureGrade(structure);return grade==='wood'?WOOD_REPAIR_BASE[structure.pieceType]:UPGRADE_COSTS[structure.pieceType][grade];}
export function repairCost(structure:Structure):{cost:Partial<Record<ItemId,number>>;amount:number}|null{
  const grade=structureGrade(structure),max=structureMaxHealth(structure),current=structureCurrentHealth(structure),amount=Math.min(max-current,Math.ceil(max*.25));
  if(amount<=0)return null;
  const base=maintenanceBase(structure);
  return {cost:{[BUILDING_GRADES[grade].resource]:Math.max(1,Math.ceil(base*amount/max))},amount};
}

export function repairStructure(state:GameState,structure:Structure):StructureActionResult{
  const quote=repairCost(structure);if(!quote)return {ok:false,reason:'full-health'};
  const inventory=copyInventory(state.inventory);if(!deductCosts(inventory,quote.cost))return {ok:false,reason:'missing-resources',cost:quote.cost};
  state.inventory=inventory;structure.currentHealth=Math.min(structureMaxHealth(structure),structureCurrentHealth(structure)+quote.amount);structure.health=structure.currentHealth;structure.maxHealth=structureMaxHealth(structure);structure.grade=structureGrade(structure);
  return {ok:true,reason:'ok',cost:quote.cost};
}

/** A free socket of an older piece at the same place: a wall between two foundations stays when one of them goes. */
function anotherHold(piece:Structure,standing:readonly Structure[]):{parentId:string;socketId:string}|null{
  for(const other of standing){
    if(other===piece)return null; // a saved piece always comes after the piece that holds it
    if(Math.abs(other.position.x-piece.position.x)>4.5||Math.abs(other.position.z-piece.position.z)>4.5)continue;
    for(const socket of getSockets(other))if(socket.accepts.includes(piece.pieceType)&&Math.hypot(socket.position.x-piece.position.x,socket.position.y-piece.position.y,socket.position.z-piece.position.z)<=.02&&Math.abs(normalizeRotation(socket.rotation-piece.rotation))<=.02&&!standing.some(entry=>entry.socketId===socket.id))return {parentId:other.id,socketId:socket.id};
  }
  return null;
}
/** What stays when these pieces go: held pieces move to another socket, the rest falls. Pieces of an older base that were weak before stay as they are. */
export function withoutPieces(structures:readonly Structure[],gone:readonly string[]):{standing:Structure[];fallen:string[]}{
  const before=supportValues(structures),fallen=new Set(gone);let standing=structures.filter(piece=>!fallen.has(piece.id));
  for(let changed=true;changed;){
    changed=false;const ids=new Set(standing.map(piece=>piece.id)),next:Structure[]=[];
    for(const piece of standing){
      if(!piece.parentId||ids.has(piece.parentId)){next.push(piece);continue;}
      const hold=anotherHold(piece,standing);if(hold)next.push({...piece,...hold});else{fallen.add(piece.id);changed=true;}
    }
    const after=supportValues(next);standing=next.filter(piece=>{const value=after.get(piece.id)??0,was=before.get(piece.id)??0;if(value>=MIN_SUPPORT||was<MIN_SUPPORT&&value>=was-1e-9)return true;fallen.add(piece.id);changed=true;return false;});
  }
  return {standing,fallen:[...fallen]};
}
function apply(state:GameState,standing:readonly Structure[]):void{
  const holds=new Map(standing.map(piece=>[piece.id,piece]));
  state.structures=state.structures.filter(piece=>holds.has(piece.id));
  for(const piece of state.structures){const {parentId,socketId}=holds.get(piece.id)!;if(parentId&&socketId){piece.parentId=parentId;piece.socketId=socketId;}}
}
/** Seconds of play after placing in which taking a piece down gives material back. */
export const RETURN_SECONDS=1800;
/** Half of what a piece cost to place, less for damage. Upgrades are lost, so building and removing never gains anything. */
export function demolitionReturn(piece:Structure,elapsed:number):Partial<Record<ItemId,number>>{
  if(elapsed-piece.createdAt>RETURN_SECONDS)return {};
  const share=Math.max(0,Math.min(1,structureCurrentHealth(piece)/structureMaxHealth(piece)))/2;
  return Object.fromEntries(Object.entries(PIECES[piece.pieceType].cost).map(([item,amount])=>[item,Math.floor((amount??0)*share)] as const).filter(([,amount])=>amount>0));
}
export function demolishStructure(state:GameState,id:string):StructureActionResult{
  if(!state.structures.some(structure=>structure.id===id))return {ok:false,reason:'not-found'};
  const {standing,fallen}=withoutPieces(state.structures,[id]);if(fallen.length>1)return {ok:false,reason:'has-dependents',removedIds:fallen.filter(entry=>entry!==id)};
  apply(state,standing);return {ok:true,reason:'ok',removedIds:[id]};
}

export function rotateStructure(structure:Structure):StructureActionResult{
  if(structure.pieceType!=='door')return {ok:false,reason:'rotation-unavailable'};
  structure.flipped=!structure.flipped;return {ok:true,reason:'ok'};
}

/** Future combat/decay entrypoint. Lethal damage removes the piece and everything that it alone held up. */
export function damageStructure(state:GameState,id:string,amount:number):StructureActionResult{
  const structure=state.structures.find(entry=>entry.id===id);if(!structure)return {ok:false,reason:'not-found'};
  if(!Number.isFinite(amount)||amount<=0)return {ok:false,reason:'invalid'};
  migrateStructure(structure);structure.currentHealth=Math.max(0,structure.currentHealth!-amount);structure.health=structure.currentHealth;
  if(structure.currentHealth>0)return {ok:true,reason:'ok',removedIds:[]};
  const {standing,fallen}=withoutPieces(state.structures,[id]);apply(state,standing);
  return {ok:true,reason:'ok',removedIds:fallen};
}
