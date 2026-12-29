import type {Object3D} from 'three';
import type {GameState,Vec3} from '../../core/types';
import type {FirearmDefinition} from '../../combat/firearms';
import {createRaider,scavengerRaidDamage,type WildlifeActor,type WildlifeSystem} from '../../combat/wildlife';
import {barricadeHealth,BARRICADE,BaseDefence,hitBarricade,touchesBarricade} from '../../survival/defence';
import {bookRaid,RAID,raidDue,RAIDER,raidGoal,raidParty,raidStart,windRose} from '../../survival/raids';
import {poweredTurretIds,type Station} from '../../survival/stations';

export interface DefenceServiceHost {
  readonly wildlife:WildlifeSystem;state():GameState;czech():boolean;time():number;
  /** Raids come only to islands with scavengers, never to the testing island. */raids():boolean;
  clear(from:Vec3,to:Vec3):boolean;/** Height of dry walkable ground, or null. */ground(x:number,z:number):number|null;
  register(actor:WildlifeActor,object:Object3D):void;unregister(id:string):void;
  defeated(actor:WildlifeActor):void;shot(cue:string,at:Vec3):void;sound(cue:string,at:Vec3,volume?:number):void;spark(at:Vec3,kind:'metal'|'fiber'|'wood'|'build',strength:number):void;
  hurt(amount:number):void;notify(text:string):void;alarm():void;stationGone(station:Station):void;save():void;
}
interface Raid{core:string;party:string[];count:number;arrives:number;ends:number;leaving:boolean;goals:number}
/** Turrets, traps and stakes at work, and the groups that come for the base. */
export class DefenceService {
  readonly guards=new BaseDefence();private raid:Raid|null=null;private look=0;private power=0;private powered=new Set<string>();private pricked=0;
  /** The player is caught in stakes. */
  held=false;
  constructor(private readonly host:DefenceServiceHost){this.forget();}
  /** Raiders are not part of a save; what an older session wrote about them goes away. */
  private forget():void{const state=this.host.state();for(const id of Object.keys(state.nodeChanges))if(id.startsWith(RAIDER))delete state.nodeChanges[id];}
  private stations(){return this.host.state().progression?.stations??[];}
  get active():{party:number;arrives:number;leaving:boolean}|null{const r=this.raid;return r&&{party:this.raiders().length,arrives:r.arrives,leaving:r.leaving};}
  private raiders():WildlifeActor[]{const ids=this.raid?.party;return ids?this.host.wildlife.actors.filter(a=>ids.includes(a.id)&&a.state!=='dead'):[];}
  update(dt:number,player:{position:Vec3;moving:boolean}):void{
    if(!(dt>0))return;const {host}=this,stations=this.stations();
    this.power-=dt;if(this.power<=0){this.power=.25;this.powered=stations.some(s=>s.kind==='autoTurret')?poweredTurretIds(stations):new Set();}
    // Only what is near the player lives; the rest of the island stands still.
    const near=stations.filter(s=>Math.hypot(s.position.x-player.position.x,s.position.z-player.position.z)<95);
    this.guards.tick(dt,host.time(),near,host.wildlife.actors.filter(a=>a.state!=='dead'&&Math.hypot(a.position.x-player.position.x,a.position.z-player.position.z)<100),{
      clear:(from,to)=>host.clear(from,to),powered:id=>this.powered.has(id),random:Math.random,
      hit:(actor,amount,by,type)=>{const result=actor.takeDamage({amount,type,sourceId:by.id});if(!actor.raid)host.state().nodeChanges[actor.id]=Math.round(result.healthAfter);host.spark({x:actor.position.x,y:actor.position.y+.8,z:actor.position.z},result.absorbed>0?'metal':'fiber',.8);
        if(by.kind==='woodBarricade'){host.sound('combat.flesh',actor.position,.5);}if(result.killed)host.defeated(actor);},
      shot:(by,gun:FirearmDefinition|null,from)=>{host.shot(gun?.sound??'weapon.shotgun',from);host.spark(from,'metal',.35);},
      noticed:by=>host.sound('defence.lock',by.position),broke:()=>host.notify(host.czech()?'Zbraň ve věži se rozpadla':'The gun in the turret fell apart'),
    });
    const stakes=near.find(s=>s.kind==='woodBarricade'&&touchesBarricade(s,player.position));this.held=!!stakes;this.pricked=Math.max(0,this.pricked-dt);
    if(stakes&&player.moving&&!this.pricked){this.pricked=BARRICADE.EVERY;host.hurt(BARRICADE.PLAYER_HURT);}
    this.updateRaid(dt,player.position);
  }
  /** A blow of a raider at a barricade. True when it was one. */
  strike(id:string):boolean{
    const s=this.stations().find(x=>x.id===id&&x.kind==='woodBarricade');if(!s)return false;const gone=hitBarricade(s,scavengerRaidDamage('wood'));this.host.sound('combat.wood',s.position);this.host.spark({x:s.position.x,y:s.position.y+.6,z:s.position.z},'wood',gone?1.6:.7);
    if(gone)this.host.stationGone(s);return true;
  }
  /** Starts a group now, for tests and for the evening that has come. */
  begin(core:Station,warning:number=RAID.WARNING):boolean{
    const {host}=this,state=host.state();if(this.raid)return false;const progress=state.progression!;progress.raids??={next:state.elapsed,count:0};const count=progress.raids.count,party=raidParty(count),places=raidStart(state,count,core.position,party.length,(x,z)=>host.ground(x,z));
    if(!places){progress.raids.next=state.elapsed+300;return false;}
    bookRaid(state);this.raid={core:core.id,party:[],count,arrives:host.time()+warning,ends:host.time()+warning+RAID.SECONDS,leaving:false,goals:0};
    const cs=host.czech(),side=windRose(core.position,places[0]!),from=(cs?['severu','severovýchodu','východu','jihovýchodu','jihu','jihozápadu','západu','severozápadu']:['north','north-east','east','south-east','south','south-west','west','north-west'])[side]!;
    host.notify(cs?`Nájezdníci se blíží k základně od ${from} · ${party.length}`:`Raiders are coming for your base from the ${from} · ${party.length}`);host.alarm();host.sound('wildlife.scavenger.whistle',places[0]!);
    this.places={party,places};host.save();return true;
  }
  private places:{party:ReturnType<typeof raidParty>;places:Vec3[]}|null=null;
  private updateRaid(dt:number,player:Vec3):void{
    const {host}=this,state=host.state(),now=host.time();this.look-=dt;
    if(!this.raid){if(this.look>0)return;this.look=1;if(!host.raids())return;const core=raidDue(state,player);if(core)this.begin(core);return;}
    const raid=this.raid,core=this.stations().find(s=>s.id===raid.core);
    if(this.places&&now>=raid.arrives){
      const {party,places}=this.places;this.places=null;if(!core){this.raid=null;return;}
      party.forEach((role,i)=>{const at=places[i]!,actor=createRaider(`${RAIDER}${state.seed}-${raid.count}-${i}`,role,at,Math.atan2(core.position.x-at.x,core.position.z-at.z),(state.seed^Math.imul(raid.count*8+i+1,0x9e3779b1))>>>0);raid.party.push(actor.id);host.register(actor,host.wildlife.add(actor));});return;
    }
    if(this.places)return;const alive=this.raiders();
    const far=!core||Math.hypot(core.position.x-player.x,core.position.z-player.z)>RAID.AWAY+25;
    if(!alive.length||far){const beaten=!alive.length&&!raid.leaving;this.end();if(beaten)host.notify(host.czech()?'Nájezd odražen':'The raid has been beaten back');return;}
    if(!raid.leaving&&(now>=raid.ends||raid.party.length>2&&alive.length<=Math.floor(raid.party.length/3))){raid.leaving=true;raid.ends=now+RAID.GIVE_UP;host.notify(host.czech()?'Nájezdníci ustupují':'The raiders are falling back');
      for(const a of alive){const dx=a.position.x-core!.position.x,dz=a.position.z-core!.position.z,l=Math.hypot(dx,dz)||1;a.raid!.goal=null;a.raid!.leave={x:core!.position.x+dx/l*RAID.AWAY,y:a.position.y,z:core!.position.z+dz/l*RAID.AWAY};}}
    if(raid.leaving){for(const a of alive)if(a.raid!.gone||now>=raid.ends)this.take(a.id);return;}
    raid.goals-=dt;if(raid.goals<=0){raid.goals=.5;for(const a of alive)a.raid!.goal=raidGoal(a.position,core!,state.structures,this.stations());}
  }
  private take(id:string):void{this.host.unregister(id);this.host.wildlife.remove(id);delete this.host.state().nodeChanges[id];}
  private end():void{for(const id of this.raid?.party??[])this.take(id);this.raid=null;this.places=null;this.forget();}
  /** Health of a barricade in percent, for the line under the cross. */
  static left(s:Station):number{return Math.round(barricadeHealth(s)/BARRICADE.HEALTH*100);}
}
