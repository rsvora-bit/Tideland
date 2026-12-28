import {noteHit} from './combatLog';
import type {Tactics} from './ai/tactics';
import * as THREE from 'three';
import {modelWithoutSnow,withoutSnow} from '../rendering/snowCover';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {shareSkeletons} from '../rendering/shareSkeletons';
import {wildlifeClip} from '../rendering/envArt/worldArtCatalog';
import {disposeObject3DResources} from '../rendering/resourceOwnership';
import type {DamagePacket,DamageResult,Damageable,DamageType} from './damage';
import {resolveDamage} from './damage';
import type {Vec3,WorldGeneration} from '../core/types';
import type {StructureGrade} from '../core/types';
import {randomSource} from '../world/noise';

export type WildlifeSpecies='islandWolf'|'coastalBoar'|'islandScavenger'|'islandDeer'|'islandFox'|'islandHare'|'mountainGoat'|'brownBear';
export type WildlifeState='wander'|'investigate'|'chase'|'reposition'|'stagger'|'return'|'raid'|'attack'|'flee'|'dead';
export type ScavengerArchetype='scavenger'|'lookout'|'guard';
export interface WildlifeRaidTarget {id:string;position:Vec3}
export interface WildlifeActor extends Damageable {/** Set for a guard of a raised floor. */floor?:(p:Vec3)=>number;id:string;species:WildlifeSpecies;archetype?:ScavengerArchetype;state:WildlifeState;position:Vec3;health:number;maxHealth:number;yaw:number;angered:boolean;alerted:boolean;attackCooldown:number;shotSequence?:number;combatMoveTime:number;combatMoveDirection:number;wanderTime:number;wanderCycle:number;wanderPause:number;wanderX:number;wanderZ:number;hitReaction:number;staggerSeconds:number;perceptionCooldown:number;canSeePlayer:boolean;awareness:number;memorySeconds:number;lastKnownPlayer:Vec3;blockedRaidDoor?:WildlifeRaidTarget;/** Came for a base and goes away again: what it attacks now, or the way out. */raid?:{goal:WildlifeRaidTarget|null;leave?:Vec3;gone?:boolean};/** Seconds for which something holds its legs. */slowed?:number;/** Is led along a way and cannot choose where to go. */busy?:boolean;/** Has no room to step back, so he shoots from near as well. */cornered?:boolean;readonly home:Vec3;readonly seed:number}
/** A guard of a raised floor: `floor` keeps him on its free part and tells its height. */
export interface WildlifePost{id:string;archetype:ScavengerArchetype;position:Vec3;yaw:number;floor(p:Vec3):number}
export interface WildlifeSpawnContext {/** Guards that stand on something built. */posts?:readonly WildlifePost[];seed:number;generation:WorldGeneration;spawn:Vec3;halfSize:number;/** Adds hares, foxes, goats and bears. Bears come only to islands that were made with them. */fauna?:'varied'|'varied-with-bears';heightAt:(x:number,z:number)=>number;biomeAt:(x:number,z:number)=>string;temperatureAt?:(x:number,z:number)=>number;moistureAt?:(x:number,z:number)=>number;slopeAt?:(x:number,z:number)=>number;scavengerSites?:readonly Vec3[];nodeChanges?:Record<string,number>;/** Defeated animals join the list as dead, so that they can return later and nobody else's place shifts. */keepDefeated?:boolean;/** Rock that never goes away, `margin` metres around it included. Given only for islands whose animals keep out of it. */solidAt?:(x:number,z:number,margin:number)=>boolean}

const SPECIES:Record<WildlifeSpecies,{health:number;radius:number;scale:number;speed:number;damage:number;aggro:number;name:string;color:number;/** Strolling pace; the first species walk at 18 % of their speed. */stroll?:number}>={
  islandWolf:{health:78,radius:.64,scale:1.05,speed:3.25,damage:17,aggro:24,name:'Island wolf',color:0x696d69},
  coastalBoar:{health:92,radius:.72,scale:.95,speed:2.8,damage:13,aggro:0,name:'Coastal boar',color:0x735641},
  islandScavenger:{health:112,radius:.58,scale:1,speed:2.55,damage:12,aggro:21,name:'Island scavenger',color:0x71664c},
  islandDeer:{health:64,radius:.56,scale:1.08,speed:4.15,damage:0,aggro:0,name:'Island deer',color:0x927653},
  islandFox:{health:36,radius:.42,scale:.66,speed:4.6,damage:0,aggro:0,name:'Island fox',color:0xa35525,stroll:.58},
  islandHare:{health:14,radius:.32,scale:.46,speed:5.2,damage:0,aggro:0,name:'Island hare',color:0x7c684d,stroll:.42},
  mountainGoat:{health:72,radius:.6,scale:.98,speed:4,damage:0,aggro:0,name:'Mountain goat',color:0xb9ae98,stroll:.7},
  brownBear:{health:230,radius:.95,scale:1.42,speed:3.7,damage:27,aggro:13,name:'Brown bear',color:0x4a3021,stroll:.78},
};
/** Animals that run from the player: the distance that startles them, how long they keep running and their speed. */
const SHY:Partial<Record<WildlifeSpecies,{near:number;seconds:number;speed:number}>>={islandDeer:{near:15,seconds:3.8,speed:4.15},islandFox:{near:10,seconds:3.2,speed:4.6},islandHare:{near:8.5,seconds:2.6,speed:5.2},mountainGoat:{near:12,seconds:3.4,speed:4}};
/** Centre and radius of the body for shots and blows; the first species keep the values they always had. */
const BODY:Partial<Record<WildlifeSpecies,{height:number;radius:number}>>={islandFox:{height:.36,radius:.34},islandHare:{height:.2,radius:.24},mountainGoat:{height:.74,radius:.55},brownBear:{height:.92,radius:.86}};
export function wildlifeBody(species:WildlifeSpecies,height:number,radius:number):{height:number;radius:number}{return BODY[species]??{height,radius};}
/** Half width, height, front and back of the drawn body before its scale; the models look towards -z. */
const OUTLINE:Record<WildlifeSpecies,readonly [number,number,number,number]>={islandWolf:[.2,1.12,-.89,.76],coastalBoar:[.25,1.08,-1.04,.62],islandScavenger:[.36,1.82,-.28,.24],islandDeer:[.29,2.11,-.94,.66],islandFox:[.15,1,-.86,.98],islandHare:[.23,.96,-.61,.54],mountainGoat:[.23,1.37,-.88,.61],brownBear:[.29,.95,-.89,.59]};
/** What the crosshair can rest on, in the space of `WildlifeSystem.root()`. */
export const wildlifeShape=(species:WildlifeSpecies):THREE.Box3=>{const [half,top,front,back]=OUTLINE[species];return new THREE.Box3(new THREE.Vector3(-half,0,front),new THREE.Vector3(half,top,back));};
/** Fat of a killed animal. */
export const wildlifeFat=(species:WildlifeSpecies):number=>species==='brownBear'?4:species==='islandHare'||species==='islandScavenger'?0:species==='islandFox'?1:2;
/** Meat and hide of a killed animal. */
export function wildlifeYield(species:WildlifeSpecies):{rawMeat:number;hide:number}{return species==='islandDeer'?{rawMeat:2,hide:3}:species==='islandFox'?{rawMeat:1,hide:2}:species==='islandHare'?{rawMeat:1,hide:1}:species==='mountainGoat'?{rawMeat:3,hide:3}:species==='brownBear'?{rawMeat:6,hide:5}:{rawMeat:3,hide:2};}

type VariedSpecies='islandHare'|'islandFox'|'mountainGoat'|'brownBear';
/** How many groups live on an island and what ground each animal chooses. */
const HABITAT:Record<VariedSpecies,{groups:number;size:number;from:number;suits:(biome:string,height:number,slope:number)=>boolean}>={
  islandHare:{groups:9,size:1,from:46,suits:(biome,height,slope)=>slope<.36&&height>1.6&&(biome.includes('GRASS')||biome.includes('SNOW')&&height<60)},
  islandFox:{groups:5,size:1,from:64,suits:(biome,height,slope)=>slope<.42&&height>1.6&&(biome.includes('FOREST')||biome.includes('ARID')||biome.includes('GRASS')&&height>8)},
  mountainGoat:{groups:3,size:3,from:90,suits:(biome,height,slope)=>slope<.62&&height>26&&(biome.includes('ALPINE')||biome.includes('SNOW')||height>32)},
  brownBear:{groups:2,size:1,from:190,suits:(biome,height,slope)=>slope<.36&&height>3&&(biome.includes('FOREST')||biome.includes('MARSH'))},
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
  if(context.solidAt)for(const actor of actors){const margin=SPECIES[actor.species].radius+.3,solid=context.solidAt;leaveSolid(actor,context.heightAt,(x,z)=>solid(x,z,margin));}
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
    if(species==='brownBear'&&context.fauna!=='varied-with-bears')continue;const rule=HABITAT[species],random=randomSource((context.seed^Math.imul(index+1,0x51ab3f27))>>>0);let group=0;
    const suits=(x:number,z:number)=>{if(Math.abs(x)>margin||Math.abs(z)>margin)return false;const y=context.heightAt(x,z);return Number.isFinite(y)&&y>1.2&&rule.suits(context.biomeAt(x,z),y,context.slopeAt?.(x,z)??0);};
    for(let attempt=0;attempt<rule.groups*140&&group<rule.groups;attempt++){
      const x=(random()*2-1)*margin,z=(random()*2-1)*margin;if(Math.hypot(x-context.spawn.x,z-context.spawn.z)<rule.from||!suits(x,z))continue;
      if(species==='brownBear'&&context.scavengerSites?.some(site=>Math.hypot(site.x-x,site.z-z)<45))continue;
      for(let member=0;member<rule.size;member++){
        const angle=random()*Math.PI*2,away=member?2.5+random()*4:0,seed=Math.floor(random()*0x7fffffff),px=x+Math.cos(angle)*away,pz=z+Math.sin(angle)*away;if(member&&!suits(px,pz))continue;
        const id=`${species}-${context.seed}-${group}${member?`-${member}`:''}`,saved=context.nodeChanges?.[id];if(saved===0&&!context.keepDefeated)continue;
        actors.push(createAnimal(id,species,{x:px,y:context.heightAt(px,pz),z:pz},angle,seed,saved));}
      group++;
    }
  }
}
function createAnimal(id:string,species:WildlifeSpecies,position:Vec3,yaw:number,seed:number,saved:number|undefined):WildlifeActor{
  const maxHealth=SPECIES[species].health,health=Number.isFinite(saved)?Math.max(1,Math.min(maxHealth,saved!)):maxHealth;
  const actor:WildlifeActor={id,species,state:'wander',position:{...position},home:position,health,maxHealth,yaw,angered:false,alerted:false,attackCooldown:(seed%120)/100,combatMoveTime:0,combatMoveDirection:0,wanderTime:0,wanderCycle:0,wanderPause:0,wanderX:position.x,wanderZ:position.z,hitReaction:0,staggerSeconds:0,perceptionCooldown:(seed%251)/1000,canSeePlayer:false,awareness:0,memorySeconds:0,lastKnownPlayer:{...position},seed,
    takeDamage(packet:DamagePacket,mitigation=0):DamageResult{const result=resolveDamage(actor.health,actor.maxHealth,packet,mitigation);noteHit(actor.archetype??actor.species,result);actor.health=result.healthAfter;if(result.applied>0){actor.angered=true;actor.hitReaction=species==='brownBear'?.35:1;if(species!=='brownBear'&&!SHY[species]&&packet.type==='melee'&&packet.amount>=24)actor.staggerSeconds=Math.max(actor.staggerSeconds,.4);}if(result.killed)actor.state='dead';return result;}};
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
    if(actor.memorySeconds>0&&distance<64){const awayX=actor.position.x-player.x,awayZ=actor.position.z-player.z,awayLength=Math.hypot(awayX,awayZ)||1,homeX=actor.home.x-actor.position.x,homeZ=actor.home.z-actor.position.z,homeLength=Math.hypot(homeX,homeZ),steerX=awayX/awayLength+(homeLength>5?homeX/homeLength*.8:0),steerZ=awayZ/awayLength+(homeLength>5?homeZ/homeLength*.8:0),steerLength=Math.hypot(steerX,steerZ)||1,step=Math.min(shy.speed*dt,Math.max(.08,distance));actor.state='flee';actor.combatMoveTime+=dt;actor.yaw=Math.atan2(steerX,steerZ);actor.position.x+=steerX/steerLength*step;actor.position.z+=steerZ/steerLength*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;return;}
    if(distance>92){actor.state='wander';return;}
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
    const reach=actor.species==='brownBear'?2.05:1.55;if(distance<reach){actor.state='attack';if(actor.attackCooldown<=0){onAttack(spec.damage,actor.id);actor.attackCooldown=1.35;}}
    else {actor.state='chase';const step=Math.min(distance-reach+.3,spec.speed*dt);actor.position.x+=dx/distance*step;actor.position.z+=dz/distance*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;}
    return;
  }
  if(actor.species==='islandScavenger'&&hostile&&actor.memorySeconds<=0){actor.awareness=Math.max(0,actor.awareness-dt*.35);if(actor.awareness<.2&&!actor.angered)actor.alerted=false;}
  actor.state='wander';actor.wanderTime+=dt;
  const wanderInterval=4+actor.seed%4;if(actor.wanderTime>wanderInterval){actor.wanderTime-=wanderInterval;actor.wanderCycle++;const phase=actor.seed*.00001+actor.wanderCycle*2.399;actor.wanderX=actor.home.x+Math.sin(phase)*4;actor.wanderZ=actor.home.z+Math.cos(phase*.71)*4;actor.wanderPause=.42+(actor.seed%81)/100;}
  if(actor.wanderPause>0){actor.wanderPause=Math.max(0,actor.wanderPause-dt);actor.yaw+=Math.sin(actor.wanderCycle*2.17+actor.seed*.0001)*dt*.22;return;}
  const wx=actor.wanderX-actor.position.x,wz=actor.wanderZ-actor.position.z,wd=Math.hypot(wx,wz);
  if(wd>.22){const step=Math.min(wd,(spec.stroll??spec.speed*.18)*dt);actor.position.x+=wx/wd*step;actor.position.z+=wz/wd*step;actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;actor.yaw=Math.atan2(wx,wz);}
}

/** Built-in shape shown until (or unless) the model of a newer species is loaded. */
const SHAPE:Partial<Record<WildlifeSpecies,WildlifeSpecies>>={islandFox:'islandWolf',islandHare:'islandWolf',brownBear:'coastalBoar',mountainGoat:'islandDeer'};

export class WildlifeSystem {
  readonly actors:WildlifeActor[];
  private readonly objects=new Map<string,THREE.Object3D>();
  private readonly materials=new Map<string,THREE.MeshStandardMaterial>();
  private readonly geometries=new Map<string,THREE.BufferGeometry>();
  private readonly authored=new Map<string,{mixer:THREE.AnimationMixer;actions:Map<string,THREE.AnimationAction>;current:string|null;lods:THREE.Mesh[][];lod:number}>();
  private authoredSources:THREE.Object3D[]=[];private scavengerModel:{scene:THREE.Object3D;animations:readonly THREE.AnimationClip[]}|null=null;
  private readonly raidAlarmSources=new Set<string>();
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
    const key=this.geometryKey(actor),species=SHAPE[actor.species]??actor.species,cached=this.geometries.get(key);if(cached)return cached;
    const parts:THREE.BufferGeometry[]=[],coat=actor.archetype==='lookout'?0x635d4c:actor.archetype==='guard'?0x626a60:SPECIES[actor.species].color,bone=0xd0c2a2,dark=0x272a27;
    const add=(geometry:THREE.BufferGeometry,color:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,rotationZ=0)=>{const matrix=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,rotationZ)),new THREE.Vector3(sx,sy,sz));geometry.applyMatrix4(matrix);const base=new THREE.Color(color),position=geometry.getAttribute('position'),colors=new Float32Array(position.count*3);for(let i=0;i<position.count;i++){colors[i*3]=base.r;colors[i*3+1]=base.g;colors[i*3+2]=base.b;}geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(geometry);};
    const ellipsoid=(color:number,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>add(new THREE.SphereGeometry(1,16,12),color,x,y,z,sx,sy,sz);
    const tube=(points:THREE.Vector3[],radius:number,color:number)=>add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),8,radius,5,false),color,0,0,0,1,1,1);
    const facetedDodecahedron=()=>{const geometry=new THREE.DodecahedronGeometry(1,0);geometry.setIndex(Array.from({length:geometry.getAttribute('position').count},(_,index)=>index));return geometry;};
    if(species==='islandScavenger'){
      add(new THREE.CapsuleGeometry(.235,.34,5,10),coat,0,1.03,0,1,1,1);
      add(new THREE.SphereGeometry(.16,12,10),0x887c60,0,1.56,0,1,1,1);
      add(new THREE.CapsuleGeometry(.066,.12,3,8),0x766d58,0,1.405,0,1,1,1);
      add(new THREE.TorusGeometry(.132,.025,5,14),0x403f36,0,1.37,0,1,1,1);
      // Layered field clothing breaks up the smooth mannequin silhouette while
      // staying in the same shared, merged geometry for each scavenger role.
      add(new THREE.BoxGeometry(.32,.17,.25),0x49463c,0,.59,-.015,1,1,1);
      const collar=new THREE.TorusGeometry(.14,.035,5,12);collar.rotateX(Math.PI/2);add(collar,actor.archetype==='guard'?0x555b54:0x756449,0,1.40,0,1,1,1);
      add(new THREE.BoxGeometry(.038,.53,.052),0xb2935d,-.092,1.08,-.235,1,1,1,-.12);
      add(new THREE.BoxGeometry(.038,.53,.052),0xb2935d,.092,1.08,-.235,1,1,1,.12);
      add(new THREE.BoxGeometry(.12,.10,.025),0x76705b,0,.91,-.255,1,1,1);
      add(new THREE.BoxGeometry(.30,.29,.075),actor.archetype==='guard'?0x4b5048:0x393a34,0,1.02,-.14,1,1,1);
      add(new THREE.BoxGeometry(.29,.34,.15),actor.archetype==='guard'?0x605b4c:0x51483a,0,1.05,.19,1,1,1);
      add(new THREE.BoxGeometry(.052,.52,.035),0x6b604a,-.105,1.105,-.202,1,1,1,-.16);
      add(new THREE.BoxGeometry(.052,.52,.035),0x6b604a,.105,1.105,-.202,1,1,1,.16);
      add(new THREE.BoxGeometry(.31,.082,.04),0x302f2b,0,.82,-.204,1,1,1);
      add(new THREE.BoxGeometry(.115,.15,.075),0x75634a,-.145,1.09,-.225,1,1,1);
      add(new THREE.BoxGeometry(.115,.15,.075),0x635b47,.145,1.09,-.225,1,1,1);
      add(new THREE.BoxGeometry(.12,.035,.26),actor.archetype==='guard'?0x3f4640:0x282a27,-.13,.025,-.025,1,1,1);
      add(new THREE.BoxGeometry(.12,.035,.26),actor.archetype==='guard'?0x3f4640:0x282a27,.13,.025,-.025,1,1,1);
      const headwear=actor.archetype==='guard'?0x535e54:actor.archetype==='lookout'?0x4b5148:0x5c5545;
      add(new THREE.SphereGeometry(.18,12,8,0,Math.PI*2,0,Math.PI*.55),headwear,0,1.64,.012,1,1,1);
      add(new THREE.BoxGeometry(.34,.045,.22),headwear,0,1.625,-.075,1,1,1);
      if(actor.archetype==='guard'){
        add(new THREE.BoxGeometry(.23,.075,.028),0x46504a,0,1.565,-.149,1,1,1);
        add(new THREE.BoxGeometry(.16,.018,.012),0xa48c61,0,1.57,-.168,1,1,1);
      }else if(actor.archetype==='lookout'){
        add(new THREE.BoxGeometry(.24,.065,.032),0x343a35,0,1.585,-.148,1,1,1);
        add(new THREE.BoxGeometry(.075,.038,.012),0x879080,-.052,1.585,-.168,1,1,1);
        add(new THREE.BoxGeometry(.075,.038,.012),0x879080,.052,1.585,-.168,1,1,1);
      }else{
        add(new THREE.BoxGeometry(.23,.105,.035),0x514c40,0,1.405,-.139,1,1,1);
      }
      for(const side of [-1,1]){
        ellipsoid(actor.archetype==='guard'?0x687068:coat,side*.235,1.245,.005,.13,.145,.145);
        add(new THREE.CapsuleGeometry(.074,.40,4,8),coat,side*.34,1.00,0,1,1,1,side*-.08);
        add(new THREE.CapsuleGeometry(.058,.22,4,7),actor.archetype==='guard'?0x464c47:0x51483a,side*.35,.77,-.018,1,1,1,side*-.055);
        ellipsoid(0x343630,side*.35,.575,-.06,.068,.065,.067);
        add(new THREE.CapsuleGeometry(.09,.48,4,8),0x51483a,side*.13,.40,.015,1,1,1,side*-.025);
        add(new THREE.BoxGeometry(.18,.11,.24),dark,side*.13,.085,-.015,1,1,1);
        add(new THREE.BoxGeometry(.135,.10,.07),actor.archetype==='guard'?0x555b54:0x5f5948,side*.13,.36,-.115,1,1,1);
        add(new THREE.SphereGeometry(.032,8,6),0xc3a274,side*.066,1.58,-.137,1,1,1);
      }
      if(actor.archetype==='lookout'){
        add(new THREE.TorusGeometry(.42,.034,7,20,Math.PI*1.42),0xa77a40,.39,1.08,-.24,1,1,1);
        add(new THREE.CylinderGeometry(.012,.012,.82,5),0x30332f,.39,1.08,-.24,1,1,1);
        add(new THREE.BoxGeometry(.11,.20,.12),0x4a5149,.23,1.02,-.24,1,1,1);
      }else if(actor.archetype==='guard'){
        // Faceted shoulder and knee plates break the mannequin-like capsule
        // silhouette while staying inside the role's single merged mesh.
        add(new THREE.CylinderGeometry(1,1,1,8,1),0x73796d,0,1.055,-.235,.17,.185,.065);
        add(new THREE.BoxGeometry(.30,.075,.055),0x515950,0,.91,-.255,1,1,1);
        for(const side of [-1,1]){
          add(facetedDodecahedron(),0x7a8275,side*.245,1.30,-.045,.145,.11,.15,side*-.16);
          add(new THREE.BoxGeometry(.09,.105,.065),side<0?0x514c40:0x625a48,side*.13,.925,-.275,1,1,1);
          add(new THREE.BoxGeometry(.075,.17,.045),0x555d55,side*.13,.43,-.14,1,1,1);
          add(facetedDodecahedron(),0x747c70,side*.13,.38,-.16,.09,.09,.045,side*-.08);
        }
        add(new THREE.BoxGeometry(.06,.06,.035),0xb08a4b,0,1.19,-.297,1,1,1);
        add(new THREE.BoxGeometry(.055,.31,.09),0x3e4642,-.12,1.05,-.23,1,1,1);
        add(new THREE.BoxGeometry(.055,.31,.09),0x3e4642,.12,1.05,-.23,1,1,1);
        add(new THREE.BoxGeometry(.10,.09,.34),0x292d2c,.40,1.08,-.30,1,1,1);
        add(new THREE.BoxGeometry(.045,.05,.62),0x363a37,.40,1.08,-.66,1,1,1);
        add(new THREE.BoxGeometry(.11,.12,.18),0x454b47,.40,1.08,.02,1,1,1);
        add(new THREE.BoxGeometry(.13,.19,.17),0x514d42,.22,1.01,-.30,1,1,1);
      }
    } else if(species==='islandDeer'){
      ellipsoid(coat,0,.83,.02,.34,.40,.60);
      ellipsoid(0xc6ad8b,0,.64,.055,.235,.17,.43);
      ellipsoid(0x896b4d,0,.92,-.28,.22,.25,.27);
      const neck=new THREE.CapsuleGeometry(.125,.30,4,8);neck.rotateX(-.42);add(neck,coat,0,1.10,-.34,1,1,1);
      ellipsoid(coat,0,1.36,-.53,.15,.15,.16);
      ellipsoid(0xc6ad8b,0,1.315,-.635,.088,.061,.10);
      const muzzle=new THREE.CylinderGeometry(.035,.072,.19,8,1);muzzle.rotateX(-Math.PI/2);add(muzzle,0xb99a76,0,1.31,-.69,1,1,1);
      ellipsoid(0x29231f,0,1.31,-.786,.033,.023,.027);
      for(const side of [-1,1]){
        add(new THREE.CapsuleGeometry(.055,.48,4,7),coat,side*.17,.34,-.34,1,1,1,side*-.035);
        add(new THREE.CapsuleGeometry(.05,.42,4,7),coat,side*.17,.34,.34,1,1,1,side*.035);
        ellipsoid(0xd5c2a0,side*.17,.75,-.01,.075,.14,.37);
        ellipsoid(dark,side*.075,1.39,-.653,.018,.021,.018);
        // Broad, pointed ears and a branched rack give the stag a readable
        // outline at gameplay distance while remaining part of its one mesh.
        ellipsoid(0x8e6c4e,side*.17,1.465,-.425,.13,.045,.072);
        ellipsoid(0xc29e78,side*.18,1.47,-.438,.085,.022,.045);
        const antler=(coords:ReadonlyArray<readonly [number,number,number]>,radius:number,color:number)=>tube(coords.map(([x,y,z])=>new THREE.Vector3(side*x,y,z)),radius,color);
        antler([[.075,1.49,-.49],[.105,1.61,-.50],[.20,1.66,-.49],[.29,1.80,-.46]],.019,0x765b40);
        antler([[.105,1.61,-.50],[.10,1.74,-.49],[.12,1.86,-.47]],.014,0x806447);
        antler([[.19,1.65,-.49],[.22,1.78,-.47],[.26,1.92,-.44]],.013,0x806447);
        antler([[.275,1.77,-.46],[.34,1.82,-.44],[.365,1.90,-.42]],.012,0x927553);
        const hoof=new THREE.SphereGeometry(1,8,6);add(hoof,0x332e27,side*.17,.075,-.36,.06,.075,.085);
        const rearHoof=new THREE.SphereGeometry(1,8,6);add(rearHoof,0x332e27,side*.17,.075,.33,.06,.075,.085);
      }
      ellipsoid(coat,0,.94,.62,.09,.105,.16);ellipsoid(0xe0d0b5,0,.96,.75,.055,.065,.07);
    } else {
      const wolf=species==='islandWolf';
      // Give the two common animals distinct mass and posture while keeping one
      // shared merged mesh per species. Their gameplay capsules remain untouched.
      ellipsoid(coat,0,wolf?.69:.68,.015,wolf?.31:.39,wolf?.31:.39,wolf?.76:.66);
      ellipsoid(wolf?0x62645f:0x684b39,0,wolf?.77:.73,-.32,wolf?.27:.36,wolf?.30:.34,wolf?.32:.42);
      ellipsoid(wolf?0x77766e:0x765841,0,.70,.35,wolf?.30:.31,wolf?.32:.34,wolf?.32:.37);
      ellipsoid(coat,0,.80,-.51,wolf?.235:.30,wolf?.23:.27,wolf?.27:.34);
      ellipsoid(wolf?0xa4a096:0x80654e,0,.50,-.22,wolf?.215:.27,wolf?.15:.18,wolf?.42:.45);
      for(const x of [-.20,.20]){
        if(wolf){
          const ear=new THREE.ConeGeometry(.09,.23,7);add(ear,0x555650,x,1.075,-.49,1,1,1,x<0?-.10:.10);
          ellipsoid(0x87857c,x*.70,.83,-.595,.044,.038,.024);
          ellipsoid(dark,x*.70,.835,-.614,.018,.020,.012);
        }else{
          const outerEar=new THREE.ConeGeometry(.12,.27,7,1);add(outerEar,0x745541,x*1.18,1.02,-.48,1,.90,.58,x<0?-.42:.42);
          const innerEar=new THREE.ConeGeometry(.067,.17,7,1);add(innerEar,0x9a6b56,x*1.18,1.025,-.525,1,.88,.32,x<0?-.42:.42);
          // Eyes sit on the cheek silhouette so they remain visible from a
          // gameplay camera without bright cartoon highlights.
          ellipsoid(0x352b24,x*1.40,.81,-.626,.061,.052,.034);
          ellipsoid(0x987342,x*1.48,.816,-.646,.034,.036,.024);
          ellipsoid(0x171614,x*1.60,.818,-.665,.019,.025,.018);
          tube([
            new THREE.Vector3(x*.96,.565,-.745),
            new THREE.Vector3(x*1.10,.62,-.815),
            new THREE.Vector3(x*1.24,.745,-.855),
            new THREE.Vector3(x*1.30,.865,-.82),
          ],.034,bone);
        }
      }
      if(wolf){
        const muzzle=new THREE.CylinderGeometry(.07,.14,.28,8,1);muzzle.rotateX(-Math.PI/2);add(muzzle,0x62645f,0,.75,-.76,1,1,1);
        ellipsoid(dark,0,.75,-.92,.064,.05,.062);
        for(const x of [-.045,.045])ellipsoid(0x241f1b,x,.735,-.964,.014,.012,.008);
        ellipsoid(coat,0,.78,.66,.075,.08,.24);
        ellipsoid(0xb0aaa0,0,.48,-.43,.22,.16,.22);
      }else{
        ellipsoid(0x57473c,0,.64,-.79,.245,.145,.19);
        ellipsoid(0x302c28,0,.68,-.975,.118,.075,.052);
        // A low, weather-darkened mantle and short backward-leaning bristles
        // break up the smooth toy-like back while staying in the merged mesh.
        ellipsoid(0x725540,0,.90,-.01,.29,.105,.47);
        for(let tuft=0;tuft<8;tuft++){
          const z=-.39+tuft*.105,top=.91+.12*Math.sqrt(Math.max(.12,1-(z/.48)**2)),bristle=new THREE.ConeGeometry(.029,.13,5,1);
          bristle.rotateX(.32);add(bristle,tuft%3===0?0x594438:0x604a3c,tuft%2?-.012:.012,top+.045,z,1,1,1);
        }
        const tail=new THREE.CatmullRomCurve3([
          new THREE.Vector3(0,.82,.54),new THREE.Vector3(.025,.96,.68),
          new THREE.Vector3(.12,1.04,.78),new THREE.Vector3(.19,1.00,.82),
          new THREE.Vector3(.17,.91,.79),new THREE.Vector3(.12,.89,.73),
        ]);
        add(new THREE.TubeGeometry(tail,14,.026,5,false),0x514034,0,0,0,1,1,1);
        for(const x of [-.055,.055])ellipsoid(0x171614,x,.685,-1.018,.018,.014,.008);
        for(let tuft=0;tuft<3;tuft++){
          const bristle=new THREE.ConeGeometry(.052,.16,5);bristle.rotateX(.34);
          add(bristle,tuft===1?0x40352e:0x493b32,0,.965,.16+tuft*.17,1,1,1);
        }
      }
      for(const x of [-.23,.23])for(const z of [-.42,.42]){
        add(new THREE.CapsuleGeometry(wolf?.064:.072,wolf?.38:.29,3,6),coat,x,wolf?.28:.31,z,1,1,1);
        ellipsoid(wolf?0x4b4d49:0x574336,x,.075,z-(z<0?.035:-.01),.084,.075,.12);
      }
    }
    const geometry=mergeGeometries(parts,false);for(const part of parts)part.dispose();if(!geometry)throw new Error('Could not combine wildlife model geometry');geometry.computeBoundingSphere();this.geometries.set(key,geometry);
    let material=this.materials.get(key);if(!material){material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94});withoutSnow(material);this.materials.set(key,material);}return geometry;
  }
  private createModel(actor:WildlifeActor){const key=this.geometryKey(actor),mesh=new THREE.Mesh(this.geometryFor(actor),this.materials.get(key)!);mesh.scale.setScalar(SPECIES[actor.species].scale);mesh.position.set(actor.position.x,actor.position.y,actor.position.z);mesh.rotation.y=actor.yaw+Math.PI;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=true;return mesh;}
  /** Its own copy of the model of the species, with the gear of its role. */
  private dressed(actor:WildlifeActor,source:{scene:THREE.Object3D;animations:readonly THREE.AnimationClip[]}):{root:THREE.Object3D;mixer:THREE.AnimationMixer;actions:Map<string,THREE.AnimationAction>;lods:THREE.Mesh[][]}{
    const root=cloneSkinned(source.scene);shareSkeletons(root);root.name=`V4 wildlife ${actor.species} ${actor.id}`;root.scale.setScalar(SPECIES[actor.species].scale);root.position.set(actor.position.x,actor.position.y,actor.position.z);root.rotation.y=actor.yaw+Math.PI;
    const lods:THREE.Mesh[][]=[[],[],[]];
    // The file holds every detail level and, for scavengers, the gear of every role: `species__lodN__slot[__role]`.
    root.traverse(object=>{object.userData.wildlifeActorId=actor.id;if(!(object instanceof THREE.Mesh))return;const [,level,,role,look]=object.name.split('__'),lod=level?Number(level.slice(3)):0;object.receiveShadow=true;object.castShadow=lod===0;
      if(role&&role!==(actor.archetype??'scavenger')||look&&look!==personLook(actor.id)){object.visible=false;return;}object.visible=lod===0;lods[lod]?.push(object);});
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
  /** Somebody who came later: a raider. */
  add(actor:WildlifeActor):THREE.Object3D{
    this.actors.push(actor);let root:THREE.Object3D;
    if(this.scavengerModel&&this.authored.size){const {root:own,mixer,actions,lods}=this.dressed(actor,this.scavengerModel);root=own;this.authored.set(actor.id,{mixer,actions,current:null,lods,lod:0});}else root=this.createModel(actor);
    this.objects.set(actor.id,root);this.scene.add(root);return root;
  }
  /** Takes away somebody added by `add`. The people and animals of the island stay in the list even when they are dead. */
  remove(id:string):void{
    const at=this.actors.findIndex(actor=>actor.id===id&&actor.raid);if(at<0)return;this.actors.splice(at,1);const root=this.objects.get(id);root?.removeFromParent();
    root?.traverse(object=>{if(object instanceof THREE.SkinnedMesh)object.skeleton.dispose();});this.authored.get(id)?.mixer.stopAllAction();this.authored.delete(id);this.objects.delete(id);this.raidAlarmSources.delete(id);
  }
  private updateAuthored(actor:WildlifeActor,speed:number,dt:number,distance:number):void{
    const visual=this.authored.get(actor.id);if(!visual)return;
    const lod=distance<22+(visual.lod===0?2:0)?0:distance<60+(visual.lod<=1?4:0)?1:2;if(lod!==visual.lod&&visual.lods[lod]!.length){visual.lod=lod;visual.lods.forEach((meshes,level)=>{for(const mesh of meshes)mesh.visible=level===lod;});}
    const weapon=actor.species==='islandScavenger'?(actor.archetype==='guard'?'rifle':actor.archetype==='lookout'?'bow':'melee'):'melee';
    const intent=wildlifeClip(actor.species,actor.state,speed,weapon),clip=visual.actions.has(intent.clip)?intent.clip:visual.actions.has('idle')?'idle':'forage';
    if(visual.current!==clip){visual.actions.get(visual.current??'')?.fadeOut(.16);const action=visual.actions.get(clip);if(action){action.reset();action.enabled=true;action.setLoop(intent.loop?THREE.LoopRepeat:THREE.LoopOnce,intent.loop?Infinity:1);action.clampWhenFinished=!intent.loop;action.fadeIn(.16).play();visual.current=clip;}}
    const active=visual.actions.get(visual.current??'');if(active){active.timeScale=intent.timeScale;/* aiming holds the first picture of the shot; the shot then runs from there */if(this.tactics?.aiming(actor.id)&&(clip==='fire_rifle'||clip==='fire_bow')){active.paused=false;active.enabled=true;active.time=0;active.timeScale=0;if(!active.isRunning())active.play();}}
    visual.mixer.update(dt);
  }
  /** First authored mesh for ray/interaction registration. Use root() for visibility or transforms. */
  object(id:string):THREE.Mesh|null{const root=this.objects.get(id);if(!root)return null;if(root instanceof THREE.Mesh)return root;let mesh:THREE.Mesh|null=null;root.traverse(child=>{if(!mesh&&child instanceof THREE.Mesh)mesh=child;});return mesh;}
  root(id:string):THREE.Object3D|null{return this.objects.get(id)??null;}
  actorIdForObject(object:THREE.Object3D):string|null{for(const actor of this.actors){const root=this.objects.get(actor.id);if(root===object)return actor.id;let contains=false;root?.traverse(child=>{if(child===object)contains=true;});if(contains)return actor.id;}return null;}
  update(dt:number,player:Vec3,heightAt:(x:number,z:number)=>number,onAttack:(damage:number,sourceId:string,type?:DamageType)=>void,lineOfSight?:(actor:WildlifeActor,player:Vec3)=>boolean,raidTarget?:(actor:WildlifeActor,player:Vec3)=>WildlifeRaidTarget|null,onRaid?:(targetId:string,damage:number,actor:WildlifeActor)=>void,onShot?:(actor:WildlifeActor,hit:boolean,roll:number)=>void){
    this.tactics?.plan(dt,this.actors,player);
    for(const actor of this.actors){const object=this.objects.get(actor.id);if(actor.state==='dead'){if(object)object.visible=false;this.raidAlarmSources.delete(actor.id);this.tactics?.forget(actor.id);continue;}const distance=Math.hypot(player.x-actor.position.x,player.z-actor.position.z);if(distance>100&&!actor.raid){if(object)object.visible=false;continue;}let canSeePlayer=true;if(actor.species==='islandScavenger'){actor.perceptionCooldown-=dt;if(actor.perceptionCooldown<=0){const dx=player.x-actor.position.x,dz=player.z-actor.position.z,forwardX=Math.sin(actor.yaw),forwardZ=Math.cos(actor.yaw),inView=distance<.01||(dx*forwardX+dz*forwardZ)/distance>=.5;actor.canSeePlayer=distance<SPECIES.islandScavenger.aggro+5&&inView&&(lineOfSight?.(actor,player)??true);actor.blockedRaidDoor=!actor.canSeePlayer&&(actor.alerted||actor.angered)?raidTarget?.(actor,player)??undefined:undefined;actor.perceptionCooldown=.20+(actor.seed%51)/1000;}canSeePlayer=actor.canSeePlayer;if(canSeePlayer){actor.awareness=Math.min(1,actor.awareness+dt*(distance<8?.85:.42));if(actor.awareness>=1&&!actor.alerted){actor.alerted=true;shareScavengerAlarm(actor,this.actors,player);}actor.lastKnownPlayer.x=player.x;actor.lastKnownPlayer.y=player.y;actor.lastKnownPlayer.z=player.z;actor.memorySeconds=3.25;}else{actor.awareness=Math.max(0,actor.awareness-dt*.16);actor.memorySeconds=Math.max(0,actor.memorySeconds-dt);}}
      else if(distance<38&&(actor.angered||distance<SPECIES[actor.species].aggro)){actor.perceptionCooldown-=dt;if(actor.perceptionCooldown<=0){actor.canSeePlayer=lineOfSight?.(actor,player)??true;actor.perceptionCooldown=.20+(actor.seed%51)/1000;}canSeePlayer=actor.canSeePlayer;}
      const beforeX=actor.position.x,beforeZ=actor.position.z,floor=actor.floor,/* whoever breaks into a base goes straight at it */tactics=actor.species==='islandScavenger'&&!actor.busy&&!actor.raid?.goal&&!actor.raid?.leave&&actor.state!=='raid'?this.tactics:null,moment=tactics&&{dt,player,eyes:{x:player.x,y:player.y+1.6,z:player.z},floor:floor??((p:Vec3)=>heightAt(p.x,p.z)),speed:SPECIES.islandScavenger.speed,radius:.4};
      if(!moment||!tactics?.act(actor,moment))tickWildlife(actor,dt,player,floor?()=>floor(actor.position):heightAt,onAttack,canSeePlayer,(id,damage)=>onRaid?.(id,damage,actor),(hit,roll)=>onShot?.(actor,hit,roll));
      if(moment&&tactics){tactics.correct(actor,{x:beforeX,y:actor.position.y,z:beforeZ},this.actors,moment);actor.position.y=moment.floor(actor.position)+.05;}
      if(actor.slowed){actor.slowed=Math.max(0,actor.slowed-dt);actor.position.x=beforeX+(actor.position.x-beforeX)*.35;actor.position.z=beforeZ+(actor.position.z-beforeZ)*.35;if(!floor)actor.position.y=heightAt(actor.position.x,actor.position.z)+.05;}
      if(floor)actor.position.y=floor(actor.position)+.05;
      // A stroll ends at the rock and goes elsewhere next time.
      if(!floor&&this.solidAt&&actor.state==='wander'){const radius=SPECIES[actor.species].radius;if(this.solidAt(actor.position.x,actor.position.z,radius)&&!this.solidAt(beforeX,beforeZ,radius)){actor.position.x=beforeX;actor.position.z=beforeZ;actor.position.y=heightAt(beforeX,beforeZ)+.05;actor.wanderX=beforeX;actor.wanderZ=beforeZ;}}
      if(actor.species==='islandScavenger'&&actor.state==='raid'&&!this.raidAlarmSources.has(actor.id)){actor.alerted=true;actor.awareness=Math.max(actor.awareness,.5);shareScavengerAlarm(actor,this.actors,player);this.raidAlarmSources.add(actor.id);}else if(actor.state!=='raid')this.raidAlarmSources.delete(actor.id);actor.hitReaction=Math.max(0,actor.hitReaction-dt*4.2);const gallopPhase=actor.species==='islandDeer'&&actor.state==='flee'?actor.combatMoveTime*15+actor.seed*.0001:0,gallopLift=gallopPhase?.025+Math.abs(Math.sin(gallopPhase))*.075:0;if(object){object.visible=distance<=100;object.position.set(actor.position.x,actor.position.y+(actor.state==='attack'?Math.sin(actor.attackCooldown*7)*.018:0)+actor.hitReaction*.055+gallopLift,actor.position.z);object.rotation.y=actor.yaw+Math.PI;object.rotation.x=-actor.hitReaction*.13-(actor.state==='stagger'?.2:0)+(this.tactics?.mode(actor.id)==='heal'?.24:0)+(gallopPhase?Math.sin(gallopPhase+1)*.06:0);object.rotation.z=actor.state==='stagger'?((actor.seed&1)?1:-1)*.2:0;this.updateAuthored(actor,dt>0?Math.hypot(actor.position.x-beforeX,actor.position.z-beforeZ)/dt:0,dt,Math.hypot(actor.position.x-player.x,actor.position.z-player.z));}}
  }
  /** The menu and the benchmark do not move the animals; those far from the eye are left out as in the game, a little later. */
  showAround(eye:Vec3):void{for(const actor of this.actors){const object=this.objects.get(actor.id);if(object)object.visible=actor.state!=='dead'&&Math.hypot(eye.x-actor.position.x,eye.y-actor.position.y,eye.z-actor.position.z)<170;}}
  dispose(){
    // Each cloned actor owns its skeleton, and with it a bone texture on the graphics card.
    for(const id of this.authored.keys())this.objects.get(id)?.traverse(object=>{if(object instanceof THREE.SkinnedMesh)object.skeleton.dispose();});
    for(const object of this.objects.values())object.removeFromParent();for(const visual of this.authored.values())visual.mixer.stopAllAction();for(const geometry of this.geometries.values())geometry.dispose();for(const material of this.materials.values())material.dispose();if(this.authoredSources.length)disposeObject3DResources(this.authoredSources);this.authoredSources=[];this.scavengerModel=null;this.authored.clear();this.materials.clear();this.geometries.clear();this.objects.clear();this.raidAlarmSources.clear();}
}

export const wildlifeDefinition=(species:WildlifeSpecies)=>SPECIES[species];
