import {createRaider,type WildlifeActor} from '../combat/wildlife';
import type {GameState,Vec3} from '../core/types';
import {accessMemory,doorOpen,startClock,stopClock} from '../survival/access';
import {RAIDER} from '../survival/raids';
import {VAULT} from '../world/largeRigPlan';
import {keepOnDeck,rigMarch,rigWorld,type Rig} from '../world/rigPlan';

export interface VaultHost{
  state():GameState;cs():boolean;notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;save():void;
  /** Brings somebody into the world and takes them out again. */
  enter(actor:WildlifeActor):void;leave(actor:WildlifeActor):void;
}
interface Marcher{actor:WildlifeActor;way:{x:number;y:number;z:number}[];/** Seconds until they set out. */wait:number;leg:number}
/** Metres a second over the flights, and where the three of a group take their stand before the vault. */
const PACE=2.5,STANDS=[[-13,-4.4],[-4.6,-4.8],[-9.4,-2]] as const,/* flight and wait */FLIGHTS=[[5,0],[6,.4],[5,1.6]] as const,LEVEL=5;
const clock=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
/** The chest of the large rig: a clock of three minutes, an alarm, and heavy guards who come over the flights in two groups. The clock is part of a save, the guards are not. */
export class VaultEvent{
  private sent=0;private readonly party:Marcher[]=[];private beat=0;private run=0;private flash=0;
  constructor(private readonly host:VaultHost,private readonly rig:Rig,/** Locked room, which gives the power. */private readonly room:string,/** Name of the chest in the save. */readonly id:string,private readonly chest:Vec3){}
  get left():number{return accessMemory(this.host.state(),this.id).clock??0;}
  get open():boolean{return doorOpen(this.host.state(),this.id);}
  /** Guards who still stand. */
  get guards():readonly WildlifeActor[]{return this.party.filter(m=>m.actor.state!=='dead').map(m=>m.actor);}
  /** Brightness of the lamps of the alarm. */
  get glow():number{return this.flash;}
  private get powered():boolean{return (accessMemory(this.host.state(),this.room).fuse??0)>0;}
  prompt():{action:string;detail:string}|null{
    if(this.open)return null;const cs=this.host.cs(),left=this.left;
    if(left>0)return{action:cs?'ODEMYKÁ SE':'UNLOCKING',detail:cs?`Ještě ${clock(left)} · zůstaň poblíž`:`${clock(left)} left · stay close`};
    return this.powered?{action:cs?'SPUSTIT ODEMYKÁNÍ':'START UNLOCKING',detail:cs?`Trvá ${clock(VAULT.SECONDS)} a přivolá těžké strážce`:`Takes ${clock(VAULT.SECONDS)} and calls heavy guards`}:{action:cs?'BEZ PROUDU':'NO POWER',detail:cs?'Zámek potřebuje pojistku u generátoru':'The lock needs the fuse by the generator'};
  }
  /** True when the chest may be opened now. */
  use():boolean{
    if(this.open)return true;const h=this.host;if(this.left>0)return false;
    if(!this.powered){h.notify('Zámek nemá proud · vlož pojistku u generátoru','The lock has no power · put a fuse in by the generator');return false;}
    this.dismiss();this.sent=0;this.beat=0;startClock(h.state(),this.id,VAULT.SECONDS);h.sound('device.reader.ok',this.chest);h.notify('Odemykání spuštěno · tři minuty · strážci jdou po schodech','Unlocking has begun · three minutes · guards are on the stairs');h.save();return false;
  }
  /** The clock ran out. */
  done():void{this.host.sound('device.gate',this.chest);this.host.notify('Hlavní bedna je odemčená','The main chest is unlocked');this.host.save();}
  update(dt:number,player:Vec3):void{
    const left=this.left,far=Math.hypot(player.x-this.rig.x,player.z-this.rig.z)>VAULT.FORGET;this.run+=dt;this.flash=left>0?Math.max(0,Math.sin(this.run*5.2))**2:0;
    if(far){if(left>0){stopClock(this.host.state(),this.id);this.host.notify('Odešel jsi příliš daleko · odemykání se zastavilo','You went too far · the unlocking has stopped');}this.dismiss();this.sent=0;return;}
    if(left>0){
      if((this.beat-=dt)<=0){this.beat=2.4;for(const [x,z] of [[-10.5,-8.2],[-17,5.4]] as const)this.host.sound('rig.alarm',rigWorld(this.rig,x,this.chest.y+2.6,z));}
      while(this.sent<VAULT.WAVES.length&&left<=VAULT.WAVES[this.sent]!)this.wave(this.sent++);
    }
    for(const m of this.party)if(m.actor.state!=='dead')this.march(m,dt);
  }
  private wave(n:number):void{
    const seed=this.host.state().seed;for(let i=0;i<VAULT.EACH;i++){
      const [flight,wait]=FLIGHTS[i]!,stand=STANDS[(i+n)%STANDS.length]!,way=[...rigMarch(this.rig,flight,LEVEL),rigWorld(this.rig,stand[0],this.chest.y,stand[1])],from=way[0]!,actor=createRaider(`${RAIDER}${this.rig.id}-${seed}-${n}-${i}`,'guard',from,this.rig.yaw,(seed^Math.imul(n*4+i+1,0x9e3779b1))>>>0);
      actor.health=actor.maxHealth=VAULT.HEALTH;const m:Marcher={actor,way,wait,leg:0};actor.floor=p=>this.floor(m,p);actor.busy=true;this.party.push(m);this.at.set(m,{...from});this.host.enter(actor);}
    this.host.notify(n?'Druhá skupina strážců':'Těžcí strážci jsou na schodech',n?'A second group of guards':'Heavy guards are on the stairs');
  }
  private readonly at=new Map<Marcher,{x:number;y:number;z:number}>();
  /** On the way somebody stands where the way leads; afterwards on the free part of the deck. */
  private floor(m:Marcher,p:Vec3):number{const at=this.at.get(m);if(!at)return keepOnDeck(this.rig,LEVEL,p);p.x=at.x;p.z=at.z;return at.y;}
  private march(m:Marcher,dt:number):void{
    const at=this.at.get(m);if(!at)return;if(m.wait>0){m.wait-=dt;return;}let step=(m.actor.staggerSeconds>0?0:PACE)*dt;
    while(step>0){const to=m.way[m.leg+1];if(!to){this.at.delete(m);m.actor.busy=false;return;}const dx=to.x-at.x,dy=to.y-at.y,dz=to.z-at.z,d=Math.hypot(dx,dy,dz);if(d<=step){Object.assign(at,to);m.leg++;step-=d;}else{const k=step/d;at.x+=dx*k;at.y+=dy*k;at.z+=dz*k;step=0;if(!m.actor.canSeePlayer)m.actor.yaw=Math.atan2(dx,dz);}}
  }
  dismiss():void{for(const m of this.party)this.host.leave(m.actor);this.party.length=0;this.at.clear();}
}
