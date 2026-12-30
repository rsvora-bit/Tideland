import {noteHit} from './combatLog';
import type {Tactics} from './ai/tactics';
import * as THREE from 'three';
import {modelWithoutSnow,withoutSnow} from '../rendering/snowCover';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {shareSkeletons} from '../rendering/shareSkeletons';
import {wildlifeClip} from '../rendering/envArt/worldArtCatalog';
import {disposeObject3DResources} from '../rendering/resourceOwnership';
import type {DamagePacket,DamageResult,Damageable,DamageType} from './damage';
import {resolveDamage} from './damage';
import type {Vec3,WorldGeneration} from '../core/types';
import type {StructureGrade} from '../core/types';
import {randomSource} from '../world/noise';

export * from './fauna/species';
import {SHY,SPECIES,type WildlifeSpecies} from './fauna/species';
import {buildFallbackShape} from './fauna/fallbackShape';
import {disposeGear,joinGear} from './fauna/joinGear';
import {tickOwnWay,type FaunaGround} from './fauna/behaviour';
import {blowTime,lean,turnTowards,type Bearing} from './fauna/pose';

export type WildlifeState='wander'|'investigate'|'chase'|'reposition'|'stagger'|'return'|'raid'|'attack'|'flee'|'watch'|'warn'|'dead';
export type ScavengerArchetype='scavenger'|'lookout'|'guard';
export interface WildlifeRaidTarget {id:string;position:Vec3}
export interface WildlifeActor extends Damageable {/** Set for a guard of a raised floor. */floor?:(p:Vec3)=>number;id:string;species:WildlifeSpecies;archetype?:ScavengerArchetype;state:WildlifeState;position:Vec3;health:number;maxHealth:number;yaw:number;angered:boolean;alerted:boolean;attackCooldown:number;shotSequence?:number;combatMoveTime:number;combatMoveDirection:number;wanderTime:number;wanderCycle:number;wanderPause:number;wanderX:number;wanderZ:number;hitReaction:number;staggerSeconds:number;perceptionCooldown:number;canSeePlayer:boolean;awareness:number;memorySeconds:number;lastKnownPlayer:Vec3;blockedRaidDoor?:WildlifeRaidTarget;/** Came for a base and goes away again: what it attacks now, or the way out. */raid?:{goal:WildlifeRaidTarget|null;leave?:Vec3;gone?:boolean};/** Seconds it has been showing its teeth, and whether it swims now. */warned?:number;afloat?:boolean;/** Seconds for which something holds its legs. */slowed?:number;/** Is led along a way and cannot choose where to go. */busy?:boolean;/** Has no room to step back, so he shoots from near as well. */cornered?:boolean;readonly home:Vec3;readonly seed:number}
/** A guard of a raised floor: `floor` keeps him on its free part and tells its height. */
export interface WildlifePost{id:string;archetype:ScavengerArchetype;position:Vec3;yaw:number;floor(p:Vec3):number}
export interface WildlifeSpawnContext {/** Guards that stand on something built. */posts?:readonly WildlifePost[];seed:number;generation:WorldGeneration;spawn:Vec3;halfSize:number;/** Adds hares, foxes, goats, hens and bears. Bears come only to islands that were made with them; `all` adds vipers, crocodiles, white bears and sharks. */fauna?:'varied'|'varied-with-bears'|'all';/** What the player has built: no dangerous newcomer has its home beside it. */homes?:readonly {x:number;z:number}[];/** Stations on the small islands and the ground round them: a few animals of that ground live there. */islands?:readonly {x:number;z:number;character:string}[];/** Wrecks, laboratories and platforms in deep water that sharks patrol. */seaSites?:readonly {x:number;z:number}[];heightAt:(x:number,z:number)=>number;biomeAt:(x:number,z:number)=>string;temperatureAt?:(x:number,z:number)=>number;moistureAt?:(x:number,z:number)=>number;slopeAt?:(x:number,z:number)=>number;scavengerSites?:readonly Vec3[];nodeChanges?:Record<string,number>;/** Defeated animals join the list as dead, so that they can return later and nobody else's place shifts. */keepDefeated?:boolean;/** Rock that never goes away, `margin` metres around it included. Given only for islands whose animals keep out of it. */solidAt?:(x:number,z:number,margin:number)=>boolean}

type VariedSpecies='islandHare'|'islandFox'|'mountainGoat'|'brownBear'|'polarBear'|'snake'|'crocodile'|'chicken';
/** How many groups live on an island and what ground each animal chooses. */
const HABITAT:Record<VariedSpecies,{groups:number;size:number;from:number;/** Came with v0.22; keeps away from what already stands on an older island. */made?:boolean;/** Lowest ground it lives on, and how far it may be from water. */low?:number;water?:number;tries?:number;suits:(biome:string,height:number,slope:number)=>boolean}>={
  islandHare:{groups:9,size:1,from:46,suits:(biome,height,slope)=>slope<.36&&height>1.6&&(biome.includes('GRASS')||biome.includes('SNOW')&&height<60)},
  islandFox:{groups:5,size:1,from:64,suits:(biome,height,slope)=>slope<.42&&height>1.6&&(biome.includes('FOREST')||biome.includes('ARID')||biome.includes('GRASS')&&height>8)},
  mountainGoat:{groups:3,size:3,from:90,suits:(biome,height,slope)=>slope<.62&&height>26&&(biome.includes('ALPINE')||biome.includes('SNOW')||height>32)},
  brownBear:{groups:2,size:1,from:190,suits:(biome,height,slope)=>slope<.36&&height>3&&(biome.includes('FOREST')||biome.includes('MARSH'))},
  // New species follow at the end: the place in the list seeds their random stream.
  polarBear:{groups:2,size:1,from:220,made:true,tries:400,suits:(biome,height,slope)=>slope<.42&&height>14&&biome.includes('SNOW')},
  snake:{groups:7,size:1,from:80,made:true,suits:(biome,height,slope)=>slope<.36&&height>2&&(biome.includes('ARID')||biome.includes('MARSH')||biome.includes('ROCKY')&&height<34)},
  crocodile:{groups:4,size:1,from:150,made:true,low:.3,water:7,tries:2400,suits:(biome,height,slope)=>slope<.3&&height<3.2&&(biome.includes('MARSH')||biome.includes('COAST'))},
  chicken:{groups:5,size:3,from:38,suits:(biome,height,slope)=>slope<.3&&height>1.8&&(biome.includes('GRASS')||biome.includes('FOREST')&&height<20)},
};

/** Which of the two heads somebody has; the same person keeps it. */
export const personLook=(id:string):'1'|'2'=>{let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>13)%2?'1':'2';};
/** Higher construction grades slow a raid, keeping structure upgrades defensively meaningful. */
export function scavengerRaidDamage(grade:StructureGrade='wood'):number{return grade==='armored'?1:grade==='metal'?4:grade==='stone'?8:14;}

export function wildlifeSpeciesForBiome(biome:string,temperature:number):WildlifeSpecies|null {
  if(biome.includes('SNOW')||biome.includes('ALPINE'))return temperature<.34?'islandWolf':null;
  if(biome.includes('FOREST'))return 'islandWolf';
  if((biome.includes('GRASS')||biome.includes('COAST'))&&temperature>.3)return 'coastalBoar';
  return null;
}

function createScavenger(id:string,archetype:ScavengerArchetype,position:Vec3,yaw:number,seed:number,attackCooldown:number,savedHealth:number|undefined,keepDefeated=false):WildlifeActor|null {
  if(savedHealth===0&&!keepDefeated)return null;
  const maxHealth=archetype==='guard'?146:SPECIES.islandScavenger.health,health=Number.isFinite(savedHealth)?Math.max(1,Math.min(maxHealth,savedHealth!)):maxHealth;
  const actor:WildlifeActor={id,species:'islandScavenger',archetype,state:'wander',position:{...position},home:{...position},health,maxHealth,yaw,angered:false,alerted:false,attackCooldown,shotSequence:0,combatMoveTime:(seed%71)/100,combatMoveDirection:0,wanderTime:0,wanderCycle:0,wanderPause:0,wanderX:position.x,wanderZ:position.z,hitReaction:0,staggerSeconds:0,perceptionCooldown:(seed%251)/1000,canSeePlayer:false,awareness:0,memorySeconds:0,lastKnownPlayer:{...position},seed,
    takeDamage(packet:DamagePacket,mitigation=0):DamageResult{const armour=archetype==='guard'&&packet.type==='projectile'?.2:0,combined=1-(1-Math.max(0,Math.min(.85,mitigation)))*(1-armour),result=resolveDamage(actor.health,actor.maxHealth,packet,combined);noteHit(actor.archetype??actor.species,result);actor.health=result.healthAfter;if(result.applied>0){actor.angered=true;actor.hitReaction=1;if(packet.type==='melee'&&packet.amount>=24)actor.staggerSeconds=Math.max(actor.staggerSeconds,Math.min(.62,.22+packet.amount/160));}if(result.killed)actor.state='dead';return result;}};
  return actor;
}

/** One of a group that comes for a base. It is not part of the island and never of a save. */
export function createRaider(id:string,archetype:ScavengerArchetype,position:Vec3,yaw:number,seed:number):WildlifeActor{const actor=createScavenger(id,archetype,position,yaw,seed,.6,undefined)!;actor.angered=true;actor.alerted=true;actor.awareness=1;actor.raid={goal:null};return actor;}

/** Seeded placements are stable across reloads; only defeated ids are stored in the save. */
export function createWildlifePopulation(context:WildlifeSpawnContext):WildlifeActor[] {
  const random=randomSource(context.seed^0x5f3759df),actors:WildlifeActor[]=[];
  const desired=context.generation===5?10:6,margin=Math.max(24,context.halfSize*.88),minRadius=context.generation===5?52:32,maxRadius=Math.max(minRadius+20,context.halfSize*.76);
  let candidateId=0;
  for(let attempt=0;attempt<desired*36&&candidateId<desired;attempt++){
    const angle=random()*Math.PI*2,radius=minRadius+random()*(maxRadius-minRadius),x=context.spawn.x+Math.cos(angle)*radius,z=context.spawn.z+Math.sin(angle)*radius;
    if(Math.abs(x)>margin||Math.abs(z)>margin)continue;
    const y=context.heightAt(x,z);if(!Number.isFinite(y)||y<.5)continue;
    const biome=context.biomeAt(x,z),temperature=biome.includes('SNOW')?.18:biome.includes('COAST')?.62:biome.includes('ARID')?.72:.55,species=wildlifeSpeciesForBiome(biome,temperature);
    if(!species)continue;
    const id=`fauna-${context.seed}-${candidateId++}`,savedHealth=context.nodeChanges?.[id];if(savedHealth===0&&!context.keepDefeated)continue;
    const seed=Math.floor(random()*0x7fffffff),position={x,y,z},maxHealth=SPECIES[species].health,health=Number.isFinite(savedHealth)?Math.max(1,Math.min(maxHealth,savedHealth!)):maxHealth,actor:WildlifeActor={id,species,state:'wander',position:{...position},home:position,health,maxHealth,yaw:angle+Math.PI,angered:false,alerted:false,attackCooldown:random()*1.2,combatMoveTime:(seed%71)/100,combatMoveDirection:0,wanderTime:0,wanderCycle:0,wanderPause:0,wanderX:x,wanderZ:z,hitReaction:0,staggerSeconds:0,perceptionCooldown:(seed%251)/1000,canSeePlayer:false,awareness:0,memorySeconds:0,lastKnownPlayer:{...position},seed,
      takeDamage(packet:DamagePacket,mitigation=0):DamageResult {const result=resolveDamage(actor.health,actor.maxHealth,packet,mitigation);noteHit(actor.archetype??actor.species,result);actor.health=result.healthAfter;if(result.applied>0){actor.angered=true;actor.hitReaction=1;if(packet.type==='melee'&&packet.amount>=24)actor.staggerSeconds=Math.max(actor.staggerSeconds,Math.min(.62,.22+packet.amount/160));}if(result.killed)actor.state='dead';return result;}};
    actors.push(actor);
  }
  const sites=context.generation===5?(context.scavengerSites??[]):[];
  for(let index=0;index<Math.min(4,sites.length);index++){
    const site=sites[index]!,angle=(context.seed%997)*.013+index*2.399963,radius=5.5+index*.8,x=site.x+Math.cos(angle)*radius,z=site.z+Math.sin(angle)*radius;
    if(Math.abs(x)>margin||Math.abs(z)>margin)continue;const y=context.heightAt(x,z);if(!Number.isFinite(y)||y<.5)continue;
    const id=`scavenger-${context.seed}-${index}`,seed=Math.floor(random()*0x7fffffff),position={x,y,z},archetype:ScavengerArchetype=index===1?'lookout':'scavenger',actor=createScavenger(id,archetype,position,angle+Math.PI,seed,random()*.8,context.nodeChanges?.[id],context.keepDefeated);if(actor)actors.push(actor);
    if(index===1){const guardAngle=angle+Math.PI,guardX=site.x+Math.cos(guardAngle)*8,guardZ=site.z+Math.sin(guardAngle)*8,guardY=context.heightAt(guardX,guardZ),guardId=`${id}-guard`,guardSeed=(context.seed^Math.imul(index+1,0x45d9f3b))>>>0;if(Number.isFinite(guardY)&&guardY>.5&&Math.abs(guardX)<=margin&&Math.abs(guardZ)<=margin){const guard=createScavenger(guardId,'guard',{x:guardX,y:guardY,z:guardZ},angle,guardSeed,guardSeed%80/100,context.nodeChanges?.[guardId],context.keepDefeated);if(guard)actors.push(guard);}}
  }
  // A separate random stream and namespace keep all established fauna IDs and positions stable.
  if(context.generation===5){
    const deerRandom=randomSource(context.seed^0x2c1b3c6d),desiredDeer=2,deerMargin=Math.max(24,context.halfSize*.88),deerMinRadius=72,deerMaxRadius=Math.max(deerMinRadius+20,context.halfSize*.68);let placed=0;
    for(let attempt=0;attempt<desiredDeer*80&&placed<desiredDeer;attempt++){
      const angle=deerRandom()*Math.PI*2,radius=deerMinRadius+deerRandom()*(deerMaxRadius-deerMinRadius),x=context.spawn.x+Math.cos(angle)*radius,z=context.spawn.z+Math.sin(angle)*radius;
      if(Math.abs(x)>deerMargin||Math.abs(z)>deerMargin)continue;const y=context.heightAt(x,z),biome=context.biomeAt(x,z),temperature=context.temperatureAt?.(x,z)??(biome.includes('SNOW')?.18:biome.includes('ARID')?.68:.58),moisture=context.moistureAt?.(x,z)??(biome.includes('ARID')?.32:.58),slope=context.slopeAt?.(x,z)??0;
      if(!Number.isFinite(y)||y<2||y>28||slope>.38||!biome.includes('GRASS')||temperature<.48||moisture<.28||moisture>.82)continue;
      const id=`deer-${context.seed}-${placed}`,seed=Math.floor(deerRandom()*0x7fffffff),savedHealth=context.nodeChanges?.[id];if(savedHealth===0&&!context.keepDefeated){placed++;continue;}
      const position={x,y,z},maxHealth=SPECIES.islandDeer.health,health=Number.isFinite(savedHealth)?Math.max(1,Math.min(maxHealth,savedHealth!)):maxHealth,actor:WildlifeActor={id,species:'islandDeer',state:'wander',position:{...position},home:position,health,maxHealth,yaw:angle+Math.PI,angered:false,alerted:false,attackCooldown:0,combatMoveTime:0,combatMoveDirection:0,wanderTime:0,wanderCycle:0,wanderPause:0,wanderX:x,wanderZ:z,hitReaction:0,staggerSeconds:0,perceptionCooldown:0,canSeePlayer:false,awareness:0,memorySeconds:0,lastKnownPlayer:{...position},seed,
        takeDamage(packet:DamagePacket,mitigation=0):DamageResult{const result=resolveDamage(actor.health,actor.maxHealth,packet,mitigation);noteHit(actor.archetype??actor.species,result);actor.health=result.healthAfter;if(result.applied>0){actor.angered=true;actor.hitReaction=1;}if(result.killed)actor.state='dead';return result;}};
      actors.push(actor);placed++;
    }
  }
  if(context.generation===5&&context.fauna)addVariedFauna(context,actors);
  if(context.solidAt)for(const actor of actors){if(actor.species==='shark')continue;const margin=SPECIES[actor.species].radius+.3,solid=context.solidAt;leaveSolid(actor,context.heightAt,(x,z)=>solid(x,z,margin));}
  for(const [i,post] of (context.posts??[]).entries()){const id=`scavenger-${context.seed}-${post.id}`,seed=(context.seed^Math.imul(i+11,0x45d9f3b))>>>0,actor=createScavenger(id,post.archetype,post.position,post.yaw,seed,seed%80/100,context.nodeChanges?.[id],context.keepDefeated);if(actor){actor.floor=post.floor;actors.push(actor);}}
  if(context.keepDefeated)for(const actor of actors)if(context.nodeChanges?.[actor.id]===0){actor.health=0;actor.state='dead';}
  return actors;
}

/** Moves a home that landed inside something solid to the nearest free ground. Everything else about the actor stays. */
export function leaveSolid(actor:WildlifeActor,heightAt:(x:number,z:number)=>number,solidAt:(x:number,z:number,y:number)=>boolean):boolean{
  const {x,z}=actor.home;if(!solidAt(x,z,actor.home.y))return false;
  for(let ring=1;ring<=24;ring++)for(let step=0;step<16;step++){
    const angle=step/16*Math.PI*2+actor.seed%7,px=x+Math.cos(angle)*ring*.75,pz=z+Math.sin(angle)*ring*.75,y=heightAt(px,pz);if(!Number.isFinite(y)||y<1.2||solidAt(px,pz,y))continue;
    Object.assign(actor.home,{x:px,y,z:pz});actor.position={x:px,y,z:pz};actor.wanderX=px;actor.wanderZ=pz;actor.lastKnownPlayer={x:px,y,z:pz};return true;
  }
  return false;
}

/** Hares, foxes, goats and bears use their own random stream and ids, so everything placed before them stays where it was. */
function addVariedFauna(context:WildlifeSpawnContext,actors:WildlifeActor[]):void{
  const margin=context.halfSize*.9;
  for(const [index,species] of (Object.keys(HABITAT) as VariedSpecies[]).entries()){
    const rule=HABITAT[species];if(species==='brownBear'&&context.fauna==='varied'||rule.made&&context.fauna!=='all')continue;const random=randomSource((context.seed^Math.imul(index+1,0x51ab3f27))>>>0);let group=0;
    const suits=(x:number,z:number)=>{if(Math.abs(x)>margin||Math.abs(z)>margin)return false;const y=context.heightAt(x,z);return Number.isFinite(y)&&y>(rule.low??1.2)&&(!rule.water||y<3.2&&nearWater(x,z,rule.water))&&rule.suits(context.biomeAt(x,z),y,context.slopeAt?.(x,z)??0);},nearWater=(x:number,z:number,reach:number)=>{for(let i=0;i<8;i++){const a=i*Math.PI/4;if(context.heightAt(x+Math.cos(a)*reach,z+Math.sin(a)*reach)<-.4)return true;}return false;};
    for(let attempt=0;attempt<rule.groups*(rule.tries??140)&&group<rule.groups;attempt++){
      const x=(random()*2-1)*margin,z=(random()*2-1)*margin;if(Math.hypot(x-context.spawn.x,z-context.spawn.z)<rule.from||!suits(x,z))continue;
      if((species==='brownBear'||species==='polarBear')&&context.scavengerSites?.some(site=>Math.hypot(site.x-x,site.z-z)<45))continue;
      for(let member=0;member<rule.size;member++){
        const angle=random()*Math.PI*2,away=member?2.5+random()*4:0,seed=Math.floor(random()*0x7fffffff),px=x+Math.cos(angle)*away,pz=z+Math.sin(angle)*away;if(member&&!suits(px,pz))continue;
        const id=`${species}-${context.seed}-${group}${member?`-${member}`:''}`,saved=context.nodeChanges?.[id];if(saved===0&&!context.keepDefeated||rule.made&&context.homes?.some(h=>Math.hypot(h.x-px,h.z-pz)<60))continue;
        actors.push(createAnimal(id,species,{x:px,y:context.heightAt(px,pz),z:pz},angle,seed,saved));}
      group++;
    }
  }
  if(context.fauna==='all')addSharks(context,actors);if(context.islands?.length)addIslandFauna(context,actors);
}
/** Animals of a small island by its ground: harmless ones, never more than four in all together with those that live there already. */
const ISLAND_FAUNA:Record<string,readonly VariedSpecies[]>={arid:['islandHare','islandFox','islandHare'],coast:['chicken','chicken','islandHare'],forest:['islandFox','islandHare','chicken'],grass:['islandHare','chicken','chicken'],snow:['islandHare','islandFox','mountainGoat'],marsh:['islandHare','chicken','islandHare']};
const ISLAND_LIMIT=4;
function addIslandFauna(context:WildlifeSpawnContext,actors:WildlifeActor[]):void{
  context.islands!.forEach((island,k)=>{const random=randomSource((context.seed^Math.imul(k+3,0x4cf5ad43))>>>0);let living=actors.filter(a=>a.species!=='shark'&&Math.hypot(a.position.x-island.x,a.position.z-island.z)<110).length;
    (ISLAND_FAUNA[island.character]??ISLAND_FAUNA.grass!).forEach((species,m)=>{let spot:{x:number;z:number;angle:number}|null=null;for(let i=0;i<60;i++){const angle=random()*Math.PI*2,r=17+random()*32,x=island.x+Math.cos(angle)*r,z=island.z+Math.sin(angle)*r;if(!spot&&context.heightAt(x,z)>2&&(context.slopeAt?.(x,z)??0)<.4)spot={x,z,angle};}const seed=Math.floor(random()*0x7fffffff),id=`islet-${context.seed}-${k}-${m}`,saved=context.nodeChanges?.[id];if(!spot||living>=ISLAND_LIMIT)return;living++;if(saved===0&&!context.keepDefeated)return;actors.push(createAnimal(id,species,{x:spot.x,y:context.heightAt(spot.x,spot.z),z:spot.z},spot.angle,seed,saved));});});
}
/** One shark for each place in deep water worth guarding, four at the most, well away from the landing. */
function addSharks(context:WildlifeSpawnContext,actors:WildlifeActor[]):void{
  const random=randomSource((context.seed^0x3d5a17e9)>>>0);let placed=0;
  for(const [index,site] of (context.seaSites??[]).entries()){
    if(placed>=4)break;let found:Vec3|null=null,yaw=0;
    for(let i=0;i<24;i++){yaw=random()*Math.PI*2;const away=26+random()*22,x=site.x+Math.cos(yaw)*away,z=site.z+Math.sin(yaw)*away,y=context.heightAt(x,z);if(!found&&Number.isFinite(y)&&y<-7&&Math.hypot(x-context.spawn.x,z-context.spawn.z)>140)found={x,y:Math.max(y+2.4,y*.5),z};}
    const seed=Math.floor(random()*0x7fffffff);if(!found)continue;placed++;const id=`shark-${context.seed}-${index}`,saved=context.nodeChanges?.[id];if(saved===0&&!context.keepDefeated)continue;actors.push(createAnimal(id,'shark',found,yaw,seed,saved));
  }
}
/** A blow does not stop these. */
const HEAVY:ReadonlySet<WildlifeSpecies>=new Set(['brownBear','polarBear','crocodile','shark']);
function createAnimal(id:string,species:WildlifeSpecies,position:Vec3,yaw:number,seed:number,saved:number|undefined):WildlifeActor{
  const maxHealth=SPECIES[species].health,health=Number.isFinite(saved)?Math.max(1,Math.min(maxHealth,saved!)):maxHealth;
  const actor:WildlifeActor={id,species,state:'wander',position:{...position},home:position,health,maxHealth,yaw,angered:false,alerted:false,attackCooldown:(seed%120)/100,combatMoveTime:0,combatMoveDirection:0,wanderTime:0,wanderCycle:0,wanderPause:0,wanderX:position.x,wanderZ:position.z,hitReaction:0,staggerSeconds:0,perceptionCooldown:(seed%251)/1000,canSeePlayer:false,awareness:0,memorySeconds:0,lastKnownPlayer:{...position},seed,
    takeDamage(packet:DamagePacket,mitigation=0):DamageResult{const result=resolveDamage(actor.health,actor.maxHealth,packet,mitigation);noteHit(actor.archetype??actor.species,result);actor.health=result.healthAfter;if(result.applied>0){actor.angered=true;actor.hitReaction=HEAVY.has(species)?.35:1;if(!HEAVY.has(species)&&!SHY[species]&&packet.type==='melee'&&packet.amount>=24)actor.staggerSeconds=Math.max(actor.staggerSeconds,.4);}if(result.killed)actor.state='dead';return result;}};
  return actor;
}

export function lookoutHitChance(actor:WildlifeActor,distance:number):number{return Math.max(.3,Math.min(.76,.7-Math.max(0,distance-8)*.014+actor.awareness*.04));}
export function guardHitChance(actor:WildlifeActor,distance:number):number{return Math.max(.2,Math.min(.58,.52-Math.max(0,distance-8)*.012+actor.awareness*.025));}
function deterministicShotRoll(actor:WildlifeActor):number{const sequence=actor.shotSequence??1;let value=(actor.seed^Math.imul(sequence,0x9e3779b1))>>>0;value=Math.imul(value^(value>>>16),0x85ebca6b);value=Math.imul(value^(value>>>13),0xc2b2ae35);value^=value>>>16;return (value>>>0)/0x1_0000_0000;}

/** Ranged scavengers make restrained, seed-phased lateral moves while holding their firing lane. */
function strafeRangedScavenger(actor:WildlifeActor,dt:number,player:Vec3,heightAt:(x:number,z:number)=>number):void {
  actor.combatMoveTime-=dt;
  if(actor.combatMoveTime<=0){actor.combatMoveDirection=actor.combatMoveDirection===0?((actor.seed&1)?1:-1):-actor.combatMoveDirection;actor.combatMoveTime=1.15+((actor.seed>>>3)%37)/100;}
  const dx=player.x-actor.position.x,dz=player.z-actor.position.z,distance=Math.hypot(dx,dz);if(distance<.01)return;
  const step=Math.min(.72*dt,actor.combatMoveTime*.72);
  actor.position.x+=dz/distance*actor.combatMoveDirection*step;
  actor.position.z-=dx/distance*actor.combatMoveDirection*step;
  actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;
}

/** A confirmed Gen5 sighting or first raid alarm alerts nearby human allies with a short-lived last-known position. */
export function shareScavengerAlarm(source:WildlifeActor,actors:readonly WildlifeActor[],player:Vec3,radius=24):void{
  if(source.species!=='islandScavenger'||!source.alerted)return;
  for(const ally of actors){if(ally===source||ally.species!=='islandScavenger'||ally.state==='dead'||ally.angered||Math.hypot(ally.position.x-source.position.x,ally.position.z-source.position.z)>radius)continue;
    ally.alerted=true;ally.awareness=Math.max(ally.awareness,.4);ally.lastKnownPlayer.x=player.x;ally.lastKnownPlayer.y=player.y;ally.lastKnownPlayer.z=player.z;ally.memorySeconds=Math.max(ally.memorySeconds,2.6);
  }
}

export function tickWildlife(actor:WildlifeActor,dt:number,player:Vec3,heightAt:(x:number,z:number)=>number,onAttack:(damage:number,sourceId:string,type?:DamageType)=>void,canSeePlayer=true,onRaid?:(targetId:string,damage:number)=>void,/** Every shot, before its damage: `hit` is the outcome of the dice, `roll` the throw. */onShot?:(hit:boolean,roll:number)=>void):void {
  if(actor.state==='dead')return;
  const spec=SPECIES[actor.species],dx=player.x-actor.position.x,dz=player.z-actor.position.z,distance=Math.hypot(dx,dz);
  actor.attackCooldown=Math.max(0,actor.attackCooldown-dt);
  if(actor.staggerSeconds>0){actor.staggerSeconds=Math.max(0,actor.staggerSeconds-dt);if(actor.staggerSeconds>0){actor.state='stagger';return;}}
  const raid=actor.raid;
  if(raid&&(raid.leave||!canSeePlayer||distance>16)){
    const to=raid.leave??raid.goal?.position;/* a guard with nothing to break looks where he saw the player last */if(!to&&!canSeePlayer&&!(actor.memorySeconds>0)){actor.state='wander';return;}
    if(to){const gx=to.x-actor.position.x,gz=to.z-actor.position.z,far=Math.hypot(gx,gz),reach=raid.leave?1:1.35;actor.yaw=Math.atan2(gx,gz);
    if(far>reach){actor.state=raid.leave?'return':'chase';const step=Math.min(far-reach+.02,spec.speed*.92*dt);actor.position.x+=gx/far*step;actor.position.z+=gz/far*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;return;}
    if(raid.leave){raid.gone=true;return;}
    actor.state='raid';if(actor.attackCooldown<=0){onRaid?.(raid.goal!.id,14);actor.attackCooldown=1.8+(actor.seed%41)/100;}return;}
  }
  const shy=SHY[actor.species];
  if(shy){
    actor.memorySeconds=Math.max(0,actor.memorySeconds-dt);
    if(actor.angered){actor.memorySeconds=Math.max(actor.memorySeconds,7);actor.angered=false;}
    if(distance<shy.near)actor.memorySeconds=Math.max(actor.memorySeconds,shy.seconds);
    if(actor.memorySeconds>0&&distance<64){const awayX=actor.position.x-player.x,awayZ=actor.position.z-player.z,awayLength=Math.hypot(awayX,awayZ)||1,homeX=actor.home.x-actor.position.x,homeZ=actor.home.z-actor.position.z,homeLength=Math.hypot(homeX,homeZ),steerX=awayX/awayLength+(homeLength>5?homeX/homeLength*.8:0),steerZ=awayZ/awayLength+(homeLength>5?homeZ/homeLength*.8:0),steerLength=Math.hypot(steerX,steerZ)||1,step=Math.min(shy.speed*dt,Math.max(.08,distance));actor.state='flee';actor.combatMoveTime+=dt;/* a hare turns sharply again and again */const swerve=actor.species==='islandHare'||actor.species==='chicken'?Math.sin(actor.combatMoveTime*(4.5+actor.seed%3)+actor.seed)*.75:0,c=Math.cos(swerve),n=Math.sin(swerve),goX=(steerX*c-steerZ*n)/steerLength,goZ=(steerX*n+steerZ*c)/steerLength;actor.yaw=Math.atan2(goX,goZ);actor.position.x+=goX*step;actor.position.z+=goZ*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;return;}
    // It lifts its head and looks before it runs.
    if(distance<shy.near*1.6){actor.state='watch';actor.yaw=Math.atan2(dx,dz);return;}
  }
  if(distance>92){actor.state='wander';return;}
  const animalAggro=actor.species!=='islandScavenger'&&spec.aggro>0&&distance<spec.aggro;
  const hostile=actor.angered||actor.alerted||animalAggro;
  const raidDoor=actor.species==='islandScavenger'&&hostile&&!canSeePlayer?actor.blockedRaidDoor:undefined;
  if(raidDoor){
    const awayX=actor.position.x-raidDoor.position.x,awayZ=actor.position.z-raidDoor.position.z,sideLength=Math.hypot(awayX,awayZ)||1,approachX=raidDoor.position.x+awayX/sideLength*1.25,approachZ=raidDoor.position.z+awayZ/sideLength*1.25,dx=approachX-actor.position.x,dz=approachZ-actor.position.z,approachDistance=Math.hypot(dx,dz);
    actor.yaw=Math.atan2(raidDoor.position.x-actor.position.x,raidDoor.position.z-actor.position.z);
    if(approachDistance>.12){actor.state='raid';const step=Math.min(approachDistance,spec.speed*dt);actor.position.x+=dx/approachDistance*step;actor.position.z+=dz/approachDistance*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;return;}
    actor.state='raid';if(actor.attackCooldown<=0){onRaid?.(raidDoor.id,14);actor.attackCooldown=1.8+(actor.seed%41)/100;}return;
  }
  if(actor.species==='islandScavenger'&&hostile&&!canSeePlayer&&actor.memorySeconds>0){
    const lx=actor.lastKnownPlayer.x-actor.position.x,lz=actor.lastKnownPlayer.z-actor.position.z,knownDistance=Math.hypot(lx,lz);
    if(knownDistance>1.45&&knownDistance<38){actor.state='investigate';actor.yaw=Math.atan2(lx,lz);const step=Math.min(knownDistance-1.2,spec.speed*dt);actor.position.x+=lx/knownDistance*step;actor.position.z+=lz/knownDistance*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;}
    else actor.state='investigate';
    return;
  }
  if(actor.species==='islandScavenger'&&actor.alerted&&!actor.angered&&!canSeePlayer&&actor.memorySeconds<=0){
    const dx=actor.home.x-actor.position.x,dz=actor.home.z-actor.position.z,distanceHome=Math.hypot(dx,dz);actor.awareness=Math.max(0,actor.awareness-dt*.4);
    if(distanceHome>1.2){actor.state='return';actor.yaw=Math.atan2(dx,dz);const step=Math.min(distanceHome,spec.speed*.68*dt);actor.position.x+=dx/distanceHome*step;actor.position.z+=dz/distanceHome*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;return;}
    actor.state='wander';actor.alerted=false;actor.awareness=0;return;
  }
  if(actor.species==='islandScavenger'&&actor.archetype==='guard'&&hostile&&distance<34&&canSeePlayer){
    actor.yaw=Math.atan2(dx,dz);
    if(distance<10&&!actor.cornered){actor.state='reposition';const step=Math.min(11-distance,spec.speed*.75*dt),inverseDistance=distance>.001?1/distance:0;actor.position.x-=dx*inverseDistance*step;actor.position.z-=dz*inverseDistance*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;return;}
    if(distance>25){actor.state='chase';const step=Math.min(distance-22,spec.speed*.65*dt);actor.position.x+=dx/distance*step;actor.position.z+=dz/distance*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;return;}
    actor.state='attack';strafeRangedScavenger(actor,dt,player,heightAt);if(actor.attackCooldown<=0){const sequence=actor.shotSequence??0;actor.shotSequence=sequence+1;const roll=deterministicShotRoll(actor),hit=roll<guardHitChance(actor,distance);onShot?.(hit,roll);if(hit)onAttack(14,actor.id,'projectile');actor.attackCooldown=2.55+(actor.seed%76)/100;}
    return;
  }
  if(actor.species==='islandScavenger'&&actor.archetype==='lookout'&&hostile&&distance<38&&canSeePlayer){
    actor.yaw=Math.atan2(dx,dz);
    if(distance<9&&!actor.cornered){actor.state='reposition';const step=Math.min(10-distance,spec.speed*.8*dt),inverseDistance=distance>.001?1/distance:0;actor.position.x-=dx*inverseDistance*step;actor.position.z-=dz*inverseDistance*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;return;}
    if(distance>21){actor.state='chase';const step=Math.min(distance-16,spec.speed*.8*dt);actor.position.x+=dx/distance*step;actor.position.z+=dz/distance*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;return;}
    actor.state='attack';strafeRangedScavenger(actor,dt,player,heightAt);if(actor.attackCooldown<=0){const sequence=actor.shotSequence??0;actor.shotSequence=sequence+1;const roll=deterministicShotRoll(actor),hit=roll<lookoutHitChance(actor,distance);onShot?.(hit,roll);if(hit)onAttack(9,actor.id,'projectile');actor.attackCooldown=2.15+(actor.seed%46)/100;}
    return;
  }
  if(hostile&&distance<38&&canSeePlayer){
    actor.yaw=Math.atan2(dx,dz);
    const reach=spec.reach??1.55;if(distance<reach){actor.state='attack';if(actor.attackCooldown<=0){onAttack(spec.damage,actor.id);actor.attackCooldown=spec.pace??1.35;}}
    else {actor.state='chase';const step=Math.min(distance-reach+.3,spec.speed*dt);actor.position.x+=dx/distance*step;actor.position.z+=dz/distance*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;}
    return;
  }
  if(actor.species==='islandScavenger'&&hostile&&actor.memorySeconds<=0){actor.awareness=Math.max(0,actor.awareness-dt*.35);if(actor.awareness<.2&&!actor.angered)actor.alerted=false;}
  if(spec.warn&&!hostile&&canSeePlayer){if(distance<spec.warn&&(actor.warned??0)<3.4){actor.warned=(actor.warned??0)+dt;actor.state='warn';actor.yaw=Math.atan2(dx,dz);return;}if(distance>spec.warn*1.35)actor.warned=0;}
  stroll(actor,dt,heightAt);
}
/** Short walks around its home with a rest at each end. */
export function stroll(actor:WildlifeActor,dt:number,heightAt:(x:number,z:number)=>number):void{
  const spec=SPECIES[actor.species];actor.state='wander';actor.wanderTime+=dt;
  const wanderInterval=4+actor.seed%4;if(actor.wanderTime>wanderInterval){actor.wanderTime-=wanderInterval;actor.wanderCycle++;const phase=actor.seed*.00001+actor.wanderCycle*2.399;actor.wanderX=actor.home.x+Math.sin(phase)*4;actor.wanderZ=actor.home.z+Math.cos(phase*.71)*4;actor.wanderPause=.42+(actor.seed%81)/100;}
  if(actor.wanderPause>0){actor.wanderPause=Math.max(0,actor.wanderPause-dt);actor.yaw+=Math.sin(actor.wanderCycle*2.17+actor.seed*.0001)*dt*.22;return;}
  const wx=actor.wanderX-actor.position.x,wz=actor.wanderZ-actor.position.z,wd=Math.hypot(wx,wz);
  if(wd>.22){const step=Math.min(wd,(spec.stroll??spec.speed*.18)*dt);actor.position.x+=wx/wd*step;actor.position.z+=wz/wd*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;actor.yaw=Math.atan2(wx,wz);}
}

export interface WildlifeFigure{actor:WildlifeActor;root:THREE.Object3D;mixer:THREE.AnimationMixer;actions:Map<string,THREE.AnimationAction>;lods:THREE.Mesh[][]}
export class WildlifeSystem {
  readonly actors:WildlifeActor[];
  private readonly objects=new Map<string,THREE.Object3D>();
  private readonly materials=new Map<string,THREE.MeshStandardMaterial>();
  private readonly geometries=new Map<string,THREE.BufferGeometry>();
  private readonly authored=new Map<string,{mixer:THREE.AnimationMixer;actions:Map<string,THREE.AnimationAction>;current:string|null;lods:THREE.Mesh[][];lod:number}>();
  private authoredSources:THREE.Object3D[]=[];private scavengerModel:{scene:THREE.Object3D;animations:readonly THREE.AnimationClip[]}|null=null;
  private readonly raidAlarmSources=new Set<string>();
  /** How each animal stands now: drawn direction, tilt, seconds since its death and the part of the time its body has not been moved for. */
  private readonly bearings=new Map<string,Bearing>();private frame=0;
  /** Water as crocodiles and sharks need it; set by the running game. */
  water:Pick<FaunaGround,'surfaceAt'|'swimming'>|null=null;
  /** Pushes whoever comes in out of the trading post and tells so; set by the running game. */
  keepOut:((p:Vec3)=>boolean)|null=null;/** The player stands where nobody of the wild follows. */sheltered=false;
  /** How people fight together; set by the running game. */
  tactics:Tactics|null=null;
  private readonly solidAt:WildlifeSpawnContext['solidAt'];
  constructor(private scene:THREE.Scene,context:WildlifeSpawnContext){
    this.solidAt=context.solidAt;
    this.actors=createWildlifePopulation(context);
    for(const actor of this.actors){const object=this.createModel(actor);this.objects.set(actor.id,object);scene.add(object);}
  }
  private geometryKey(actor:WildlifeActor){return `${actor.species}:${actor.archetype??'default'}`;}
  private geometryFor(actor:WildlifeActor){
    const key=this.geometryKey(actor),cached=this.geometries.get(key);if(cached)return cached;const geometry=buildFallbackShape(actor);this.geometries.set(key,geometry);
    if(!this.materials.has(key)){const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94});withoutSnow(material);this.materials.set(key,material);}return geometry;
  }
  private createModel(actor:WildlifeActor){const key=this.geometryKey(actor),mesh=new THREE.Mesh(this.geometryFor(actor),this.materials.get(key)!);mesh.scale.setScalar(SPECIES[actor.species].scale);mesh.position.set(actor.position.x,actor.position.y,actor.position.z);mesh.rotation.y=actor.yaw+Math.PI;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=true;return mesh;}
  /** Its own copy of the model of the species, with the gear of its role. */
  private dressed(actor:WildlifeActor,source:{scene:THREE.Object3D;animations:readonly THREE.AnimationClip[]}):{root:THREE.Object3D;mixer:THREE.AnimationMixer;actions:Map<string,THREE.AnimationAction>;lods:THREE.Mesh[][]}{
    const root=cloneSkinned(source.scene);shareSkeletons(root);root.name=`V4 wildlife ${actor.species} ${actor.id}`;root.scale.setScalar(SPECIES[actor.species].scale);root.position.set(actor.position.x,actor.position.y,actor.position.z);root.rotation.y=actor.yaw+Math.PI;
    const lods:THREE.Mesh[][]=[[],[],[]];
    // The file holds every detail level and, for scavengers, the gear of every role: `species__lodN__slot[__role]`.
    root.traverse(object=>{object.userData.wildlifeActorId=actor.id;if(!(object instanceof THREE.Mesh))return;const [,level,,role,look]=object.name.split('__'),lod=level?Number(level.slice(3)):0;object.receiveShadow=true;object.castShadow=lod===0;
      /* only people carry gear; other fourth parts belong to the coat or the skin */if(actor.species==='islandScavenger'&&(role&&role!==(actor.archetype??'scavenger')||look&&look!==personLook(actor.id))){object.visible=false;return;}object.visible=lod===0;lods[lod]?.push(object);});
    if(actor.species==='islandScavenger'){/* what somebody else wears need not come along */const gone:THREE.Object3D[]=[];root.traverse(o=>{if(o instanceof THREE.Mesh&&!lods.some(l=>l.includes(o)))gone.push(o);});gone.forEach(o=>o.removeFromParent());root.updateMatrixWorld(true);lods.forEach((l,k)=>{lods[k]=joinGear(l);for(const m of lods[k]!)if(m.name.split('__')[2]==='eye')m.castShadow=false;/* inside the head */});}
    const mixer=new THREE.AnimationMixer(root),actions=new Map<string,THREE.AnimationAction>();
    for(const clip of source.animations)actions.set(clip.name,mixer.clipAction(clip));
    return{root,mixer,actions,lods};
  }
  /** Visual-only GLB substitution. Actor IDs, transforms, AI and gameplay boxes stay owned by the original system. */
  useAuthoredModels(models:Readonly<Partial<Record<WildlifeSpecies,{scene:THREE.Object3D;animations:readonly THREE.AnimationClip[]}>>>):number{
    if(this.authored.size)throw new Error('Authored wildlife models have already been installed');
    for(const species of new Set(this.actors.map(actor=>actor.species))){const source=models[species];if(!source)throw new Error(`Missing authored wildlife model for ${species}`);const names=new Set(source.animations.map(clip=>clip.name));if(!names.has('idle')&&!names.has('forage'))throw new Error(`Authored wildlife model ${species} is missing idle clips`);}
    for(const source of Object.values(models))modelWithoutSnow(source.scene);
    const staged:{actor:WildlifeActor;root:THREE.Object3D;mixer:THREE.AnimationMixer;actions:Map<string,THREE.AnimationAction>;lods:THREE.Mesh[][]}[]=[];
    for(const actor of this.actors){
      const source=models[actor.species];if(!source)throw new Error(`Missing authored wildlife model for ${actor.species}`);
      const previous=this.objects.get(actor.id);if(!previous)continue;
      const dressed=this.dressed(actor,source);dressed.root.position.copy(previous.position);dressed.root.rotation.copy(previous.rotation);staged.push({actor,...dressed});
    }
    this.authoredSources=Object.values(models).map(model=>model.scene);this.scavengerModel=models.islandScavenger??null;
    for(const {actor,root,mixer,actions,lods} of staged){this.objects.get(actor.id)?.removeFromParent();this.scene.add(root);this.objects.set(actor.id,root);this.authored.set(actor.id,{mixer,actions,current:null,lods,lod:0});}
    // Every species is represented by authored assets, so release the replaced merged fallback geometry.
    for(const geometry of this.geometries.values())geometry.dispose();this.geometries.clear();
    for(const material of this.materials.values())material.dispose();this.materials.clear();
    return this.authored.size;
  }
  /** A person who only stands somewhere: same model and clothes as the people of the island, but no actor of the wild. */
  figure(id:string,archetype:ScavengerArchetype,position:Vec3,yaw:number,unarmed=false):WildlifeFigure|null{
    const actor=createScavenger(id,archetype,position,yaw,1,0,undefined);if(!actor||!this.scavengerModel||!this.authored.size)return null;const figure=this.dressed(actor,this.scavengerModel);
    /* the weapon of a role is its wood and its steel; the straps and the pack stay */if(unarmed)figure.lods.forEach((meshes,k)=>{figure.lods[k]=meshes.filter(m=>{const [,,slot,role,look]=m.name.split('__'),weapon=!!role&&!look&&(slot==='wood'||slot==='steel');if(weapon)m.visible=false;return !weapon;});});figure.root.traverse(o=>{delete o.userData.wildlifeActorId;});return{actor,...figure};
  }
  /** Somebody who came later: a raider. */
  add(actor:WildlifeActor):THREE.Object3D{
    this.actors.push(actor);let root:THREE.Object3D;
    if(this.scavengerModel&&this.authored.size){const {root:own,mixer,actions,lods}=this.dressed(actor,this.scavengerModel);root=own;this.authored.set(actor.id,{mixer,actions,current:null,lods,lod:0});}else root=this.createModel(actor);
    this.objects.set(actor.id,root);this.scene.add(root);return root;
  }
  /** Takes away somebody added by `add`. The people and animals of the island stay in the list even when they are dead. */
  remove(id:string):void{
    const at=this.actors.findIndex(actor=>actor.id===id&&actor.raid);if(at<0)return;this.actors.splice(at,1);const root=this.objects.get(id);root?.removeFromParent();
    root?.traverse(object=>{if(object instanceof THREE.SkinnedMesh)object.skeleton.dispose();});this.authored.get(id)?.mixer.stopAllAction();this.authored.delete(id);this.objects.delete(id);this.raidAlarmSources.delete(id);this.bearings.delete(id);
  }
  private updateAuthored(actor:WildlifeActor,speed:number,dt:number,distance:number):void{
    const visual=this.authored.get(actor.id);if(!visual)return;
    const lod=distance<22+(visual.lod===0?2:0)?0:distance<60+(visual.lod<=1?4:0)?1:2;if(lod!==visual.lod&&visual.lods[lod]!.length){visual.lod=lod;visual.lods.forEach((meshes,level)=>{for(const mesh of meshes)mesh.visible=level===lod;});}
    const weapon=actor.species==='islandScavenger'?(actor.archetype==='guard'?'rifle':actor.archetype==='lookout'?'bow':'melee'):'melee';
    const intent=wildlifeClip(actor.species,actor.state,speed,weapon,actor.afloat),clip=visual.actions.has(intent.clip)?intent.clip:visual.actions.has('idle')?'idle':'forage';
    if(visual.current!==clip){visual.actions.get(visual.current??'')?.fadeOut(.16);const action=visual.actions.get(clip);if(action){action.reset();action.enabled=true;action.setLoop(intent.loop?THREE.LoopRepeat:THREE.LoopOnce,intent.loop?Infinity:1);action.clampWhenFinished=!intent.loop;action.fadeIn(.16).play();visual.current=clip;}}
    const active=visual.actions.get(visual.current??'');if(active){active.timeScale=intent.timeScale;/* aiming holds the first picture of the shot; the shot then runs from there */if(this.tactics?.aiming(actor.id)&&(clip==='fire_rifle'||clip==='fire_bow')){active.paused=false;active.enabled=true;active.time=0;active.timeScale=0;if(!active.isRunning())active.play();}}
    // The blow lands in the picture when it lands in the rules, and again with every next one.
    if(active&&clip==='attack'&&actor.species!=='islandScavenger'){active.paused=false;active.enabled=true;active.timeScale=0;active.time=blowTime(active.getClip().duration,actor.attackCooldown,SPECIES[actor.species].pace??1.35);if(!active.isRunning())active.play();}
    /* Those far away move in fewer steps; nobody sees it and it costs a part. */const bearing=this.bearings.get(actor.id),every=distance<26?1:distance<48?2:4;if(!bearing){visual.mixer.update(dt);return;}
    bearing.owed+=dt;if(clip!=='death'&&(this.frame+actor.seed)%every)return;visual.mixer.update(bearing.owed);bearing.owed=0;
  }
  /** The body falls and stays for a moment before it sinks away. What was dead from the start is never shown. */
  private fall(actor:WildlifeActor,object:THREE.Object3D|undefined,dt:number,distance:number):void{
    const bearing=this.bearings.get(actor.id);if(!object)return;if(!bearing||!this.authored.get(actor.id)?.actions.has('death')||distance>100){object.visible=false;this.bearings.delete(actor.id);return;}
    bearing.dead=(bearing.dead??0)+dt;if(bearing.dead>6){object.visible=false;this.bearings.delete(actor.id);return;}
    object.visible=true;object.position.set(actor.position.x,actor.position.y-.05-Math.max(0,bearing.dead-4.6)*.45,actor.position.z);object.rotation.set(bearing.pitch,bearing.yaw+Math.PI,0);this.updateAuthored(actor,0,dt,distance);
  }
  /** First authored mesh for ray/interaction registration. Use root() for visibility or transforms. */
  object(id:string):THREE.Mesh|null{const root=this.objects.get(id);if(!root)return null;if(root instanceof THREE.Mesh)return root;let mesh:THREE.Mesh|null=null;root.traverse(child=>{if(!mesh&&child instanceof THREE.Mesh)mesh=child;});return mesh;}
  root(id:string):THREE.Object3D|null{return this.objects.get(id)??null;}
  actorIdForObject(object:THREE.Object3D):string|null{for(const actor of this.actors){const root=this.objects.get(actor.id);if(root===object)return actor.id;let contains=false;root?.traverse(child=>{if(child===object)contains=true;});if(contains)return actor.id;}return null;}
  update(dt:number,player:Vec3,heightAt:(x:number,z:number)=>number,onAttack:(damage:number,sourceId:string,type?:DamageType)=>void,lineOfSight?:(actor:WildlifeActor,player:Vec3)=>boolean,raidTarget?:(actor:WildlifeActor,player:Vec3)=>WildlifeRaidTarget|null,onRaid?:(targetId:string,damage:number,actor:WildlifeActor)=>void,onShot?:(actor:WildlifeActor,hit:boolean,roll:number)=>void){
    this.frame++;const seen=player;if(this.sheltered)player={x:player.x,y:player.y,z:player.z+4000};this.tactics?.plan(dt,this.actors,player);const ground:FaunaGround={heightAt,surfaceAt:this.water?.surfaceAt??(()=>-1e3),swimming:this.water?.swimming??(()=>false)};
    for(const actor of this.actors){const object=this.objects.get(actor.id);if(actor.state==='dead'){this.fall(actor,object,dt,Math.hypot(seen.x-actor.position.x,seen.z-actor.position.z));this.raidAlarmSources.delete(actor.id);this.tactics?.forget(actor.id);continue;}const distance=Math.hypot(seen.x-actor.position.x,seen.z-actor.position.z);if(distance>100&&!actor.raid){if(object)object.visible=false;this.bearings.delete(actor.id);continue;}let canSeePlayer=true;if(actor.species==='islandScavenger'){actor.perceptionCooldown-=dt;if(actor.perceptionCooldown<=0){const dx=player.x-actor.position.x,dz=player.z-actor.position.z,forwardX=Math.sin(actor.yaw),forwardZ=Math.cos(actor.yaw),inView=!this.sheltered&&distance<.01||(dx*forwardX+dz*forwardZ)/distance>=.5;actor.canSeePlayer=distance<SPECIES.islandScavenger.aggro+5&&inView&&(lineOfSight?.(actor,player)??true);actor.blockedRaidDoor=!actor.canSeePlayer&&(actor.alerted||actor.angered)?raidTarget?.(actor,player)??undefined:undefined;actor.perceptionCooldown=.20+(actor.seed%51)/1000;}canSeePlayer=actor.canSeePlayer;if(canSeePlayer){actor.awareness=Math.min(1,actor.awareness+dt*(distance<8?.85:.42));if(actor.awareness>=1&&!actor.alerted){actor.alerted=true;shareScavengerAlarm(actor,this.actors,player);}actor.lastKnownPlayer.x=player.x;actor.lastKnownPlayer.y=player.y;actor.lastKnownPlayer.z=player.z;actor.memorySeconds=3.25;}else{actor.awareness=Math.max(0,actor.awareness-dt*.16);actor.memorySeconds=Math.max(0,actor.memorySeconds-dt);}}
      else if(distance<38&&(actor.angered||distance<Math.max(SPECIES[actor.species].aggro,SPECIES[actor.species].warn??0))){actor.perceptionCooldown-=dt;if(actor.perceptionCooldown<=0){actor.canSeePlayer=lineOfSight?.(actor,player)??true;actor.perceptionCooldown=.20+(actor.seed%51)/1000;}canSeePlayer=actor.canSeePlayer;}
      const beforeX=actor.position.x,beforeZ=actor.position.z,floor=actor.floor,/* whoever breaks into a base goes straight at it */tactics=actor.species==='islandScavenger'&&!actor.busy&&!actor.raid?.goal&&!actor.raid?.leave&&actor.state!=='raid'?this.tactics:null,moment=tactics&&{dt,player,eyes:{x:player.x,y:player.y+1.6,z:player.z},floor:floor??((p:Vec3)=>heightAt(p.x,p.z)),speed:SPECIES.islandScavenger.speed,radius:.4};
      if(tickOwnWay(actor,dt,player,ground,onAttack,canSeePlayer)){/* vipers, crocodiles and sharks have rules of their own */}else if(!moment||!tactics?.act(actor,moment))tickWildlife(actor,dt,player,floor?()=>floor(actor.position):heightAt,onAttack,canSeePlayer,(id,damage)=>onRaid?.(id,damage,actor),(hit,roll)=>onShot?.(actor,hit,roll));
      if(moment&&tactics){tactics.correct(actor,{x:beforeX,y:actor.position.y,z:beforeZ},this.actors,moment);actor.position.y=moment.floor(actor.position)+.05;}
      if(this.keepOut&&!actor.floor&&this.keepOut(actor.position)){actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;actor.wanderX=actor.home.x;actor.wanderZ=actor.home.z;}
      if(actor.slowed){actor.slowed=Math.max(0,actor.slowed-dt);actor.position.x=beforeX+(actor.position.x-beforeX)*.35;actor.position.z=beforeZ+(actor.position.z-beforeZ)*.35;if(!floor&&actor.species!=='shark')actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;}
      if(floor)actor.position.y=floor(actor.position)+.05;
      // A stroll ends at the rock and goes elsewhere next time.
      if(!floor&&this.solidAt&&actor.state==='wander'){const radius=SPECIES[actor.species].radius;if(this.solidAt(actor.position.x,actor.position.z,radius)&&!this.solidAt(beforeX,beforeZ,radius)){actor.position.x=beforeX;actor.position.z=beforeZ;actor.position.y=heightAt(beforeX,beforeZ)+.05;actor.wanderX=beforeX;actor.wanderZ=beforeZ;}}
      if(actor.species==='islandScavenger'&&actor.state==='raid'&&!this.raidAlarmSources.has(actor.id)){actor.alerted=true;actor.awareness=Math.max(actor.awareness,.5);shareScavengerAlarm(actor,this.actors,player);this.raidAlarmSources.add(actor.id);}else if(actor.state!=='raid')this.raidAlarmSources.delete(actor.id);actor.hitReaction=Math.max(0,actor.hitReaction-dt*4.2);if(object){
        const authored=this.authored.has(actor.id),human=actor.species==='islandScavenger';let bearing=this.bearings.get(actor.id);if(!bearing)this.bearings.set(actor.id,bearing={yaw:actor.yaw,pitch:0,owed:0});
        bearing.yaw=turnTowards(bearing.yaw,actor.yaw,dt,human?11:actor.state==='chase'||actor.state==='flee'||actor.state==='attack'?7.5:3.2);
        const slope=human||floor||distance>60?0:lean(actor,bearing.yaw,heightAt);bearing.pitch+=(slope-bearing.pitch)*Math.min(1,dt*7);
        object.visible=distance<=100;object.position.set(actor.position.x,actor.position.y-(authored?.05:0)+(authored&&!human?0:(actor.state==='attack'?Math.sin(actor.attackCooldown*7)*.018:0)+actor.hitReaction*.055+/* the simple deer has no gallop of its own */(!authored&&actor.species==='islandDeer'&&actor.state==='flee'?.025+Math.abs(Math.sin(actor.combatMoveTime*15+actor.seed*.0001))*.075:0)),actor.position.z);object.rotation.y=bearing.yaw+Math.PI;
        object.rotation.order='YXZ';object.rotation.x=bearing.pitch+(!authored&&actor.species==='islandDeer'&&actor.state==='flee'?Math.sin(actor.combatMoveTime*15+1)*.06:0)-actor.hitReaction*(authored&&!human?.05:.13)-(actor.state==='stagger'&&(!authored||human)?.2:0)+(this.tactics?.mode(actor.id)==='heal'?.24:0);object.rotation.z=actor.state==='stagger'&&(!authored||human)?((actor.seed&1)?1:-1)*.2:0;this.updateAuthored(actor,dt>0?Math.hypot(actor.position.x-beforeX,actor.position.z-beforeZ)/dt:0,dt,Math.hypot(actor.position.x-seen.x,actor.position.z-seen.z));}}
  }
  private cast:{actor:WildlifeActor;at:Vec3;yaw:number;state:WildlifeActor['state']}[]=[];
  /** The benchmark leads up to eight animals of the island round a place, always the same ones on the same ways; null sends them home. */
  parade(middle:Vec3|null,seconds=0,dt=0,heightAt?:(x:number,z:number)=>number,eye?:Vec3):void{
    if(!middle||!heightAt||!eye){for(const c of this.cast){Object.assign(c.actor.position,c.at);c.actor.yaw=c.yaw;c.actor.state=c.state;const o=this.objects.get(c.actor.id);o?.position.set(c.at.x,c.at.y,c.at.z);if(o)o.rotation.set(0,c.yaw+Math.PI,0);this.bearings.delete(c.actor.id);}this.cast=[];return;}
    if(!this.cast.length)this.cast=this.actors.filter(a=>a.state!=='dead'&&!['islandScavenger','shark','crocodile','snake'].includes(a.species)).sort((a,b)=>a.id<b.id?-1:1).slice(0,8).map(actor=>({actor,at:{...actor.position},yaw:actor.yaw,state:actor.state}));
    this.frame++;this.cast.forEach(({actor},k)=>{const r=1.4+k*.75,way=k%2?1:-1,pace=.8+k%3*.5,a=k*2.4+way*seconds*pace/r,x=middle.x+Math.cos(a)*r,z=middle.z+Math.sin(a)*r,o=this.objects.get(actor.id);actor.position.x=x;actor.position.z=z;actor.position.y=heightAt(x,z)+.05;actor.yaw=Math.atan2(-Math.sin(a)*way,Math.cos(a)*way);actor.state='wander';if(!o)return;o.visible=true;o.position.set(x,actor.position.y-.05,z);o.rotation.set(0,actor.yaw+Math.PI,0);this.updateAuthored(actor,pace,dt,Math.hypot(x-eye.x,z-eye.z));});
  }
  /** The menu and the benchmark do not move the animals; those far from the eye are left out as in the game, a little later. */
  showAround(eye:Vec3):void{for(const actor of this.actors){const object=this.objects.get(actor.id);if(object)object.visible=actor.state!=='dead'&&Math.hypot(eye.x-actor.position.x,eye.y-actor.position.y,eye.z-actor.position.z)<170;}}
  dispose(){
    // Each cloned actor owns its skeleton, and with it a bone texture on the graphics card.
    for(const id of this.authored.keys())this.objects.get(id)?.traverse(object=>{if(object instanceof THREE.SkinnedMesh)object.skeleton.dispose();});
    disposeGear();for(const object of this.objects.values())object.removeFromParent();for(const visual of this.authored.values())visual.mixer.stopAllAction();for(const geometry of this.geometries.values())geometry.dispose();for(const material of this.materials.values())material.dispose();if(this.authoredSources.length)disposeObject3DResources(this.authoredSources);this.authoredSources=[];this.scavengerModel=null;this.authored.clear();this.materials.clear();this.geometries.clear();this.objects.clear();this.raidAlarmSources.clear();this.bearings.clear();}
}

