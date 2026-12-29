import type {Vec3} from '../../core/types';
import type {WildlifeActor} from '../wildlife';
import {findCover,hidden,lane,type Cover} from './cover';
import {FLANK,alongArc,flankPoint,roles,type Role} from './flanking';
import {keepApart,steer,type Senses} from './steering';

/** Seconds and shares of the fight of people. */
export const TACTICS={
  /** Aiming that is seen and heard before every shot. */AIM:.6,/** Below this share of health somebody looks for cover to bandage himself. */LOW:.55,
  HEAL_SECONDS:2.6,HEAL:[25,35],/** Shots before a pause in cover. */BURST:[2,3],/** He looks where the last one went before he steps back. */LINGER:.8,/** Longest search for a clear shot; after it he fires all the same. */SHIFT:2.4,/** Seconds of stepping back before he stands and shoots. */CLOSE:2,HIDE:[.9,2.2],PAUSE_REACH:4.7,LOW_REACH:8.5,/** Seconds between two looks for cover and between two flanking moves. */SEARCH:2.6,FLANK_AGAIN:9,FLANK_SECONDS:7,CALM:12,
}as const;
export type Signal='aim'|'heal'|'healed'|'interrupted'|'cover'|'flank';
type Mode='fight'|'toCover'|'hide'|'heal'|'peek'|'flank';
interface Mind{mode:Mode;left:number;cover:Cover|null;low:boolean;healed:boolean;health:number;search:number;shots:number;burst:number;sequence:number;aiming:boolean;side:-1|0|1;role:Role|null;goal:Vec3|null;/** Where the one stands who holds the player. */holder:Vec3|null;again:number;calm:number;/** Metres left to the place he walks to. */remains:number;/** Seconds without room to step back, and those for which he then stands. */stuck:number;stand:number;/** Seconds since his last shot. */since:number;shift:number;/** Seconds spent stepping back from somebody near. */close:number;unseen:number}
export interface Moment{dt:number;/** Feet and eyes of the player. */player:Vec3;eyes:Vec3;floor:(p:Vec3)=>number;speed:number;radius:number}
const ranged=(a:WildlifeActor)=>a.archetype==='guard'||a.archetype==='lookout';
const hostile=(a:WildlifeActor)=>a.state!=='dead'&&(a.angered||a.alerted);
/** Raiders who are after a base keep to it; those who only guard fight like everybody else. */
const free=(a:WildlifeActor)=>!a.busy&&!a.raid?.goal&&!a.raid?.leave;

/** How people fight together: cover, peeking, a bandage, going round the player and the moment of aiming. Nothing of it is saved. */
export class Tactics{
  private readonly minds=new Map<string,Mind>();private planIn=0;private searched=false;
  constructor(readonly senses:Senses,private readonly signal:(actor:WildlifeActor,what:Signal)=>void=()=>{}){}
  private mind(a:WildlifeActor):Mind{let m=this.minds.get(a.id);if(!m){m={mode:'fight',left:0,cover:null,low:false,healed:false,health:a.health,search:0,shots:0,burst:TACTICS.BURST[0]+a.seed%2,sequence:a.shotSequence??0,aiming:false,side:0,role:null,goal:null,holder:null,again:(a.seed%30)/10,calm:0,remains:Infinity,stuck:0,stand:0,since:9,shift:2.4,close:0,unseen:9};this.minds.set(a.id,m);}return m;}
  mode(id:string):Mode{return this.minds.get(id)?.mode??'fight';}
  role(id:string):Role['kind']|null{return this.minds.get(id)?.role?.kind??null;}
  aiming(id:string):boolean{return this.minds.get(id)?.aiming??false;}
  forget(id:string):void{this.minds.delete(id);}
  clear():void{this.minds.clear();}
  /** Once for all people of a frame: who holds and who goes round. */
  plan(dt:number,actors:readonly WildlifeActor[],player:Vec3):void{
    this.searched=false;if((this.planIn-=dt)>0)return;this.planIn=.5;
    const near=actors.filter(a=>a.species==='islandScavenger'&&hostile(a)&&free(a)&&a.memorySeconds>0&&Math.hypot(a.position.x-player.x,a.position.z-player.z)<FLANK.GROUP&&Math.abs(a.position.y-player.y)<FLANK.LEVEL),given=near.length>1?roles(near.map(a=>({id:a.id,position:a.position,ranged:ranged(a),sees:a.canSeePlayer})),near[0]!.lastKnownPlayer):null,holder=given&&near.find(a=>given.get(a.id)?.kind==='hold');
    for(const a of near){const m=this.mind(a);m.role=given?.get(a.id)??null;m.holder=m.role?.kind==='flank'&&holder?{...holder.position}:null;}
    for(const [id,m] of this.minds)if(!near.some(a=>a.id===id))m.role=null;
  }
  /** Moves somebody by the tactics of the moment. True when he is done for this frame; false leaves him to his usual fighting. */
  act(a:WildlifeActor,t:Moment):boolean{
    const m=this.mind(a);if(a.canSeePlayer&&m.unseen>.6){/* whoever comes into sight is aimed at first */a.attackCooldown=Math.max(a.attackCooldown,TACTICS.AIM+t.dt);m.unseen=0;}const hurt=a.health<m.health-.01;m.health=a.health;m.search-=t.dt;m.again-=t.dt;m.since+=t.dt;m.remains=Infinity;if((m.stand-=t.dt)<=0)a.cornered=false;
    if(!hostile(a)||!free(a)||a.memorySeconds<=0&&m.mode==='fight'){m.aiming=false;if((m.calm+=t.dt)>TACTICS.CALM){m.healed=m.low=false;m.shots=0;}if(m.mode!=='fight'){m.mode='fight';m.cover=null;}return false;}
    m.calm=0;if(a.staggerSeconds>0){m.aiming=false;if(m.mode==='heal'){this.signal(a,'interrupted');this.end(a,m);m.search=5;}return false;}
    const seq=a.shotSequence??0;if(seq!==m.sequence){m.shots+=seq-m.sequence;m.sequence=seq;m.since=0;m.aiming=false;}
    if(m.mode==='fight'){this.choose(a,m,t);if(m.mode==='fight')return this.aim(a,m,t);}
    a.attackCooldown=Math.max(0,a.attackCooldown-t.dt);m.left-=t.dt;/* he knows that somebody is out there */a.memorySeconds=Math.max(a.memorySeconds,1.2);a.state='reposition';
    /* nobody bandages himself or hides from somebody who already stands before him */if(m.mode!=='flank'&&a.canSeePlayer&&Math.hypot(t.player.x-a.position.x,t.player.z-a.position.z)<3.5){if(m.mode==='heal')this.signal(a,'interrupted');this.end(a,m);m.search=5;return true;}
    if(m.mode==='toCover'){const to=m.cover!.hide;if(this.walk(a,to,1.12,t)<.3){this.look(a);if(m.low&&!m.healed){m.mode='heal';m.left=TACTICS.HEAL_SECONDS;this.signal(a,'heal');}else{m.mode='hide';m.left=TACTICS.HIDE[0];}}else if(m.left<=0)this.end(a,m);return true;}
    if(m.mode==='heal'){this.look(a);if(hurt){this.signal(a,'interrupted');this.end(a,m);m.search=5;return true;}if(m.left<=0){m.healed=true;a.health=m.health=Math.min(a.maxHealth,a.health+TACTICS.HEAL[0]+a.seed%(TACTICS.HEAL[1]-TACTICS.HEAL[0]+1));this.signal(a,'healed');m.mode='hide';m.left=.4;}return true;}
    if(m.mode==='hide'){this.look(a);/* found, or long enough out of sight */if(hurt||m.left<=0&&(a.attackCooldown<=TACTICS.AIM+.3||m.left<=TACTICS.HIDE[0]-TACTICS.HIDE[1])){m.mode='peek';m.left=2.4;}return true;}
    if(m.mode==='peek'){if(a.canSeePlayer&&lane(a.position,t.eyes,this.senses)||this.walk(a,m.cover!.peek,.8,t)<.25||m.left<=0){this.look(a);this.end(a,m);m.search=Math.max(m.search,.6);a.perceptionCooldown=0;}return true;}
    /* flank */if(hurt&&a.health<a.maxHealth*TACTICS.LOW||m.left<=0||!m.goal||this.walk(a,alongArc(a.position,m.goal,a.lastKnownPlayer),1.05,t,m.goal)<.8||!ranged(a)&&a.canSeePlayer&&Math.hypot(t.player.x-a.position.x,t.player.z-a.position.z)<3){this.look(a);this.end(a,m);a.perceptionCooldown=0;}return true;
  }
  private end(a:WildlifeActor,m:Mind):void{a.memorySeconds=Math.max(a.memorySeconds,2.5);m.mode='fight';m.cover=null;m.shots=0;}
  private choose(a:WildlifeActor,m:Mind,t:Moment):void{
    const far=Math.hypot(t.player.x-a.position.x,t.player.z-a.position.z),low=a.health<a.maxHealth*TACTICS.LOW&&!m.healed;
    /* nobody turns his back on a blade an arm's length away */if((low&&far>4||ranged(a)&&m.shots>=m.burst&&m.since>=TACTICS.LINGER&&a.attackCooldown>1.2)&&m.search<=0&&!this.searched){
      this.searched=true;m.search=TACTICS.SEARCH;const threat=a.canSeePlayer?t.eyes:{x:a.lastKnownPlayer.x,y:a.lastKnownPlayer.y+1.6,z:a.lastKnownPlayer.z},cover=findCover(a.position,threat,t.radius,low?TACTICS.LOW_REACH:TACTICS.PAUSE_REACH,t.floor,this.senses);
      if(cover){m.cover=cover;m.low=low;m.mode='toCover';m.left=4;m.aiming=false;this.signal(a,'cover');return;}
      /* nowhere to hide, but far away or out of sight: the bandage goes on where he stands */if(low&&(far>15||!a.canSeePlayer&&hidden(a.position,threat,this.senses))){m.cover={hide:{...a.position},peek:{...a.position}};m.low=true;m.mode='heal';m.left=TACTICS.HEAL_SECONDS;m.aiming=false;this.signal(a,'heal');return;}
    }
    if(m.role?.kind==='flank'&&m.holder&&m.again<=0&&!m.aiming&&far>(ranged(a)?7:5)){
      const goal=flankPoint(m.holder,a.lastKnownPlayer,m.role,ranged(a)?FLANK.RANGED:FLANK.BLADE,a.position.y,t.floor);m.again=TACTICS.FLANK_AGAIN;if(goal&&Math.hypot(goal.x-a.position.x,goal.z-a.position.z)>2.5){m.goal=goal;m.mode='flank';m.left=TACTICS.FLANK_SECONDS;this.signal(a,'flank');}
    }
  }
  /** Before a shot he stands still and takes aim. The time is part of the pause between shots, so nobody shoots more often; only the first shot waits. */
  private aim(a:WildlifeActor,m:Mind,t:Moment):boolean{
    if(!ranged(a))return false;const far=Math.hypot(t.player.x-a.position.x,t.player.z-a.position.z),/* who aims already does not start anew for one step of the player */near=(a.archetype==='guard'?10:9)-(m.aiming?3:0),ready=a.canSeePlayer&&(far>=near||!!a.cornered)&&far<=(a.archetype==='guard'?25:21);
    if(!ready){m.aiming=false;if((m.unseen=a.canSeePlayer?0:m.unseen+t.dt)>.6)a.attackCooldown=Math.max(a.attackCooldown,TACTICS.AIM+t.dt);return false;}
    if(a.attackCooldown>TACTICS.AIM){m.shift=TACTICS.SHIFT;return false;}
    /* seen, but something is in the way of the shot: a few steps to the side first */if(!m.aiming&&m.shift>0&&!lane(a.position,t.eyes,this.senses)){m.shift-=t.dt;a.attackCooldown=TACTICS.AIM;a.state='reposition';const x=t.player.x-a.position.x,z=t.player.z-a.position.z,l=Math.hypot(x,z)||1,way=a.combatMoveDirection||1;a.position.x+=z/l*way*t.speed*.6*t.dt;a.position.z-=x/l*way*t.speed*.6*t.dt;a.yaw=Math.atan2(x,z);return true;}
    if(!m.aiming){m.aiming=true;/* and the shot is his next move */m.stand=Math.max(m.stand,TACTICS.AIM+.2);a.cornered=true;a.attackCooldown=Math.max(a.attackCooldown,TACTICS.AIM-t.dt);this.signal(a,'aim');}
    if(a.attackCooldown-t.dt<=0)return false;a.attackCooldown-=t.dt;a.state='attack';a.yaw=Math.atan2(t.player.x-a.position.x,t.player.z-a.position.z);return true;
  }
  private look(a:WildlifeActor):void{a.yaw=Math.atan2(a.lastKnownPlayer.x-a.position.x,a.lastKnownPlayer.z-a.position.z);}
  /** Returns the metres that are left to `end`. */
  private walk(a:WildlifeActor,to:{x:number;z:number},pace:number,t:Moment,end:{x:number;z:number}=to):number{
    const m=this.mind(a),x=to.x-a.position.x,z=to.z-a.position.z,l=Math.hypot(x,z);if(l>.01){const step=Math.min(l,t.speed*pace*t.dt);a.yaw=Math.atan2(x,z);a.position.x+=x/l*step;a.position.z+=z/l*step;}m.remains=Math.hypot(to.x-a.position.x,to.z-a.position.z);return Math.hypot(end.x-a.position.x,end.z-a.position.z);
  }
  /** Corrects the step that was just made from `before`: round what is in the way and apart from the others. */
  correct(a:WildlifeActor,before:Vec3,others:readonly WildlifeActor[],t:Moment):void{
    const m=this.mind(a),moved=Math.hypot(a.position.x-before.x,a.position.z-before.z);if(moved>1e-5){const s=steer(before,a.position,t.radius,m.side,this.senses,m.mode==='flank'?Infinity:m.remains);m.side=s.side;if(s.x!==a.position.x||s.z!==a.position.z){a.position.x=s.x;a.position.z=s.z;if(a.state!=='attack'&&!(a.state==='reposition'&&m.mode==='fight')&&Math.hypot(s.x-before.x,s.z-before.z)>1e-4)a.yaw=Math.atan2(s.x-before.x,s.z-before.z);}}
    if(m.mode==='fight'&&a.state==='reposition'&&ranged(a)){t.floor(a.position);const x=a.position.x-t.player.x,z=a.position.z-t.player.z,bx=before.x-t.player.x,bz=before.z-t.player.z;/* a step back that gains no ground */m.stuck=Math.hypot(x,z)-Math.hypot(bx,bz)<t.speed*.2*t.dt?m.stuck+t.dt:Math.max(0,m.stuck-t.dt);m.close+=t.dt;if(m.stuck>.5||m.close>TACTICS.CLOSE){m.stuck=m.close=0;m.stand=4;a.cornered=true;}}else m.close=Math.max(0,m.close-t.dt*.5);
    if(!hostile(a))return;const push=keepApart(a.position,others,1.5,t.dt*1.1),l=Math.hypot(push.x,push.z);if(l>1e-6&&this.senses.way({x:a.position.x,y:a.position.y+.72,z:a.position.z},push.x/l,push.z/l,t.radius+.1)>=t.radius+.05){a.position.x+=push.x;a.position.z+=push.z;}
  }
}
