import * as THREE from 'three';
import {seesRepeated} from '../../rendering/repeatedProps';
import {Environment} from '../../rendering/environment';
import {PlayerController} from '../../player/PlayerController';
import {GameSimulation} from '../../simulation/GameSimulation';
import {UI} from '../../ui/UI';
import {AudioMixer} from '../../audio/AudioMixer';
import {HeldItem} from '../../rendering/HeldItem';
import {ImpactFX} from '../../rendering/ImpactFX';
import {StructureRenderer} from '../../building/StructureRenderer';
import {structureGrade} from '../../building/grades';
import {ITEMS} from '../../items/definitions';
import {FIREARMS,consumeLoadedRound,firearmDoorDamage,firearmShotDirection,firearmSpreadScale,isFirearm,loadedRounds,roundsToLoad} from '../../combat/firearms';
import {itemCondition,maxDurability} from '../../combat/durability';
import {advanceArrow,arrowLaunchVelocity,bowStrength,segmentWildlifeHit,type ArrowFlight} from '../../combat/projectile';
import {WildlifeSystem,wildlifeBody,wildlifeDefinition,type WildlifeActor} from '../../combat/wildlife';
import type {ItemId,Screen,Settings,Vec3} from '../../core/types';

interface LiveArrow {flight:ArrowFlight;mesh:THREE.Group;strength:number}
/** What RangedCombat needs from the running game. */
export interface RangedCombatHost {
  readonly simulation:GameSimulation;
  readonly ui:UI;
  readonly audio:AudioMixer;
  cooldown:number;
  readonly camera:THREE.PerspectiveCamera;
  readonly groundMesh:THREE.Mesh;
  readonly structures:StructureRenderer;
  readonly environment:Environment;
  readonly wildlife:WildlifeSystem;
  readonly impactFx:ImpactFX;
  readonly settings:Settings;
  readonly held:HeldItem;
  readonly player:PlayerController;
  readonly screen:Screen;
  readonly scene:THREE.Scene;
  defeatWildlife(actor:WildlifeActor):void;
  damageStructure(id:string,amount:number):{ok:boolean;removedIds?:string[]};
  syncHeld(immediate?:boolean):void;
  emitCombatNoise(radius:number,memorySeconds:number):unknown;
  save(notify?:boolean,allowCreate?:boolean):boolean;
  activeItem():ItemId|null;
  syncWorldItems():void;
  /** Authored arrow along +X, or null while it is still loading. */
  arrowModel?():THREE.Object3D|null;
}
/** Bow and firearms: drawing, flight, hits and reloading. */
export class RangedCombat {
  private bowDrawStarted:number|null=null;private arrows:LiveArrow[]=[];
  private reloadRemaining=0;private reloadSlot=-1;private firearmShotSequence=0;
  private readonly ray=seesRepeated(new THREE.Raycaster());private readonly direction=new THREE.Vector3();
  private readonly arrowShaftGeometry=new THREE.CylinderGeometry(.012,.018,.72,6);private readonly arrowHeadGeometry=new THREE.ConeGeometry(.045,.14,6);
  private readonly arrowShaftMaterial=new THREE.MeshStandardMaterial({color:0x8e7957,roughness:.9});private readonly arrowHeadMaterial=new THREE.MeshStandardMaterial({color:0x858b83,roughness:.75,metalness:.35});
  constructor(private readonly host:RangedCombatHost){}
  get flying():number{return this.arrows.length;}
  get drawing():boolean{return this.bowDrawStarted!==null;}
  get drawAmount():number{return this.bowDrawStarted===null?0:Math.min(1,(performance.now()-this.bowDrawStarted)/1150);}
  get reloading():boolean{return this.reloadRemaining>0;}
  reloadProgress(item:ItemId|null):number{return this.reloadRemaining>0?1-this.reloadRemaining/(FIREARMS[item as keyof typeof FIREARMS]?.reloadSeconds??1):0;}
  /** An already drawn bow keeps its draw. */
  drawBow(startedAt=performance.now()){if(this.bowDrawStarted===null)this.host.arrowModel?.();this.bowDrawStarted??=startedAt;}
  /** Leaves no arrow behind when the world changes. */
  reset(){this.bowDrawStarted=null;for(const arrow of this.arrows)arrow.mesh.removeFromParent();this.arrows=[];}
  beginReload(){
    const slot=this.host.simulation.state.activeSlot,stack=this.host.simulation.state.inventory[slot],item=stack?.itemId;if(!stack||!isFirearm(item))return;
    const weapon=FIREARMS[item],missing=weapon.magazineSize-loadedRounds(stack,weapon),available=this.host.simulation.count(weapon.ammoItemId);
    if(this.reloadRemaining>0)return;if(missing<=0){this.host.ui.notify('Magazine is already full');return;}if(available<=0){this.host.ui.notify(`No ${ITEMS[weapon.ammoItemId].displayName.toLowerCase()} in reserve`);this.host.audio.play('error');return;}
    this.reloadSlot=slot;this.reloadRemaining=weapon.reloadSeconds;this.host.audio.combat('reload');this.host.ui.notify('Reloading salvage revolver · press Escape to pause');
  }
  fireFirearm(){
    if(this.host.cooldown>0||this.reloadRemaining>0)return;const slot=this.host.simulation.state.activeSlot,stack=this.host.simulation.state.inventory[slot];if(!stack||!isFirearm(stack.itemId))return;
    const weapon=FIREARMS[stack.itemId];if(!consumeLoadedRound(stack,weapon)){this.host.ui.notify('Empty magazine · press R to reload');this.host.audio.play('error');this.host.cooldown=.2;return;}
    const maxCondition=maxDurability(stack.itemId),spreadScale=firearmSpreadScale(itemCondition(stack),maxCondition),origin={x:this.host.camera.position.x,y:this.host.camera.position.y,z:this.host.camera.position.z};this.host.camera.getWorldDirection(this.direction);const forward={x:this.direction.x,y:this.direction.y,z:this.direction.z},obstructionObjects=[this.host.groundMesh,...this.host.structures.objects.values(),...this.host.environment.nodeObjects.values()],hits=new Map<WildlifeActor,{damage:number;point:Vec3;headshot:boolean}>(),doorHits=new Map<string,number>();let obstaclePoint:Vec3|null=null;
    for(let pellet=0;pellet<weapon.pellets;pellet++){
      const direction=firearmShotDirection(forward,this.firearmShotSequence++,weapon,spreadScale),to={x:origin.x+direction.x*weapon.range,y:origin.y+direction.y*weapon.range,z:origin.z+direction.z*weapon.range};this.ray.set(this.host.camera.position,new THREE.Vector3(direction.x,direction.y,direction.z));this.ray.far=weapon.range;const blocker=this.ray.intersectObjects(obstructionObjects,true)[0];
      let target:{actor:WildlifeActor;fraction:number;point:Vec3;headshot:boolean;damageMultiplier:number}|null=null;for(const actor of this.host.wildlife.actors){if(actor.state==='dead')continue;const hit=segmentWildlifeHit(origin,to,actor.position,actor.species==='islandScavenger'?.95:wildlifeBody(actor.species,.68,.55).height,actor.species==='islandScavenger'?.62:wildlifeBody(actor.species,.68,.55).radius,actor.species==='islandScavenger');if(hit.hit&&(!target||hit.fraction<target.fraction))target={actor,fraction:hit.fraction,point:hit.point,headshot:hit.zone==='head',damageMultiplier:hit.damageMultiplier};}
      if(target&&(!blocker||target.fraction*weapon.range<blocker.distance)){const distance=target.fraction*weapon.range,falloff=Math.max(.5,1-distance/weapon.range*.5),entry=hits.get(target.actor);if(entry){entry.damage+=weapon.damage*falloff*target.damageMultiplier;entry.headshot||=target.headshot;}else hits.set(target.actor,{damage:weapon.damage*falloff*target.damageMultiplier,point:target.point,headshot:target.headshot});}
      else if(blocker){const structureId=blocker.object.userData.structureId,structure=typeof structureId==='string'?this.host.simulation.state.structures.find(entry=>entry.id===structureId):undefined;if(structure?.pieceType==='door')doorHits.set(structure.id,(doorHits.get(structure.id)??0)+firearmDoorDamage(weapon,blocker.distance,structureGrade(structure)));if(!obstaclePoint)obstaclePoint={x:blocker.point.x,y:blocker.point.y,z:blocker.point.z};}
    }
    for(const [actor,hit] of hits){const result=actor.takeDamage({amount:Math.round(hit.damage),type:'projectile',sourceId:`player-${weapon.itemId}`});this.host.simulation.state.nodeChanges[actor.id]=result.healthAfter;this.host.impactFx.burst(hit.point,result.absorbed>0?'metal':'stone',result.absorbed>0?1.6:hit.headshot?1.48:1.05);if(hit.headshot)this.host.ui.notify(this.host.settings.language==='cs'?'Zásah do hlavy':'Headshot');if(result.killed)this.host.defeatWildlife(actor);}
    for(const [id,damage] of doorHits){const result=this.host.damageStructure(id,Math.max(1,Math.round(damage)));if(result.ok&&result.removedIds?.includes(id))this.host.ui.notify('Door breached · passage open');}
    if(!hits.size&&!doorHits.size&&obstaclePoint)this.host.impactFx.burst(obstaclePoint,'stone',.7);
    const broken=this.host.simulation.wearItem(slot,weapon.durabilityPerShot);if(broken)this.host.syncHeld();this.host.held.firearmShot();this.host.held.hit();this.host.held.impact();this.host.player.pitch=Math.min(1.45,this.host.player.pitch+weapon.recoil);this.host.audio.firearm(weapon.itemId==='fieldShotgun'?1.42:1);this.host.emitCombatNoise(weapon.itemId==='fieldShotgun'?48:36,5);this.host.cooldown=weapon.fireInterval;this.host.save(false,false);
  }
  releaseBow(){
    if(this.bowDrawStarted===null)return;const started=this.bowDrawStarted;this.bowDrawStarted=null;
    if(this.host.screen!=='playing'||this.host.activeItem()!=='bow')return;
    const bow=this.host.simulation.state.inventory[this.host.simulation.state.activeSlot],maxCondition=bow?maxDurability(bow.itemId):0,conditionScale=bow&&maxCondition>0?.55+.45*itemCondition(bow)/maxCondition:1;
    if(!this.host.simulation.removeItem('arrow',1)){this.host.ui.notify('No arrows left');this.host.audio.play('error');return;}
    const strength=bowStrength((performance.now()-started)/1000);this.host.camera.getWorldDirection(this.direction);
    const origin={x:this.host.camera.position.x+this.direction.x*.42,y:this.host.camera.position.y+this.direction.y*.42,z:this.host.camera.position.z+this.direction.z*.42};
    const velocity=arrowLaunchVelocity({x:this.direction.x,y:this.direction.y,z:this.direction.z},strength),mesh=new THREE.Group();
    const model=this.host.arrowModel?.();if(model){model.rotation.z=Math.PI/2;mesh.add(model);}
    else{const shaft=new THREE.Mesh(this.arrowShaftGeometry,this.arrowShaftMaterial),head=new THREE.Mesh(this.arrowHeadGeometry,this.arrowHeadMaterial);head.position.y=.39;mesh.add(shaft,head);}mesh.position.set(origin.x,origin.y,origin.z);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(velocity.x,velocity.y,velocity.z).normalize());this.host.scene.add(mesh);
    this.arrows.push({flight:{position:origin,velocity,age:0},mesh,strength:strength*conditionScale});const bowBroken=this.host.simulation.wearItem(this.host.simulation.state.activeSlot,1);if(bowBroken)this.host.syncHeld();this.host.held.hit();this.host.audio.combat('bow',strength);this.host.emitCombatNoise(10+strength*7,2.8);this.host.cooldown=.25;this.host.syncHeld();
  }
  private dropArrow(position:Vec3){this.host.simulation.state.drops.push({id:`drop-${this.host.simulation.state.nextId++}`,stack:{itemId:'arrow',count:1},position:{x:position.x,y:Math.max(this.host.environment.heightAt(position.x,position.z),position.y),z:position.z}});this.host.syncWorldItems();this.host.save(false,false);}
  updateArrows(dt:number){
    for(let i=this.arrows.length-1;i>=0;i--){const arrow=this.arrows[i]!,segment=advanceArrow(arrow.flight,dt),from=new THREE.Vector3(segment.from.x,segment.from.y,segment.from.z),to=new THREE.Vector3(segment.to.x,segment.to.y,segment.to.z),delta=to.clone().sub(from),length=delta.length();arrow.mesh.position.copy(to);if(length>1e-6){this.ray.set(from,delta.normalize());this.ray.far=length;arrow.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(arrow.flight.velocity.x,arrow.flight.velocity.y,arrow.flight.velocity.z).normalize());}
      let actorHit:{actor:WildlifeActor;fraction:number;point:Vec3;headshot:boolean;damageMultiplier:number}|null=null;
      for(const actor of this.host.wildlife.actors){if(actor.state==='dead')continue;const hit=segmentWildlifeHit(segment.from,segment.to,actor.position,wildlifeBody(actor.species,.62,0).height,wildlifeBody(actor.species,0,wildlifeDefinition(actor.species).radius*.88).radius,actor.species==='islandScavenger');if(hit.hit&&(!actorHit||hit.fraction<actorHit.fraction))actorHit={actor,fraction:hit.fraction,point:hit.point,headshot:hit.zone==='head',damageMultiplier:hit.damageMultiplier};}
      const blocker=length>1e-6?this.ray.intersectObjects([this.host.groundMesh,...this.host.structures.objects.values()],true)[0]:undefined;
      if(actorHit&&(!blocker||actorHit.fraction*length<blocker.distance)){const {actor,point,headshot,damageMultiplier}=actorHit,damage=actor.takeDamage({amount:Math.round((28+44*arrow.strength)*damageMultiplier),type:'projectile',sourceId:'player-arrow'});this.host.simulation.state.nodeChanges[actor.id]=damage.healthAfter;this.host.impactFx.burst(point,damage.absorbed>0?'metal':'fiber',damage.absorbed>0?1.6:headshot?1.3:.9);this.host.audio.combat('flesh',arrow.strength*(headshot?1.18:1),point);if(headshot)this.host.ui.notify(this.host.settings.language==='cs'?'Zásah do hlavy':'Headshot');if(damage.killed)this.host.defeatWildlife(actor);else this.host.save(false,false);arrow.flight.position=point;this.dropArrow(point);this.removeArrow(i);continue;}
      if(blocker||arrow.flight.age>7||to.y<=this.host.environment.heightAt(to.x,to.z)){const point=blocker?{x:blocker.point.x,y:blocker.point.y,z:blocker.point.z}:segment.to;this.host.impactFx.burst(point,'fiber',.45);this.dropArrow(point);this.removeArrow(i);}
    }
  }
  private removeArrow(index:number){this.arrows[index]!.mesh.removeFromParent();this.arrows.splice(index,1);}
  /** Finishes a reload when its time is up; changing the item in hand stops it. */
  updateReload(dt:number){
    if(this.reloadRemaining<=0)return;const slot=this.reloadSlot,stack=this.host.simulation.state.inventory[slot];if(slot!==this.host.simulation.state.activeSlot||!stack||!isFirearm(stack.itemId)){this.reloadRemaining=0;this.reloadSlot=-1;}else{this.reloadRemaining=Math.max(0,this.reloadRemaining-dt);if(this.reloadRemaining===0){const weapon=FIREARMS[stack.itemId],amount=roundsToLoad(stack,this.host.simulation.count(weapon.ammoItemId),weapon);if(amount>0&&this.host.simulation.removeItem(weapon.ammoItemId,amount)){stack.loadedAmmo=loadedRounds(stack,weapon)+amount;this.host.ui.notify(`Reloaded · ${loadedRounds(stack,weapon)} / ${weapon.magazineSize}`);this.host.save(false,false);}else this.host.ui.notify('Reload interrupted · no reserve ammunition');this.reloadSlot=-1;}}
  }
}
