import * as THREE from 'three';
import type {LoopEmitter} from '../audio/AudioMixer';
import {PLAYER} from '../config/balance';
import type {GameState,ItemId,Language,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {PlayerController} from '../player/PlayerController';
import {BikeView} from '../rendering/craft/bikeView';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {ensureProgression} from '../survival/progression';
import {addBike,BIKE,bikeHurt,COAST,forward,newBikeMemory,renewBikes,standing,stepBike,validBikes,type Bike,type BikeGround,type BikeInput,type BikeMemory,type BikeMotion,type BikeSpot,type BikeSurface} from '../world/bicycle';

export interface BikeHost{scene:THREE.Scene;camera:THREE.Camera;physics:PhysicsWorld;player:PlayerController;interactions:InteractionSystem;panel:HTMLElement;spots:readonly BikeSpot[];state():GameState;language():Language;interactKey():string;down(code:string):boolean;keys():{forward:string;backward:string;left:string;right:string;jump:string;sprint:string};able():boolean;
  heightAt(x:number,z:number):number;surfaceAt(x:number,z:number):BikeSurface;waterAt(x:number,z:number,y:number):number;active():ItemId|null;take(item:ItemId,n:number):void;give(item:ItemId,n:number):void;notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;hurt(amount:number):void;moved(p:Vec3):void;save():void}
interface Pose{x:number;y:number;z:number;yaw:number;pitch:number;lean:number}
interface Unit{bike:Bike;motion:BikeMotion;before:Pose;now:Pose;object:THREE.Mesh;id:string}
/** Leans on its stand while nobody rides it. */
const PARKED=.11,LIVE=70;
/** Bicycles of the island: riding, parking, folding, saving. */
export class BikeService{
  readonly view=new BikeView();private readonly units=new Map<string,Unit>();private rider:Unit|null=null;private readonly hull=new THREE.BoxGeometry(.62,1.15,1.75).translate(0,.58,0);private readonly ghost=new THREE.MeshBasicMaterial({visible:false});
  private time=0;private renewed=0;private wet=0;private squeak=0;private text='';private readonly e=new THREE.Euler(0,0,0,'YXZ');private readonly q=new THREE.Quaternion();private readonly v=new THREE.Vector3();private readonly ground:BikeGround;
  constructor(private readonly host:BikeHost){
    const p=ensureProgression(host.state());p.bikes=validBikes(p.bikes)?p.bikes:newBikeMemory();host.scene.add(this.view.root);const h=host;
    this.ground={floor:(x,y,z)=>{const solid=h.physics.floorBelow({x,y:y+.05,z},2.4),land=h.heightAt(x,z);return solid!==null&&solid>land-1.2?solid:land<=y+.4&&land>y-2.4?land:null;},surface:(x,y,z)=>y-h.heightAt(x,z)>.35?'road':h.surfaceAt(x,z),water:(x,y,z)=>Math.max(0,h.waterAt(x,z,y+.3)-y),
      blocked:(b,x,y,z,yaw,pitch)=>{const f=forward(yaw);/* the ground itself stops a wheel at a wall of rock */const y0=h.heightAt(x+f.x*.9,z+f.z*.9),deck=h.physics.floorBelow({x:x+f.x*.9,y:y+.6,z:z+f.z*.9},1.4);if(y0>y+.85&&(deck===null||deck>y+.5))return true;return h.physics.hullBlocked(`bike-${b.id}`,{x,y:y+1.02,z},this.q.setFromEuler(this.e.set(pitch,yaw,0,'YXZ')),[.20,.60,.72],true);}};
    renewBikes(this.memory,host.spots,this.now,host.state().player.position,host.heightAt);this.refit();const ride=this.memory.ride,u=ride?this.units.get(ride):undefined;if(u)this.mount(u,true);else delete this.memory.ride;
  }
  get memory():BikeMemory{return ensureProgression(this.host.state()).bikes!;}
  get riding():boolean{return !!this.rider;}
  get speed():number{return this.rider?.motion.speed??0;}
  private get now():number{return this.host.state().elapsed;}
  async dress(library:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{try{await this.view.load(library,wetness);this.view.sync(this.memory.list);this.draw(1);}catch(error){console.warn('Bicycles unavailable.',error);}}
  private pose(b:Bike,m:BikeMotion,mine:boolean):Pose{return{x:b.x,y:b.y,z:b.z,yaw:b.yaw,pitch:m.pitch,lean:mine?m.lean:PARKED};}
  refit():void{const live=new Set<string>();for(const b of this.memory.list){live.add(b.id);if(this.units.has(b.id))continue;const motion=standing(),f=forward(b.yaw),front=this.host.heightAt(b.x+f.x*.53,b.z+f.z*.53),rear=this.host.heightAt(b.x-f.x*.53,b.z-f.z*.53);if(Math.abs((front+rear)/2-b.y)<.6)motion.pitch=Math.atan2(front-rear,1.06);const object=new THREE.Mesh(this.hull,this.ghost),now=this.pose(b,motion,false),id=`bicycle-${b.id}`,u:Unit={bike:b,motion,before:now,now,object,id};this.host.scene.add(object);this.units.set(b.id,u);this.settle(u);
      const cs=()=>this.host.language()==='cs';this.host.interactions.register({id,kind:'train',object,position:()=>object.position,enabled:()=>!this.rider&&this.host.able(),info:()=>({key:this.host.interactKey(),title:cs()?'Jízdní kolo':'Bicycle',action:this.host.active()==='hammer'?(cs()?'SLOŽIT DO BATOHU':'FOLD INTO THE PACK'):cs()?'NASEDNOUT':'RIDE',detail:cs()?'Nejrychlejší je po silnici':'Fastest on a road'}),interact:()=>this.use(u)});}
    for(const [id,u] of this.units)if(!live.has(id)){this.drop(u);this.units.delete(id);}this.view.sync(this.memory.list);}
  private drop(u:Unit):void{this.host.interactions.remove(u.id);u.object.removeFromParent();if(this.rider===u)this.rider=null;}
  private settle(u:Unit):void{u.object.position.set(u.now.x,u.now.y,u.now.z);u.object.rotation.set(u.now.pitch,u.now.yaw,0,'YXZ');u.object.updateMatrixWorld(true);}
  private use(u:Unit):void{if(this.host.active()==='hammer'){this.memory.list=this.memory.list.filter(b=>b!==u.bike);this.host.give('bicycle',1);this.host.sound('foley.repair',u.now,.5);this.refit();this.host.save();return;}this.mount(u);}
  /** Unfolds a bicycle in front of the player. */
  putDown():boolean{const p=this.host.state().player.position,f=forward(this.host.player.yaw),x=p.x+f.x*1.5,z=p.z+f.z*1.5,yaw=this.host.player.yaw+Math.PI/2,y=this.ground.floor(x,p.y+.5,z);if(y===null||Math.abs(y-p.y)>.7||this.ground.water(x,y,z)>.3||this.ground.blocked({id:'new',x,y,z,yaw},x,y,z,yaw,0)){this.host.notify('Tady kolo nestojí · najdi rovnější místo','A bicycle cannot stand here · find a flatter place');return false;}
    const made=addBike(this.memory,{x,y,z,yaw},this.now);if(made)made.used=true;else{this.host.notify('Na ostrově je už moc kol','There are too many bicycles on the island');return false;}this.refit();this.host.sound('foley.repair',{x,y,z},.5);return true;}
  private mount(u:Unit,quiet=false):void{const {player}=this.host;this.rider=u;this.memory.ride=u.bike.id;u.bike.used=true;Object.assign(u.motion,standing(),{pitch:u.motion.pitch});u.now=u.before=this.pose(u.bike,u.motion,true);player.autoRun=false;player.face(u.bike.yaw,-.10);this.wet=0;this.text='';this.seat(u,true);if(!quiet){this.host.sound('foley.bag',u.now,.4);this.host.save();}}
  private seat(u:Unit,first:boolean):void{const p=u.now;this.v.set(...BIKE.EYE).applyQuaternion(this.q.setFromEuler(this.e.set(p.pitch,p.yaw,-p.lean*.35,'YXZ')));const feet={x:p.x+this.v.x,y:p.y+this.v.y-PLAYER.EYE_HEIGHT,z:p.z+this.v.z};this.host.player.glide(feet,first);this.host.moved(feet);}
  leave(force=false):boolean{const u=this.rider;if(!u)return false;if(!force&&Math.abs(u.motion.speed)>3.2){this.host.notify('Nejdřív přibrzdi','Slow down first');return false;}
    const b=u.bike,f=forward(b.yaw);let spot:Vec3|null=null;for(const [side,back] of [[-.75,0],[.75,0],[-.8,.6],[.8,.6],[0,1.5],[0,-1.6]] as const){const x=b.x-f.z*side-f.x*back,z=b.z+f.x*side-f.z*back,y=this.ground.floor(x,b.y+.6,z);if(y===null||Math.abs(y-b.y)>.8)continue;const at={x,y:y+.04,z};if(this.host.physics.hasRoom(at)){spot=at;break;}}
    if(!spot){if(!force){this.host.notify('Tady není kam sesednout','There is no room to get off here');return false;}spot={x:b.x,y:b.y+.1,z:b.z};}
    this.rider=null;delete this.memory.ride;b.last=this.now;u.motion.speed=0;u.motion.steer=.35;u.now=this.pose(b,u.motion,false);this.settle(u);this.host.player.glide(spot,true);this.host.moved(spot);this.host.player.letGo(0,0);this.host.physics.refresh();this.hide();if(!force){this.host.sound('foley.bag',spot,.35);this.host.save();}return true;}
  private hide():void{this.host.panel.hidden=true;this.host.panel.parentElement?.classList.remove('driving-train');}
  bell():boolean{const u=this.rider;if(!u)return false;this.host.sound('bike.bell',u.now);return true;}
  /** True while the player rides and does not walk. */
  tick(dt:number,playing:boolean):boolean{
    this.time+=dt;const p=this.host.state().player.position;if(this.time-this.renewed>12){this.renewed=this.time;const n=this.memory.list.length;renewBikes(this.memory,this.host.spots,this.now,p,this.host.heightAt);if(this.memory.list.length!==n)this.refit();}
    if(this.rider&&(!this.host.able()||this.host.state().player.stats.health<=0))this.leave(true);if(this.rider&&Math.hypot(p.x-this.rider.now.x,p.z-this.rider.now.z)>4){this.rider=null;delete this.memory.ride;this.hide();}
    for(const u of this.units.values()){u.before=u.now;if(u!==this.rider&&u.motion.air&&Math.hypot(u.now.x-p.x,u.now.z-p.z)<LIVE){stepBike(u.bike,u.motion,COAST,this.ground,dt);u.now=this.pose(u.bike,u.motion,false);this.settle(u);}}
    const u=this.rider;if(!u)return false;const k=this.host.keys(),on=(c:string)=>playing&&this.host.down(c),stats=this.host.state().player.stats,hard=on(k.sprint)&&on(k.forward)&&stats.stamina>4,input:BikeInput={drive:(on(k.forward)?1:0)-(on(k.backward)?1:0),steer:(on(k.right)?1:0)-(on(k.left)?1:0),hard,brake:on(k.jump)};if(hard)stats.stamina=Math.max(0,stats.stamina-(9+PLAYER.STAMINA_REGEN)*dt);
    const was=u.motion.speed,step=stepBike(u.bike,u.motion,input,this.ground,dt),harm=bikeHurt(step.bump,step.land);u.now=this.pose(u.bike,u.motion,true);this.settle(u);if(step.bump>1.5)this.host.sound('foley.crate',u.now,Math.min(.9,.2+step.bump*.07));if(step.land>2.2)this.host.sound('foley.repair',u.now,Math.min(.6,step.land*.06));if(harm)this.host.hurt(harm);if(input.brake&&Math.abs(was)>3.5&&(this.squeak-=dt)<=0){this.squeak=.8;this.host.sound('train.squeal',u.now,.10);}
    this.host.player.turn(Math.atan2(Math.sin(u.now.yaw-u.before.yaw),Math.cos(u.now.yaw-u.before.yaw)));this.seat(u,false);this.host.physics.refresh();this.wet=step.wet?this.wet+dt:0;if(this.wet>.4){this.host.notify('Hlubokou vodou kolo neprojede','A bicycle cannot cross deep water');this.leave(true);}return !!this.rider;}
  draw(alpha:number):void{const eye=this.host.camera.position;for(const u of this.units.values()){const a=u.before,b=u.now,k=alpha,spin=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));this.v.set(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,a.z+(b.z-a.z)*k);this.view.place(u.bike,this.v,this.q.setFromEuler(this.e.set(a.pitch+(b.pitch-a.pitch)*k,a.yaw+spin*k,-(a.lean+(b.lean-a.lean)*k),'YXZ')),u.motion,eye,u===this.rider);}
    const u=this.rider;if(!u)return;const {panel}=this.host,cs=this.host.language()==='cs',keys=this.host.keys(),name=(c:string)=>c==='Space'?(cs?'MEZERNÍK':'SPACE'):/^Shift/.test(c)?'SHIFT':c.replace(/^Key/,'');panel.hidden=false;panel.parentElement?.classList.add('driving-train');const text=`${Math.round(Math.abs(u.motion.speed)*3.6)} km/h\n${name(keys.forward)} ${cs?'šlapat':'pedal'} · ${name(keys.sprint)} ${cs?'zabrat':'push hard'} · ${name(keys.left)}/${name(keys.right)} ${cs?'řídit':'steer'} · ${name(keys.jump)} ${cs?'brzda':'brake'} · H ${cs?'zvonek':'bell'} · ${this.host.interactKey()} ${cs?'sesednout':'get off'}`;if(text!==this.text){this.text=text;panel.textContent=text;}}
  emitters():LoopEmitter[]{const u=this.rider;if(!u)return[];const v=Math.abs(u.motion.speed);if(v<.5||u.motion.air)return[];return[{id:'bike:roll',kind:'tyres',position:{x:u.now.x,y:u.now.y+.2,z:u.now.z},gain:Math.min(.10,.012+v*.008),max:30,ref:2,rate:.45+v*.13}];}
  /** The lamp works while the wheel turns. */
  lamp(out:THREE.Vector3):boolean{const u=this.rider;if(!u||Math.abs(u.motion.speed)<.8)return false;const f=forward(u.now.yaw);out.set(u.now.x+f.x*5.5,u.now.y+1.5,u.now.z+f.z*5.5);return true;}
  report():{id:string;x:number;y:number;z:number;yaw:number;speed:number;mine:boolean;air:boolean;pitch:number;spot:string|null;used:boolean}[]{return [...this.units.values()].map(u=>({id:u.bike.id,x:u.bike.x,y:u.bike.y,z:u.bike.z,yaw:u.bike.yaw,speed:u.motion.speed,mine:u===this.rider,air:u.motion.air,pitch:u.motion.pitch,spot:u.bike.spot??null,used:!!u.bike.used}));}
  dispose():void{for(const u of this.units.values())this.drop(u);this.units.clear();this.view.dispose();this.hull.dispose();this.ghost.dispose();this.host.panel.remove();}
}
