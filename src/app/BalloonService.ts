import * as THREE from 'three';
import type {LoopEmitter} from '../audio/AudioMixer';
import type {GameState,ItemId,Language,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {PlayerController} from '../player/PlayerController';
import {BalloonView} from '../rendering/craft/balloonView';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {ensureProgression} from '../survival/progression';
import {addBalloon,BALLOON,balloonHurt,balloonWind,crownPush,newBalloonMemory,stepBalloon,validBalloons,type BalloonAir,type BalloonMemory,type StoredBalloon} from '../world/balloon';

type Tree={id:string;x:number;y:number;z:number;top:number};
export interface BalloonHost{scene:THREE.Scene;camera:THREE.Camera;physics:PhysicsWorld;player:PlayerController;interactions:InteractionSystem;panel:HTMLElement;/** Half the edge of the sky. */half:number;state():GameState;language():Language;interactKey():string;down(code:string):boolean;keys():{jump:string;crouch:string};able():boolean;heightAt(x:number,z:number):number;seaAt(x:number,z:number):number;trees(x:number,z:number,reach:number):Tree[];
  wind():number;along:{x:number;z:number};storm():boolean;daylight():number;calm():boolean;forbidden(p:Vec3):boolean;active():ItemId|null;take(item:ItemId,n:number):void;give(item:ItemId,n:number):void;notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;hurt(amount:number):void;moved(p:Vec3):void;save():void}
interface Unit{balloon:StoredBalloon;object:THREE.Mesh;id:string;before:Vec3;now:Vec3;trees:Tree[];look:number}
const BOX={half:[.84,.56,.84] as const,y:.56};
/** Hot air balloons: setting up, boarding, flying, landing, folding and saving. The pilot stands in the basket and is carried by it. */
export class BalloonService{
  readonly view=new BalloonView();private readonly units=new Map<string,Unit>();private pilot:Unit|null=null;private burn=0;private wanted=false;private time=0;private text='';private climbed=0;/** Steps after a load in which the pilot is put back into the basket, wherever the start has set him down. */private settling=0;
  private readonly hull=new THREE.BoxGeometry(1.7,1.12,1.7).translate(0,.56,0);private readonly ghost=new THREE.MeshBasicMaterial({visible:false});private readonly v=new THREE.Vector3();private readonly q=new THREE.Quaternion();
  constructor(private readonly host:BalloonHost){
    const p=ensureProgression(host.state());p.balloons=validBalloons(p.balloons)?p.balloons:newBalloonMemory();host.scene.add(this.view.root);this.refit();const u=this.memory.ride?this.units.get(this.memory.ride):undefined;if(u){this.board(u,true);this.settling=45;}else delete this.memory.ride;
  }
  get memory():BalloonMemory{return ensureProgression(this.host.state()).balloons!;}
  get flying():boolean{return !!this.pilot;}
  async dress(library:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{try{await this.view.load(library,wetness);this.view.sync(this.memory.list);this.draw(1,0);}catch(error){console.warn('Balloon unavailable.',error);}}
  private cs():boolean{return this.host.language()==='cs';}
  private refit():void{const live=new Set<string>();for(const b of this.memory.list){live.add(b.id);if(this.units.has(b.id))continue;const object=new THREE.Mesh(this.hull,this.ghost),at={x:b.x,y:b.y,z:b.z},u:Unit={balloon:b,object,id:`balloon:${b.id}`,before:at,now:at,trees:[],look:0};this.units.set(b.id,u);this.host.physics.addMover(b.id,[{p:[0,BOX.y,0],half:BOX.half}]);this.settle(u);
      this.host.interactions.register({id:u.id,kind:'train',object,position:()=>object.position,enabled:()=>!this.pilot&&this.host.able()&&b.down,info:()=>this.info(u),interact:()=>this.use(u)});}
    for(const [id,u] of this.units)if(!live.has(id)){this.drop(u);this.units.delete(id);}this.view.sync(this.memory.list);}
  private drop(u:Unit):void{this.host.interactions.remove(u.id);this.host.physics.removeMover(u.balloon.id);if(this.pilot===u){this.pilot=null;this.hide();}}
  private info(u:Unit){const cs=this.cs(),b=u.balloon,item=this.host.active(),tank=`${cs?'plyn':'fuel'} ${Math.round(b.fuel/BALLOON.TANK*100)} %`;return{key:this.host.interactKey(),title:cs?'Horkovzdušný balón':'Hot air balloon',action:item==='fuel'?(b.fuel>BALLOON.TANK-BALLOON.CAN*.5?(cs?'LAHVE JSOU PLNÉ':'THE TANKS ARE FULL'):cs?'DOPLNIT PLYN':'ADD FUEL'):item==='hammer'?(b.heat>.05?(cs?'OBAL JE JEŠTĚ TEPLÝ':'STILL WARM'):cs?'SBALIT BALÓN':'PACK THE BALLOON'):cs?'NASTOUPIT':'BOARD',detail:tank};}
  private use(u:Unit):void{const b=u.balloon,h=this.host,item=h.active();
    if(item==='fuel'){if(b.fuel>BALLOON.TANK-BALLOON.CAN*.5){h.notify('Lahve jsou plné','The tanks are full');return;}h.take('fuel',1);b.fuel=Math.min(BALLOON.TANK,b.fuel+BALLOON.CAN);h.sound('foley.pour',u.now);h.save();return;}
    if(item==='hammer'){if(b.heat>.05){h.notify('Nech obal vychladnout','Let the envelope cool first');return;}const cans=Math.floor(b.fuel/BALLOON.CAN+.01);this.memory.list=this.memory.list.filter(o=>o!==b);h.give('balloonKit',1);if(cans)h.give('fuel',cans);h.sound('foley.repair',u.now,.5);this.refit();h.save();return;}this.board(u);}
  /** Lays the balloon out in front of the player; needs flat ground and open sky. */
  putDown():boolean{const h=this.host,p=h.state().player.position,yaw=h.player.yaw,f={x:-Math.sin(yaw),z:-Math.cos(yaw)},x=p.x+f.x*2.6,z=p.z+f.z*2.6,y=h.heightAt(x,z),say=(cs:string,en:string)=>{h.notify(cs,en);return false;};
    if(h.forbidden({x,y,z}))return say('Tady balón rozložit nesmíš','You may not lay out a balloon here');if(y<h.seaAt(x,z)+.2)return say('Na vodě balón nerozložíš','A balloon cannot be laid out on water');let low=y,high=y;for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]] as const){const q=h.heightAt(x+a,z+b);low=Math.min(low,q);high=Math.max(high,q);}if(high-low>.75||Math.abs(y-p.y)>1.4)return say('Najdi rovnější místo','Find flatter ground');
    if(h.trees(x,z,7.5).length||h.physics.hullBlocked('new',{x,y:y+1.5,z},{x:0,y:0,z:0,w:1},[1.2,1.0,1.2],true)||h.physics.hullBlocked('new',{x,y:y+9,z},{x:0,y:0,z:0,w:1},[3.6,4.5,3.6],true))return say('Obal potřebuje volné místo a volné nebe','The envelope needs open space and open sky');
    const made=addBalloon(this.memory,{x,y:high,z,yaw:yaw+Math.PI,fuel:BALLOON.CAN});if(!made)return say('Víc než tři balóny mít nemůžeš','You cannot have more than three balloons');this.refit();h.sound('foley.repair',{x,y,z},.6);return true;}
  private settle(u:Unit):void{const n=u.now;u.object.position.set(n.x,n.y,n.z);u.object.rotation.y=u.balloon.yaw;u.object.updateMatrixWorld(true);this.host.physics.placeMover(u.balloon.id,n,this.q.setFromEuler(u.object.rotation));}
  private board(u:Unit,quiet=false):void{const h=this.host;this.pilot=u;this.memory.ride=u.balloon.id;h.player.autoRun=false;this.text='';this.climbed=u.balloon.y;this.seat(u,true);if(!quiet){h.sound('foley.bag',u.now,.4);h.save();}}
  private seat(u:Unit,first:boolean):void{const b=u.balloon,c=Math.cos(b.yaw),s=Math.sin(b.yaw),lx=.08,lz=-.10,feet={x:u.now.x+lx*c+lz*s,y:u.now.y+.06,z:u.now.z-lx*s+lz*c};this.host.player.glide(feet,first);this.host.moved(feet);}
  leave(force=false):boolean{const u=this.pilot,h=this.host;if(!u)return false;const b=u.balloon;if(!force&&!b.down){h.notify('Nejdřív přistaň','Land first');return false;}
    let spot:Vec3|null=null;const wet=h.seaAt(b.x,b.z)>h.heightAt(b.x,b.z)+.6;for(let k=0;k<12&&!spot;k++){const a=b.yaw+k*Math.PI/6*(k%2?1:-1),r=1.55+(k>7?.6:0),x=b.x+Math.sin(a)*r,z=b.z+Math.cos(a)*r,solid=h.physics.floorBelow({x,y:b.y+1.6,z},4,b.id),y=wet?h.seaAt(x,z)-1.2:Math.max(solid??-1e9,h.heightAt(x,z));if(!wet&&Math.abs(y-b.y)>1.6)continue;for(const up of [.04,.2,.4])if(!spot&&h.physics.hasRoom({x,y:y+up,z}))spot={x,y:y+up,z};}
    if(!spot){if(!force){h.notify('Tady není kam vystoupit','There is no room to get out here');return false;}spot={x:b.x,y:b.y+1.2,z:b.z};}
    this.pilot=null;this.burn=0;this.wanted=false;delete this.memory.ride;h.player.glide(spot,true);h.moved(spot);h.player.letGo(0,0);h.physics.refresh();this.hide();if(!force){h.sound('foley.bag',spot,.35);h.save();}return true;}
  /** After a death or a jump by a test tool nobody is in the basket any more. */
  private abandon():void{this.pilot=null;this.burn=0;this.wanted=false;delete this.memory.ride;this.hide();}
  private hide():void{this.host.panel.hidden=true;this.host.panel.parentElement?.classList.remove('driving-train');}
  private readonly air=(u:Unit):BalloonAir=>{const h=this.host,b=u.balloon;return{wind:y=>balloonWind(y-Math.max(0,h.heightAt(b.x,b.z)),h.state().elapsed,h.wind(),h.along),half:h.half,storm:h.storm(),water:(x,z)=>h.seaAt(x,z),floor:(x,z)=>{let y=h.heightAt(x,z);for(const [a,c] of [[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]] as const){y=Math.max(y,h.heightAt(x+a,z+c));const s=h.physics.floorBelow({x:x+a,y:b.y+.6,z:z+c},3,b.id);if(s!==null)y=Math.max(y,s);}return y;},
    push:(x,y,z)=>crownPush(x,y,z,u.trees),blocked:(x,y,z)=>{for(const [a,c] of [[-4,0],[4,0],[0,-4],[0,4]] as const)if(h.heightAt(x+a,z+c)>y+4.6)return true;if(h.heightAt(x,z)>y+.9)return true;return h.physics.hullBlocked(b.id,{x,y:y+.95,z},{x:0,y:0,z:0,w:1},[.80,.45,.80],true)||h.physics.hullBlocked(b.id,{x,y:y+BALLOON.BELLY,z},{x:0,y:0,z:0,w:1},[3.4,4.2,3.4],true);}};};
  /** True while the player is carried and does not walk. */
  tick(dt:number,playing:boolean):boolean{
    this.time+=dt;const h=this.host,p=h.state().player.position;if(this.pilot&&this.settling>0&&h.able()){if(playing)this.settling--;this.seat(this.pilot,true);h.physics.refresh();return true;}if(this.pilot){const n=this.pilot.now;if(h.state().player.stats.health<=0||!h.able()||Math.hypot(p.x-n.x,p.z-n.z)>4||Math.abs(p.y-n.y)>5)this.abandon();}
    const keys=h.keys(),mine=this.pilot,on=(c:string)=>playing&&h.down(c),want=!!mine&&on(keys.jump),vent=!!mine&&on(keys.crouch);if(want&&!this.wanted&&mine){if(mine.balloon.fuel<=0)h.notify('Plyn došel · balón pomalu klesá','Out of fuel · the balloon comes down slowly');else if(h.storm()&&mine.balloon.down)h.notify('Za bouřky se nelétá','No flying in a storm');}this.wanted=want;
    for(const u of this.units.values()){const b=u.balloon,own=u===mine;u.before=u.now;if(!own&&b.down){if(b.heat>0)b.heat=Math.max(0,b.heat-BALLOON.COOL*dt);continue;}if((u.look-=dt)<=0){u.look=.3;u.trees=b.down&&!own?[]:h.trees(b.x,b.z,14);}
      const fell=!b.down,r=stepBalloon(b,{burn:own&&want,vent:own&&vent},this.air(u),dt);u.now={x:b.x,y:b.y,z:b.z};if(!b.down||fell)this.settle(u);if(fell&&b.down){h.sound(h.seaAt(b.x,b.z)>h.heightAt(b.x,b.z)?'foley.pour':'foley.crate',u.now,Math.min(.8,.3+r.hit*.08));if(own){const harm=balloonHurt(r.hit);if(harm)h.hurt(harm);h.save();}}}
    const burning=!!mine&&want&&mine.balloon.fuel>0&&!(h.storm()&&mine.balloon.down);this.burn+=((burning?1:0)-this.burn)*Math.min(1,dt*9);if(!mine)return false;this.climbed+=(mine.balloon.vy-this.climbed)*Math.min(1,dt*2);this.seat(mine,false);h.physics.refresh();return true;}
  draw(alpha:number,dt:number):void{const h=this.host;this.view.light(this.burn,this.time,h.daylight());for(const u of this.units.values()){const a=u.before,b=u.now;this.v.set(a.x+(b.x-a.x)*alpha,a.y+(b.y-a.y)*alpha,a.z+(b.z-a.z)*alpha);this.view.place(u.balloon,this.v,u===this.pilot?this.burn:0,h.camera.position,this.time,dt,h.calm());}
    const u=this.pilot;if(!u)return;const b=u.balloon,cs=this.cs(),k=h.keys(),name=(c:string)=>c==='Space'?(cs?'MEZERNÍK':'SPACE'):c.replace(/^Key|Left$|Right$/g,'').toUpperCase(),w=balloonWind(b.y-Math.max(0,h.heightAt(b.x,b.z)),h.state().elapsed,h.wind(),h.along),way=Math.round((Math.atan2(w.x,-w.z)*180/Math.PI+360)%360/10)*10%360,above=Math.max(0,b.y-Math.max(h.heightAt(b.x,b.z),h.seaAt(b.x,b.z)));h.panel.hidden=false;h.panel.parentElement?.classList.add('driving-train');
    const text=`${cs?'výška':'height'} ${Math.round(above)} m · ${b.vy>.15?'▲':b.vy<-.15?'▼':'■'} ${Math.abs(b.vy).toFixed(1)} m/s · ${cs?'vítr nese na':'wind carries to'} ${way}° · ${cs?'teplo':'heat'} ${Math.round(b.heat*100)} % · ${cs?'plyn':'fuel'} ${Math.round(b.fuel/BALLOON.TANK*100)} %\n${name(k.jump)} ${cs?'hořák':'burner'} · ${name(k.crouch)} ${cs?'pustit vzduch':'vent'}${b.down?` · ${h.interactKey()} ${cs?'vystoupit':'leave'}`:''}`;if(text!==this.text){this.text=text;h.panel.innerText=text;}}
  emitters():LoopEmitter[]{const u=this.pilot;if(!u||this.burn<.05)return[];return[{id:'balloon:burner',kind:'burner',position:{x:u.now.x,y:u.now.y+2.4,z:u.now.z},gain:.5*this.burn,max:160,ref:4,rate:1}];}
  /** The flame lights the basket and the ground below. */
  lamp(out:THREE.Vector3):number{const u=this.pilot;if(!u||this.burn<.05)return 0;out.set(u.now.x,u.now.y+2.9,u.now.z);return this.burn;}
  /** For checks: a warm balloon with the player in it, anywhere. */
  flyForTest(at:Vec3):void{const b=addBalloon(this.memory,{...at,yaw:0,fuel:BALLOON.TANK});if(!b)return;b.down=false;b.heat=BALLOON.HOVER;this.refit();this.host.player.glide(at,true);this.host.moved(at);this.board(this.units.get(b.id)!,true);}
  report(){return [...this.units.values()].map(u=>({...u.balloon,mine:u===this.pilot,fill:this.view.fill(u.balloon.id),burn:u===this.pilot?this.burn:0}));}
  dispose():void{for(const u of this.units.values())this.drop(u);this.units.clear();this.view.dispose();this.hull.dispose();this.ghost.dispose();this.host.panel.remove();}
}
