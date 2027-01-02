import {layDrop} from '../../simulation/drops';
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
import {aimOf,hasAttachment,shotNoise,shotWear} from '../../combat/attachments';
import {FIREARMS,consumeLoadedRound,firearmDoorDamage,firearmShotDirection,firearmSpreadScale,isFirearm,loadedRounds,roundsToLoad} from '../../combat/firearms';
import {itemCondition,maxDurability} from '../../combat/durability';
import {advanceArrow,arrowLaunchVelocity,bowStrength,segmentWildlifeHit,type ArrowFlight} from '../../combat/projectile';
import {WildlifeSystem,wildlifeBody,wildlifeDefinition,type WildlifeActor} from '../../combat/wildlife';
import {CASES,surfaceOfNames,type Ballistics,type Struck} from './Ballistics';
import type {ItemId,Screen,Settings,Vec3} from '../../core/types';

interface LiveArrow {flight:ArrowFlight;mesh:THREE.Group;strength:number;/** A bolt of a crossbow; an arrow of a bow counts from its draw. */damage?:number}
/** What RangedCombat needs from the running game. */
/** Is this a level of detail of a landmark that is not drawn now? A ray finds it all the same, and nothing unseen may stop a shot. */
export function hiddenLevel(object:THREE.Object3D,landmarks:THREE.Object3D|undefined):boolean{let hidden=false;for(let o:THREE.Object3D|null=object;o;o=o.parent){if(o===landmarks)return hidden;hidden||=!o.visible;}return false;}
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
  readonly ballistics?:Ballistics;
  /** Landmarks, whose walls stop a shot too. */
  readonly landmarks?:THREE.Object3D;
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
  /** How far the weapon is raised to the eye, 0-1. */
  aiming():number;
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
  /** An automatic weapon goes on for as long as the button is held; an empty one clicks only once. */
  holdTrigger(){const stack=this.host.simulation.state.inventory[this.host.simulation.state.activeSlot];if(stack&&isFirearm(stack.itemId)&&FIREARMS[stack.itemId].auto&&loadedRounds(stack,FIREARMS[stack.itemId])>0)this.fireFirearm();}
  /** Seconds until the action is worked after a shot, and until rapid fire is saved. */
  private cycleIn=0;private saveIn=0;
  private stopReload(){this.reloadRemaining=0;this.reloadSlot=-1;}
  reloadProgress(item:ItemId|null):number{return this.reloadRemaining>0?1-this.reloadRemaining/(FIREARMS[item as keyof typeof FIREARMS]?.reloadSeconds??1):0;}
  /** An already drawn bow keeps its draw. */
  drawBow(startedAt=performance.now()){if(this.bowDrawStarted===null)this.host.arrowModel?.();this.bowDrawStarted??=startedAt;}
  /** Leaves no arrow behind when the world changes. */
  reset(){this.bowDrawStarted=null;this.cycleIn=this.saveIn=0;this.stopReload();for(const arrow of this.arrows)arrow.mesh.removeFromParent();this.arrows=[];}
  beginReload(){
    const slot=this.host.simulation.state.activeSlot,stack=this.host.simulation.state.inventory[slot],item=stack?.itemId;if(!stack||!isFirearm(item))return;
    const weapon=FIREARMS[item],missing=weapon.magazineSize-loadedRounds(stack,weapon),available=this.host.simulation.count(weapon.ammoItemId);
    if(this.reloadRemaining>0)return;if(missing<=0){this.host.ui.notify('Magazine is already full');return;}if(available<=0){this.host.ui.notify(`No ${ITEMS[weapon.ammoItemId].displayName.toLowerCase()} in reserve`);this.host.audio.play('error');return;}
    const spent=CASES[item];if(spent?.when==='reload'&&missing>0)this.host.ballistics?.eject(spent.kind,Math.min(6,missing));this.reloadSlot=slot;this.reloadRemaining=weapon.reloadSeconds;if(item==='salvageRevolver'||item==='fieldShotgun'||item==='pipeShotgun')this.host.audio.combat('reload');else this.host.audio.emit({cueId:weapon.single?'combat.shell':weapon.boltSpeed?'combat.crank':'combat.magazine'});this.host.ui.notify(`Reloading · ${ITEMS[item].displayName}`);
  }
  fireFirearm(){
    if(this.host.cooldown>0)return;const slot=this.host.simulation.state.activeSlot,stack=this.host.simulation.state.inventory[slot];if(!stack||!isFirearm(stack.itemId))return;
    const weapon=FIREARMS[stack.itemId];if(this.reloadRemaining>0){/* a tube can be fired half full */if(!weapon.single||loadedRounds(stack,weapon)<=0)return;this.stopReload();}if(!consumeLoadedRound(stack,weapon)){this.host.ui.notify('Empty magazine · press R to reload');this.host.audio.play('error');this.host.cooldown=.2;return;}
    const maxCondition=maxDurability(stack.itemId),aim=aimOf(stack)!,raised=this.host.aiming(),spreadScale=firearmSpreadScale(itemCondition(stack),maxCondition)*(1+(aim.spread-1)*raised),origin={x:this.host.camera.position.x,y:this.host.camera.position.y,z:this.host.camera.position.z};this.host.camera.getWorldDirection(this.direction);const forward={x:this.direction.x,y:this.direction.y,z:this.direction.z},obstructionObjects=[this.host.groundMesh,...this.host.structures.objects.values(),...this.host.environment.nodeObjects.values(),...(this.host.landmarks?[this.host.landmarks]:[])],hits=new Map<WildlifeActor,{damage:number;point:Vec3;headshot:boolean}>(),doorHits=new Map<string,number>();const ways:Vec3[]=[],struck:Struck[]=[];
    if(weapon.boltSpeed){const direction=firearmShotDirection(forward,this.firearmShotSequence++,weapon,spreadScale);this.launch(direction,{x:direction.x*weapon.boltSpeed,y:direction.y*weapon.boltSpeed,z:direction.z*weapon.boltSpeed},1,weapon.damage*(maxCondition?.7+.3*itemCondition(stack)/maxCondition:1));}
    else for(let pellet=0;pellet<weapon.pellets;pellet++){
      const direction=firearmShotDirection(forward,this.firearmShotSequence++,weapon,spreadScale),to={x:origin.x+direction.x*weapon.range,y:origin.y+direction.y*weapon.range,z:origin.z+direction.z*weapon.range};this.ray.set(this.host.camera.position,new THREE.Vector3(direction.x,direction.y,direction.z));this.ray.far=weapon.range;let blocker:THREE.Intersection|undefined=this.ray.intersectObjects(obstructionObjects,true).find(entry=>!hiddenLevel(entry.object,this.host.landmarks));const solid=this.host.ballistics?.solid(origin,to)??null;let end=to;/* what the shot meets first: a drawn thing or a solid */const solidFirst=!!solid&&(!blocker||solid.distance<blocker.distance),stop=solidFirst?solid.distance:blocker?.distance??Infinity;if(solidFirst)blocker=undefined;
      let target:{actor:WildlifeActor;fraction:number;point:Vec3;headshot:boolean;damageMultiplier:number}|null=null;for(const actor of this.host.wildlife.actors){if(actor.state==='dead')continue;const hit=segmentWildlifeHit(origin,to,actor.position,actor.species==='islandScavenger'?.95:wildlifeBody(actor.species,.68,.55).height,actor.species==='islandScavenger'?.62:wildlifeBody(actor.species,.68,.55).radius,actor.species==='islandScavenger');if(hit.hit&&(!target||hit.fraction<target.fraction))target={actor,fraction:hit.fraction,point:hit.point,headshot:hit.zone==='head',damageMultiplier:hit.damageMultiplier};}
      if(target&&target.fraction*weapon.range<stop){end=target.point;const distance=target.fraction*weapon.range,falloff=Math.max(.5,1-distance/weapon.range*.5),entry=hits.get(target.actor);if(entry){entry.damage+=weapon.damage*falloff*target.damageMultiplier;entry.headshot||=target.headshot;}else hits.set(target.actor,{damage:weapon.damage*falloff*target.damageMultiplier,point:target.point,headshot:target.headshot});}
      else if(solidFirst){end=solid.point;struck.push(solid);}
      else if(blocker){end={x:blocker.point.x,y:blocker.point.y,z:blocker.point.z};struck.push(this.drawn(blocker,direction));const structureId=blocker.object.userData.structureId,structure=typeof structureId==='string'?this.host.simulation.state.structures.find(entry=>entry.id===structureId):undefined;if(structure?.pieceType==='door')doorHits.set(structure.id,(doorHits.get(structure.id)??0)+firearmDoorDamage(weapon,blocker.distance,structureGrade(structure)));}
      this.host.ballistics?.through(origin,end);if(ways.length<6)ways.push(end);
    }
    for(const [actor,hit] of hits){const result=actor.takeDamage({amount:Math.round(hit.damage),type:'projectile',sourceId:`player-${weapon.itemId}`});this.host.simulation.state.nodeChanges[actor.id]=result.healthAfter;this.host.impactFx.burst(hit.point,result.absorbed>0?'metal':'stone',result.absorbed>0?1.6:hit.headshot?1.48:1.05);if(hit.headshot)this.host.ui.notify(this.host.settings.language==='cs'?'Zásah do hlavy':'Headshot');if(result.killed)this.host.defeatWildlife(actor);}
    for(const [id,damage] of doorHits){const result=this.host.damageStructure(id,Math.max(1,Math.round(damage)));if(result.ok&&result.removedIds?.includes(id))this.host.ui.notify('Door breached · passage open');}
    const quiet=hasAttachment(stack,'silencer'),noise=shotNoise(stack),broken=this.host.simulation.wearItem(slot,shotWear(stack));if(broken)this.host.syncHeld();this.host.held.firearmShot();for(const way of ways)this.host.ballistics?.own(way,quiet);struck.forEach((hit,i)=>this.host.ballistics?.strike(hit,weapon.pellets>1?.45:1,i<2));const spent=CASES[weapon.itemId];if(spent?.when==='shot')this.host.ballistics?.eject(spent.kind);this.host.held.hit();this.host.held.impact();this.host.player.pitch=Math.min(1.45,this.host.player.pitch+weapon.recoil*(1-.3*raised));this.host.audio.emit({cueId:quiet?'weapon.silenced':weapon.sound});this.host.emitCombatNoise(noise,5);this.host.cooldown=weapon.fireInterval;
    if(broken){this.stopReload();this.cycleIn=0;}else if(weapon.itemId==='pumpShotgun'||weapon.itemId==='huntingRifle')this.cycleIn=.3;
    // Writing the world for each shot of rapid fire would cost frames; the last one is enough.
    if(weapon.auto&&!broken)this.saveIn=.6;else{this.saveIn=0;this.host.save(false,false);}
  }
  /** Would a shot from the eye reach this point? */
  lane(to:Vec3):boolean{
    const eye=this.host.camera.position,way=new THREE.Vector3(to.x-eye.x,to.y-eye.y,to.z-eye.z),far=way.length();this.ray.set(eye,way.normalize());this.ray.far=far;
    const drawn=[this.host.groundMesh,...this.host.structures.objects.values(),...this.host.environment.nodeObjects.values(),...(this.host.landmarks?[this.host.landmarks]:[])];
    return !this.host.ballistics?.solid({x:eye.x,y:eye.y,z:eye.z},to)&&!this.ray.intersectObjects(drawn,true).some(hit=>!hiddenLevel(hit.object,this.host.landmarks));
  }
  /** What a picture ray struck: its face, its material and what it belongs to. */
  private drawn(hit:THREE.Intersection,way:Vec3):Struck{
    const object=hit.object,normal=new THREE.Vector3();if(hit.face){this.turn.copy(object.matrixWorld);if(hit.instanceId!==undefined&&object instanceof THREE.InstancedMesh){object.getMatrixAt(hit.instanceId,this.instance);this.turn.multiply(this.instance);}normal.copy(hit.face.normal).transformDirection(this.turn);}else normal.set(-way.x,-way.y,-way.z);
    if(normal.x*way.x+normal.y*way.y+normal.z*way.z>0)normal.negate();const point={x:hit.point.x,y:hit.point.y,z:hit.point.z};if(object===this.host.groundMesh)return{point,normal,surface:'dust',flat:false};
    const structure=object.userData.structureId as string|undefined,node=object.userData.nodeId as string|undefined;if(structure){const entry=this.host.simulation.state.structures.find(s=>s.id===structure),grade=entry?structureGrade(entry):'wood';return{point,normal,surface:grade==='wood'?'wood':grade==='stone'?'stone':'metal',flat:true,key:structure};}
    if(node){const kind=this.host.environment.nodes.find(n=>n.id===node)?.kind;return{point,normal,surface:kind==='tree'||kind==='wood'?'wood':['fiber','berries','herbs','mushroom','mint'].includes(kind??'')?'dust':'stone',flat:true,key:node};}
    const material=hit.object instanceof THREE.Mesh?hit.object.material as THREE.Material|THREE.Material[]:null;return{point,normal,surface:surfaceOfNames(`${object.name} ${Array.isArray(material)?material.map(m=>m.name).join(' '):material?.name??''}`),flat:true};
  }
  private readonly turn=new THREE.Matrix4();private readonly instance=new THREE.Matrix4();
  releaseBow(){
    if(this.bowDrawStarted===null)return;const started=this.bowDrawStarted;this.bowDrawStarted=null;
    if(this.host.screen!=='playing'||this.host.activeItem()!=='bow')return;
    const bow=this.host.simulation.state.inventory[this.host.simulation.state.activeSlot],maxCondition=bow?maxDurability(bow.itemId):0,conditionScale=bow&&maxCondition>0?.55+.45*itemCondition(bow)/maxCondition:1;
    if(!this.host.simulation.removeItem('arrow',1)){this.host.ui.notify('No arrows left');this.host.audio.play('error');return;}
    const strength=bowStrength((performance.now()-started)/1000);this.host.camera.getWorldDirection(this.direction);
    this.launch(this.direction,arrowLaunchVelocity({x:this.direction.x,y:this.direction.y,z:this.direction.z},strength),strength*conditionScale);
    const bowBroken=this.host.simulation.wearItem(this.host.simulation.state.activeSlot,1);if(bowBroken)this.host.syncHeld();this.host.held.hit();this.host.audio.combat('bow',strength);this.host.emitCombatNoise(10+strength*7,2.8);this.host.cooldown=.25;this.host.syncHeld();
  }
  /** An arrow or a bolt leaves the weapon. */
  private launch(forward:Vec3,velocity:Vec3,strength:number,damage?:number){
    const eye=this.host.camera.position,origin={x:eye.x+forward.x*.42,y:eye.y+forward.y*.42,z:eye.z+forward.z*.42},mesh=new THREE.Group();
    const model=this.host.arrowModel?.();if(model){model.rotation.z=Math.PI/2;mesh.add(model);}
    else{const shaft=new THREE.Mesh(this.arrowShaftGeometry,this.arrowShaftMaterial),head=new THREE.Mesh(this.arrowHeadGeometry,this.arrowHeadMaterial);head.position.y=.39;mesh.add(shaft,head);}mesh.position.set(origin.x,origin.y,origin.z);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(velocity.x,velocity.y,velocity.z).normalize());this.host.scene.add(mesh);
    this.arrows.push({flight:{position:origin,velocity,age:0},mesh,strength,...(damage===undefined?{}:{damage})});
  }
  private dropArrow(position:Vec3){layDrop(this.host.simulation.state,{itemId:'arrow',count:1},{x:position.x,y:Math.max(this.host.environment.heightAt(position.x,position.z),position.y),z:position.z});this.host.syncWorldItems();this.host.save(false,false);}
  updateArrows(dt:number){
    for(let i=this.arrows.length-1;i>=0;i--){const arrow=this.arrows[i]!,segment=advanceArrow(arrow.flight,dt),from=new THREE.Vector3(segment.from.x,segment.from.y,segment.from.z),to=new THREE.Vector3(segment.to.x,segment.to.y,segment.to.z),delta=to.clone().sub(from),length=delta.length();arrow.mesh.position.copy(to);if(length>1e-6){this.ray.set(from,delta.normalize());this.ray.far=length;arrow.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(arrow.flight.velocity.x,arrow.flight.velocity.y,arrow.flight.velocity.z).normalize());}
      let actorHit:{actor:WildlifeActor;fraction:number;point:Vec3;headshot:boolean;damageMultiplier:number}|null=null;
      for(const actor of this.host.wildlife.actors){if(actor.state==='dead')continue;const hit=segmentWildlifeHit(segment.from,segment.to,actor.position,wildlifeBody(actor.species,.62,0).height,wildlifeBody(actor.species,0,wildlifeDefinition(actor.species).radius*.88).radius,actor.species==='islandScavenger');if(hit.hit&&(!actorHit||hit.fraction<actorHit.fraction))actorHit={actor,fraction:hit.fraction,point:hit.point,headshot:hit.zone==='head',damageMultiplier:hit.damageMultiplier};}
      const drawn=length>1e-6?this.ray.intersectObjects([this.host.groundMesh,...this.host.structures.objects.values()],true)[0]:undefined,solid=length>1e-6?this.host.ballistics?.solid(segment.from,segment.to)??null:null,blocker:{distance:number;point:Vec3}|undefined=solid&&(!drawn||solid.distance<drawn.distance)?solid:drawn;
      if(length>1e-6)this.host.ballistics?.through(segment.from,blocker?.point??segment.to);if(actorHit&&(!blocker||actorHit.fraction*length<blocker.distance)){const {actor,point,headshot,damageMultiplier}=actorHit,damage=actor.takeDamage({amount:Math.round((arrow.damage??28+44*arrow.strength)*damageMultiplier),type:'projectile',sourceId:'player-arrow'});this.host.simulation.state.nodeChanges[actor.id]=damage.healthAfter;this.host.impactFx.burst(point,damage.absorbed>0?'metal':'fiber',damage.absorbed>0?1.6:headshot?1.3:.9);this.host.audio.combat('flesh',arrow.strength*(headshot?1.18:1),point);if(headshot)this.host.ui.notify(this.host.settings.language==='cs'?'Zásah do hlavy':'Headshot');if(damage.killed)this.host.defeatWildlife(actor);else this.host.save(false,false);arrow.flight.position=point;this.dropArrow(point);this.removeArrow(i);continue;}
      if(blocker||arrow.flight.age>7||to.y<=this.host.environment.heightAt(to.x,to.z)){const point=blocker?{x:blocker.point.x,y:blocker.point.y,z:blocker.point.z}:segment.to;this.host.impactFx.burst(point,'fiber',.45);this.dropArrow(point);this.removeArrow(i);}
    }
  }
  private removeArrow(index:number){this.arrows[index]!.mesh.removeFromParent();this.arrows.splice(index,1);}
  /** Finishes a reload when its time is up; changing the item in hand stops it. */
  updateReload(dt:number){
    if(this.cycleIn>0&&(this.cycleIn-=dt)<=0){this.host.audio.emit({cueId:'combat.cycle'});const held=this.host.activeItem(),spent=held?CASES[held]:undefined;if(spent?.when==='cycle')this.host.ballistics?.eject(spent.kind);}
    if(this.saveIn>0&&(this.saveIn-=dt)<=0)this.host.save(false,false);
    if(this.reloadRemaining<=0)return;const {simulation,ui,audio}=this.host,slot=this.reloadSlot,stack=simulation.state.inventory[slot];
    if(slot!==simulation.state.activeSlot||!stack||!isFirearm(stack.itemId)){this.stopReload();return;}
    this.reloadRemaining=Math.max(0,this.reloadRemaining-dt);if(this.reloadRemaining>0)return;
    const weapon=FIREARMS[stack.itemId],room=roundsToLoad(stack,simulation.count(weapon.ammoItemId),weapon),amount=weapon.single?Math.min(1,room):room;this.reloadSlot=-1;
    if(!(amount>0&&simulation.removeItem(weapon.ammoItemId,amount))){ui.notify('Reload interrupted · no reserve ammunition');return;}
    stack.loadedAmmo=loadedRounds(stack,weapon)+amount;
    // Shells go in one after another until the tube is full or the pocket empty.
    if(weapon.single&&roundsToLoad(stack,simulation.count(weapon.ammoItemId),weapon)>0){this.reloadSlot=slot;this.reloadRemaining=weapon.reloadSeconds;audio.emit({cueId:'combat.shell'});return;}
    if(stack.itemId!=='salvageRevolver'&&stack.itemId!=='fieldShotgun'&&stack.itemId!=='pipeShotgun')audio.emit({cueId:'combat.cycle'});
    ui.notify(`Reloaded · ${loadedRounds(stack,weapon)} / ${weapon.magazineSize}`);this.host.save(false,false);
  }
}
