import * as THREE from 'three';
import {PLAYER} from '../config/balance';
import type {GameState,ItemId,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {PlayerController} from '../player/PlayerController';
import {HorseView} from '../rendering/craft/horseView';
import {ensureProgression} from '../survival/progression';
import {ahead,FEED,grazing,HERD_RENEW,HORSE,hunger,newHorses,REST,riderHurt,stepHorse,still,TAMING,thinkHorse,tireHorse,validHorses,type Grazing,type Horse,type HorseGround,type HorseMemory,type HorseMotion,type HorseSpot,type HorseSurface} from '../world/horse';

export interface HorseHost{scene:THREE.Scene;camera:THREE.Camera;physics:PhysicsWorld;player:PlayerController;interactions:InteractionSystem;panel:HTMLElement;spots:readonly HorseSpot[];state():GameState;cs():boolean;key():string;down(code:string):boolean;keys():{forward:string;backward:string;left:string;right:string;jump:string;sprint:string};able():boolean;
  heightAt(x:number,z:number):number;surfaceAt(x:number,z:number):HorseSurface;waterAt(x:number,z:number,y:number):number;active():ItemId|null;count(item:ItemId):number;take(item:ItemId,n:number):void;give(item:ItemId,n:number):void;notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;hurt(amount:number):void;moved(p:Vec3):void;save():void;/** The view may rock with the gait. */sway():boolean}
interface Pose{x:number;y:number;z:number;yaw:number;pitch:number;lean:number}
interface Unit{horse:Horse;spot:string|null;/** Meals taken by a wild one. */trust:number;motion:HorseMotion;mind:Grazing;before:Pose;now:Pose;object:THREE.Mesh;id:string;stride:number;rear:number;called:number}
const LIVE=110,HALF=[.34,.60,.98] as const,name=(id:string)=>`horse-${id}`;
/** Horses of the island: herds, taming, saddle, riding, hunger and saving. */
export class HorseService{
  readonly view=new HorseView();private readonly units=new Map<string,Unit>();private rider:Unit|null=null;private readonly hull=new THREE.BoxGeometry(.8,1.5,2.2).translate(0,1.1,0);private readonly ghost=new THREE.MeshBasicMaterial({visible:false});
  private time=0;private renewed=-99;private loud=0;private jump=false;private text='';private last={x:0,z:0};private pace=0;private told=0;private readonly e=new THREE.Euler(0,0,0,'YXZ');private readonly q=new THREE.Quaternion();private readonly v=new THREE.Vector3();private readonly ground:HorseGround;
  constructor(private readonly host:HorseHost){
    const h=host,p=ensureProgression(h.state());p.horses=p.horses&&validHorses(p.horses,h.state().elapsed)?p.horses:newHorses();h.scene.add(this.view.root);this.last={...h.state().player.position};
    this.ground={floor:(x,y,z,id)=>{const solid=h.physics.floorBelow({x,y:y+.05,z},3,name(id)),land=h.heightAt(x,z);return solid!==null&&solid>land-1.2?solid:land<=y+.4&&land>y-3?land:null;},surface:(x,y,z)=>y-h.heightAt(x,z)>.35?'road':h.surfaceAt(x,z),water:(x,y,z)=>Math.max(0,h.waterAt(x,z,y+.3)-y),
      blocked:(b,x,y,z,yaw,pitch)=>{const f=ahead(yaw),fx=x+f.x*1.2,fz=z+f.z*1.2,rise=h.heightAt(fx,fz);if(rise>y+1.1){const deck=h.physics.floorBelow({x:fx,y:y+.6,z:fz},1.6,name(b.id));if(deck===null||deck>y+.7)return true;}const ridden=this.rider?.horse.id===b.id,half=ridden?[.34,.98,.98] as const:HALF;return h.physics.hullBlocked(name(b.id),{x,y:y+.62+half[1],z},this.q.setFromEuler(this.e.set(pitch,yaw,0,'YXZ')),half,true);}};
    for(const horse of this.memory.list)this.add(horse,null);this.herds();const ride=this.memory.ride,u=ride?this.units.get(ride):undefined;if(u)this.mount(u,true);else delete this.memory.ride;
  }
  get memory():HorseMemory{return ensureProgression(this.host.state()).horses!;}
  get riding():boolean{return !!this.rider;}
  get speed():number{return this.rider?.motion.speed??0;}
  private get now():number{return this.host.state().elapsed;}
  /** Wild horses stand where they belong; a missing one is replaced after two hours of play, out of sight. */
  private herds():void{const p=this.host.state().player.position;for(const s of this.host.spots){if(this.units.has(s.id))continue;const at=this.memory.taken[s.id];if(at!==undefined&&(this.now-at<HERD_RENEW||Math.hypot(p.x-s.x,p.z-s.z)<140))continue;delete this.memory.taken[s.id];this.add({id:s.id,x:s.x,y:this.host.heightAt(s.x,s.z),z:s.z,yaw:(s.x*7+s.z)%6,stamina:1,food:.5,saddle:false,fed:this.now,coat:s.coat},s.id);}}
  private add(horse:Horse,spot:string|null):Unit{
    let seed=0;for(const c of horse.id)seed=Math.imul(seed^c.charCodeAt(0),16777619);const motion=still(),now=this.pose(horse,motion),object=new THREE.Mesh(this.hull,this.ghost),id=name(horse.id),u:Unit={horse,spot,trust:0,motion,mind:grazing(horse.x,horse.z,Math.abs(seed)%9973+3),before:now,now,object,id,stride:0,rear:0,called:0};
    this.host.scene.add(object);this.units.set(horse.id,u);this.host.physics.addMover(id,[{p:[0,1.15,0],half:[.36,.62,1.0]}]);this.settle(u);
    this.host.interactions.register({id,kind:'train',object,position:()=>this.v.set(u.now.x,u.now.y+1.1,u.now.z).clone(),enabled:()=>!this.rider&&this.host.able(),info:()=>this.info(u),interact:()=>this.touch(u)});return u;
  }
  private drop(u:Unit):void{this.host.interactions.remove(u.id);this.host.physics.removeMover(u.id);u.object.removeFromParent();this.view.remove(u.horse.id);this.units.delete(u.horse.id);if(this.rider===u)this.rider=null;}
  private pose(h:Horse,m:HorseMotion):Pose{return{x:h.x,y:h.y,z:h.z,yaw:h.yaw,pitch:m.pitch,lean:m.lean};}
  private settle(u:Unit):void{const p=u.now;u.object.position.set(p.x,p.y,p.z);u.object.rotation.set(p.pitch,p.yaw,0,'YXZ');u.object.updateMatrixWorld(true);/* under its rider the solid waits below the ground */this.host.physics.placeMover(u.id,u===this.rider?{x:p.x,y:-400,z:p.z}:p,this.q.setFromEuler(this.e.set(0,p.yaw,0,'YXZ')));}
  private meal():{item:ItemId;n:number}|null{const item=this.host.active(),n=item?FEED[item]:undefined;return item&&n&&this.host.count(item)>=n?{item,n}:null;}
  private info(u:Unit){
    const cs=this.host.cs(),h=u.horse,key=this.host.key(),t=(a:string,b:string)=>cs?a:b,food=this.meal();
    if(u.spot)return{title:t('Divoký kůň','Wild horse'),action:food?t('NAKRMIT','FEED'):t('PLACHÝ','SHY'),key,detail:food?`${t('Důvěra','Trust')} ${u.trust} / ${TAMING}`:t('Drž v ruce 5 bobulí nebo 3 byliny a jdi pomalu','Hold 5 berries or 3 herbs and walk slowly')};
    const state=`${t('Síla','Strength')} ${Math.round(h.stamina*100)} % · ${t('sytost','food')} ${Math.round(h.food*100)} %`,item=this.host.active();
    return{title:t('Tvůj kůň','Your horse'),action:food?t('NAKRMIT','FEED'):h.saddle?item==='hammer'?t('SUNDAT SEDLO','TAKE THE SADDLE OFF'):t('NASEDNOUT','RIDE'):item==='saddle'?t('OSEDLAT','SADDLE UP'):t('POTŘEBUJE SEDLO','NEEDS A SADDLE'),key,detail:state};
  }
  private touch(u:Unit):void{
    const h=this.host,food=this.meal(),horse=u.horse;
    if(food){if(!u.spot&&horse.food>.97&&horse.stamina>.97){h.notify('Nemá hlad','It is not hungry');return;}h.take(food.item,food.n);h.sound('foley.eat',u.now,.8);horse.food=Math.min(1,horse.food+.34);horse.stamina=Math.min(1,horse.stamina+.3);
      if(u.spot&&++u.trust>=TAMING)this.tame(u);else{h.sound('wildlife.horse.snort',u.now);h.save();}return;}
    if(u.spot){h.notify('Drž v ruce 5 bobulí nebo 3 byliny','Hold 5 berries or 3 herbs in your hand');return;}
    if(!horse.saddle){if(h.active()!=='saddle'){h.notify('Kůň potřebuje sedlo · vyrobíš ho u ponku 2 nebo koupíš v Outpostu','A horse needs a saddle · make one at workbench 2 or buy it in the Outpost');return;}h.take('saddle',1);horse.saddle=true;h.sound('foley.bag',u.now,.7);h.save();return;}
    if(h.active()==='hammer'){horse.saddle=false;h.give('saddle',1);h.sound('foley.bag',u.now,.7);h.save();return;}
    this.mount(u);
  }
  private tame(u:Unit):void{
    const m=this.memory;if(m.list.length>=HORSE.OWNED){u.trust=TAMING-1;this.host.notify(`Víc než ${HORSE.OWNED} koně neuhlídáš`,`You cannot keep more than ${HORSE.OWNED} horses`);return;}
    const spot=u.spot!,horse:Horse={...u.horse,id:`mine-${m.next++}`,fed:this.now};this.drop(u);m.taken[spot]=this.now;m.list.push(horse);const mine=this.add(horse,null);mine.motion.pitch=u.motion.pitch;this.host.sound('wildlife.horse.neigh',mine.now);this.host.notify('Kůň ti věří · teď ho osedlej','The horse trusts you · now put a saddle on it');this.host.save();
  }
  /** Calls the nearest own horse; it comes over open ground as far as it can. */
  whistle():boolean{const p=this.host.state().player.position,u=[...this.units.values()].filter(o=>!o.spot).map(o=>({o,d:Math.hypot(o.now.x-p.x,o.now.z-p.z)})).filter(o=>o.d<LIVE&&o.d>4).sort((a,b)=>a.d-b.d)[0]?.o;if(this.rider||!u)return false;u.called=25;this.host.sound('wildlife.scavenger.whistle',p,.8);return true;}
  /** Somebody fires near by. */
  scare():void{this.loud=.5;}
  private mount(u:Unit,quiet=false):void{const {player}=this.host;hunger(u.horse,this.now);this.rider=u;this.memory.ride=u.horse.id;u.called=0;const pitch=u.motion.pitch;Object.assign(u.motion,still(),{pitch});u.now=u.before=this.pose(u.horse,u.motion);player.autoRun=false;player.face(u.horse.yaw,-.06);this.text='';this.settle(u);this.seat(u,true);if(!quiet){this.host.sound('foley.bag',u.now,.5);this.host.save();}}
  private seat(u:Unit,first:boolean):void{const p=u.now,v=Math.abs(u.motion.speed),gait=this.host.sway()&&!u.motion.air?(v<.2?0:v<2.4?.018:v<6?.04:.055):0;this.v.set(0,HORSE.SEAT+HORSE.EYE+Math.sin(u.stride*2)*gait,.16).applyQuaternion(this.q.setFromEuler(this.e.set(p.pitch*.75,p.yaw,-p.lean*.4,'YXZ')));const feet={x:p.x+this.v.x,y:p.y+this.v.y-PLAYER.EYE_HEIGHT,z:p.z+this.v.z};this.host.player.glide(feet,first);this.host.moved(feet);}
  leave(force=false):boolean{
    const u=this.rider;if(!u)return false;if(!force&&(u.motion.air||Math.abs(u.motion.speed)>3)){this.host.notify('Nejdřív zpomal','Slow down first');return false;}
    const h=u.horse,f=ahead(h.yaw);this.rider=null;this.settle(u);this.host.physics.refresh();let spot:Vec3|null=null;for(const [side,back] of [[-.98,0],[.98,0],[-1.05,.7],[1.05,.7],[-1.05,-.7],[1.05,-.7],[0,1.75],[0,-1.8]] as const){const x=h.x-f.z*side-f.x*back,z=h.z+f.x*side-f.z*back,bed=this.ground.floor(x,h.y+.8,z,h.id),deep=this.ground.water(x,bed??h.y,z);/* beside a horse in deep water he swims */if(deep<=1.2&&(bed===null||bed-h.y>1||h.y-bed>1.6))continue;/* on a slope the feet need a little more height */for(const lift of [.04,.3,.6]){const at={x,y:(bed??h.y)+Math.max(0,deep-1.2)+lift,z};if(this.host.physics.hasRoom(at)){spot=at;break;}}if(spot)break;}
    if(!spot){if(!force){this.rider=u;this.settle(u);this.host.notify('Tady není kam sesednout','There is no room to get off here');return false;}spot={x:h.x,y:h.y+1.9,z:h.z};}
    delete this.memory.ride;u.motion.speed=0;u.motion.turn=0;u.mind=grazing(h.x,h.z,(u.mind.seed>>>8)%9973+3);u.now=this.pose(h,u.motion);this.settle(u);this.host.player.glide(spot,true);this.host.moved(spot);this.host.player.letGo(0,0);this.host.physics.refresh();this.hide();if(!force){this.host.sound('foley.bag',spot,.4);this.host.save();}return true;
  }
  private hide():void{this.host.panel.hidden=true;this.host.panel.parentElement?.classList.remove('driving-train');}
  press(code:string,jump:string):void{if(!this.rider)return;if(code===jump)this.jump=true;else if(code==='KeyH')this.host.sound('wildlife.horse.neigh',this.rider.now);}
  /** True while the player rides and does not walk. */
  tick(dt:number,playing:boolean):boolean{
    this.time+=dt;const h=this.host,p=h.state().player.position,gone=Math.hypot(p.x-this.last.x,p.z-this.last.z)/Math.max(dt,1e-4);this.last={x:p.x,z:p.z};this.pace+=((gone<30?gone:0)-this.pace)*Math.min(1,dt*6);this.loud=Math.max(0,this.loud-dt);
    if(this.time-this.renewed>10){this.renewed=this.time;this.herds();for(const o of this.memory.list)hunger(o,this.now);}
    if(this.rider&&(!h.able()||h.state().player.stats.health<=0))this.leave(true);if(this.rider&&Math.hypot(p.x-this.rider.now.x,p.z-this.rider.now.z)>5){this.rider=null;delete this.memory.ride;this.hide();}
    const who={x:p.x,z:p.z,speed:this.rider?this.rider.motion.speed*.4:this.pace,gentle:!this.rider&&!!this.meal()&&this.pace<3.4,loud:this.loud>0};
    for(const u of this.units.values()){u.before=u.now;if(u===this.rider)continue;const d=Math.hypot(u.horse.x-p.x,u.horse.z-p.z);if(d>LIVE&&!u.motion.air)continue;let input=playing?thinkHorse(u.horse,u.mind,!u.spot,who,dt):REST;
      if(u.called>0){u.called-=dt;if(d<3.4)u.called=0;else{const off=Math.atan2(Math.sin(Math.atan2(-(p.x-u.horse.x),-(p.z-u.horse.z))-u.horse.yaw),Math.cos(Math.atan2(-(p.x-u.horse.x),-(p.z-u.horse.z))-u.horse.yaw));input={pace:Math.abs(off)>1.3?1:d>14?HORSE.TROT*1.4:d>6?HORSE.TROT:HORSE.WALK,steer:Math.max(-1,Math.min(1,-off*2)),jump:false};u.mind.home={x:u.horse.x,z:u.horse.z};}}
      const still_=input===REST&&Math.abs(u.motion.speed)<.02&&Math.abs(u.motion.turn)<.02&&!u.motion.air;if(still_)continue;const step=stepHorse(u.horse,u.motion,input,this.ground,dt);if((step.bump||step.refused)&&u.mind.goal){u.mind.goal=null;u.mind.state='watch';u.mind.wait=1.5;}
      if(!u.spot)tireHorse(u.horse,u.motion.speed,dt);u.now=this.pose(u.horse,u.motion);this.hooves(u,dt,d);this.settle(u);}
    const u=this.rider;if(!u){this.jump=false;for(const o of this.memory.list)if(o.stamina<1)tireHorse(o,0,dt);return false;}
    const k=h.keys(),on=(c:string)=>playing&&h.down(c),go=on(k.forward),hard=go&&on(k.sprint)&&u.horse.stamina>.02,step=stepHorse(u.horse,u.motion,{pace:go?hard?HORSE.GALLOP:HORSE.TROT:on(k.backward)?u.motion.speed>.3?0:HORSE.BACK:0,steer:(on(k.right)?1:0)-(on(k.left)?1:0),jump:this.jump&&u.horse.stamina>.08},this.ground,dt);this.jump=false;tireHorse(u.horse,u.motion.speed,dt,step.jumped);
    u.now=this.pose(u.horse,u.motion);this.settle(u);this.hooves(u,dt,0);if(step.bump>4){h.sound('wildlife.horse.snort',u.now);u.rear=1.1;}if(step.land>3)h.sound('foley.land',u.now,Math.min(1,step.land*.12));const harm=riderHurt(step.land);if(harm)h.hurt(harm);
    if(step.refused&&(this.told-=dt)<=0&&(go||on(k.backward))){this.told=5;h.sound('wildlife.horse.snort',u.now);if(step.refused==='water')h.notify('Hlubokou vodou kůň nepůjde','The horse will not enter deep water');else if(step.refused==='drop')h.notify('Kůň dolů neskočí','The horse will not jump down there');else h.notify('Na tohle je svah moc příkrý','The slope is too steep for the horse');}else if(!step.refused)this.told=Math.max(0,this.told-dt);
    h.player.turn(Math.atan2(Math.sin(u.now.yaw-u.before.yaw),Math.cos(u.now.yaw-u.before.yaw)));this.seat(u,false);return !!this.rider;
  }
  /** Steps are heard in the rhythm of the gait. */
  private hooves(u:Unit,dt:number,d:number):void{const v=Math.abs(u.motion.speed);if(v<.2||u.motion.air)return;const was=u.stride;u.stride+=dt*(v<2.4?3.4+v*1.6:v<6?6.5+v*.55:9.4);if(d>38||Math.floor(was/(Math.PI/2))===Math.floor(u.stride/(Math.PI/2)))return;const s=this.ground.surface(u.now.x,u.now.y,u.now.z);this.host.sound(`foley.hoof.${s==='road'||s==='track'?'hard':'soft'}`,u.now,Math.min(1,.45+v*.07));}
  draw(alpha:number,dt:number):void{
    if(this.view.ready)for(const u of this.units.values()){const a=u.before,b=u.now,spin=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));u.rear=Math.max(0,u.rear-dt);this.v.set(a.x+(b.x-a.x)*alpha,a.y+(b.y-a.y)*alpha,a.z+(b.z-a.z)*alpha);this.view.place(u.horse.id,u.horse.coat,this.v,this.q.setFromEuler(this.e.set(a.pitch+(b.pitch-a.pitch)*alpha,a.yaw+spin*alpha,-(a.lean+(b.lean-a.lean)*alpha),'YXZ')),u.motion,u.rear>0?'rear':u!==this.rider&&u.mind.state==='graze'?'graze':'calm',u.horse.saddle,this.host.camera.position,dt,u===this.rider?{beat:Math.sin(u.stride*2)*Math.min(1,Math.abs(u.motion.speed)/4)}:null);}if(!this.rider)this.view.tack?.hide();
    const u=this.rider;if(!u)return;const {panel}=this.host,cs=this.host.cs(),k=this.host.keys(),key=(c:string)=>c==='Space'?(cs?'MEZERNÍK':'SPACE'):/^Shift/.test(c)?'SHIFT':c.replace(/^Key/,'');panel.hidden=false;panel.parentElement?.classList.add('driving-train');
    const text=`${Math.round(Math.abs(u.motion.speed)*3.6)} km/h · ${cs?'síla':'strength'} ${Math.round(u.horse.stamina*100)} % · ${cs?'sytost':'food'} ${Math.round(u.horse.food*100)} %\n${key(k.forward)} ${cs?'klus':'trot'} · ${key(k.sprint)} ${cs?'cval':'gallop'} · ${key(k.left)}/${key(k.right)} ${cs?'zatočit':'turn'} · ${key(k.jump)} ${cs?'skok':'jump'} · ${this.host.key()} ${cs?'sesednout':'get off'}`;if(text!==this.text){this.text=text;panel.textContent=text;}
  }
  report():{id:string;x:number;y:number;z:number;yaw:number;speed:number;mine:boolean;ridden:boolean;air:boolean;state:string;stamina:number;food:number;saddle:boolean;trust:number}[]{return [...this.units.values()].map(u=>({id:u.horse.id,x:u.horse.x,y:u.horse.y,z:u.horse.z,yaw:u.horse.yaw,speed:u.motion.speed,mine:!u.spot,ridden:u===this.rider,air:u.motion.air,state:u.mind.state,stamina:u.horse.stamina,food:u.horse.food,saddle:u.horse.saddle,trust:u.trust}));}
  dispose():void{for(const u of [...this.units.values()])this.drop(u);this.view.dispose();this.hull.dispose();this.ghost.dispose();this.host.panel.remove();}
}
