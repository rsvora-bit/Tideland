import type {ItemId} from '../core/types';
import {copyInventory,deductCosts,insertItem,itemCount,type InventorySlots} from '../inventory/inventory';
import {ITEMS} from '../items/definitions';
import {STOCK,type Solid} from './rollingStock';
import {filled,loadOf,putIn,roomFor,STORE_ROOM,takeOut,type Car,type RailState} from './train';

/** Only goods in stacks travel by rail: a wagon counts pieces, so a worn tool would come back as new. */
export const isFreight=(item:ItemId):boolean=>ITEMS[item].maxStack>1;
export const canLoad=(car:Car,item:ItemId):number=>isFreight(item)?roomFor(car,item):0;
const commit=(pack:InventorySlots,next:InventorySlots)=>{next.forEach((s,i)=>{pack[i]=s;});};
/** From the pack to the wagon; gives the pieces moved. */
export function loadCargo(pack:InventorySlots,car:Car,item:ItemId,count:number):number{
  const n=Math.min(Math.max(0,Math.floor(count)),itemCount(pack,item),canLoad(car,item));if(!n)return 0;const next=copyInventory(pack);if(!deductCosts(next,{[item]:n}))return 0;commit(pack,next);return putIn(car,item,n);
}
/** From the wagon to the pack, as much as fits there. `fits` guards places kept for crafting. */
export function unloadCargo(pack:InventorySlots,car:Car,item:ItemId,count:number,fits:(pack:InventorySlots)=>boolean=()=>true):number{
  const want=Math.min(Math.max(0,Math.floor(count)),car.cargo?.[item]??0);if(!want)return 0;const next=copyInventory(pack),n=want-insertItem(next,item,want);if(!n||!fits(next))return 0;commit(pack,next);return takeOut(car,item,n);
}

export {STORE_ROOM};
/** The racks of the terminal, used like a wagon that never leaves. No vehicle has the number 0. */
export const storeOf=(state:RailState):Car=>({id:0,kind:'loot',flip:false,aside:-1,cargo:state.store??={},room:STORE_ROOM});
/** Moves everything that fits; gives the pieces moved. */
export function transfer(from:Car,to:Car):number{let n=0;for(const [item,had] of Object.entries(from.cargo??{}) as [ItemId,number][])n+=takeOut(from,item,putIn(to,item,Math.min(had,canLoad(to,item))));return n;}

export type CargoProp='crate'|'logs'|'rubble'|'pipes';
export interface CargoPiece{prop:CargoProp;x:number;y:number;z:number;turn:number}
const PROP:Partial<Record<ItemId,CargoProp>>={wood:'logs',stone:'rubble',metalPipe:'pipes',sheetMetal:'pipes'};
const SIZE:Readonly<Record<CargoProp,readonly [x:number,y:number,z:number]>>={crate:[.46,.4,.46],logs:[.55,.42,1.05],rubble:[.55,.38,1],pipes:[.5,.3,1.05]};
/** Places of the crates in a closed vehicle, filled from the walls; the way between the doors stays free. */
const STACKS:Partial<Record<Car['kind'],readonly (readonly [number,number])[]>>={loot:[[.75,-2.4],[-.75,-2.4],[.75,2.4],[-.75,2.4],[.75,-1.42],[-.75,1.42]],covered:[[.78,-2.8],[-.78,-2.8]],service:[[0,2.6]]};
/** What stands on a vehicle for its load. Tubs and the tank show theirs by a level instead. */
export function cargoLayout(car:Car):CargoPiece[]{
  const total=loadOf(car);if(!total||!car.cargo)return [];const share=filled(car);
  if(car.kind==='flat'){
    const by=new Map<CargoProp,number>();for(const [item,n] of Object.entries(car.cargo) as [ItemId,number][]){const prop=PROP[item]??'crate';by.set(prop,(by.get(prop)??0)+n);}
    const room=STOCK.flat.cargo!.room,out:CargoPiece[]=[],spots=[[.64,1.78],[-.64,1.78],[-.64,-1.78],[.64,-1.78]] as const;let k=0;
    for(const [prop,n] of [...by].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))){const want=Math.max(1,Math.round(n/room*4));for(let i=0;i<want&&k<4;i++,k++){const [x,z]=spots[k]!;if(prop==='crate')out.push({prop,x,y:1.04,z:z-.5,turn:.05},{prop,x,y:1.04,z:z+.5,turn:-.07});else out.push({prop,x,y:1.04,z,turn:0});}}
    return out;
  }
  const stacks=STACKS[car.kind];if(!stacks)return [];const places=[0,1].flatMap(level=>stacks.map(([x,z])=>[x,1.04+level*.81,z] as const));return places.slice(0,Math.max(1,Math.ceil(share*places.length))).map(([x,y,z],i)=>({prop:'crate',x,y,z,turn:((i*7)%5-2)*.035}));
}
export const cargoSolids=(car:Car):Solid[]=>cargoLayout(car).map(p=>{const [x,y,z]=SIZE[p.prop];return{p:[p.x,p.y+y,p.z],half:[x,y,z]};});
