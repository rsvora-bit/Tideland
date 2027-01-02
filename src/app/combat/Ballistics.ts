import * as THREE from 'three';
import type {AudioMixer} from '../../audio/AudioMixer';
import type {DamageType} from '../../combat/damage';
import type {WildlifeActor} from '../../combat/wildlife';
import type {ItemId,StructureGrade,Vec3} from '../../core/types';
import type {PhysicsWorld,ShotHit} from '../../physics/PhysicsWorld';
import type {ImpactFX} from '../../rendering/ImpactFX';
import type {ShotFx} from '../../rendering/combat/ShotFx';

export type Surface='stone'|'metal'|'wood'|'dust'|'glass';
export interface Struck {point:Vec3;normal:Vec3;surface:Surface;/** The drawn face is where the solid says it is, so a hole can lie on it. */flat:boolean;key?:string}
export interface BallisticsHost {
  readonly physics:PhysicsWorld|null;readonly fx:ShotFx|null;readonly impactFx:ImpactFX;readonly audio:AudioMixer;readonly camera:THREE.PerspectiveCamera;
  /** Muzzle of the weapon in the hand on the screen, or null. */
  muzzle():THREE.Vector3|null;
  gradeOf(id:string):StructureGrade|null;nodeKind(id:string):string|null;feet():Vec3;speed():number;
  hurt(amount:number,type:DamageType,sourceId:string):void;
  /** Window glass on the way of a shot, and hard glass that was struck. */
  readonly glass?:{shot(from:Vec3,to:Vec3):void;crack(id:string,at:Vec3):void}|null;
}
const GRADE=(grade:StructureGrade):Surface=>grade==='wood'?'wood':grade==='stone'?'stone':'metal';
/** What a solid without a picture ray is made of, by its name in the physics. */
export function surfaceOf(hit:Pick<ShotHit,'id'|'soil'|'timber'>,gradeOf:(id:string)=>StructureGrade|null,nodeKind:(id:string)=>string|null):{surface:Surface;flat:boolean}{
  const id=hit.id;if(hit.timber)return{surface:'wood',flat:true};if(hit.soil)return{surface:'dust',flat:false};if(!id)return{surface:'stone',flat:false};if(id.startsWith('glass:'))return{surface:'glass',flat:true};if(id.startsWith('mover:'))return{surface:'metal',flat:false};
  if(/^(rig-|container:|metro-door:)/.test(id))return{surface:'metal',flat:id.startsWith('rig-')||id.startsWith('container:')};if(id.startsWith('lab:'))return{surface:id.includes('gate')?'metal':'stone',flat:true};
  const grade=gradeOf(id);if(grade)return{surface:GRADE(grade),flat:true};const kind=nodeKind(id);if(kind)return{surface:kind==='tree'||kind==='wood'?'wood':'stone',flat:kind!=='tree'};return{surface:'stone',flat:false};
}
/** Material of a drawn thing by the names it carries. */
export function surfaceOfNames(names:string):Surface{return /glass/i.test(names)?'glass':/rust|steel|enamel|sheet|metal|iron|barrel/i.test(names)?'metal':/wood|plank|crate|timber|driftwood/i.test(names)?'wood':'stone';}
/** Nearest distance of a point to a segment and the place on it. */
export function passBy(from:Vec3,to:Vec3,p:Vec3):{distance:number;at:Vec3;share:number}{const x=to.x-from.x,y=to.y-from.y,z=to.z-from.z,l=x*x+y*y+z*z||1,t=Math.max(0,Math.min(1,((p.x-from.x)*x+(p.y-from.y)*y+(p.z-from.z)*z)/l)),at={x:from.x+x*t,y:from.y+y*t,z:from.z+z*t};return{distance:Math.hypot(at.x-p.x,at.y-p.y,at.z-p.z),at,share:t};}
/** Where a miss goes: beside or above the head, never through it. `roll` 0 to 1 chooses the side. */
export function missPoint(from:Vec3,eye:Vec3,roll:number,range=70):Vec3{const dx=eye.x-from.x,dy=eye.y-from.y,dz=eye.z-from.z,l=Math.hypot(dx,dy,dz)||1,flat=Math.hypot(dx,dz)||1,side=(roll<.5?-1:1)*(.55+.9*((roll*2)%1)),up=.05+.55*((roll*7)%1),k=range/l,x=eye.x-dz/flat*side,y=eye.y+up,z=eye.z+dx/flat*side;return{x:from.x+(x-from.x)*k,y:from.y+(y-from.y)*k,z:from.z+(z-from.z)*k};}

/** What a shot does to the world besides the damage: streak, flash, hole, chips and sound. Also carries the arrows of lookouts, whose damage comes when they arrive. */
export class Ballistics {
  private readonly waiting:{at:number;amount:number;type:DamageType;sourceId:string;aimed:Vec3}[]=[];private now=0;private ringAt=0;
  /** Set by a shot, read by the damage that follows it in the same breath. */
  /** Shots of people so far, for the checks. */readonly tally={shots:0,aimed:0,stopped:0};private last:{id:string;outcome:'hits'|'stopped'|'flies';seconds:number}|null=null;
  constructor(private readonly host:BallisticsHost){}
  /** The first solid that the picture ray of the player's own shot does not know: rigs, laboratories, chests, vehicles and bare rock. */
  solid(from:Vec3,to:Vec3):Struck&{distance:number}|null{const hit=this.host.physics?.shotHit(from,to);if(!hit||hit.soil||hit.id==='landmarks'||hit.id&&(this.host.gradeOf(hit.id)||this.host.nodeKind(hit.id)))return null;return{...this.struck(hit),distance:hit.distance};}
  private struck(hit:ShotHit):Struck{const {surface,flat}=surfaceOf(hit,this.host.gradeOf,this.host.nodeKind);return{point:hit.point,normal:hit.normal,surface,/* the floors of the rigs are open steel */flat:flat&&!(hit.id?.startsWith('rig-')&&hit.normal.y>.7&&!hit.timber),...(hit.id?{key:hit.id}:{})};}
  /** Hole, chips and sound where something was struck. */
  strike(hit:Struck,strength=1,loud=true):void{
    const {fx,impactFx,audio}=this.host;impactFx.spray(hit.point,hit.normal,hit.surface==='glass'?'stone':hit.surface,hit.surface==='glass'?strength*.6:strength);if(hit.key?.startsWith('glass:')){this.host.glass?.crack(hit.key,hit.point);return;}if(hit.flat&&hit.surface!=='dust')fx?.mark(hit.point,hit.normal,hit.surface==='glass'?'stone':hit.surface,hit.surface==='stone'?.044:hit.surface==='wood'?.05:.042,hit.key);
    if(loud)audio.emit({cueId:hit.surface==='glass'?'glass.crack':hit.surface==='metal'?'combat.ricochet':'combat.pock',position:hit.point,volume:Math.min(1,.55+strength*.4)});
  }
  /** The panes a shot of the player flew through. */
  through(from:Vec3,to:Vec3):void{this.host.glass?.shot(from,to);}
  /** World place that lies behind the muzzle on the screen. */
  muzzle():THREE.Vector3{const c=this.host.camera,m=this.host.muzzle(),h=Math.tan(THREE.MathUtils.degToRad(c.fov)/2),deep=.9;return new THREE.Vector3((m?.x??.24)*h*c.aspect*deep,(m?.y??-.26)*h*deep,-deep).applyQuaternion(c.quaternion).add(c.position);}
  /** The player's own shot, one call for each streak. */
  own(to:Vec3,quiet=false):void{this.host.fx?.tracer(this.muzzle(),to,quiet?.4:1,.0045);}
  eject(kind:'pistol'|'rifle'|'shell',count=1):void{
    const {fx,camera}=this.host;if(!fx)return;const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion),feet=this.host.feet(),at=new THREE.Vector3(.20,-.17,-.52).applyQuaternion(camera.quaternion).add(camera.position),walk=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion).setY(0).normalize().multiplyScalar(this.host.speed()*.8),floor=this.host.physics?.floorBelow({x:at.x+right.x*.6,y:at.y,z:at.z+right.z*.6},4)??feet.y;
    for(let i=0;i<count;i++)fx.eject(at,right,walk,kind,floor);
  }
  casingRang(at:Vec3):void{if(this.now-this.ringAt<.05)return;this.ringAt=this.now;this.host.audio.emit({cueId:'combat.casing',position:at});}
  /** Somebody shot at the player. `hit` is what the dice said; a solid thing on the way stops it all the same. */
  npc(actor:WildlifeActor,hit:boolean,roll:number):void{
    const {fx,physics,audio,camera}=this.host,bow=actor.archetype==='lookout',s=Math.sin(actor.yaw),c=Math.cos(actor.yaw),reach=bow?.45:.86,from={x:actor.position.x+s*reach-c*.10,y:actor.position.y+(bow?1.36:1.33),z:actor.position.z+c*reach+s*.10},eye=camera.position,free=(p:Vec3)=>{const w=physics?.shotHit(from,p);return !w||w.id==='landmarks';};let chest={x:eye.x,y:eye.y-.32,z:eye.z};
    // Nothing is shot through a wall that the muzzle already touches.
    const near=physics?.shotHit({x:actor.position.x,y:from.y,z:actor.position.z},from);if(near&&!near.soil&&near.id!=='landmarks'){from.x=near.point.x-s*.05;from.z=near.point.z-c*.05;}
    /* behind something low only the head can be seen, so that is what he aims at */if(hit&&!free(chest)){const head={x:eye.x,y:eye.y-.04,z:eye.z};if(free(head))chest=head;}
    const aimed=hit?chest:missPoint(from,eye,roll),wall=physics?.shotHit(from,aimed)??null,blocked=!!wall&&!(hit&&wall.id==='landmarks'),to=blocked?wall!.point:aimed;
    const seconds=bow?(fx?.shoot(from,to,blocked)??0):0;this.tally.shots++;if(hit)this.tally.aimed++;if(hit&&blocked)this.tally.stopped++;this.last={id:actor.id,outcome:blocked&&hit?'stopped':bow&&hit?'flies':'hits',seconds};
    this.through(from,to);if(!bow){fx?.flash(from,.36);fx?.tracer(from,to,1,.007);}audio.emit({cueId:bow?'combat.bow':'weapon.rifle',position:from,...(bow?{}:{volume:.8})});
    if(blocked){const struck=this.struck(wall!);if(bow)this.host.impactFx.spray(struck.point,struck.normal,struck.surface==='glass'?'stone':struck.surface,.5);else this.strike(struck);}
    if(!hit||blocked){const pass=passBy(from,to,eye);if(pass.distance<3.2&&pass.share>.2)audio.emit({cueId:'combat.whiz',position:pass.at,volume:Math.max(.35,1-pass.distance*.22)});}
  }
  /** Takes the damage of the shot over. True when it was stopped or is still flying; false leaves it to the caller. */
  takes(amount:number,type:DamageType,sourceId:string):boolean{
    const shot=this.last;this.last=null;if(!shot||shot.id!==sourceId||type!=='projectile'||shot.outcome==='hits')return false;if(shot.outcome==='flies')this.waiting.push({at:this.now+shot.seconds,amount,type,sourceId,aimed:{...this.host.camera.position}});return true;
  }
  update(dt:number):void{
    this.now+=dt;for(let i=this.waiting.length-1;i>=0;i--){const w=this.waiting[i]!;if(this.now<w.at)continue;this.waiting.splice(i,1);const p=this.host.camera.position,off=Math.hypot(p.x-w.aimed.x,p.y-w.aimed.y,p.z-w.aimed.z);/* an arrow can be stepped out of */if(off<1.15)this.host.hurt(w.amount,w.type,w.sourceId);else this.host.audio.emit({cueId:'combat.whiz',position:w.aimed,volume:.6});}
  }
  reset():void{this.waiting.length=0;this.last=null;}
}
/** Which kind of case a weapon throws out: at once, when its action is worked, or when it is loaded again. */
export const CASES:Partial<Readonly<Record<ItemId,{kind:'pistol'|'rifle'|'shell';when:'shot'|'cycle'|'reload'}>>>={
  semiAutoPistol:{kind:'pistol',when:'shot'},fieldSmg:{kind:'pistol',when:'shot'},semiAutoRifle:{kind:'rifle',when:'shot'},assaultRifle:{kind:'rifle',when:'shot'},huntingRifle:{kind:'rifle',when:'cycle'},pumpShotgun:{kind:'shell',when:'cycle'},
  salvageRevolver:{kind:'pistol',when:'reload'},fieldShotgun:{kind:'shell',when:'reload'},pipeShotgun:{kind:'shell',when:'reload'},
};
