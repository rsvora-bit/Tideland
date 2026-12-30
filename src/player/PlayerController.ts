import * as THREE from 'three';
import {cameraMovementBasis,composeMovement,yawMovementBasis} from '../camera/MovementBasis';
import { PLAYER } from '../config/balance';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Input } from '../input/Input';
import type {GameState,Settings,Vec3} from '../core/types';
import {Swimming,WATER,edgeCurrent,wadeFactor} from './swimming';
import {FINS} from '../survival/diving';
import type {WakePose} from './wakeUp';

export class PlayerController {
  yaw=0;
  /** Turned by a vehicle: in this step so far, and in the last whole step. The picture shows the share between two steps, as it does for the vehicle. */private turning=0;private turned=0;
  private cameraYaw=0;
  pitch=0;
  grounded=false;
  sprinting=false;
  crouching=false;
  autoRun=false;
  speed=0;
  headBob=false;
  lastLandingSpeed=0;
  lastFallDamage=0;

  private vertical=0;
  private jumpCooldown=0;
  private jumpBufferRemaining=0;
  private coyoteRemaining=0;
  private sprintRecoveryLocked=false;
  private freeLookReturnPending=false;
  private stride=0;
  private crouchBlend=0;
  private landingAge=10;
  private landingKick=0;
  private swayX=0;
  private swayY=0;
  private swayRoll=0;
  private velocity=new THREE.Vector2();
  private targetVelocity=new THREE.Vector2();
  private forward=new THREE.Vector3();
  private right=new THREE.Vector3();
  private wish=new THREE.Vector3();
  private previousEye=new THREE.Vector3();
  private currentEye=new THREE.Vector3();
  private stepDistance=0;
  private suppressLanding=true;
  private blocked=false;
  readonly swim=new Swimming();
  /** Height of the drawn sea at a point; without it the world is dry. */
  seaAt:((x:number,z:number,y?:number)=>number)|null=null;
  /** Height of the top of a ladder within reach, or null. */
  ladderTop:((p:{x:number;y:number;z:number},towards:{x:number;z:number})=>number|null)|null=null;
  halfSize=Infinity;
  /** Depth of the feet below the surface, metres. */
  depth=0;
  /** The view while the player wakes up; replaces the normal eye. */
  wake:WakePose|null=null;
  /** Speed through the water and climb, for the hands. */
  get swimMotion(){return{speed:Math.hypot(this.speed,this.vertical*.6),vertical:this.vertical};}
  private strokeDistance=0;private headWasUnder=false;private stuck=false;
  onWater:(kind:'enter'|'dive'|'surface'|'stroke'|'under'|'hoist',strength:number)=>void=()=>{};

  onStep:(speed:number)=>void=()=>{};
  /** Something holds the legs: sharpened stakes. */
  caught=false;
  onLand:(impactSpeed:number)=>void=()=>{};
  onJump:()=>void=()=>{};

  constructor(readonly physics:PhysicsWorld,readonly camera:THREE.PerspectiveCamera,private input:Input,private settings:Settings,state:GameState){
    this.yaw=state.player.yaw;
    this.cameraYaw=state.player.yaw;
    this.pitch=state.player.pitch;
    this.headBob=settings.headBob;
    this.currentEye.set(state.player.position.x,state.player.position.y+PLAYER.EYE_HEIGHT,state.player.position.z);
    this.previousEye.copy(this.currentEye);
    this.renderCamera(1);
  }

  /** Mouse deltas are angular input, never multiplied by dt. */
  look(dx:number,dy:number){
    const sx=0.0009*this.settings.sensitivityX,sy=0.0009*this.settings.sensitivityY;
    if(this.input.down('AltLeft')){this.freeLookReturnPending=true;this.cameraYaw-=dx*sx;}
    else{this.yaw-=dx*sx;this.cameraYaw=this.yaw;this.freeLookReturnPending=false;}
    const ySign=this.settings.invertY?1:-1;
    this.pitch=THREE.MathUtils.clamp(this.pitch+dy*sy*ySign,-1.48,1.48);
    this.camera.rotation.order='YXZ';
    this.camera.rotation.set(this.pitch,this.cameraYaw,this.settings.cameraShake?this.swayRoll:0);
  }

  /** Turned by the ground under the feet, such as the floor of a train in a curve. */
  turn(angle:number){if(!angle)return;this.turning+=angle;this.yaw+=angle;this.cameraYaw+=angle;this.camera.rotation.order='YXZ';this.camera.rotation.y=this.cameraYaw;const c=Math.cos(angle),s=Math.sin(angle),{x,y}=this.velocity;this.velocity.set(x*c+y*s,-x*s+y*c);}
  face(yaw:number,pitch:number){this.yaw=this.cameraYaw=yaw;this.pitch=pitch;}
  /** Steps to a place without a fall or a slide. */
  stand(p:{x:number;y:number;z:number}){this.velocity.set(0,0);this.physics.teleport(p);}
  /** Hangs from something that carries the body; the view follows smoothly. */
  glide(p:Vec3,first=false){this.glidedEye.copy(this.currentEye);this.teleport(p,false,!first);if(!first)this.previousEye.copy(this.glidedEye);}
  private readonly glidedEye=new THREE.Vector3();
  /** Falls on from where it hangs, with this speed over the ground. */
  letGo(x:number,z:number){this.velocity.set(x,z);this.suppressLanding=false;}
  jump(){this.jumpBufferRemaining=PLAYER.JUMP_BUFFER_TIME;this.suppressLanding=false;}
  toggleAutoRun(){this.autoRun=!this.autoRun;return this.autoRun;}
  setSettings(s:Settings){this.settings=s;this.headBob=s.headBob;}

  tick(dt:number,state:GameState,active:boolean){
    const keys=this.settings.keybinds;
    const manualForward=active?Number(this.input.down(keys.forward))-Number(this.input.down(keys.backward)):0;
    const side=active?Number(this.input.down(keys.right))-Number(this.input.down(keys.left)):0;
    if(active&&this.input.down(keys.backward))this.autoRun=false;
    const forward=active?(this.autoRun&&manualForward>=0?Math.max(1,manualForward):manualForward):0;
    const start=this.physics.position(),sea=this.seaAt?.(start.x,start.z,start.y)??-Infinity,inWater=this.swim.swimming;this.depth=Math.max(0,sea-start.y);
    // Nobody crouches with the head under water.
    const crouchWanted=active&&this.input.down(keys.crouch)&&!inWater&&this.depth<.8;
    const wasGrounded=this.grounded;
    const wasSprinting=this.sprinting;

    this.jumpCooldown=Math.max(0,this.jumpCooldown-dt);
    this.physics.setCrouched(crouchWanted);
    const crouchTarget=this.physics.isCrouched?1:0;
    this.crouchBlend=THREE.MathUtils.damp(this.crouchBlend,crouchTarget,crouchTarget?11:8.5,dt);
    this.crouching=this.crouchBlend>.5;
    if(this.grounded)this.coyoteRemaining=PLAYER.COYOTE_TIME;
    else this.coyoteRemaining=Math.max(0,this.coyoteRemaining-dt);

    const sprintHeld=active&&this.input.down(keys.sprint);
    const sprintDirection=forward>.2&&Math.abs(side)<.95;
    const sprintPosture=!this.physics.isCrouched&&this.crouchBlend<.18;
    const sprintGroundState=(this.grounded||wasSprinting)&&!inWater&&this.depth<.75;
    if((wasSprinting||sprintHeld)&&state.player.stats.stamina<=3)this.sprintRecoveryLocked=true;
    if(this.sprintRecoveryLocked&&state.player.stats.stamina>=PLAYER.SPRINT_RESUME_STAMINA)this.sprintRecoveryLocked=false;
    this.sprinting=Boolean(sprintHeld&&sprintDirection&&sprintPosture&&sprintGroundState&&!this.sprintRecoveryLocked&&!this.blocked&&state.player.stats.stamina>3);

    const fins=state.player.equipment?.feet==='divingFins';
    const postureSpeed=THREE.MathUtils.lerp(PLAYER.WALK_SPEED,PLAYER.CROUCH_SPEED,this.crouchBlend);
    const moveSpeed=(this.sprinting?PLAYER.SPRINT_SPEED:postureSpeed)*(this.caught?.4:1)*(inWater?1:wadeFactor(this.depth)*(fins?FINS.LAND:1));

    // Ground movement follows the body heading, while free-look can rotate the camera independently.
    this.camera.rotation.order='YXZ';
    yawMovementBasis(this.yaw,this.forward,this.right);
    composeMovement(this.forward,this.right,forward,side,this.wish);
    const hasWish=this.wish.lengthSq()>.0001;
    this.targetVelocity.set(hasWish?this.wish.x*moveSpeed:0,hasWish?this.wish.z*moveSpeed:0);

    const water=this.swim.step(dt,this.vertical,{depth:this.depth,grounded:this.grounded,forward,moving:hasWish,pitch:this.pitch,up:active&&this.input.down(keys.jump),down:active&&this.input.down(keys.crouch),sprint:sprintHeld,stamina:state.player.stats.stamina,stuck:this.stuck,push:fins?FINS.SWIM:1});
    if(water.swimming!==inWater&&water.swimming){this.onWater('enter',Math.min(1,Math.max(.25,-this.vertical/9)));this.jumpBufferRemaining=0;}
    if(water.swimming){
      this.sprinting=water.sprinting;const pace=water.speed*water.flat;this.targetVelocity.set(this.wish.x*pace,this.wish.z*pace);
      this.velocity.lerp(this.targetVelocity,1-Math.exp(-(hasWish?3.6:1.9)*dt));
      this.velocity.x+=edgeCurrent(start.x,this.halfSize)*dt*3.6;this.velocity.y+=edgeCurrent(start.z,this.halfSize)*dt*3.6;
      this.vertical=water.vertical;this.grounded=false;this.jumpBufferRemaining=0;this.coyoteRemaining=0;
      if(water.hoist){state.player.stats.stamina-=WATER.HOIST_STAMINA;this.velocity.set(this.wish.x*2.6,this.wish.z*2.6);this.onWater('hoist',1);}
    }else if(this.grounded){
      const reversing=hasWish&&this.velocity.lengthSq()>.04&&this.velocity.dot(this.targetVelocity)<0;
      const response=!hasWish?PLAYER.DECELERATION:reversing?PLAYER.REVERSE_ACCELERATION:PLAYER.ACCELERATION;
      const alpha=1-Math.exp(-response*dt);
      this.velocity.lerp(this.targetVelocity,alpha);
      if(!hasWish&&this.velocity.length()<.015)this.velocity.set(0,0);
    }else{
      // Preserve momentum in the air and only allow a restrained steering influence.
      if(hasWish){
        const desired=this.targetVelocity.clone();
        const current=this.velocity.length();
        if(current>moveSpeed&&desired.lengthSq()>0)desired.setLength(current);
        this.velocity.lerp(desired,1-Math.exp(-PLAYER.AIR_CONTROL*dt));
      }else this.velocity.multiplyScalar(Math.exp(-PLAYER.AIR_DRAG*dt));
    }

    if(this.jumpBufferRemaining>0&&(this.grounded||this.coyoteRemaining>0)&&active&&this.jumpCooldown<=0&&state.player.stats.stamina>=8&&this.crouchBlend<.42){
      this.vertical=PLAYER.JUMP_SPEED;
      state.player.stats.stamina-=8;
      this.grounded=false;
      this.coyoteRemaining=0;
      this.jumpBufferRemaining=0;
      this.jumpCooldown=PLAYER.JUMP_COOLDOWN;
      this.landingAge=10;this.onJump();
    }
    else if(!active)this.jumpBufferRemaining=0;
    else this.jumpBufferRemaining=Math.max(0,this.jumpBufferRemaining-dt);

    if(water.swimming){/* the water carries the body */}
    else if(this.grounded&&this.vertical<0)this.vertical=-1.2;
    else{this.vertical-=PLAYER.GRAVITY*dt;if(this.depth>.4&&this.vertical<-3)this.vertical*=Math.exp(-5*dt);}
    this.vertical=Math.max(this.vertical,-32);
    // On a ladder: towards it climbs up, or down while looking down; away from it or a jump lets go.
    const ladder=!water.swimming&&active?this.ladderTop?.(start,{x:this.wish.x,z:this.wish.z})??null:null;
    if(ladder!==null&&this.jumpCooldown<=0){const down=this.pitch<-.75&&!this.grounded;this.vertical=hasWish?(down?-2.1:start.y>ladder-.12?1.5:2.3):0;if(!hasWish)this.velocity.set(0,0);else if(start.y<ladder-.12)this.velocity.multiplyScalar(.35);}

    const impactVelocity=this.vertical,before=this.physics.position();
    this.grounded=this.physics.move({x:this.velocity.x*dt,y:this.vertical*dt,z:this.velocity.y*dt});
    if(this.grounded&&this.vertical<0&&!water.swimming)this.vertical=-1.2;
    const after=this.physics.position();
    // A ceiling ends the ascent; otherwise the player hangs under it until gravity catches up.
    if(impactVelocity>0&&after.y-before.y<impactVelocity*dt*.25)this.vertical=0;

    if(wasGrounded&&!this.grounded)this.suppressLanding=false;

    if(this.grounded&&!wasGrounded&&impactVelocity<-2.5&&!water.swimming){
      const impactSpeed=-impactVelocity;
      this.lastLandingSpeed=impactSpeed;
      this.landingKick=THREE.MathUtils.clamp((impactSpeed-2.5)*.011,0,.105);
      this.landingAge=0;
      this.jumpCooldown=Math.max(this.jumpCooldown,.08);
      if(this.suppressLanding)this.suppressLanding=false;
      else this.onLand(impactSpeed);
    }

    // Report the distance actually covered: pushing against a wall must not play
    // footsteps, bob the camera or spend sprint stamina.
    const wanted=Math.hypot(this.velocity.x,this.velocity.y),covered=Math.hypot(after.x-before.x,after.z-before.z)/dt;
    const travelled=this.grounded?Math.hypot(covered,(after.y-before.y)/dt):covered;
    this.blocked=wanted>1&&covered<wanted*.12;this.stuck=wanted>.8&&covered<wanted*.55;
    if(water.swimming){
      this.strokeDistance+=(this.velocity.length()+Math.abs(this.vertical)*.6)*dt;if(this.strokeDistance>=WATER.STROKE){this.strokeDistance=0;this.onWater(water.mode==='dive'?'under':'stroke',water.sprinting?1:.7);}
    }else this.strokeDistance=WATER.STROKE*.7;
    if(this.swim.headUnder!==this.headWasUnder){this.headWasUnder=this.swim.headUnder;this.onWater(this.headWasUnder?'dive':'surface',1);}
    this.speed=Math.min(wanted,travelled);
    state.player.position=after;
    state.player.yaw=this.yaw;
    state.player.pitch=this.pitch;

    if(this.grounded&&!water.swimming&&this.speed>.45){
      this.stepDistance+=this.speed*dt;
      const strideLength=this.crouching?1.55:this.sprinting?2.45:2.02;
      if(this.stepDistance>=strideLength){this.stepDistance%=strideLength;this.onStep(this.speed);}
    }else if(this.speed<.15)this.stepDistance=0;

    this.stride+=this.speed*dt*(this.sprinting?2.08:this.crouching?1.55:1.82);
    const movementAmount=this.grounded?Math.min(this.speed/PLAYER.WALK_SPEED,1.35):0;
    const bob=this.headBob?Math.sin(this.stride*1.15)*movementAmount*.013:0;
    const swayEnabled=this.settings.cameraShake;
    const swayTargetX=swayEnabled?Math.sin(this.stride*.56)*movementAmount*.0065:0;
    const swayTargetY=swayEnabled?Math.abs(Math.cos(this.stride*.56))*movementAmount*.0028:0;
    const swayTargetRoll=swayEnabled?Math.sin(this.stride*.56)*movementAmount*.0027:0;
    this.swayX=THREE.MathUtils.damp(this.swayX,swayTargetX,10,dt);
    this.swayY=THREE.MathUtils.damp(this.swayY,swayTargetY,10,dt);
    this.swayRoll=THREE.MathUtils.damp(this.swayRoll,swayTargetRoll,9,dt);

    if(active&&this.input.down('AltLeft'))this.freeLookReturnPending=true;
    else if(this.freeLookReturnPending){
      const difference=THREE.MathUtils.euclideanModulo(this.yaw-this.cameraYaw+Math.PI,Math.PI*2)-Math.PI;
      this.cameraYaw+=difference*(1-Math.exp(-PLAYER.FREE_LOOK_RETURN_SPEED*dt));
      if(Math.abs(difference)<.004){this.cameraYaw=this.yaw;this.freeLookReturnPending=false;}
    }else this.cameraYaw=this.yaw;

    let landingOffset=0;
    if(this.landingAge<1.2&&this.settings.cameraShake){
      this.landingAge+=dt;
      landingOffset=-this.landingKick*Math.exp(-this.landingAge*8.5)*Math.cos(this.landingAge*16.5);
    }else this.landingKick=0;

    const p=state.player.position;
    this.turned=this.turning;this.turning=0;
    this.previousEye.copy(this.currentEye);
    this.currentEye.set(p.x,p.y+PLAYER.EYE_HEIGHT-this.crouchBlend*PLAYER.CROUCH_EYE_DROP+bob+this.swayY+landingOffset,p.z);
    this.renderCamera(1);
  }

  /** Interpolate position across fixed physics steps; mouse orientation is current each render. */
  renderCamera(alpha:number){
    if(!this.freeLookReturnPending&&!this.input.down('AltLeft'))this.cameraYaw=this.yaw;
    this.camera.position.lerpVectors(this.previousEye,this.currentEye,THREE.MathUtils.clamp(alpha,0,1));
    if(this.settings.cameraShake&&Math.abs(this.swayX)>.00001){
      yawMovementBasis(this.yaw,this.forward,this.right);
      this.camera.position.addScaledVector(this.right,this.swayX);
    }
    this.camera.rotation.order='YXZ';
    this.camera.rotation.set(this.pitch,this.cameraYaw-this.turned*(1-THREE.MathUtils.clamp(alpha,0,1)),this.settings.cameraShake?this.swayRoll:0);
    if(this.wake){
      const w=this.wake,drop=PLAYER.EYE_HEIGHT-w.height;this.camera.position.y-=drop;this.camera.position.x-=Math.sin(this.yaw)*w.forward;this.camera.position.z-=Math.cos(this.yaw)*w.forward;
      this.camera.rotation.set(this.pitch+w.pitch,this.cameraYaw,this.settings.cameraShake?w.roll:0);
    }
  }

  cameraDebug(){
    const forward=new THREE.Vector3(),right=new THREE.Vector3();cameraMovementBasis(this.camera,forward,right);
    const movement=new THREE.Vector3(),movementRight=new THREE.Vector3();yawMovementBasis(this.yaw,movement,movementRight);
    const position=this.physics.position(),world=this.camera.getWorldPosition(new THREE.Vector3());
    const hierarchy:string[]=[];for(let node:THREE.Object3D|null=this.camera;node;node=node.parent)hierarchy.push(node.name||node.type);
    return {controller:position,world:world.toArray(),local:this.camera.position.toArray(),quaternion:this.camera.quaternion.toArray(),yaw:this.yaw,cameraYaw:this.cameraYaw,pitch:this.camera.rotation.x,roll:this.camera.rotation.z,forward:forward.toArray(),movementForward:movement.toArray(),velocity:[this.velocity.x,0,this.velocity.y],angle:THREE.MathUtils.radToDeg(forward.angleTo(movement)),hierarchy,bodyRotation:this.physics.body.rotation(),horizontalEyeOffset:Math.hypot(world.x-position.x,world.z-position.z),fov:this.camera.fov,aspect:this.camera.aspect,autoRun:this.autoRun,crouching:this.crouching,jumpCooldown:this.jumpCooldown,freeLook:this.freeLookReturnPending};
  }
  debugText(){const d=this.cameraDebug(),v=(a:number[])=>a.map(n=>n.toFixed(3)).join(', ');return `CAMERA BASIS\nEYES ${v(d.world)}\nLOCAL ${v(d.local)}\nYAW ${d.yaw.toFixed(3)} / CAMERA ${d.cameraYaw.toFixed(3)}\nPITCH ${d.pitch.toFixed(3)} ROLL ${d.roll.toFixed(3)}\nQUAT ${v(d.quaternion)}\nCAM FWD ${v(d.forward)}\nMOVE FWD ${v(d.movementForward)}\nANGLE ${d.angle.toFixed(5)}°\nVELOCITY ${v(d.velocity)}\nEYE XZ OFFSET ${d.horizontalEyeOffset.toFixed(4)} m\nFOV V ${d.fov.toFixed(2)} ASPECT ${d.aspect.toFixed(3)}\nAUTO-RUN ${d.autoRun?'ON':'OFF'}  CROUCH ${d.crouching?'ON':'OFF'}\n${d.hierarchy.join(' ← ')}`;}
  teleport(p:Vec3,suppressLanding=true,gliding=false){this.swim.reset();this.headWasUnder=false;this.stuck=false;if(gliding)this.physics.glide(p);else this.physics.teleport(p);this.vertical=0;this.velocity.set(0,0);this.targetVelocity.set(0,0);this.grounded=false;this.coyoteRemaining=0;this.jumpBufferRemaining=0;this.landingKick=0;this.landingAge=10;this.suppressLanding=suppressLanding;this.currentEye.set(p.x,p.y+PLAYER.EYE_HEIGHT-this.crouchBlend*PLAYER.CROUCH_EYE_DROP,p.z);this.previousEye.copy(this.currentEye);this.renderCamera(1);}
  resetForRespawn(p:Vec3){
    this.autoRun=false;this.blocked=false;this.sprinting=false;this.sprintRecoveryLocked=false;this.crouching=false;this.grounded=false;this.jumpBufferRemaining=0;this.coyoteRemaining=0;this.jumpCooldown=0;this.crouchBlend=0;this.freeLookReturnPending=false;this.cameraYaw=this.yaw;this.crouchBlend=0;this.physics.setCrouched(false);this.stride=0;this.stepDistance=0;this.swayX=this.swayY=this.swayRoll=0;this.speed=0;this.teleport(p);
  }
}
