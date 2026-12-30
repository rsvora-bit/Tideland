import type {DamageType} from '../damage';
import type {Vec3} from '../../core/types';
import {stroll,type WildlifeActor} from '../wildlife';
import {SPECIES} from './species';

/** What animals of land and water need to know about the place. */
export interface FaunaGround{heightAt(x:number,z:number):number;/** Height of the water there, far below everything where there is none. */surfaceAt(x:number,z:number):number;/** The player swims in open water: not in a boat, a laboratory or the metro. */swimming():boolean}
type Strike=(damage:number,sourceId:string,type?:DamageType)=>void;
/** Vipers: seconds of warning before they may strike, how near is too near, and how far they go from their hole. */
export const VIPER={WARNING:1.25,NEAR:2.5,LEASH:7,CALM:2.2,VENOM_SECONDS:25} as const;
/** Crocodiles: how far from their bank they follow on land and in water, how deep they lie, and the time to open the jaws. */
export const CROCODILE={LAND:15,WATER:30,DRAUGHT:.36,WINDUP:.55,SWIM:3.3,SEEN:13} as const;
/** Sharks: when they notice a swimmer, how long they circle first, and what water they need. */
export const SHARK={NOTICE:30,CIRCLE:6.5,LEASH:75,FLOOR:1.3,ROOF:.75,SHALLOW:3.2,PATROL:15,WINDUP:.45,TURN_AWAY:3.2} as const;

const toward=(actor:WildlifeActor,x:number,z:number,step:number):number=>{const dx=x-actor.position.x,dz=z-actor.position.z,far=Math.hypot(dx,dz);if(far<.001)return 0;const go=Math.min(step,far);actor.yaw=Math.atan2(dx,dz);actor.position.x+=dx/far*go;actor.position.z+=dz/far*go;return far-go;};

/** Vipers, crocodiles and sharks. Returns false for everybody who follows the common rules. */
export function tickOwnWay(actor:WildlifeActor,dt:number,player:Vec3,ground:FaunaGround,strike:Strike,sees:boolean):boolean{
  if(actor.state==='dead')return false;
  if(actor.species==='snake')viper(actor,dt,player,ground,strike,sees);else if(actor.species==='crocodile')crocodile(actor,dt,player,ground,strike,sees);else if(actor.species==='shark')shark(actor,dt,player,ground,strike);else return false;
  return true;
}
/** Holds a blow back until the body has wound up, and lets it miss somebody who has stepped away. */
function blow(actor:WildlifeActor,distance:number,windup:number,strike:Strike,type?:DamageType):boolean{
  const spec=SPECIES[actor.species],reach=spec.reach!;if(actor.state!=='attack'){actor.state='attack';actor.attackCooldown=Math.max(actor.attackCooldown,windup);}
  if(actor.attackCooldown>0)return false;actor.attackCooldown=spec.pace!;if(distance<reach+.25){strike(spec.damage,actor.id,type);return true;}return false;
}

function viper(a:WildlifeActor,dt:number,player:Vec3,ground:FaunaGround,strike:Strike,sees:boolean):void{
  const spec=SPECIES.snake,dx=player.x-a.position.x,dz=player.z-a.position.z,distance=Math.hypot(dx,dz),level=Math.abs(player.y-a.position.y)<1.6;a.attackCooldown=Math.max(0,a.attackCooldown-dt);const land=()=>{a.position.y=ground.heightAt(a.position.x,a.position.z)+.05;};
  if(distance>92){a.state='wander';return;}
  if(sees&&level&&(distance<spec.warn!||a.angered&&distance<7)){
    a.memorySeconds=VIPER.CALM;a.warned=(a.warned??0)+dt;const ready=a.angered||a.warned>=VIPER.WARNING;
    // It coils, lifts its head and hisses. Only somebody who stays near is bitten.
    if(ready&&distance<spec.reach!||a.state==='attack'&&a.attackCooldown<.3&&distance<VIPER.NEAR+.4){a.yaw=Math.atan2(dx,dz);if(blow(a,distance,.28,strike,'toxic'))a.angered=false;return;}
    if(a.angered&&Math.hypot(a.position.x-a.home.x,a.position.z-a.home.z)<VIPER.LEASH){a.state='chase';toward(a,player.x,player.z,spec.speed*dt);land();return;}
    a.yaw=Math.atan2(dx,dz);a.state='warn';return;
  }
  if(a.memorySeconds>0){a.memorySeconds=Math.max(0,a.memorySeconds-dt);a.state='warn';if(!a.memorySeconds){a.warned=0;a.angered=false;}return;}
  a.warned=0;a.angered=false;if(Math.hypot(a.position.x-a.home.x,a.position.z-a.home.z)>4.6){a.state='return';toward(a,a.home.x,a.home.z,spec.speed*.6*dt);land();return;}
  stroll(a,dt,ground.heightAt);
}

function crocodile(a:WildlifeActor,dt:number,player:Vec3,ground:FaunaGround,strike:Strike,sees:boolean):void{
  const spec=SPECIES.crocodile,dx=player.x-a.position.x,dz=player.z-a.position.z,distance=Math.hypot(dx,dz),swims=ground.swimming();a.attackCooldown=Math.max(0,a.attackCooldown-dt);
  // It lies on the ground, or on the water where that is deep enough to carry it.
  const settle=()=>{const land=ground.heightAt(a.position.x,a.position.z),line=ground.surfaceAt(a.position.x,a.position.z)-CROCODILE.DRAUGHT;a.afloat=line>land+.04;a.position.y=(a.afloat?line:land)+.05;};
  if(distance>92){a.state='wander';settle();return;}
  const far=Math.hypot(a.position.x-a.home.x,a.position.z-a.home.z),leash=swims||a.afloat?CROCODILE.WATER:CROCODILE.LAND,near=swims?CROCODILE.SEEN:spec.aggro,level=Math.abs(player.y-a.position.y)<2.6;
  if(a.state==='return'&&far>2.5&&!a.angered||far>leash){a.angered=false;a.state='return';toward(a,a.home.x,a.home.z,(a.afloat?CROCODILE.SWIM:spec.speed*.5)*.7*dt);settle();return;}
  const hunts=sees&&level&&(distance<near||a.angered&&distance<26||(a.state==='chase'||a.state==='attack')&&distance<near*1.8);
  if(hunts){
    if(distance<spec.reach!||a.state==='attack'&&a.attackCooldown<CROCODILE.WINDUP&&distance<spec.reach!+1){a.yaw=Math.atan2(dx,dz);blow(a,distance,CROCODILE.WINDUP,strike);settle();return;}
    a.state='chase';toward(a,player.x,player.z,Math.min(distance-spec.reach!+.2,(a.afloat?CROCODILE.SWIM:spec.speed)*dt));settle();return;
  }
  a.angered=false;
  if(sees&&distance<spec.warn!&&(a.warned??0)<6){a.warned=(a.warned??0)+dt;a.state='warn';a.yaw=Math.atan2(dx,dz);settle();return;}if(distance>spec.warn!*1.4)a.warned=0;
  // Most of the day it basks; now and then it goes for a swim.
  stroll(a,dt,ground.heightAt);settle();
}

function shark(a:WildlifeActor,dt:number,player:Vec3,ground:FaunaGround,strike:Strike):void{
  const spec=SPECIES.shark,distance=Math.hypot(player.x-a.position.x,player.z-a.position.z);a.attackCooldown=Math.max(0,a.attackCooldown-dt);a.afloat=true;a.combatMoveTime=Math.max(0,a.combatMoveTime-dt);if(distance>100)return;
  const open=(x:number,z:number)=>ground.surfaceAt(x,z)-ground.heightAt(x,z)>SHARK.SHALLOW,away=Math.hypot(a.position.x-a.home.x,a.position.z-a.home.z);
  /** Swims on, never into the bed, out of the water or into the shallows. */
  const swim=(x:number,y:number,z:number,speed:number)=>{
    const px=a.position.x,pz=a.position.z,want=Math.atan2(x-px,z-pz);let turn=(want-a.yaw)%(Math.PI*2);if(turn>Math.PI)turn-=Math.PI*2;else if(turn<-Math.PI)turn+=Math.PI*2;a.yaw+=Math.max(-2.3*dt,Math.min(2.3*dt,turn));
    let nx=px+Math.sin(a.yaw)*speed*dt,nz=pz+Math.cos(a.yaw)*speed*dt;if(!open(nx,nz)){const home=Math.atan2(a.home.x-px,a.home.z-pz);a.yaw+=((home-a.yaw+Math.PI*3)%(Math.PI*2)-Math.PI)*Math.min(1,dt*5);nx=px+(a.home.x-px)/(away||1)*speed*dt*.6;nz=pz+(a.home.z-pz)/(away||1)*speed*dt*.6;if(!open(nx,nz)){nx=px;nz=pz;}}
    a.position.x=nx;a.position.z=nz;const low=ground.heightAt(nx,nz)+SHARK.FLOOR,high=ground.surfaceAt(nx,nz)-SHARK.ROOF,goal=Math.max(low,Math.min(high,y)),rise=goal-a.position.y;a.position.y=Math.max(low,Math.min(Math.max(low,high),a.position.y+Math.sign(rise)*Math.min(Math.abs(rise),1.7*dt)));
  };
  const prey=ground.swimming()&&distance<(a.warned?SHARK.NOTICE*1.3:SHARK.NOTICE)&&away<SHARK.LEASH;
  // Badly hurt it swims off, and does so for a while.
  if(a.angered&&a.health<spec.health*.4){a.angered=false;a.memorySeconds=14;}
  if(a.memorySeconds>0){a.memorySeconds=Math.max(0,a.memorySeconds-dt);a.state='flee';a.warned=0;swim(a.position.x*2-player.x,a.position.y-3,a.position.z*2-player.z,spec.speed);return;}
  if(prey){
    const depth=player.y+.4,dy=Math.abs(a.position.y-depth);if(a.angered)a.warned=SHARK.CIRCLE;a.warned=(a.warned??0)+dt;
    if(a.combatMoveTime>0){a.state='reposition';swim(a.position.x+Math.sin(a.yaw)*6,depth-1.5,a.position.z+Math.cos(a.yaw)*6,spec.speed*.85);return;}
    // First it goes round the swimmer, closer and closer, with the fin above the water. That is the time to get out.
    if(a.warned<SHARK.CIRCLE){a.state='warn';const angle=Math.atan2(a.position.x-player.x,a.position.z-player.z)+.55,r=13-6*a.warned/SHARK.CIRCLE;swim(player.x+Math.sin(angle)*r,ground.surfaceAt(a.position.x,a.position.z)-SHARK.ROOF,player.z+Math.cos(angle)*r,3.4);return;}
    const real=Math.hypot(distance,dy);if(real<spec.reach!||a.state==='attack'&&a.attackCooldown<SHARK.WINDUP&&real<spec.reach!+1.2){a.yaw=Math.atan2(player.x-a.position.x,player.z-a.position.z);if(blow(a,real,SHARK.WINDUP,strike)){a.combatMoveTime=SHARK.TURN_AWAY;a.angered=false;a.warned=SHARK.CIRCLE;}return;}
    a.state='chase';swim(player.x,depth,player.z,spec.speed);return;
  }
  a.warned=0;a.angered=false;
  if(away>SHARK.PATROL*2.2){a.state='return';swim(a.home.x,a.home.y,a.home.z,spec.stroll!*1.4);return;}
  // Wide rounds about its wreck, rising and sinking a little.
  a.state='wander';a.wanderTime+=dt;const way=Math.atan2(a.position.x-a.home.x,a.position.z-a.home.z)+((a.seed&1)?.5:-.5);swim(a.home.x+Math.sin(way)*SHARK.PATROL,a.home.y+Math.sin(a.wanderTime*.13+a.seed)*2.2,a.home.z+Math.cos(way)*SHARK.PATROL,spec.stroll!);
}
