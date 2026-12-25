import * as THREE from 'three';
import type {GameState,Language,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {PlayerController} from '../player/PlayerController';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import type {IslandTransport} from '../rendering/transport/IslandTransport';
import {headlight,trainMaterial} from '../rendering/transport/underMaterial';
import {buildTrain,type CarShape} from '../rendering/transport/trainModel';
import {aspects,carPose,crossingShut,newTrain,pointsFree,restTrain,stepTrain,validTrain,TRAIN,type CarPose,type TrainState} from '../world/train';
import type {RailLine} from '../world/transport';
import {ensureProgression} from '../survival/progression';
import type {LoopEmitter} from '../audio/AudioMixer';

export interface RailHost{scene:THREE.Scene;line:RailLine;works:IslandTransport;physics:PhysicsWorld;player:PlayerController;interactions:InteractionSystem;panel:HTMLElement;state():GameState;language():Language;interactKey():string;down(code:string):boolean;keys():{forward:string;backward:string;jump:string};
  fuelInHand():boolean;useFuel():boolean;notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;hurt(amount:number):void}
interface Car{shape:CarShape;now:CarPose;before:CarPose}
const DESK={x:.3,z:-1.0},UP=new THREE.Vector3(0,1,0);
/** The running railway: train, passengers, points, signals and crossings. */
export class RailService{
  readonly root=new THREE.Group();driving=false;private readonly cars:Car[];private readonly own:(THREE.Material|THREE.BufferGeometry)[]=[];private readonly q=new THREE.Quaternion();private readonly e=new THREE.Euler(0,0,0,'YXZ');private readonly v=new THREE.Vector3();
  private hold=0;private held=0;private bell=0;private roll=0;private lastSpeed=0;private squeal=0;private panelText='';private readonly signalDots:{red:THREE.Mesh;amber:THREE.Mesh;green:THREE.Mesh}[]=[];private readonly arms:{arm:THREE.Group;lamps:THREE.Mesh[];at:number;shut:number}[]=[];private readonly handles:{mesh:THREE.Object3D;end:0|1}[]=[];private readonly lamp:{on:THREE.MeshBasicMaterial;tail:THREE.MeshBasicMaterial};private time=0;aboard:-1|0|1=-1;
  constructor(private readonly host:RailHost){
    const p=ensureProgression(host.state()),line=host.line;p.train=validTrain(p.train)?restTrain(p.train,line):newTrain(line);
    const {loco,wagon}=buildTrain();this.root.name='Railway service';this.cars=[loco,wagon].map((shape,i)=>{const pose=carPose(line,p.train!,i);this.root.add(shape.root);host.physics.addMover(`train-${i}`,shape.solids);host.physics.placeMover(`train-${i}`,pose,this.quaternion(pose));return{shape,now:pose,before:pose};});
    host.scene.add(this.root);this.lamp={on:this.plain(0xfff0c8),tail:this.plain(0xff2a16)};const disc=new THREE.CircleGeometry(.13,16);this.own.push(disc);
    for(const x of [-.42,.42]){const m=new THREE.Mesh(disc,this.lamp.on);m.position.set(x,TRAIN.FLOOR+.36,3.28);loco.root.add(m);const t=new THREE.Mesh(disc,this.lamp.tail);t.scale.setScalar(.55);t.position.set(x*2.1,TRAIN.FLOOR-.32,-TRAIN.HALF-.02);t.rotation.y=Math.PI;wagon.root.add(t);}
    this.fittings();this.register();this.draw(1);
  }
  private plain(color:number):THREE.MeshBasicMaterial{const m=new THREE.MeshBasicMaterial({color});this.own.push(m);return m;}
  async dress(library:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{const made=await library.apply(this.cars.map(c=>c.shape.root).flatMap(r=>{const out:THREE.Object3D[]=[];r.traverse(o=>{if(o instanceof THREE.Mesh&&o.name.includes('__lod0__'))out.push(o);});return out;}),'prop',wetness);for(const m of made.values()){this.own.push(m);trainMaterial(m);}}
  get train():TrainState{return ensureProgression(this.host.state()).train!;}
  private quaternion(p:CarPose):THREE.Quaternion{return new THREE.Quaternion().setFromEuler(new THREE.Euler(p.pitch,p.yaw,0,'YXZ'));}
  /** Moving parts beside the line. */
  private fittings():void{
    const rail=this.host.works.rail!,dot=new THREE.CircleGeometry(.075,12),dark=this.plain(0x120a08),lit={red:this.plain(0xff2413),amber:this.plain(0xffa51f),green:this.plain(0x35ff86)};this.own.push(dot);
    for(const s of rail.signals){const make=(k:'red'|'amber'|'green',y:number)=>{const m=new THREE.Mesh(dot,dark);m.matrixAutoUpdate=false;m.matrix.copy(s.m).multiply(new THREE.Matrix4().makeTranslation(0,y,.02));m.userData.lit=lit[k];m.userData.dark=dark;this.root.add(m);return m;};this.signalDots.push({red:make('red',.22),amber:make('amber',0),green:make('green',-.22)});}
    const stripe=[this.plain(0xb8ada0),this.plain(0x8f1d12)],bar=new THREE.BoxGeometry(.06,.11,.84);this.own.push(bar);
    for(const b of rail.barriers){const g=new THREE.Group(),arm=new THREE.Group();g.matrixAutoUpdate=false;g.matrix.copy(b.m);for(let k=0;k<9;k++){const m=new THREE.Mesh(bar,stripe[k%2]);m.position.z=.3+k*.84;arm.add(m);}const lamps=[-.18,.18].map(y=>{const m=new THREE.Mesh(dot,dark);m.position.set(0,1+y,.03);g.add(m);const back=new THREE.Mesh(dot,dark);back.position.set(0,1+y,-.03);back.rotation.y=Math.PI;g.add(back);return[m,back];}).flat();lamps.forEach(m=>{m.userData.lit=lit.red;m.userData.dark=dark;});g.add(arm);this.root.add(g);this.arms.push({arm,lamps,at:b.at,shut:0});}
    const rod=new THREE.CylinderGeometry(.025,.03,.95,7),knob=new THREE.SphereGeometry(.06,10,8),iron=new THREE.MeshStandardMaterial({color:0x2c2f30,roughness:.6,metalness:.4}),red=new THREE.MeshStandardMaterial({color:0x9a2a1c,roughness:.7});this.own.push(rod,knob,iron,red);
    rail.levers.forEach(l=>{const g=new THREE.Group(),h=new THREE.Group(),r=new THREE.Mesh(rod,iron),k=new THREE.Mesh(knob,red);r.position.y=.47;k.position.y=.97;h.add(r,k);h.position.y=.24;g.add(h);g.applyMatrix4(l.m);this.root.add(g);this.handles.push({mesh:h,end:l.at==='from'?0:1});});
  }
  private register():void{
    const {interactions}=this.host,loco=this.cars[0]!.shape.root,cs=()=>this.host.language()==='cs',spot=(x:number,y:number,z:number)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(1.3,.5,.5),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));o.position.set(x,y,z);loco.add(o);this.own.push(o.geometry as THREE.BufferGeometry,o.material as THREE.Material);return o;},at=(o:THREE.Object3D)=>o.getWorldPosition(new THREE.Vector3());
    const desk=spot(.55,TRAIN.FLOOR+1.02,-.32);interactions.register({id:'train-desk',kind:'train',object:desk,position:()=>at(desk),enabled:()=>this.aboard===0||this.driving,info:()=>({title:cs()?'Řídicí pult':'Driver\'s desk',action:this.driving?(cs()?'PUSTIT ŘÍZENÍ':'LET GO'):(cs()?'ŘÍDIT':'DRIVE'),key:this.host.interactKey()}),interact:()=>this.toggle()});
    const tank=spot(-.85,TRAIN.FLOOR+.5,-.3);tank.scale.set(.42,1.6,.9);interactions.register({id:'train-tank',kind:'train',object:tank,position:()=>at(tank),enabled:()=>this.aboard===0&&!this.driving,info:()=>({title:cs()?'Nádrž vlaku':'Fuel tank',action:`${cs()?'DOLÍT KANYSTR':'POUR IN A CAN'} · ${this.fuelText()}`,key:this.host.interactKey(),progress:this.train.fuel/TRAIN.TANK}),interact:()=>this.refuel()});
    this.handles.forEach(h=>interactions.register({id:`points-${h.end}`,kind:'train',object:h.mesh.parent!,position:()=>at(h.mesh),enabled:()=>true,info:()=>({title:cs()?'Výhybka':'Points',action:`${cs()?'PŘESTAVIT':'THROW'} · ${this.train.points[h.end]?(cs()?'teď na vedlejší kolej':'now to the passing track'):(cs()?'teď rovně':'now straight on')}`,key:this.host.interactKey()}),interact:()=>this.throw(h.end)}));
  }
  private fuelText():string{const f=this.train.fuel.toFixed(1);return this.host.language()==='cs'?`${f.replace('.',',')} / ${TRAIN.TANK}`:`${f} / ${TRAIN.TANK}`;}
  refuel():boolean{const t=this.train;if(t.fuel>TRAIN.TANK-1){this.host.notify('Nádrž je plná','The tank is full');return false;}if(!this.host.useFuel()){this.host.notify('Potřebuješ kanystr s palivem','You need a fuel can');return false;}t.fuel=Math.min(TRAIN.TANK,t.fuel+1);this.host.sound('foley.pour',this.deskAt());return true;}
  throw(end:0|1):boolean{const t=this.train,h=this.handles.find(x=>x.end===end);if(!pointsFree(this.host.line,t,end)){this.host.notify('Na výhybce stojí vlak','The train stands on the points');return false;}t.points[end]=!t.points[end];if(h)this.host.sound('train.points',h.mesh.getWorldPosition(new THREE.Vector3()));return true;}
  private deskAt():Vec3{const v=this.v.set(.5,1.6,-.6);return this.cars[0]!.shape.root.localToWorld(v.clone());}
  toggle(force?:boolean):void{
    const next=force??!this.driving;if(next===this.driving)return;this.driving=next;this.hold=this.held=0;if(next){this.host.player.autoRun=false;this.host.player.face(this.cars[0]!.now.yaw+Math.PI,-.06);this.host.player.stand(this.world(this.cars[0]!.now,DESK.x,TRAIN.FLOOR+.02,DESK.z));if(!(this.train.fuel>0))this.host.notify('Nádrž je prázdná','The tank is empty');}this.host.sound('train.lever',this.deskAt());this.refresh(true);
  }
  /** Horn, while driving. */
  horn():boolean{if(!this.driving)return false;this.host.sound('train.horn',this.deskAt());return true;}
  private world(p:CarPose,x:number,y:number,z:number):Vec3{const v=this.v.set(x,y,z).applyQuaternion(this.q.setFromEuler(this.e.set(p.pitch,p.yaw,0)));return{x:p.x+v.x,y:p.y+v.y,z:p.z+v.z};}
  /** A place in the frame of a vehicle, for tests and pictures. */
  place(car:0|1,x:number,y:number,z:number):Vec3&{yaw:number}{const p=this.cars[car]!.now;return{...this.world(p,x,y,z),yaw:p.yaw};}
  private local(p:CarPose,w:Vec3):Vec3{const v=this.v.set(w.x-p.x,w.y-p.y,w.z-p.z).applyQuaternion(this.q.setFromEuler(this.e.set(p.pitch,p.yaw,0)).invert());return{x:v.x,y:v.y,z:v.z};}
  /** One physics step, before the player moves. */
  tick(dt:number,playing:boolean):void{
    this.time+=dt;const {line,physics,player}=this.host,t=this.train,me=this.host.state().player.position,keys=this.host.keys();
    if(this.driving&&this.aboard!==0)this.toggle(false);
    if(this.driving&&playing){const want=Number(this.host.down(keys.forward))-Number(this.host.down(keys.backward));if(want!==this.held){this.held=want;this.hold=0;}if(want){if(this.hold<=0){const was=t.notch;t.notch=Math.max(TRAIN.MIN,Math.min(TRAIN.MAX,t.notch+want));/* a stop at zero, so that nobody reverses by accident */this.hold=t.notch===0&&was!==0?.7:.28;if(t.notch!==was)this.host.sound('train.lever',this.deskAt(),.6);}this.hold-=dt;}}
    const brake=this.driving&&playing&&this.host.down(keys.jump);if(brake)t.notch=0;
    const {moved,empty}=stepTrain(line,t,dt,{manned:this.driving,brake});if(empty)this.host.notify('Došlo palivo','Out of fuel');
    this.roll+=moved/.38;const slowing=Math.abs(t.speed)<Math.abs(this.lastSpeed)-.9*dt&&Math.abs(t.speed)>1.2;this.squeal=THREE.MathUtils.damp(this.squeal,slowing?1:0,4,dt);if(this.lastSpeed&&!t.speed&&Math.abs(this.lastSpeed)>.01)this.host.sound('train.stop',this.world(this.cars[1]!.now,0,.5,3.2),.7);this.lastSpeed=t.speed;
    this.aboard=-1;this.cars.forEach((car,i)=>{car.before=car.now;car.now=moved?carPose(line,t,i):car.now;if(moved)physics.placeMover(`train-${i}`,car.now,this.quaternion(car.now));
      const l=this.local(car.before,me);if(Math.abs(l.z)<TRAIN.HALF+(i?0:.26)&&Math.abs(l.x)<TRAIN.WIDTH+.12&&l.y>TRAIN.FLOOR-.25&&l.y<TRAIN.FLOOR+2.2){this.aboard=i as 0|1;if(moved){const n=this.world(car.now,l.x,l.y,l.z),turn=car.now.yaw-car.before.yaw;physics.carry={x:n.x-me.x,y:n.y-me.y,z:n.z-me.z};player.turn(Math.atan2(Math.sin(turn),Math.cos(turn)));}}
      else if(moved&&Math.abs(l.x)<TRAIN.WIDTH+.32&&Math.abs(l.z)<TRAIN.HALF+.75&&l.y<TRAIN.FLOOR-.25&&l.y>-1.6){/* knocked out of the way, never crushed */const side=l.x<0?-1:1,n=this.world(car.now,side*(TRAIN.WIDTH+.42),l.y,l.z);physics.carry={x:n.x-me.x,y:.02,z:n.z-me.z};if(Math.abs(t.speed)>1.5&&this.time-this.hit>1){this.hit=this.time;this.host.hurt(Math.min(70,Math.abs(t.speed)*7));}}});
    // Crossings: bell and barriers.
    let ring:number|null=null;for(const a of this.arms){const shut=crossingShut(line,t,a.at);a.shut=THREE.MathUtils.clamp(a.shut+(shut?1:-1)*dt/2.6,0,1);if(shut&&a.shut<1)ring=a.at;}
    this.bell-=dt;if(ring!==null&&this.bell<=0){this.bell=.62;const i=this.arms.findIndex(a=>a.at===ring);this.host.sound('train.bell',this.arms[i]!.arm.getWorldPosition(new THREE.Vector3()));}
  }
  private hit=-9;
  /** A ladder at the doors lets the player climb aboard from the ballast. */
  ladder(p:Vec3,towards:{x:number;z:number}):number|null{
    for(const car of this.cars){const l=this.local(car.now,p);if(l.y>TRAIN.FLOOR-.02||l.y<-1.2)continue;for(const d of car.shape.doors){const out=l.x*d.side-TRAIN.WIDTH;if(out<-.1||out>.62||l.z<d.from-.15||l.z>d.to+.15)continue;const c=Math.cos(car.now.yaw),s=Math.sin(car.now.yaw);if((towards.x*c-towards.z*s)*d.side<-.2)return car.now.y+TRAIN.FLOOR+.1;}}return null;
  }
  /** Pictures between two physics steps, so the train and the eyes of its passenger move together. */
  draw(alpha:number):void{
    const t=this.train;for(const {shape,now,before} of this.cars){const k=alpha,turn=Math.atan2(Math.sin(now.yaw-before.yaw),Math.cos(now.yaw-before.yaw));shape.root.position.set(before.x+(now.x-before.x)*k,before.y+(now.y-before.y)*k,before.z+(now.z-before.z)*k);shape.root.rotation.set(before.pitch+(now.pitch-before.pitch)*k,before.yaw+turn*k,0,'YXZ');for(const w of shape.wheels)w.rotation.x=this.roll;}
    const a=aspects(this.host.line,this.host.works.rail!.signals.map(s=>s.at),t);this.signalDots.forEach((d,i)=>{for(const k of ['red','amber','green'] as const)d[k].material=a[i]===k?d[k].userData.lit:d[k].userData.dark;});
    for(const arm of this.arms){arm.arm.rotation.x=-(1-arm.shut*arm.shut*(3-2*arm.shut))*1.38;const flash=arm.shut>0?Math.floor(this.time*2.2)%2:-1;arm.lamps.forEach((m,i)=>{m.material=(i>>1)===flash?m.userData.lit:m.userData.dark;});}
    for(const h of this.handles){const goal=t.points[h.end]?-.62:.62;h.mesh.rotation.x+=(goal-h.mesh.rotation.x)*.18;}
    const live=t.fuel>0&&(this.driving||Math.abs(t.speed)>.05);this.lamp.on.color.setHex(live?0xfff0c8:0x3a3832);this.lamp.tail.color.setHex(live?0xff2a16:0x35100b);const loco=this.cars[0]!.shape.root;headlight.at.value.set(0,1.5,3.4).applyMatrix4(loco.matrixWorld);headlight.way.value.set(0,-.05,1).applyQuaternion(loco.quaternion);headlight.on.value=live?1:0;void UP;
    this.refresh(false);
  }
  private refresh(force:boolean):void{
    const t=this.train,cs=this.host.language()==='cs',keys=this.host.keys(),name=(c:string)=>c==='Space'?(cs?'MEZERNÍK':'SPACE'):c.replace(/^Key/,'');this.host.panel.hidden=!this.driving;if(!this.driving)return;
    const text=[Math.round(Math.abs(t.speed)*3.6),t.notch,t.fuel.toFixed(1),cs].join('|');if(!force&&text===this.panelText)return;this.panelText=text;
    const notch=t.notch===0?(cs?'volnoběh':'idle'):t.notch>0?`${cs?'vpřed':'ahead'} ${t.notch}/${TRAIN.MAX}`:`${cs?'vzad':'back'} ${-t.notch}/${-TRAIN.MIN}`;
    this.host.panel.innerHTML=`<b>${Math.round(Math.abs(t.speed)*3.6)}<i>km/h</i></b><span><em>${cs?'Výkon':'Power'}</em>${notch}</span><span><em>${cs?'Palivo':'Fuel'}</em>${this.fuelText()}</span><small>${name(keys.forward)}/${name(keys.backward)} ${cs?'výkon':'power'} · ${name(keys.jump)} ${cs?'brzda':'brake'} · H ${cs?'houkačka':'horn'} · ${this.host.interactKey()} ${cs?'pustit':'let go'}</small>`;
  }
  emitters():LoopEmitter[]{
    const t=this.train,out:LoopEmitter[]=[],v=Math.abs(t.speed),loco=this.world(this.cars[0]!.now,0,1.6,1.6),wagon=this.world(this.cars[1]!.now,0,.4,0);if(t.fuel>0&&this.driving)out.push({id:'train:engine',kind:'diesel',position:loco,gain:.34+.07*Math.abs(t.notch),max:95,ref:5,rate:.72+Math.abs(t.notch)*.1+v*.012});
    if(v>.25){out.push({id:'train:roll',kind:'rolling',position:wagon,gain:Math.min(.75,.12+v*.055),max:90,ref:5,rate:.45+v*.05});if(this.squeal>.08)out.push({id:'train:brake',kind:'squeal',position:wagon,gain:.16*this.squeal,max:70,ref:4});}return out;
  }
  dispose():void{this.root.removeFromParent();for(const t of this.own)t.dispose();this.root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});for(const id of ['train-desk','train-tank','points-0','points-1'])this.host.interactions.remove(id);this.host.panel.remove();headlight.on.value=0;}
}
