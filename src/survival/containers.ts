import type {GameState,ItemId,ItemStack} from '../core/types';
import type {ContainerKind} from '../rendering/lootContainers';
import {ITEMS} from '../items/definitions';
import {randomSource} from '../world/noise';
import {ensureProgression} from './progression';
import {HOMESTEAD_RADIUS,isPlayerPlaceableStationKind} from './stations';

/** Barrels and scrap heaps are broken by blows and drop what they hold; crates and bags are opened by hand. Only worlds of revision 9 and newer have them. */
export const CONTAINER_REVISION=9;
/** Which kinds a new island gets; written into its save. */
export const LOOT_EDITION=2;
export interface ContainerSpot {id:string;kind:ContainerKind;x:number;y:number;z:number;yaw:number;/** Stands on a built floor below the ground. */floor?:boolean;/** Far below the island: what the player builds above does not matter to it. */deep?:boolean;/** Nailed shut: needs a pry bar and holds more. */nailed?:boolean;/** Swims on the sea. */float?:boolean;/** Opens only by a clock, under this name in the save. */lock?:string;/** What lies in it for certain, on top of the rest. */prize?:readonly ItemStack[]}
export interface ContainerRule {/** Hit points of a whole one; 0 means it is opened by hand. */hp:number;/** Seconds of play until it is back. */renew:number;/** Things it holds at least. */least:number;loot:readonly {item:ItemId;min:number;max:number;chance:number}[]}
export const CONTAINERS:Readonly<Record<ContainerKind,ContainerRule>>={
  barrelBlue:{hp:50,renew:1500,least:1,loot:[{item:'scrap',min:2,max:5,chance:1},{item:'metal',min:6,max:14,chance:.3},{item:'wiring',min:1,max:1,chance:.2},{item:'gears',min:1,max:1,chance:.14},{item:'rope',min:1,max:1,chance:0.1},{item:'tarp',min:1,max:1,chance:0.06}]},
  barrelYellow:{hp:35,renew:1800,least:2,loot:[{item:'scrap',min:4,max:8,chance:1},{item:'gears',min:1,max:1,chance:.32},{item:'wiring',min:1,max:2,chance:.34},{item:'sulfurOre',min:8,max:20,chance:.22},{item:'machineParts',min:1,max:1,chance:.16},{item:'techParts',min:1,max:1,chance:.03},{item:'metalPipe',min:1,max:2,chance:0.18},{item:'spring',min:1,max:1,chance:0.14},{item:'fuel',min:1,max:1,chance:0.16}]},
  scrapPile:{hp:40,renew:2400,least:2,loot:[{item:'scrap',min:6,max:14,chance:1},{item:'metal',min:15,max:36,chance:.7},{item:'wood',min:20,max:50,chance:.4},{item:'gears',min:1,max:2,chance:.28},{item:'machineParts',min:1,max:1,chance:.14},{item:'metalPipe',min:1,max:2,chance:0.24},{item:'sheetMetal',min:1,max:2,chance:0.2},{item:'metalBlade',min:1,max:1,chance:0.1},{item:'spring',min:1,max:1,chance:0.12},{item:'glassPane',min:1,max:1,chance:0.1}]},
  foodCrate:{hp:0,renew:2700,least:2,loot:[{item:'cannedFood',min:1,max:3,chance:.9},{item:'waterBottle',min:1,max:2,chance:.75},{item:'berries',min:3,max:8,chance:.3},{item:'bandage',min:1,max:1,chance:.18},{item:'cannedFish',min:1,max:2,chance:0.45},{item:'cannedFruit',min:1,max:2,chance:0.35}]},
  foodBag:{hp:0,renew:2100,least:1,loot:[{item:'cannedFood',min:1,max:1,chance:.65},{item:'waterBottle',min:1,max:1,chance:.6},{item:'berries',min:2,max:6,chance:.4},{item:'bandage',min:1,max:1,chance:.12},{item:'cannedFish',min:1,max:1,chance:0.25},{item:'cannedFruit',min:1,max:1,chance:0.18}]},
  redBarrel:{hp:50,renew:2400,least:1,loot:[{item:'fuel',min:1,max:2,chance:1},{item:'scrap',min:1,max:3,chance:.5}]},
  supplyCrate:{hp:0,renew:3600,least:4,loot:[{item:'tarp',min:1,max:2,chance:.85},{item:'glassPane',min:1,max:3,chance:.75},{item:'machineParts',min:1,max:3,chance:.7},{item:'gears',min:1,max:2,chance:.6},{item:'scrap',min:8,max:16,chance:.8},{item:'hqMetal',min:2,max:5,chance:.3},{item:'techParts',min:1,max:1,chance:.22}]},
  toolChest:{hp:0,renew:3000,least:2,loot:[{item:'gears',min:1,max:3,chance:.8},{item:'sheetMetal',min:1,max:2,chance:.45},{item:'metalPipe',min:1,max:2,chance:.45},{item:'machineParts',min:1,max:2,chance:.4},{item:'wiring',min:2,max:4,chance:.4},{item:'metalBlade',min:1,max:1,chance:.18}]},
  medicalCase:{hp:0,renew:3600,least:2,loot:[{item:'bandage',min:1,max:3,chance:.95},{item:'herbs',min:2,max:4,chance:.5},{item:'cloth',min:1,max:3,chance:.5},{item:'traumaKit',min:1,max:1,chance:.12}]},
  sunkenChest:{hp:0,renew:3600,least:2,loot:[{item:'cannedFish',min:1,max:3,chance:.7},{item:'scrap',min:6,max:14,chance:.9},{item:'glassPane',min:1,max:2,chance:.4},{item:'gears',min:1,max:2,chance:.35},{item:'techParts',min:1,max:1,chance:.16},{item:'divingMask',min:1,max:1,chance:.2},{item:'divingFins',min:1,max:1,chance:.18},{item:'divingTank',min:1,max:1,chance:.1}]},
};
/** Hit points one blow takes. Everything else, also an empty hand, is worth half a rock. */
const DAMAGE:Partial<Record<ItemId,number>>={rock:8,hatchet:14,pickaxe:14,hammer:8,spear:9,docksideCleaver:14,quarryMaul:25,steelHatchet:18,steelPickaxe:18,huntingKnife:8,pryBar:20,salvagedAxe:20,salvagedIcepick:22,chainsaw:9,jackhammer:12};
export const blowDamage=(item:ItemId|null|undefined)=>item?DAMAGE[item]??4:4;

const hash=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return h>>>0;};
/** What nailed crates hold on top of the usual. */
const NAILED:readonly {item:ItemId;min:number;max:number}[]=[{item:'hqMetal',min:3,max:7},{item:'techParts',min:1,max:2},{item:'scrap',min:12,max:24},{item:'spring',min:1,max:2}];
/** Finds of v0.21, rolled apart from the rest so that everything older stays as it was. */
export const RARE:Partial<Record<ContainerKind,readonly {item:ItemId;chance:number}[]>>={
  supplyCrate:[{item:'blueprint',chance:.22},{item:'sewingKit',chance:.18},{item:'semiAutoBody',chance:.02},{item:'smgBody',chance:.012},{item:'rifleBody',chance:.012}],toolChest:[{item:'blueprint',chance:.14},{item:'semiAutoBody',chance:.06}],medicalCase:[{item:'sewingKit',chance:.22},{item:'medicalSyringe',chance:.14}],sunkenChest:[{item:'blueprint',chance:.12},{item:'sewingKit',chance:.1},{item:'smgBody',chance:.07},{item:'rifleBody',chance:.06}],foodBag:[{item:'sewingKit',chance:.04}],
};
export function rareLoot(seed:number,id:string,kind:ContainerKind,cycle:number):ItemStack[]{const rand=randomSource((seed^hash(`${id}:${cycle}:v21`))|0);return (RARE[kind]??[]).filter(e=>rand()<e.chance).map(e=>({itemId:e.item,count:1}));}
/** Two of three large crates are nailed shut, always the same ones. */
export const isNailed=(id:string,kind:ContainerKind)=>kind==='supplyCrate'&&hash(`${id}:nails`)%3!==0;
export const PRY_WEAR=6;
function nailedLoot(seed:number,id:string,cycle:number):ItemStack[]{const rand=randomSource((seed^hash(`${id}:${cycle}:nailed`))|0),from=Math.floor(rand()*NAILED.length);return [0,1].map(i=>{const e=NAILED[(from+i)%NAILED.length]!;return {itemId:e.item,count:e.min+Math.floor(rand()*(e.max-e.min+1))};});}
/** Crates and cases that opened in the hand stand there empty for a while before they are gone. */
export const LIDDED:ReadonlySet<ContainerKind>=new Set<ContainerKind>(['supplyCrate','toolChest','medicalCase','sunkenChest']);
export const OPEN_STAYS=1200;
export function standsOpen(state:GameState,spot:ContainerSpot,distance:number):boolean{const at=state.progression?.containers?.[spot.id]?.emptied;return at!==undefined&&LIDDED.has(spot.kind)&&distance<CONTAINER_NEAR&&state.elapsed-at<OPEN_STAYS;}
/** Contents depend only on the world, the container and how often it has come back, so loading a save cannot reroll them. */
export function containerLoot(seed:number,id:string,kind:ContainerKind,cycle:number):ItemStack[]{
  const rand=randomSource((seed^hash(`${id}:${cycle}`))|0),rule=CONTAINERS[kind],out:ItemStack[]=[],amount=(entry:ContainerRule['loot'][number],roll:number)=>Math.min(ITEMS[entry.item].maxStack,entry.min+Math.floor(roll*(entry.max-entry.min+1)));
  for(const entry of rule.loot){const lucky=rand(),roll=rand();if(lucky<entry.chance)out.push({itemId:entry.item,count:amount(entry,roll)});}
  for(const entry of rule.loot){if(out.length>=rule.least)break;if(!out.some(stack=>stack.itemId===entry.item))out.push({itemId:entry.item,count:amount(entry,rand())});}
  return out;
}

/** Remembered per container: how often it came back, and when it was emptied while it is gone. */
export interface ContainerMemory {cycle:number;emptied?:number;/** Hit points already taken from the one that stands there. */damage?:number}
export type ContainerMemories=Record<string,ContainerMemory>;
export const MAX_CONTAINERS=600;
const memories=(state:GameState):ContainerMemories=>ensureProgression(state).containers??={};
export const containerPresent=(state:GameState,id:string)=>state.progression?.containers?.[id]?.emptied===undefined;
/** Empties a container and hands out its contents once; null when it is already empty. */
export function emptyContainer(state:GameState,seed:number,spot:ContainerSpot):ItemStack[]|null{
  if(!containerPresent(state,spot.id))return null;const loot=peekContainer(state,seed,spot),all=memories(state);all[spot.id]={cycle:all[spot.id]?.cycle??0,emptied:state.elapsed};return loot;
}
/** What lies in the one that stands there now, or lay in the one just opened. The plate of a crate is written from it. */
export function peekContainer(state:GameState,seed:number,spot:ContainerSpot):ItemStack[]{const cycle=state.progression?.containers?.[spot.id]?.cycle??0;return [...containerLoot(seed,spot.id,spot.kind,cycle),...(spot.nailed?nailedLoot(seed,spot.id,cycle):[]),...rareLoot(seed,spot.id,spot.kind,cycle),...(spot.prize??[]).map(stack=>({...stack}))];}
/** Hit points left, read from the saved state. */
export function containerHealth(state:GameState,spot:ContainerSpot):number{const max=CONTAINERS[spot.kind].hp;return containerPresent(state,spot.id)?Math.max(0,max-(state.progression?.containers?.[spot.id]?.damage??0)):0;}
/** One blow. A container breaks and gives its contents exactly once, however fast the blows come. */
export function strikeContainer(state:GameState,seed:number,spot:ContainerSpot,tool:ItemId|null):{left:number;loot:ItemStack[]|null}|null{
  if(!CONTAINERS[spot.kind].hp||!containerPresent(state,spot.id))return null;const left=containerHealth(state,spot)-blowDamage(tool);
  if(left<=0)return{left:0,loot:emptyContainer(state,seed,spot)};
  const all=memories(state),known=all[spot.id];if(!known&&Object.keys(all).length>=MAX_CONTAINERS)return{left,loot:null};all[spot.id]={cycle:known?.cycle??0,damage:CONTAINERS[spot.kind].hp-left};return{left,loot:null};
}
export interface Viewer {x:number;z:number;/** Unit direction of the view on the ground. */fx:number;fz:number}
export const CONTAINER_NEAR=45,CONTAINER_SEEN=200,CONTAINER_BASE=22;
/** Brings emptied containers back when their time is up: never within reach, never before the player's eyes and never inside a base. */
export function renewContainers(state:GameState,spots:readonly ContainerSpot[],view:Viewer):string[]{
  const all=state.progression?.containers;if(!all)return [];const back:string[]=[];
  for(const spot of spots){const memory=all[spot.id];if(memory?.emptied===undefined||state.elapsed-memory.emptied<CONTAINERS[spot.kind].renew)continue;
    const dx=spot.x-view.x,dz=spot.z-view.z,d=Math.hypot(dx,dz);if(d<CONTAINER_NEAR||d<CONTAINER_SEEN&&(dx*view.fx+dz*view.fz)/d>-.05||!spot.deep&&insideBase(state,spot))continue;
    all[spot.id]={cycle:memory.cycle+1};back.push(spot.id);}
  return back;
}
/** Close to anything the player built, or on claimed land. */
export function insideBase(state:GameState,spot:{x:number;z:number}):boolean{
  return state.structures.some(s=>Math.hypot(s.position.x-spot.x,s.position.z-spot.z)<CONTAINER_BASE)||(state.progression?.stations??[]).some(s=>isPlayerPlaceableStationKind(s.kind)&&Math.hypot(s.position.x-spot.x,s.position.z-spot.z)<(s.kind==='homesteadCore'?HOMESTEAD_RADIUS:CONTAINER_BASE));
}
export function validContainerMemories(value:unknown,elapsed:number):boolean{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;const entries=Object.entries(value as Record<string,unknown>);
  return entries.length<=MAX_CONTAINERS&&entries.every(([id,entry])=>{if(!id||id.length>100||!entry||typeof entry!=='object')return false;const {cycle,emptied,damage}=entry as ContainerMemory;return (damage===undefined||Number.isFinite(damage)&&damage>0&&damage<1000)&& Number.isSafeInteger(cycle)&&cycle>=0&&cycle<1e6&&(emptied===undefined||Number.isFinite(emptied)&&emptied>=0&&emptied<=elapsed);});
}

/** What stands at a place, by the kind of landmark. */
const AT_SITE:Readonly<Record<number,readonly ContainerKind[]>>={
  0:['barrelBlue','foodCrate'],1:['barrelYellow','barrelYellow','foodBag'],2:['scrapPile','barrelBlue','barrelBlue','barrelYellow'],3:['foodCrate','foodBag','foodBag'],4:['barrelYellow','foodCrate','barrelBlue'],5:['barrelBlue','barrelBlue','foodCrate','barrelYellow'],6:['barrelBlue','barrelBlue','foodCrate'],7:['barrelYellow','foodBag'],
  8:['foodCrate','foodBag','barrelBlue'],9:['foodBag','barrelBlue'],10:['foodCrate','foodCrate','scrapPile','barrelYellow'],11:['foodCrate','foodBag','barrelBlue'],12:['foodBag','foodBag','foodCrate'],13:['foodBag','barrelBlue'],14:['foodCrate','barrelBlue'],
  15:['barrelYellow','scrapPile','barrelBlue'],16:['barrelBlue','foodCrate','barrelBlue'],17:['foodBag','barrelBlue'],
};
const ROOM:Readonly<Record<ContainerKind,number>>={barrelBlue:.45,barrelYellow:.45,scrapPile:1.25,foodCrate:.6,foodBag:.45,redBarrel:.45,supplyCrate:.85,toolChest:.6,medicalCase:.5,sunkenChest:.8};
/** What v0.20 adds to a place. The large crate stands only where a trip is long. */
const MORE_AT_SITE:Readonly<Record<number,readonly ContainerKind[]>>={0:['toolChest'],2:['toolChest','redBarrel'],4:['medicalCase'],5:['supplyCrate','medicalCase'],6:['toolChest'],7:['supplyCrate','redBarrel'],9:['medicalCase','redBarrel'],10:['supplyCrate','toolChest'],11:['medicalCase','redBarrel'],13:['supplyCrate'],14:['toolChest'],15:['toolChest','redBarrel','redBarrel'],16:['toolChest','redBarrel'],17:['medicalCase','medicalCase','supplyCrate']};
/** Metres around the start without a large crate, and the depth of sunken chests. */
export const CRATE_START=250,SUNKEN={COUNT:14,APART:110,SHALLOW:-3,DEEP:-6.5} as const;
export interface ContainerGround {seed:number;heightAt(x:number,z:number):number;/** Dry, level ground without trees, rocks, buildings or road. */free(x:number,z:number,room:number):boolean;
  sites:readonly {id:string;kind:number;x:number;z:number}[];trails:readonly (readonly {x:number;z:number}[])[];/** How much wider than an old path each of them is. */verge?(trail:number):number;
  /** Present for islands that also get the containers of v0.20. */more?:{/** Chests in the rooms of the large wrecks. Each takes the place of one that would lie loose on the sand, so there are not more of them. */inside?:readonly ContainerSpot[];half:number;start:{x:number;z:number};seaFree(x:number,z:number,room:number):boolean}}
/** Decides once per world where containers stand. Only the generated world counts, never what the player did, so names and places stay the same in every session. */
export function planContainers(ground:ContainerGround):ContainerSpot[]{
  const out:ContainerSpot[]=[],put=(id:string,kind:ContainerKind,x:number,z:number,yaw:number)=>{if(out.length>=MAX_CONTAINERS||!ground.free(x,z,ROOM[kind])||out.some(o=>Math.hypot(o.x-x,o.z-z)<ROOM[kind]+ROOM[o.kind]+.12))return false;
    let low=Infinity,high=-Infinity;for(let i=0;i<6;i++){const h=ground.heightAt(x+Math.cos(i*1.047)*ROOM[kind]*.6,z+Math.sin(i*1.047)*ROOM[kind]*.6);low=Math.min(low,h);high=Math.max(high,h);}if(high-low>ROOM[kind]*.5)return false;out.push({id,kind,x,y:low-.01,z,yaw});return true;};
  for(const site of ground.sites){const rand=randomSource((ground.seed+hash(site.id))|0),yard=rand()*Math.PI*2;(AT_SITE[site.kind]??[]).forEach((kind,n)=>{
    // Close to the walls first; things of one place keep to one side of it.
    for(let i=0;i<340;i++){const r=3.4+i*.06+rand()*1.6,a=yard+(rand()-.5)*(1.4+i*.03)+(n%2?Math.PI*.55:0);if(put(`${site.id}-c${n}`,kind,site.x+Math.cos(a)*r,site.z+Math.sin(a)*r,rand()*Math.PI*2))break;}});}
  ground.trails.forEach((trail,t)=>{const rand=randomSource((ground.seed+7717*(t+1)+55001)|0);let next=26+rand()*26,done=0,group=0;
    for(let i=1;i<trail.length;i++){const a=trail[i-1]!,b=trail[i]!,length=Math.hypot(b.x-a.x,b.z-a.z);if(length<1e-3)continue;
      while(done+length>=next){const k=(next-done)/length,x=a.x+(b.x-a.x)*k,z=a.z+(b.z-a.z)*k,nx=-(b.z-a.z)/length,nz=(b.x-a.x)/length,side=rand()<.5?-1:1,heap=group%4===3,name=`road-${t}-${group}`,wanted:ContainerKind[]=heap?['scrapPile','barrelBlue']:rand()<.34?['barrelYellow','barrelBlue']:rand()<.5?['barrelBlue','barrelBlue','barrelYellow']:['barrelBlue'];
        wanted.forEach((kind,n)=>{for(let tries=0;tries<14;tries++){const off=side*(tries<9?1:-1)*(3.5+rand()*2.2+(ground.verge?.(t)??0)),along=(rand()-.5)*3;if(put(`${name}-${n}`,kind,x+nx*off+nz*along,z+nz*off-nx*along,rand()*Math.PI*2))break;}});
        group++;next+=54+rand()*40;}
      done+=length;}});
  // Everything below comes after the older kinds, so those stand where they always did.
  const more=ground.more;if(!more)return out;const far=(x:number,z:number)=>Math.hypot(x-more.start.x,z-more.start.z);
  for(const site of ground.sites){const rand=randomSource((ground.seed+hash(`${site.id}:v20`))|0),yard=rand()*Math.PI*2;(MORE_AT_SITE[site.kind]??[]).forEach((kind,n)=>{if(kind==='supplyCrate'&&far(site.x,site.z)<CRATE_START)return;
    for(let i=0;i<340;i++){const r=3.4+i*.06+rand()*1.6,a=yard+(rand()-.5)*(1.6+i*.03)+n*Math.PI*.7;if(put(`${site.id}-m${n}`,kind,site.x+Math.cos(a)*r,site.z+Math.sin(a)*r,rand()*Math.PI*2))break;}});}
  ground.trails.forEach((trail,t)=>{const rand=randomSource((ground.seed+9949*(t+1)+20201)|0);let next=140+rand()*160,done=0,group=0;for(let i=1;i<trail.length;i++){const a=trail[i-1]!,b=trail[i]!,length=Math.hypot(b.x-a.x,b.z-a.z);if(length<1e-3)continue;while(done+length>=next){const k=(next-done)/length,x=a.x+(b.x-a.x)*k,z=a.z+(b.z-a.z)*k;for(let tries=0;tries<20;tries++){const off=(rand()<.5?-1:1)*(3.4+rand()*2.6+(ground.verge?.(t)??0)),along=(rand()-.5)*8;if(put(`road-${t}-red-${group}`,'redBarrel',x-(b.z-a.z)/length*off+(b.x-a.x)/length*along,z+(b.x-a.x)/length*off+(b.z-a.z)/length*along,rand()*Math.PI*2))break;}group++;next+=320+rand()*220;}done+=length;}});
  const rand=randomSource((ground.seed+40487)|0),sunk:{x:number;z:number}[]=[];let placed=0;
  // One chest beside every sunken boat, on the sand between the spilled crates.
  for(const site of ground.sites){if(site.kind!==18)continue;const lot=randomSource((ground.seed+hash(`${site.id}:chest`))|0);for(let i=0;i<60;i++){const a=lot()*Math.PI*2,r=4.6+lot()*2.4+i*.03,x=site.x+Math.cos(a)*r,z=site.z+Math.sin(a)*r,y=ground.heightAt(x,z);if(y>-2.6||!more.seaFree(x,z,ROOM.sunkenChest))continue;out.push({id:`${site.id}-chest`,kind:'sunkenChest',x,y:y-.01,z,yaw:lot()*Math.PI*2});sunk.push({x,z});break;}}
  const inside=more.inside??[],loose=SUNKEN.COUNT-inside.length;for(const chest of inside){out.push({...chest});sunk.push(chest);}
  for(let tries=0;tries<6000&&placed<loose&&out.length<MAX_CONTAINERS;tries++){const x=(rand()*2-1)*more.half*.96,z=(rand()*2-1)*more.half*.96,yaw=rand()*Math.PI*2,y=ground.heightAt(x,z);if(y>SUNKEN.SHALLOW||y<SUNKEN.DEEP||sunk.some(o=>Math.hypot(o.x-x,o.z-z)<SUNKEN.APART)||!more.seaFree(x,z,ROOM.sunkenChest))continue;
    let shore=false;for(let i=0;i<16&&!shore;i++)for(const r of [15,30,45])if(ground.heightAt(x+Math.cos(i*.3927)*r,z+Math.sin(i*.3927)*r)>.3)shore=true;if(!shore)continue; // Within a short swim of dry land.
    out.push({id:`sunken-${placed++}`,kind:'sunkenChest',x,y:y-.01,z,yaw});sunk.push({x,z});}
  return out;
}

/** Crates and cases the sea has not thrown ashore yet: within a short swim of dry land. */
export const DRIFT={COUNT:9,APART:150,SHALLOW:-1.3,DEEP:-4.5} as const;
export function planDrift(seed:number,half:number,heightAt:(x:number,z:number)=>number,taken:readonly {x:number;z:number}[]):ContainerSpot[]{
  const rand=randomSource((seed+61127)|0),out:ContainerSpot[]=[];
  for(let tries=0;tries<9000&&out.length<DRIFT.COUNT;tries++){const x=(rand()*2-1)*half*.95,z=(rand()*2-1)*half*.95,yaw=rand()*Math.PI*2,roll=rand(),y=heightAt(x,z);if(y>DRIFT.SHALLOW||y<DRIFT.DEEP||out.some(o=>Math.hypot(o.x-x,o.z-z)<DRIFT.APART)||taken.some(o=>Math.hypot(o.x-x,o.z-z)<6))continue;
    let shore=false;for(let i=0;i<16&&!shore;i++)for(const r of [12,25,38])if(heightAt(x+Math.cos(i*.3927)*r,z+Math.sin(i*.3927)*r)>.4)shore=true;if(!shore)continue;
    const kind:ContainerKind=roll<.5?'foodCrate':roll<.8?'medicalCase':'supplyCrate';out.push({id:`drift-${out.length}`,kind,x,y:kind==='medicalCase'?-.12:kind==='foodCrate'?-.22:-.34,z,yaw,floor:true,float:true});}
  return out;
}
