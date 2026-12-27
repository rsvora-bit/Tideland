import type {Structure,StructureGrade} from '../core/types';
import {structureCurrentHealth,structureGrade,structureMaxHealth} from '../building/grades';
import {powerNetworks} from './power';
import {homesteadOwner,type Station} from './stations';
export interface BaseOverview {pieces:number;grades:Record<StructureGrade,number>;damaged:number;/** Health of the most damaged piece, 0 to 1. */weakest:number;chests:number;used:number;slots:number;/** Watts of every network that reaches into the claim. */supply:number;demand:number}
/** Counts what one beacon owns. A thing inside two claims belongs to one of them only. */
export function baseOverview(core:Station,stations:Station[],structures:readonly Structure[]):BaseOverview{
  const mine=(at:Station['position'])=>homesteadOwner(stations,at)?.id===core.id,out:BaseOverview={pieces:0,grades:{wood:0,stone:0,metal:0,armored:0},damaged:0,weakest:1,chests:0,used:0,slots:0,supply:0,demand:0};
  for(const s of structures){if(!mine(s.position))continue;out.pieces++;out.grades[structureGrade(s)]++;const part=structureCurrentHealth(s)/structureMaxHealth(s);if(part<.995)out.damaged++;out.weakest=Math.min(out.weakest,part);}
  for(const s of stations)if((s.kind==='storage'||s.kind==='largeStorage')&&mine(s.position)){out.chests++;out.slots+=s.inventory.length;out.used+=s.inventory.filter(Boolean).length;}
  for(const net of powerNetworks(stations))if(net.members.some(s=>mine(s.position))){out.supply+=Math.round(net.supply);out.demand+=net.load;}
  return out;
}
