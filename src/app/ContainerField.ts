import {placePrizes,rigLoot} from '../world/rigPlan';
import {ROAD_HALF} from '../world/transport';
import {campCrate} from '../rendering/transport/campWorks';
import * as THREE from 'three';
import type {GameState,ItemId,ItemStack,Language,Vec3} from '../core/types';
import type {Environment} from '../rendering/environment';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {InteractionSystem} from '../entities/InteractionSystem';
import {LootContainers,type ContainerKind} from '../rendering/lootContainers';
import {SAVE} from '../config/gameplay';
import {HARBOR_PLACE,siteAnchor,siteCovers} from '../world/landmarkSites';
import {isDeepWreck} from '../world/wreckPlan';
import {CONTAINER_SOLIDS} from '../rendering/lootContainers';
import {CargoMarks,type CargoMark} from '../rendering/CargoMarks';
import {CARGO_WORDS,cargoCode,cargoOrigin,cargoType,type CargoType} from '../survival/cargoMarks';
import {isCargoCrate} from '../survival/cargoShip';
import {isHarborBox} from '../survival/harborCrane';
import {STATIONS,type Station} from '../survival/stations';
import {CONTAINERS,CONTAINER_REVISION,LIDDED,PRY_WEAR,isNailed,planDrift,standsOpen,peekContainer,containerHealth,containerPresent,emptyContainer,planContainers,renewContainers,strikeContainer,type ContainerSpot} from '../survival/containers';

export const CONTAINER_NAMES:Readonly<Record<ContainerKind,readonly [string,string]>>={barrelBlue:['Blue barrel','Modrý barel'],barrelYellow:['Yellow barrel','Žlutý barel'],scrapPile:['Junk heap','Hromada šrotu'],foodCrate:['Food crate','Bedna s jídlem'],foodBag:['Supply bag','Vak se zásobami'],redBarrel:['Fuel barrel','Barel s palivem'],supplyCrate:['Large supply crate','Velká zásobní bedna'],toolChest:['Tool chest','Dílenská skříň'],medicalCase:['Medical case','Zdravotnický kufr'],sunkenChest:['Sunken chest','Potopená truhla']};
export interface ContainerHost {/** What the tea of the player adds to a find. */enrich(loot:readonly ItemStack[]):ItemStack[];
  scene:THREE.Scene;environment:Environment;physics:PhysicsWorld;interactions:InteractionSystem;state:()=>GameState;language:()=>Language;interactKey:()=>string;
  /** Puts items into the pack and returns how many did not fit. */
  give:(item:ItemId,count:number)=>number;opened:(kind:ContainerKind,at:Vec3,taken:ItemStack[],left:number,id:string)=>void;dropsChanged:()=>void;blocked:()=>void;/** A chest that opens by a clock: what stands under the cross, null when it is open; `use` tells whether it may be opened. */lock:{prompt(id:string):{action:string;detail:string}|null;use(id:string):boolean};/** Wears the pry bar the player carries; false without one. */pry:(wear:number)=>boolean;canPry:()=>boolean;
}
/** Where the containers of a world stand. The Development Island has one row with every kind. */
/** `edition` 2 adds the containers of v0.20; islands made before keep exactly what they had. */
export function containerSpots(environment:Environment,seed:number,edition=1):ContainerSpot[]{
  if(environment.developmentIsland)return (Object.keys(CONTAINERS) as ContainerKind[]).map((kind,i)=>({id:`development-container-${kind}`,kind,x:53+i*2.6,y:environment.heightAt(53+i*2.6,46.5),z:46.5,yaw:.3*i,...(kind==='supplyCrate'?{nailed:true}:{})}));
  if(environment.worldRevision<CONTAINER_REVISION)return [];
  const cell=8,near=new Map<string,{x:number;z:number;r:number}[]>(),mark=(x:number,z:number,r:number)=>{for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++){const key=`${i},${j}`,list=near.get(key);if(list)list.push({x,z,r});else near.set(key,[{x,z,r}]);}};
  for(const node of environment.nodes)if(!['herbs','mushroom','pebbles','sticks','orebits','mint'].includes(node.kind))mark(node.position.x,node.position.z,node.kind==='tree'?.75*node.scale:node.kind==='fiber'||node.kind==='berries'?.6:1.1*node.scale);
  for(const box of environment.colliders)mark(box.position.x,box.position.z,Math.min(24,Math.hypot(box.halfExtents.x,box.halfExtents.z)));
  const road=new Map<string,{x:number;z:number}[]>();for(const trail of environment.layout?.trails??[])for(const p of trail){const key=`${Math.floor(p.x/cell)},${Math.floor(p.z/cell)}`,list=road.get(key);if(list)list.push(p);else road.set(key,[p]);}
  const plan=planContainers({seed,heightAt:(x,z)=>environment.heightAt(x,z),sites:environment.sites,trails:environment.layout?.trails??[],...(environment.transport?{verge:(t:number)=>ROAD_HALF[environment.transport!.roads[t]!.kind]-1.25}:{}),free:(x,z,room)=>{
    if(environment.transport&&!environment.besideRoads(x,z,.5+room*.6))return false;
    const y=environment.heightAt(x,z);if(y<.9||y>70||environment.terrain.slopeAt(x,z)>.42||Math.hypot(x-environment.spawn.x,z-environment.spawn.z)<12||environment.wet(x,z,.6))return false;
    if(environment.sites.some(site=>siteCovers(site,x,z,room*.6+.1,/* nothing lies hidden below a raised floor */environment.worldRevision>=12?2.3:1.2)))return false;const cx=Math.floor(x/cell),cz=Math.floor(z/cell);
    if(near.get(`${cx},${cz}`)?.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+room))return false;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(road.get(`${cx+i},${cz+j}`)?.some(p=>Math.hypot(p.x-x,p.z-z)<2.3+room*.4))return false;return true;},
    ...(edition>=2?{more:{inside:environment.sites.filter(s=>isDeepWreck(s.kind)).flatMap(s=>{const a=siteAnchor(s,'safe');return a?[{id:`${s.id}-chest`,kind:'sunkenChest' as const,x:a.x,y:s.y+a.lift,z:a.z,yaw:a.yaw,floor:true}]:[];}),half:environment.terrain.size/2,start:environment.spawn,seaFree:(x:number,z:number,room:number)=>environment.terrain.slopeAt(x,z)<.35&&!near.get(`${Math.floor(x/cell)},${Math.floor(z/cell)}`)?.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+room)}}:{})});
  // What was left in the rooms of the metro. It stands on a floor, not on the ground.
  for(const p of [...environment.transportWorks?.rail?.loot??[],...environment.caveWorks?.loot??[]])plan.push({id:p.id,kind:p.id.endsWith('-barrel')?'barrelBlue':p.id.endsWith('-chest')?'toolChest':p.id.endsWith('-case')?'medicalCase':'foodCrate',x:p.x,y:p.y,z:p.z,yaw:p.yaw,floor:true});
  // The deep metro has tools and food in the rooms of every station, the camps of the small islands one crate of food each.
  for(const p of environment.transportWorks?.deep?.loot??[])plan.push({...p,kind:p.id.endsWith('-chest')?'toolChest':'foodCrate',floor:true,deep:true});
  for(const camp of environment.transport?.camps??[]){const {floor,...at}=campCrate(camp,(x,z)=>environment.heightAt(x,z));plan.push({...at,kind:'foodCrate',...(floor?{floor}:{})});}
  // Goods in the warehouse of the Harbor.
  for(const site of environment.sites)if(site.kind===HARBOR_PLACE)(['toolChest','foodCrate','redBarrel'] as const).forEach((kind,i)=>{const a=siteAnchor(site,`crate${i}`);if(a)plan.push({id:`${site.id}-c${i}`,kind,x:a.x,y:site.y+a.lift,z:a.z,yaw:a.yaw,floor:true});});
  for(const lab of environment.labs)for(const l of lab.loot)plan.push({...l,floor:true});
  for(const rig of environment.rigs)for(const l of rigLoot(rig))plan.push({...l,floor:true});if(environment.rig)placePrizes(plan,environment.labs,environment.rig.id,environment.largeRig?.id);
  if(environment.worldRevision>=12){plan.push(...planDrift(seed,environment.terrain.size/2,(x,z)=>environment.heightAt(x,z),plan));for(const spot of plan)if(!spot.float&&!spot.lock&&isNailed(spot.id,spot.kind))spot.nailed=true;}
  return plan;
}
/** Containers of one running world: pictures, collision, blows, contents and renewal. */
export class ContainerField {
  readonly view:LootContainers;readonly spots:ContainerSpot[];private readonly solid=new Set<string>();private readonly byId:Map<string,ContainerSpot>;
  constructor(private readonly host:ContainerHost){this.marks=new CargoMarks(host.scene);this.view=new LootContainers(host.scene,(x,z)=>host.environment.atmosphere.seaHeightAt(x,z));this.spots=containerSpots(host.environment,host.state().seed,host.state().progression?.lootEdition??1);this.byId=new Map(this.spots.map(spot=>[spot.id,spot]));this.sync();for(const spot of this.spots)this.register(spot);}
  private register(spot:ContainerSpot):void{
    const object=this.view.objectFor(spot.id);if(!object)return;const rule=CONTAINERS[spot.kind];
    this.host.interactions.register({id:spot.id,kind:rule.hp?'barrel':'container',object,position:spot.float?()=>({x:spot.x,y:spot.y+this.view.riseOf(spot.id),z:spot.z}):()=>spot,enabled:()=>this.solid.has(spot.id),info:()=>{const emptied=!containerPresent(this.host.state(),spot.id),cs=this.host.language()==='cs',title=spot.lock?cs?'Hlavní bedna trezoru':'Main chest of the vault':spot.kind==='supplyCrate'&&!spot.lock?`${cs?'Náklad':'Cargo'} ${cargoCode(spot.id)} · ${CARGO_WORDS[this.cargo(spot)][cs?1:0]}`:CONTAINER_NAMES[spot.kind][cs?1:0],left=this.left(spot),lock=!emptied&&spot.lock?this.host.lock.prompt(spot.lock):null;
      return rule.hp?{title,action:cs?'ROZBÍT':'BREAK',key:'LMB',health:{current:left,max:rule.hp},progress:left/rule.hp}:emptied?{title,action:cs?'VYBRÁNO':'EMPTY',key:''}:lock?{title,...lock,key:this.host.interactKey()}:spot.nailed?{title,action:this.host.canPry()?(cs?'VYPÁČIT':'PRY OPEN'):cs?'ZATLUČENO':'NAILED SHUT',key:this.host.interactKey(),detail:this.host.canPry()?(cs?'Páčidlem · vzácnější obsah':'With the pry bar · rarer contents'):cs?'Potřebuješ páčidlo':'Needs a pry bar'}:{title,action:cs?'PROHLEDAT':'SEARCH',key:this.host.interactKey()};},interact:()=>{if(!rule.hp)this.open(spot);}});
  }
  private readonly marks:CargoMarks;private readonly types=new Map<string,CargoType>();private crateClock=0;private crateKey='';
  private cargo(spot:ContainerSpot):CargoType{const state=this.host.state(),key=`${spot.id}:${state.progression?.containers?.[spot.id]?.cycle??0}`;let type=this.types.get(key);if(!type)this.types.set(key,type=cargoType(peekContainer(state,state.seed,spot)));return type;}
  /** Plates on the large crates of the island and on those of the freighter. */
  private markCrates():void{
    const state=this.host.state(),out:CargoMark[]=[];for(const spot of this.spots)if(spot.kind==='supplyCrate'&&!spot.lock&&this.solid.has(spot.id))out.push({id:spot.id,x:spot.x,y:spot.y,z:spot.z,yaw:spot.yaw,type:this.cargo(spot),origin:cargoOrigin(spot.id),half:CONTAINER_SOLIDS.supplyCrate.half,sealed:!!spot.nailed&&containerPresent(state,spot.id)});
    for(const s of this.shipCrates()){let type=this.types.get(s.id);if(!type)this.types.set(s.id,type=cargoType(s.inventory.filter((i):i is ItemStack=>!!i)));const [w,h,d]=STATIONS.loot.size;out.push({id:s.id,...s.position,yaw:s.rotation,type,origin:'ship',half:[w/2,h/2,d/2],sealed:false});}this.marks.set(out);
  }
  private shipCrates():Station[]{return (this.host.state().progression?.stations??[]).filter(s=>isCargoCrate(s.id)||isHarborBox(s.id));}
  /** Large crates an errand may point at: whole, on dry land and a walk away. */
  errandCrates(from:{x:number;z:number}):{id:string;x:number;z:number}[]{const state=this.host.state();return this.spots.filter(s=>s.kind==='supplyCrate'&&!s.lock&&!s.float&&!s.floor&&!s.nailed&&containerPresent(state,s.id)&&Math.hypot(s.x-from.x,s.z-from.z)>120).map(({id,x,z})=>({id,x,z}));}
  get plates():number{return this.marks.drawn;}
  private left(spot:ContainerSpot):number{return containerHealth(this.host.state(),spot);}
  /** Shown is what is not emptied and not under something the player built. */
  sync():void{
    this.stale=true;const state=this.host.state(),shown=(spot:ContainerSpot)=>containerPresent(state,spot.id)&&(!!spot.deep||!state.structures.some(s=>Math.abs(s.position.x-spot.x)<2.3&&Math.abs(s.position.z-spot.z)<2.3));
    const p=state.player.position,open=(spot:ContainerSpot)=>standsOpen(state,spot,Math.hypot(spot.x-p.x,spot.z-p.z));
    this.view.sync(this.spots.map(spot=>{const lid=open(spot);return {...spot,shown:shown(spot)||lid,open:lid};}));
    for(const spot of this.spots){const box=this.view.box(spot.id),is=this.solid.has(spot.id);if(!!box===is)continue;if(box){this.solid.add(spot.id);this.host.physics.setStructure(`container:${spot.id}`,[box]);const room=spot.kind==='scrapPile'?2.5:1.25;if(!spot.deep)this.host.environment.coverArea(`container:${spot.id}`,spot,room,room,spot.yaw);}else{this.solid.delete(spot.id);this.host.physics.removeStructure(`container:${spot.id}`);this.host.environment.uncoverArea(`container:${spot.id}`);}}
  }
  /** Solid shape of every container that stands there now. */
  boxes(){return [...this.solid].filter(id=>containerPresent(this.host.state(),id)).flatMap(id=>{const box=this.view.box(id);return box?[{id,box}]:[];});}
  get(id:string):ContainerSpot|undefined{return this.byId.get(id);}
  /** One blow. Returns what happened, or null when nothing stands there. */
  strike(id:string,tool:ItemId|null):'hit'|'broken'|null{
    const spot=this.byId.get(id),rule=spot&&CONTAINERS[spot.kind];if(!spot||!rule?.hp||!this.solid.has(id))return null;const state=this.host.state();
    if(state.drops.length+rule.loot.length>SAVE.MAX_DROPS){this.host.blocked();return null;}
    const blow=strikeContainer(state,state.seed,spot,tool);if(!blow)return null;if(!blow.loot){this.view.hit(id);return 'hit';}
    const loot=this.host.enrich(blow.loot);this.view.break(id);this.spill(spot,loot,.35);this.sync();this.host.dropsChanged();return 'broken';
  }
  private open(spot:ContainerSpot):void{
    const state=this.host.state();if(state.drops.length+CONTAINERS[spot.kind].loot.length>SAVE.MAX_DROPS){this.host.blocked();return;}
    if(!containerPresent(state,spot.id)||spot.lock&&!this.host.lock.use(spot.lock)||spot.nailed&&!this.host.pry(PRY_WEAR))return;
    const found=emptyContainer(state,state.seed,spot);if(!found)return;const loot=this.host.enrich(found);const over:ItemStack[]=[];for(const stack of loot){const rest=this.host.give(stack.itemId,stack.count);if(rest>0)over.push({itemId:stack.itemId,count:rest});}
    if(!LIDDED.has(spot.kind))this.view.break(spot.id);this.spill(spot,over,.2);this.sync();this.host.dropsChanged();this.host.opened(spot.kind,{x:spot.x,y:spot.y+this.view.riseOf(spot.id)+.3,z:spot.z},loot,over.length,spot.id);
  }
  private spill(spot:ContainerSpot,loot:readonly ItemStack[],radius:number):void{const state=this.host.state();loot.forEach((stack,i)=>{const a=spot.yaw+i/Math.max(1,loot.length)*Math.PI*2,x=spot.x+Math.cos(a)*radius,z=spot.z+Math.sin(a)*radius;state.drops.push({id:`drop-${state.nextId++}`,stack:{...stack},position:{x,y:spot.floor?spot.y+this.view.riseOf(spot.id):Math.max(spot.y,this.host.environment.heightAt(x,z))+.35+i*.06,z}});});}
  update(dt:number,camera:THREE.Vector3):void{
    this.view.update(dt,camera);if((this.crateClock-=dt)<=0){this.crateClock=.5;const key=this.shipCrates().map(s=>s.id).join();if(this.stale||key!==this.crateKey){this.crateKey=key;this.stale=false;this.markCrates();}}this.marks.update(camera,id=>this.byId.get(id)?.float?this.view.riseOf(id):0);
    // What is solid of a crate on the sea goes up and down with it, for whoever is near enough to touch it.
    for(const spot of this.spots){if(!spot.float||!this.solid.has(spot.id)||Math.hypot(spot.x-camera.x,spot.z-camera.z)>14)continue;const rise=this.view.riseOf(spot.id);if(Math.abs(rise-(this.risen.get(spot.id)??0))<.05)continue;const box=this.view.box(spot.id);if(box){this.risen.set(spot.id,rise);this.host.physics.setStructure(`container:${spot.id}`,[box]);}}
  }
  private stale=true;private readonly risen=new Map<string,number>();
  renew(yaw:number):number{const p=this.host.state().player.position,back=renewContainers(this.host.state(),this.spots,{x:p.x,z:p.z,fx:-Math.sin(yaw),fz:-Math.cos(yaw)});if(back.length||this.spots.some(spot=>LIDDED.has(spot.kind)&&!containerPresent(this.host.state(),spot.id)&&this.solid.has(spot.id)!==standsOpen(this.host.state(),spot,Math.hypot(spot.x-p.x,spot.z-p.z))))this.sync();return back.length;}
  dispose():void{for(const spot of this.spots)this.host.interactions.remove(spot.id);for(const id of this.solid)this.host.physics.removeStructure(`container:${id}`);this.solid.clear();this.marks.dispose();this.view.dispose();}
}
