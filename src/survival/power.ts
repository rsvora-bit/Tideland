import type {Vec3} from '../core/types';
import type {Station} from './stations';
import {nextProcess,PROCESS_LAYOUTS} from './processing';

/** Metres a switch reaches; everything inside the reach of one switch shares its power. */
export const POWER_RANGE=11;
/** Watts. One fuelled generator is far more than a homestead needs, so bases built before renewable power keep working. */
export const WATTS={generator:600,windGenerator:45,solarPanel:50,waterWheel:60,lamp:5,wallLamp:4,homesteadCore:10,electricFurnace:30,autoTurret:10} as const;
/** Watt-seconds of a full battery bank and the most it takes in or gives out: a small house for one night. */
export const BATTERY={CAPACITY:18000,FLOW:60} as const;
export interface PowerAir {/** Share of full power the river gives a wheel standing here. */flow?:(p:Vec3)=>number;hour:number;weather:'clear'|'rain'|'fog'|'storm'|'snow';elapsed:number}
const SOURCES=['generator','windGenerator','solarPanel','waterWheel'],LOADS=['lamp','wallLamp','homesteadCore','electricFurnace','autoTurret'];
/** A furnace that is off or has nothing to melt takes nothing, nor does a turret that is off. */
const demand=(s:Station)=>s.kind==='electricFurnace'?(s.active&&(s.job||'recipe' in nextProcess(PROCESS_LAYOUTS.electricFurnace!,s.inventory))?WATTS.electricFurnace:0):s.kind==='autoTurret'&&!s.active?0:WATTS[s.kind as 'lamp'];
export const LEVEL_KINDS:readonly string[]=['windGenerator','solarPanel','waterWheel','batteryBank','rainCollector'];

export function solarOutput(air:PowerAir):number{const h=((air.hour%24)+24)%24;return Math.max(0,Math.min(1,(h-6)/2.5,(18.5-h)/2.5))*{clear:1,fog:.5,snow:.35,rain:.3,storm:.15}[air.weather];}
/** Follows the weather, breathes slowly and is stronger on high ground. */
export function windOutput(air:PowerAir,height:number):number{return Math.max(0,Math.min(1,({clear:.38,fog:.16,snow:.5,rain:.62,storm:.95}[air.weather])*(1+.35*Math.sin(air.elapsed/53)+.15*Math.sin(air.elapsed/17))+Math.max(0,Math.min(.25,height/240))));}
export const generatorRuns=(s:Station)=>s.kind==='generator'&&s.active&&((s.job?.remaining??0)>0||!!s.inventory[0]);
export const outputWatts=(s:Station)=>s.kind==='generator'?(generatorRuns(s)?WATTS.generator:0):s.kind==='windGenerator'||s.kind==='solarPanel'||s.kind==='waterWheel'?WATTS[s.kind]*(s.level??0):0;

export interface PowerNetwork {members:Station[];batteries:Station[];supply:number;load:number;live:boolean}
export const isElectric=(kind:string)=>kind==='powerSwitch'||kind==='batteryBank'||SOURCES.includes(kind as Station['kind'])||LOADS.includes(kind as Station['kind']);
/** What a station of this kind joins, or would join, from this place. Only a switch joins things; on or off does not matter here. */
export function wiredTo(kind:string,p:Vec3,stations:readonly Station[]):Station[]{
  if(!isElectric(kind))return [];const isSwitch=kind==='powerSwitch';
  return stations.filter(s=>isElectric(s.kind)&&(s.kind==='powerSwitch')!==isSwitch&&(s.position.x-p.x)**2+(s.position.z-p.z)**2<=POWER_RANGE**2&&s.position!==p);
}
/** Groups of stations joined by switches that are on. */
export function powerNetworks(stations:readonly Station[]):PowerNetwork[]{
  const key=(x:number,z:number)=>`${x},${z}`,cell=(v:number)=>Math.floor(v/POWER_RANGE),buckets=new Map<string,number[]>(),parent=stations.map((_,i)=>i),joined=new Set<number>();
  const root=(i:number):number=>{while(parent[i]!==i){parent[i]=parent[parent[i]!]!;i=parent[i]!;}return i;},near=(a:Vec3,b:Vec3)=>(a.x-b.x)**2+(a.z-b.z)**2<=POWER_RANGE**2;
  stations.forEach((s,i)=>{if(!SOURCES.includes(s.kind)&&!LOADS.includes(s.kind)&&s.kind!=='batteryBank')return;const k=key(cell(s.position.x),cell(s.position.z)),list=buckets.get(k);if(list)list.push(i);else buckets.set(k,[i]);});
  stations.forEach((s,i)=>{if(s.kind!=='powerSwitch'||!s.active)return;const cx=cell(s.position.x),cz=cell(s.position.z);for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++)for(const j of buckets.get(key(x,z))??[])if(near(stations[j]!.position,s.position)){parent[root(j)]=root(i);joined.add(j);}});
  const nets=new Map<number,PowerNetwork>();for(const i of joined){const r=root(i),s=stations[i]!;let net=nets.get(r);if(!net)nets.set(r,net={members:[],batteries:[],supply:0,load:0,live:false});net.members.push(s);if(s.kind==='batteryBank')net.batteries.push(s);net.supply+=outputWatts(s);if(LOADS.includes(s.kind))net.load+=demand(s);}
  for(const net of nets.values())net.live=net.supply>=net.load&&net.supply>0||net.supply+net.batteries.filter(b=>(b.level??0)>.002).length*BATTERY.FLOW>=net.load&&net.batteries.some(b=>(b.level??0)>.002);
  return [...nets.values()];
}
/** The network a switch joins or a source, battery or lamp belongs to; null while no switch that is on reaches it. */
export function networkOf(station:Station,stations:readonly Station[]):PowerNetwork|null{
  if(!isElectric(station.kind))return null;const nets=powerNetworks(stations);if(station.kind!=='powerSwitch')return nets.find(net=>net.members.some(s=>s.id===station.id))??null;
  return station.active?nets.find(net=>net.members.some(s=>(s.position.x-station.position.x)**2+(s.position.z-station.position.z)**2<=POWER_RANGE**2))??null:null;
}
export function poweredIds(stations:readonly Station[],kinds:readonly string[]):Set<string>{
  const out=new Set<string>();if(!stations.some(s=>kinds.includes(s.kind)))return out;for(const net of powerNetworks(stations))if(net.live)for(const s of net.members)if(kinds.includes(s.kind))out.add(s.id);return out;
}
function batteryCapacityWatts(battery:Station,charging:boolean,dt:number):number{
  const level=Math.max(0,Math.min(1,battery.level??0)),capacity=charging?1-level:level;
  return Math.max(0,Math.min(BATTERY.FLOW,capacity*BATTERY.CAPACITY/dt));
}
/** Spreads network flow evenly, redistributing any share a full or empty bank cannot accept. */
function moveBatteryEnergy(batteries:readonly Station[],netFlow:number,dt:number):void{
  if(!(dt>0)||!Number.isFinite(dt)||!batteries.length||!Number.isFinite(netFlow)||netFlow===0)return;
  const charging=netFlow>0,sign=charging?1:-1;
  let remaining=Math.min(Math.abs(netFlow),batteries.length*BATTERY.FLOW);
  const allocations=batteries.map(()=>0);
  let active=batteries.map((_,index)=>index).filter(index=>batteryCapacityWatts(batteries[index]!,charging,dt)>1e-9);
  while(remaining>1e-9&&active.length){
    const share=remaining/active.length,next:number[]=[];
    for(const index of active){
      const capacity=batteryCapacityWatts(batteries[index]!,charging,dt)-allocations[index]!;
      const allocated=Math.min(share,Math.max(0,capacity));
      allocations[index]!+=allocated;remaining-=allocated;
      if(capacity-allocated>1e-9)next.push(index);
    }
    if(next.length===active.length&&remaining>1e-9)break;
    active=next;
  }
  batteries.forEach((battery,index)=>{
    if(!allocations[index])return;
    const level=Math.max(0,Math.min(1,battery.level??0));
    battery.level=Math.max(0,Math.min(1,level+sign*allocations[index]!*dt/BATTERY.CAPACITY));
  });
}
/** Sun, wind and batteries. Charge moves by what the sources of a network leave over or lack. */
export function tickPower(stations:readonly Station[],dt:number,air:PowerAir):void{
  let battery=false,any=false;for(const s of stations){if(s.kind==='windGenerator'){s.level=windOutput(air,s.position.y);any=true;}else if(s.kind==='solarPanel'){s.level=solarOutput(air);any=true;}else if(s.kind==='waterWheel'){s.level=Math.min(1,(air.flow?.(s.position)??0)*({clear:1,fog:1,snow:1,rain:1.1,storm:1.2}[air.weather]));any=true;}else if(s.kind==='batteryBank')battery=true;}
  if(!battery||!(dt>0)&&!any)return;
  for(const net of powerNetworks(stations))if(net.batteries.length&&net.live)moveBatteryEnergy(net.batteries,net.supply-net.load,dt);
}
