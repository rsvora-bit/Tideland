import type {ItemId,ItemStack,Vec3} from '../core/types';
import type {Station} from './stations';
import type {WildlifeActor} from '../combat/wildlife';
import {FIREARMS,isFirearm,type FirearmDefinition} from '../combat/firearms';
import {maxDurability} from '../combat/durability';

/** Sharpened stakes: hurt and slow whoever touches them, and give way in the end. */
export const BARRICADE={HEALTH:250,HURT:6,PLAYER_HURT:4,EVERY:.8,SLOW:.35,MEND_WOOD:25,MEND:125,HALF_X:1.12,HALF_Z:.5,MARGIN:.4} as const;
/** Four short barrels: only people who come to rob set them off. */
export const TRAP={REACH:5,HALF_ANGLE:Math.PI/6,EVERY:1.4,DAMAGE:78,MUZZLE:.64} as const;
/** Watches a circle, takes the gun and the rounds it is given. Its power is in `power.ts`. */
export const TURRET={RANGE:25,EYE:1.09,TURN:3.4,AIMED:.10,PACE:1.6,FASTEST:.24,HIT_NEAR:.88,HIT_FAR:.56} as const;
const TURRET_AMMO:readonly ItemId[]=['pistolAmmo','shotgunShells','rifleAmmo'];

export const isDefence=(kind:string)=>kind==='woodBarricade'||kind==='shotgunTrap'||kind==='autoTurret';
export const defenceAccepts=(kind:string,index:number,item:ItemId):boolean=>kind==='shotgunTrap'?item==='shotgunShells':kind==='autoTurret'?index===0?isFirearm(item)&&TURRET_AMMO.includes(FIREARMS[item].ammoItemId):TURRET_AMMO.includes(item):true;
export const barricadeHealth=(s:Pick<Station,'health'>):number=>s.health??BARRICADE.HEALTH;
/** Takes health off a barricade; true when nothing is left of it. */
export function hitBarricade(s:Station,amount:number):boolean{const left=Math.max(0,barricadeHealth(s)-Math.max(0,amount));s.health=left;return left<=0;}
export function mendBarricade(s:Station):boolean{const now=barricadeHealth(s);if(now>=BARRICADE.HEALTH)return false;const next=Math.min(BARRICADE.HEALTH,now+BARRICADE.MEND);if(next>=BARRICADE.HEALTH)delete s.health;else s.health=next;return true;}
export function touchesBarricade(s:Pick<Station,'position'|'rotation'>,p:Vec3,margin:number=BARRICADE.MARGIN):boolean{
  const dx=p.x-s.position.x,dz=p.z-s.position.z,c=Math.cos(s.rotation),n=Math.sin(s.rotation);return Math.abs(p.y-s.position.y)<1.4&&Math.abs(dx*c-dz*n)<BARRICADE.HALF_X+margin&&Math.abs(dx*n+dz*c)<BARRICADE.HALF_Z+margin;
}
const angleTo=(from:Vec3,to:Vec3)=>Math.atan2(to.x-from.x,to.z-from.z);
export const turnBetween=(a:number,b:number):number=>{const d=(b-a)%(Math.PI*2);return d>Math.PI?d-Math.PI*2:d<-Math.PI?d+Math.PI*2:d;};
const alive=(a:WildlifeActor)=>a.state!=='dead'&&a.health>0;
/** Raiders and other armed people, wolves and bears, and a boar that has been hurt. Never the player, never game. */
export const turretEnemy=(a:WildlifeActor):boolean=>alive(a)&&(a.species==='islandScavenger'||a.species==='islandWolf'||a.species==='brownBear'||a.species==='polarBear'||a.species==='crocodile'&&!a.afloat||(a.species==='coastalBoar'||a.species==='snake')&&a.angered);
export const body=(a:WildlifeActor):Vec3=>({x:a.position.x,y:a.position.y+(a.species==='islandScavenger'?1.1:a.species==='brownBear'||a.species==='polarBear'?.92:a.species==='crocodile'?.3:a.species==='snake'?.14:.62),z:a.position.z});

export function trapTarget(s:Station,actors:readonly WildlifeActor[],clear:(from:Vec3,to:Vec3)=>boolean):WildlifeActor|null{
  let best:WildlifeActor|null=null,near:number=TRAP.REACH;const from={x:s.position.x,y:s.position.y+TRAP.MUZZLE,z:s.position.z};
  for(const a of actors){if(a.species!=='islandScavenger'||!alive(a)||Math.abs(a.position.y-s.position.y)>1.8)continue;const d=Math.hypot(a.position.x-from.x,a.position.z-from.z);if(d>=near||Math.abs(turnBetween(s.rotation,angleTo(from,a.position)))>TRAP.HALF_ANGLE||!clear(from,body(a)))continue;best=a;near=d;}
  return best;
}
export const trapDamage=(distance:number):number=>Math.round(TRAP.DAMAGE*(1-.45*Math.min(1,Math.max(0,distance)/TRAP.REACH)));
export function turretTarget(s:Station,actors:readonly WildlifeActor[],clear:(from:Vec3,to:Vec3)=>boolean):WildlifeActor|null{
  const from={x:s.position.x,y:s.position.y+TURRET.EYE,z:s.position.z},near=actors.filter(turretEnemy).map(a=>({a,d:Math.hypot(a.position.x-from.x,a.position.y-s.position.y,a.position.z-from.z)})).filter(x=>x.d<=TURRET.RANGE).sort((p,q)=>p.d-q.d);
  return near.find(x=>clear(from,body(x.a)))?.a??null;
}
export function turretGun(s:Station):{stack:ItemStack;gun:FirearmDefinition;ammo:number}|null{
  const stack=s.inventory[0];if(!stack||!isFirearm(stack.itemId))return null;const gun=FIREARMS[stack.itemId];return {stack,gun,ammo:s.inventory.findIndex((x,i)=>i>0&&x?.itemId===gun.ammoItemId)};
}
export type DefenceStatus='OFF'|'BLOCKED_NO_POWER'|'BLOCKED_NO_WEAPON'|'BLOCKED_NO_AMMO'|'WATCHING';
export function defenceStatus(s:Station,powered:boolean):DefenceStatus{
  if(!s.active)return 'OFF';if(s.kind==='shotgunTrap')return s.inventory.some(x=>x?.itemId==='shotgunShells')?'WATCHING':'BLOCKED_NO_AMMO';
  if(!powered)return 'BLOCKED_NO_POWER';const gun=turretGun(s);return !gun?'BLOCKED_NO_WEAPON':gun.ammo<0?'BLOCKED_NO_AMMO':'WATCHING';
}
function useOne(s:Station,index:number):boolean{const stack=s.inventory[index];if(!stack)return false;if(--stack.count<=0)s.inventory[index]=null;return true;}
export const turretInterval=(gun:FirearmDefinition)=>Math.max(TURRET.FASTEST,gun.fireInterval*TURRET.PACE);
export function turretDamage(gun:FirearmDefinition,distance:number):number{return Math.max(1,Math.round(gun.damage*(gun.pellets>1?gun.pellets*.8*Math.max(.2,1-distance/gun.range):Math.max(.7,1-distance/gun.range*.4))));}
/** One round goes and the gun wears. `broken` when it fell apart. */
export function spendTurretRound(s:Station):{gun:FirearmDefinition;broken:boolean}|null{
  const held=turretGun(s);if(!held||held.ammo<0)return null;useOne(s,held.ammo);const {stack,gun}=held,left=(stack.condition??maxDurability(stack.itemId))-gun.durabilityPerShot;
  if(left<1){s.inventory[0]=null;return {gun,broken:true};}stack.condition=left;return {gun,broken:false};
}

export interface DefenceHost {
  /** Nothing solid stands between the two places. */
  clear(from:Vec3,to:Vec3):boolean;powered(id:string):boolean;random():number;
  hit(actor:WildlifeActor,damage:number,by:Station,type:'projectile'|'melee'):void;
  shot(by:Station,gun:FirearmDefinition|null,from:Vec3,to:Vec3):void;
  broke(by:Station):void;/** A turret noticed somebody. */noticed(by:Station):void;
}
interface Watch{yaw:number;pitch:number;wait:number;look:number;target:WildlifeActor|null}
/** Runs what guards the base. Where a turret points and how long a trap waits is not saved. */
export class BaseDefence {
  readonly aims=new Map<string,Watch>();private readonly pricked=new Map<string,number>();
  private watch(s:Station):Watch{let w=this.aims.get(s.id);if(!w)this.aims.set(s.id,w={yaw:s.rotation,pitch:0,wait:0,look:0,target:null});return w;}
  tick(dt:number,time:number,stations:readonly Station[],actors:readonly WildlifeActor[],host:DefenceHost):void{
    const guards=stations.filter(s=>isDefence(s.kind));if(!guards.length){if(this.aims.size)this.aims.clear();return;}
    for(const id of this.aims.keys())if(!guards.some(s=>s.id===id))this.aims.delete(id);
    for(const s of guards)if(s.kind==='autoTurret')this.turret(s,dt,time,actors,host);else if(s.kind==='shotgunTrap')this.trap(s,dt,actors,host);
    const stakes=guards.filter(s=>s.kind==='woodBarricade');for(const a of actors){
      if(!alive(a)||!stakes.length)continue;const at=stakes.find(s=>Math.abs(s.position.x-a.position.x)<3&&Math.abs(s.position.z-a.position.z)<3&&touchesBarricade(s,a.position));if(!at){this.pricked.delete(a.id);continue;}
      a.slowed=.3;const wait=(this.pricked.get(a.id)??0)-dt;if(wait>0){this.pricked.set(a.id,wait);continue;}this.pricked.set(a.id,BARRICADE.EVERY);host.hit(a,BARRICADE.HURT,at,'melee');
    }
  }
  private trap(s:Station,dt:number,actors:readonly WildlifeActor[],host:DefenceHost):void{
    const w=this.watch(s);w.wait=Math.max(0,w.wait-dt);w.look-=dt;if(w.wait>0||w.look>0||defenceStatus(s,true)!=='WATCHING')return;w.look=.1;
    const target=trapTarget(s,actors,host.clear);if(!target)return;const slot=s.inventory.findIndex(x=>x?.itemId==='shotgunShells');if(!useOne(s,slot))return;w.wait=TRAP.EVERY;
    const from={x:s.position.x+Math.sin(s.rotation)*.55,y:s.position.y+TRAP.MUZZLE,z:s.position.z+Math.cos(s.rotation)*.55},distance=Math.hypot(target.position.x-s.position.x,target.position.z-s.position.z);host.shot(s,null,from,body(target));host.hit(target,trapDamage(distance),s,'projectile');
  }
  private turret(s:Station,dt:number,time:number,actors:readonly WildlifeActor[],host:DefenceHost):void{
    const w=this.watch(s);w.wait=Math.max(0,w.wait-dt);const status=defenceStatus(s,host.powered(s.id));
    if(status==='OFF'||status==='BLOCKED_NO_POWER'){w.target=null;w.pitch+=(-.32-w.pitch)*Math.min(1,dt*2);return;}
    w.look-=dt;if(w.look<=0){w.look=.25;const before=w.target;w.target=status==='WATCHING'?turretTarget(s,actors,host.clear):null;if(w.target&&w.target!==before)host.noticed(s);}
    if(w.target&&!turretEnemy(w.target))w.target=null;
    const from={x:s.position.x,y:s.position.y+TURRET.EYE,z:s.position.z},to=w.target?body(w.target):null,distance=to?Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z):0;
    const yaw=to?angleTo(from,to):s.rotation+Math.sin(time*.45+s.position.x)*.9,pitch=to?Math.atan2(to.y-from.y,Math.hypot(to.x-from.x,to.z-from.z)):0,off=turnBetween(w.yaw,yaw),step=(to?TURRET.TURN:.7)*dt;
    w.yaw+=Math.max(-step,Math.min(step,off));w.pitch+=(pitch-w.pitch)*Math.min(1,dt*7);if(!to||!w.target||w.wait>0||Math.abs(turnBetween(w.yaw,yaw))>TURRET.AIMED)return;
    const shot=spendTurretRound(s);if(!shot)return;w.wait=turretInterval(shot.gun);const target=w.target,muzzle={x:from.x+Math.sin(w.yaw)*.86,y:from.y+Math.sin(w.pitch)*.86,z:from.z+Math.cos(w.yaw)*.86};
    host.shot(s,shot.gun,muzzle,to);const chance=TURRET.HIT_NEAR+(TURRET.HIT_FAR-TURRET.HIT_NEAR)*Math.min(1,distance/TURRET.RANGE);if(host.random()<chance)host.hit(target,turretDamage(shot.gun,distance),s,'projectile');if(shot.broken)host.broke(s);
  }
}
