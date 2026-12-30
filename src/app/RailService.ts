import {BrakeSparks,SPARKS} from '../rendering/transport/brakeSparks';
import type {RailFrame} from '../ui/v19/mapRailway';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {GameState,Language,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {PlayerController} from '../player/PlayerController';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import type {RailWorks} from '../rendering/transport/railWorks';
import {cabPivots,TrainStock} from '../rendering/transport/trainStock';
import {cabin,headlight,trainHalls,underZones} from '../rendering/transport/underMaterial';
import {brakePipe,CABS,cabSway,DOOR_HIGH,DOOR_SLIDE,DOOR_TIME,START_TIME,type CabControl,type Sway} from '../world/cabs';
import {cargoSolids,STORE_ROOM,storeOf} from '../world/freight';
import {COUPLER,isEngine,STOCK,VEHICLE_NAME,type Solid,type VehicleSpec} from '../world/rollingStock';
import {along,aspects,heading,pointsAhead,type PointsAhead,carPose,crossingShut,findCar,newRailway,obstacle,pointsFree,rakeMass,takeOut,restTrain,stepRailway,TRAIN,trackOffset,uncouple,validTrain,loadOf,type Car,type CarPose,type RailState} from '../world/train';
import {RAIL_STEP,type RailLine} from '../world/transport';
import {ensureProgression} from '../survival/progression';
import type {LoopEmitter} from '../audio/AudioMixer';

export interface RailHost{/** Lamps, levers and signals of this line. */rail:RailWorks;/** The deep metro keeps its trains, their numbers and the names of its points apart from those of the older line. */deep?:boolean;scene:THREE.Scene;camera:THREE.Camera;line:RailLine;physics:PhysicsWorld;player:PlayerController;interactions:InteractionSystem;panel:HTMLElement;state():GameState;language():Language;interactKey():string;down(code:string):boolean;keys():{forward:string;backward:string;left:string;right:string;jump:string};
  /** Rain on the windows and daylight outside, 0 to 1. */weather():{rain:number;day:number;/** Snow falling in frost. */frost:number};fuelInHand():boolean;useFuel():boolean;notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;hurt(amount:number):void;/** Opens the window of a wagon. */cargo(car:Car):void}
interface Unit{id:number;car:Car;spec:VehicleSpec;now:CarPose;before:CarPose;/** Turn of the wheels. */roll:number;spots:string[];/** Goods with a body of their own, as one word. */goods:string;/** Air in the brake pipe, how far both half doors stand open, the fan. */air:number;open:[number,number];fan:boolean}
/** Places a hand can use in a cab; they answer to the key even while driving. */
export const CONTROL='train-ctl-';
/** The driver stands this far behind the front wall of the cab. */
const STAND=.98;
/** Four engines with a voice each: the tunnel cart whines in its gears, the open cart rattles quickly, the covered one is slower and deeper, the heavy one has a charger. */
export const ENGINE_VOICE={
  metro:{turn:1.22,idle:.38,work:.48,gear:.34,turbo:0,horn:1.18},
  open:{turn:1.10,idle:.55,work:.70,gear:.12,turbo:0,horn:1.06},
  covered:{turn:.90,idle:.58,work:.72,gear:.08,turbo:0,horn:.94},
  heavy:{turn:1,idle:.72,work:.85,gear:0,turbo:.20,horn:1},
} as const;
/** The running railway: all sets, passengers, points, signals and crossings. */
export class RailService{
  readonly root=new THREE.Group();readonly stock=new TrainStock();/** Number of the engine somebody drives. */engine:number|null=null;/** Number of the vehicle the player stands on, or -1. */aboard=-1;
  private readonly units=new Map<number,Unit>();private readonly own:(THREE.Material|THREE.BufferGeometry)[]=[];private readonly q=new THREE.Quaternion();private readonly e=new THREE.Euler(0,0,0,'YXZ');private readonly v=new THREE.Vector3();
  private hold=0;private held=0;private braking=false;private stalled=false;private warned=0;/** Points the desk has already warned about. */private chimed='';private bell=0;private lastSpeed=0;private squeal=0;private panelText='';private hit=-9;private time=0;private cabTime=0;/** The horn sounds until then. */private honk=0;private honked=-1;private started=-99;/** Engine whose emergency brake is pulled, or -1. */private emergency=-1;/** The last joint, fading, and how fast the train loses speed, smoothed. */private jolt=0;private slowing=0;private wasSpeed=0;
  private readonly signalDots:{red:THREE.Mesh;amber:THREE.Mesh;green:THREE.Mesh}[]=[];private readonly arms:{arm:THREE.Group;lamps:THREE.Mesh[];at:number;shut:number}[]=[];private readonly handles:{mesh:THREE.Object3D;siding:number;end:0|1}[]=[];
  constructor(private readonly host:RailHost){
    const p=ensureProgression(host.state()),line=host.line,key=host.deep?'deepTrain':'train',saved=p[key];p[key]=validTrain(saved)?restTrain(saved,line):newRailway(line,host.deep?1001:1);this.root.name='Railway service';this.root.add(this.stock.root,this.sparks.mesh);host.scene.add(this.root);this.fittings();this.refit();this.draw(1);
  }
  /** Engines that run on by themselves: seconds since their driver left the train, and whether the guard is stopping them. */
  private readonly running=new Map<number,{alone:number;stop:boolean}>();private readonly powers=new Map<number,number>();private next:PointsAhead|null=null;private jointCar:{id:number;at:number}[]=[];/** The driver moves to the desk in a few steps instead of a jump. */private settle:{t:number;from:Vec3;yaw:number;pitch:number}|null=null;
  /** Is this engine at work: driven, or left with its lever set? */
  private works(id:number):boolean{return id===this.engine||this.running.has(id);}
  get driving():boolean{return this.engine!==null;}
  /** Trains of a benchmark scene: they stand in for those of the world and never enter it. */
  staged:RailState|null=null;
  get state():RailState{const p=ensureProgression(this.host.state());return this.staged??(this.host.deep?p.deepTrain:p.train)!;}
  stage(state:RailState|null):void{
    if(!state&&!this.staged)return;this.staged=state;this.running.clear();this.powers.clear();this.refit();for(const a of this.arms)a.shut=0;this.time=0;
    if(state)for(const c of this.cars())if(isEngine(c.kind)){this.running.set(c.id,{alone:0,stop:false});this.powers.set(c.id,.7);}
    this.draw(1);
  }
  /** Puts the staged sets at these metres of the line; `draw` follows once the eye is placed. */
  show(at:readonly number[],dt:number):void{
    const {line}=this.host,state=this.staged;if(!state)return;this.time+=dt;
    state.rakes.forEach((rake,k)=>{const moved=along(line,rake.at,at[k]??rake.at);rake.at=((at[k]??rake.at)%line.length+line.length)%line.length;if(dt>0)rake.speed=THREE.MathUtils.damp(rake.speed,moved/dt,8,dt);rake.cars.forEach((car,i)=>{const u=this.units.get(car.id);if(!u)return;u.now=u.before=carPose(line,rake,i);u.roll+=moved*(car.flip?-1:1)/TRAIN.WHEEL;});});
    for(const a of this.arms)a.shut=THREE.MathUtils.clamp(a.shut+(crossingShut(line,state,a.at)?1:-1)*dt/2.6,0,1);
  }
  private plain(color:number):THREE.MeshBasicMaterial{const m=new THREE.MeshBasicMaterial({color});this.own.push(m);return m;}
  async dress(library:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{try{await this.stock.load(library,wetness);this.stock.sync(this.cars());}catch(error){console.warn('Trains unavailable.',error);}}
  /** Middle of every engine, for the field glasses. */
  engines():Vec3[]{return [...this.units.values()].filter(u=>u.spec.engine).map(u=>({x:u.now.x,y:u.now.y,z:u.now.z}));}
  private cars():Car[]{return this.state.rakes.flatMap(r=>r.cars);}
  private quaternion(p:CarPose):THREE.Quaternion{return new THREE.Quaternion().setFromEuler(new THREE.Euler(p.pitch,p.yaw,0,'YXZ'));}
  /** Gives every vehicle of the state its solid body and its places to use; again after vehicles were added or removed. */
  refit():void{
    const line=this.host.line,live=new Set<number>();for(const rake of this.state.rakes)rake.cars.forEach((car,i)=>{live.add(car.id);const pose=carPose(line,rake,i),known=this.units.get(car.id);if(known){known.car=car;return;}const spec=STOCK[car.kind],unit:Unit={id:car.id,car,spec,now:pose,before:pose,roll:0,spots:[],goods:'-',air:1,open:[car.doors!&1?0:1,car.doors!&2?0:1],fan:false};this.units.set(car.id,unit);this.reload(car.id);this.register(unit);});
    for(const [id,u] of this.units)if(!live.has(id)){u.spots.forEach(s=>this.host.interactions.remove(s));this.host.physics.removeMover(`train-${id}`);this.units.delete(id);}this.stock.sync(this.cars());
  }
  /** Gives a vehicle its body again, with the goods that stand on it now. */
  reload(id:number):void{
    const u=this.units.get(id);if(!u)return;const goods=[...cargoSolids(u.car),...this.doorSolids(u)],key=JSON.stringify(goods);if(key===u.goods)return;u.goods=key;const {physics}=this.host;physics.removeMover(`train-${id}`);physics.addMover(`train-${id}`,[...u.spec.solids,...goods]);physics.placeMover(`train-${id}`,u.now,this.quaternion(u.now));
  }
  private shut(u:Unit,k:0|1):boolean{return !!((u.car.doors??0)&(k+1));}
  private doorSolids(u:Unit):Solid[]{const cab=u.spec.engine?.cab;return cab?([0,1] as const).filter(k=>this.shut(u,k)).map(k=>{const d=u.spec.doors[k]!;return{p:[d.side*(u.spec.width-.05),cab.floor+DOOR_HIGH/2,(d.from+d.to)/2],half:[.05,DOOR_HIGH/2,(d.to-d.from)/2]};}):[];}
  /** Slides a half door of a cab; nobody is caught in it. */
  door(id:number,k:0|1):boolean{
    const u=this.units.get(id),d=u?.spec.doors[k];if(!u?.spec.engine||!d)return false;const l=this.local(u.now,this.host.state().player.position);if(!this.shut(u,k)&&l.z>d.from-.3&&l.z<d.to+.3&&l.x*d.side>u.spec.width-.42&&l.x*d.side<u.spec.width+.35&&l.y>u.spec.floor-.4){this.host.notify('Stojíš ve dveřích','You stand in the door');return false;}
    u.car.doors=(u.car.doors??0)^(k+1);this.reload(u.id);this.host.sound('train.door',this.world(u.now,d.side*u.spec.width,u.spec.floor+.6,(d.from+d.to)/2));return true;
  }
  /** Racks of the freight terminal for a wagon that stands beside them. */
  storeFor(car:Car):Car|null{const s=this.host.rail.store,u=this.units.get(car.id),f=findCar(this.state,car.id);return s&&u&&f&&Math.abs(f.rake.speed)<.6&&Math.hypot(u.now.x-s.x,u.now.z-s.z)<34?storeOf(this.state):null;}
  private halls:THREE.Vector3[]=[];
  /** Halls whose lamps shine on the vehicles; in the deep metro the nearest of the even and of the odd ones, as their switches go. */
  private light():void{
    const {deep,camera}=this.host,eye=camera.position;trainHalls.value.forEach((v,i)=>{let h=deep?undefined:this.halls[i];if(deep)for(let k=i;k<this.halls.length;k+=2){const q=this.halls[k]!;if(!h||q.distanceToSquared(eye)<h.distanceToSquared(eye))h=q;}/* with the switch of a station its light goes from the vehicles in it too */if(h)v.set(h.x,h.y,h.z,underZones.value.getComponent(deep?i+2:i));else v.set(0,-999,0,0);});
  }
  /** Moving parts beside the line. */
  private fittings():void{
    const rail=this.host.rail,dot=new THREE.CircleGeometry(.075,12),dark=this.plain(0x120a08),lit={red:this.plain(0xff2413),amber:this.plain(0xffa51f),green:this.plain(0x35ff86)};this.own.push(dot);
    for(const s of rail.signals){const make=(k:'red'|'amber'|'green',y:number)=>{const m=new THREE.Mesh(dot,dark);m.matrixAutoUpdate=false;m.matrix.copy(s.m).multiply(new THREE.Matrix4().makeTranslation(0,y,.02));m.userData.lit=lit[k];m.userData.dark=dark;this.root.add(m);return m;};this.signalDots.push({red:make('red',.22),amber:make('amber',0),green:make('green',-.22)});}
    const lens=new THREE.CircleGeometry(.105,18),paint=[0xb8ada0,0x8f1d12,0x23272a].map(c=>this.plain(c));this.own.push(lens);/* a tapered pole in red and white with a weight behind the axle */const pole=(length:number)=>{const n=Math.max(5,Math.round(length/.8)),step=length/n;return[0,1].map(odd=>{const parts:THREE.BufferGeometry[]=[];for(let k=odd;k<n;k+=2){const f=1-.45*k/n;parts.push(new THREE.BoxGeometry(.06*f+.01,.12*f+.02,step).translate(0,0,.1+(k+.5)*step));}const g=mergeGeometries(parts);this.own.push(g);return new THREE.Mesh(g,paint[odd]);});},weight=mergeGeometries([new THREE.BoxGeometry(.14,.3,.34).translate(0,0,-.52),new THREE.BoxGeometry(.05,.09,.62).translate(0,0,-.2),new THREE.CylinderGeometry(.08,.08,.16,12).rotateZ(Math.PI/2)]);this.own.push(weight);
    for(const b of rail.barriers){const g=new THREE.Group(),arm=new THREE.Group();g.matrixAutoUpdate=false;g.matrix.copy(b.m);arm.add(...pole(b.length),new THREE.Mesh(weight,paint[2]));/* lamps on the board of the post, .36 behind the axle, to both sides of the rails */const lamps=[-.22,.22].flatMap(z=>[-1,1].map(f=>{const m=new THREE.Mesh(lens,dark);m.position.set(.36+f*.072,b.lamps,z);m.rotation.y=f*Math.PI/2;g.add(m);return m;}));lamps.forEach(m=>{m.userData.lit=lit.red;m.userData.dark=dark;});g.add(arm);this.root.add(g);this.arms.push({arm,lamps,at:b.at,shut:0});}
    this.halls=this.host.line.stops.filter(s=>s.under).map(s=>{const {points}=this.host.line,p=points[Math.round(s.at/RAIL_STEP)%points.length]!;return new THREE.Vector3(p.x,p.y+2,p.z);});this.light();
    const racks=rail.store;if(racks){const o=new THREE.Mesh(new THREE.BoxGeometry(5,2.1,1.1),this.ghost);o.applyMatrix4(racks.m);this.root.add(o);this.own.push(o.geometry as THREE.BufferGeometry);const load=()=>loadOf(storeOf(this.state)),cs=()=>this.host.language()==='cs';this.host.interactions.register({id:'rail-store',kind:'train',object:o,position:()=>o.getWorldPosition(new THREE.Vector3()),enabled:()=>true,info:()=>({title:cs()?'Sklad terminálu':'Store of the terminal',action:`${cs()?'NÁKLAD':'FREIGHT'} · ${load()} / ${STORE_ROOM}`,progress:load()/STORE_ROOM,key:this.host.interactKey()}),interact:()=>this.host.cargo(storeOf(this.state))});}
    const rod=new THREE.CylinderGeometry(.025,.03,.95,7),knob=new THREE.SphereGeometry(.06,10,8),iron=new THREE.MeshStandardMaterial({color:0x2c2f30,roughness:.6,metalness:.4}),red=new THREE.MeshStandardMaterial({color:0x9a2a1c,roughness:.7});this.own.push(rod,knob,iron,red);const cs=()=>this.host.language()==='cs';
    rail.levers.forEach(l=>{const g=new THREE.Group(),h=new THREE.Group(),r=new THREE.Mesh(rod,iron),k=new THREE.Mesh(knob,red),end=l.at==='from'?0:1;r.position.y=.47;k.position.y=.97;h.add(r,k);h.position.y=.24;g.add(h);g.applyMatrix4(l.m);this.root.add(g);this.handles.push({mesh:h,siding:l.siding,end});
      this.host.interactions.register({id:this.pointsId(l.siding,end),kind:'train',object:g,position:()=>h.getWorldPosition(new THREE.Vector3()),enabled:()=>true,info:()=>({title:cs()?'Výhybka':'Points',action:`${cs()?'PŘESTAVIT':'THROW'} · ${this.state.points[l.siding]?.[end]?(cs()?'teď na vedlejší kolej':'now to the passing track'):(cs()?'teď rovně':'now straight on')}`,key:this.host.interactKey()}),interact:()=>this.throw(l.siding,end)});});
  }
  private pointsId(siding:number,end:0|1):string{return`${this.host.deep?'deep-':''}points-${siding}-${end}`;}
  /** Invisible boxes the player looks at: desk and tank of an engine, coupling behind every vehicle. */
  private register(u:Unit):void{
    const {interactions}=this.host,cs=()=>this.host.language()==='cs',root=new THREE.Group();root.name=`Places of vehicle ${u.id}`;this.root.add(root);this.anchors.set(u.id,root);
    const spot=(id:string,at:[number,number,number],size:[number,number,number],enabled:()=>boolean,info:()=>{title:string;action:string;progress?:number},interact:()=>void)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(...size),this.ghost);o.position.set(...at);root.add(o);this.own.push(o.geometry as THREE.BufferGeometry);u.spots.push(id);interactions.register({id,kind:'train',object:o,position:()=>o.getWorldPosition(new THREE.Vector3()),enabled,info:()=>({...info(),key:this.host.interactKey()}),interact});};
    const engine=u.spec.engine;if(engine){const {to,floor}=engine.cab;
      spot(`train-desk-${u.id}`,[0,floor+1.1,to-.235],[1.3,.34,.3],()=>this.engine===u.id||this.engine===null&&this.inCab(u),()=>({title:VEHICLE_NAME[u.car.kind][cs()?0:1],action:this.engine===u.id?(cs()?'PUSTIT ŘÍZENÍ':'LET GO'):(cs()?'ŘÍDIT':'DRIVE')}),()=>this.toggle(undefined,u.id));
      const z=to-.075,use=()=>this.engine===u.id||this.engine===null&&this.inCab(u),parts=CABS[u.car.kind as keyof typeof CABS].parts,control=(what:CabControl,size:[number,number,number],title:()=>string,action:()=>string)=>{const [x,h,d]=parts[what];spot(`${CONTROL}${what}-${u.id}`,[x,floor+h+.03,z-d],size,use,()=>({title:title(),action:action()}),()=>this.control(what,u.id));};
      control('horn',u.car.kind==='metro'?[.16,.34,.16]:[.12,.14,.13],()=>cs()?'Houkačka':'Horn',()=>cs()?'ZAHOUKAT':'SOUND');control('light',[.11,.14,.13],()=>cs()?'Vypínač světel':'Light switch',()=>u.car.lights?(cs()?'ZHASNOUT':'TURN OFF'):(cs()?'ROZSVÍTIT':'TURN ON'));control('fan',[.11,.14,.13],()=>cs()?'Ventilátor':'Fan',()=>u.fan?(cs()?'VYPNOUT':'TURN OFF'):(cs()?'ZAPNOUT':'TURN ON'));control('stop',[.12,.15,.13],()=>cs()?'Nouzová brzda':'Emergency brake',()=>cs()?'ZATÁHNOUT':'PULL');
      for(const k of [0,1] as const){const d=u.spec.doors[k]!,place=(open:boolean):[number,number,number]=>[d.side*(u.spec.width-.1),floor+.62,(d.from+d.to)/2+(open?DOOR_SLIDE:0)];for(const open of [true,false])spot(`${CONTROL}door-${u.id}-${k}-${open?'open':'shut'}`,place(open),[.10,.95,.66],()=>this.shut(u,k)!==open&&(!open||use()),()=>({title:cs()?'Dvířka kabiny':'Half door of the cab',action:open?(cs()?'ZAVŘÍT':'SHUT'):(cs()?'OTEVŘÍT':'OPEN')}),()=>void this.door(u.id,k));}
      const filler:[number,number,number]=u.car.kind==='heavy'?[1.0,.8,.3]:[u.spec.width-.12,.62,engine.cab.from-.55];
      spot(`train-tank-${u.id}`,filler,[.5,.7,.8],()=>this.engine===null,()=>({title:cs()?'Nádrž lokomotivy':'Fuel tank of the engine',action:`${cs()?'DOLÍT KANYSTR':'POUR IN A CAN'} · ${this.fuelText(u.car)}`,progress:u.car.fuel!/engine.tank}),()=>this.refuel(u.id));}
    const hold=u.spec.cargo;if(hold){const boxes:Partial<Record<Car['kind'],[[number,number,number],[number,number,number]]>>={flat:[[0,1.02,0],[2.78,.5,5.6]],covered:[[0,2,-1.9],[2.6,2,2.8]],loot:[[0,2,0],[2.6,2,5.6]],service:[[0,2,.7],[2.6,2,4.6]],fuelTank:[[0,2.2,0],[2,2,5.3]]},[at,size]=boxes[u.car.kind]??[[0,1.75,0],[2.7,1.5,5.7]];
      spot(`train-cargo-${u.id}`,at,size,()=>this.engine===null&&Math.abs(findCar(this.state,u.id)?.rake.speed??0)<.6,()=>({title:VEHICLE_NAME[u.car.kind][cs()?0:1],action:`${cs()?'NÁKLAD':'FREIGHT'} · ${loadOf(u.car)} / ${hold.room}`,progress:loadOf(u.car)/hold.room}),()=>this.host.cargo(u.car));}
    // At the end that lies further back along the line, whichever way the vehicle looks.
    const coupled=()=>{const f=findCar(this.state,u.id);return f&&f.i<f.rake.cars.length-1?f:null;};
    spot(`train-coupling-${u.id}`,[0,.72,(u.car.flip?1:-1)*(u.spec.half+COUPLER/2)],[1.5,.7,.5],()=>this.engine===null&&!!coupled(),()=>({title:cs()?'Spřáhlo':'Coupling',action:cs()?'ROZPOJIT':'RELEASE'}),()=>this.release(u.id));
  }
  private readonly anchors=new Map<number,THREE.Group>();private readonly ghost=new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide});
  private fuelText(car:Car):string{const f=(car.fuel??0).toFixed(1),tank=STOCK[car.kind].engine!.tank;return this.host.language()==='cs'?`${f.replace('.',',')} / ${tank}`:`${f} / ${tank}`;}
  /** Engine that a command without a number means: the driven one, the one aboard, or the nearest. */
  /** Is any vehicle this near to the eye? */
  close(metres:number):boolean{const c=this.host.camera.position;return [...this.units.values()].some(u=>Math.hypot(u.now.x-c.x,u.now.z-c.z)<metres);}
  private nearest():Unit|null{const me=this.host.state().player.position;let best:Unit|null=null,d=Infinity;for(const u of this.units.values()){if(!u.spec.engine)continue;const v=u.id===this.engine?-2:u.id===this.aboard?-1:Math.hypot(u.now.x-me.x,u.now.z-me.z);if(v<d){d=v;best=u;}}return best;}
  refuel(id=this.nearest()?.id):boolean{const u=this.units.get(id??-1),tank=u?.spec.engine?.tank;if(!u||!tank)return false;if(u.car.fuel!>tank-1){this.host.notify('Nádrž je plná','The tank is full');return false;}const tanker=findCar(this.state,u.id)!.rake.cars.find(c=>c.kind==='fuelTank'&&(c.cargo?.fuel??0)>0);/* a can from the pack, or straight from a tank wagon of the same set */if(!this.host.useFuel()&&!(tanker&&takeOut(tanker,'fuel',1))){this.host.notify('Potřebuješ kanystr s palivem nebo cisternu v soupravě','You need a fuel can or a tank wagon in the train');return false;}u.car.fuel=Math.min(tank,u.car.fuel!+1);this.host.sound('foley.pour',this.world(u.now,0,1.2,0));return true;}
  throw(siding:number,end:0|1):boolean{const points=this.state.points[siding],h=this.handles.find(x=>x.siding===siding&&x.end===end);if(!points)return false;if(!pointsFree(this.host.line,this.state,siding,end)){this.host.notify('Na výhybce stojí vlak','A train stands on the points');return false;}points[end]=!points[end];if(h)this.host.sound('train.points',h.mesh.getWorldPosition(new THREE.Vector3()));return true;}
  /** Releases the coupling behind a vehicle. */
  release(id:number):boolean{
    const f=findCar(this.state,id),u=this.units.get(id);if(!f||!u)return false;if(Math.abs(f.rake.speed)>.6){this.host.notify('Rozpojit lze jen stojící soupravu','Release a standing train only');return false;}if(!uncouple(this.host.line,this.state,f.rake,f.i))return false;
    this.host.sound('train.points',this.world(u.now,0,.7,(u.car.flip?1:-1)*u.spec.half));this.host.notify('Vozy rozpojeny','Coupling released');return true;
  }
  private deskAt(u:Unit):Vec3{const cab=u.spec.engine!.cab;return this.world(u.now,0,cab.floor+1,cab.to-.4);}
  private inCab(u:Unit):boolean{const cab=u.spec.engine?.cab;if(!cab||this.aboard!==u.id)return false;const l=this.local(u.now,this.host.state().player.position);return l.z>cab.from-.2&&l.y>cab.floor-.3;}
  toggle(force?:boolean,id=this.engine??this.nearest()?.id):void{
    const u=this.units.get(id??-1),next=force??!this.driving;if(next===this.driving||!u?.spec.engine)return;if(!next&&(u.car.notch||Math.abs(findCar(this.state,u.id)!.rake.speed)>.05))this.running.set(u.id,{alone:0,stop:false});if(next)this.running.delete(u.id);this.engine=next?u.id:null;this.hold=this.held=0;this.braking=false;const {player}=this.host;
    if(next){const cab=u.spec.engine.cab;player.autoRun=false;const me=this.host.state().player.position,from=this.local(u.now,me);this.settle=Math.abs(from.x)<2&&from.z>cab.from-.3&&from.z<cab.to&&Math.abs(from.y-cab.floor)<.5?{t:0,from,yaw:player.yaw,pitch:player.pitch}:null;if(!this.settle){player.face(u.now.yaw+Math.PI,-.10);player.stand(this.world(u.now,0,cab.floor+.02,cab.to-STAND));}if(!(u.car.fuel!>0))this.host.notify('Nádrž je prázdná','The tank is empty');if(!this.powers.get(u.id))this.started=this.time;}else this.settle=null;this.host.sound('train.lever',this.deskAt(u));this.refresh(true);
  }
  /** The next points in front of the driver. */
  get ahead():PointsAhead|null{return this.next;}
  /** Sets the next points ahead for the left or the right branch, as somebody sees them who looks where the train goes. */
  steer(side:'left'|'right'):boolean{
    if(this.engine===null)return false;const p=pointsAhead(this.host.line,this.state,this.engine);if(!p){this.host.notify('Před vlakem není výhybka','No points ahead of the train');return true;}const open=p.aside===side;if(p.open===open)return true;
    if(!p.free){this.host.notify('Výhybka je zamknutá pod vlakem','The points are locked under a train');return true;}this.throw(p.siding,p.end);const u=this.units.get(this.engine);if(u)this.host.sound('train.lever',this.deskAt(u),.6);this.next=pointsAhead(this.host.line,this.state,this.engine);this.refresh(true);return true;
  }
  /** Horn and lamps, while driving. */
  horn():boolean{const u=this.units.get(this.engine??-1);if(!u)return false;this.stock.cab(u.id)?.press();this.honk=Math.max(this.honk,this.time+.55);return true;}
  lights():boolean{const u=this.units.get(this.engine??-1);if(!u)return false;u.car.lights=!u.car.lights;this.host.sound('train.switch',this.deskAt(u));return true;}
  /** A hand on the desk: works for the driver and for somebody who only stands in the cab. */
  control(what:CabControl,id=this.engine??-1):boolean{
    const u=this.units.get(id);if(!u?.spec.engine)return false;const cs=this.host.language()==='cs';if(what==='horn'){this.stock.cab(id)?.press();this.honk=Math.max(this.honk,this.time+.9);this.honked=id;return true;}
    if(what==='light')u.car.lights=!u.car.lights;else if(what==='fan')u.fan=!u.fan;else{const rake=findCar(this.state,id)!.rake;u.car.notch=0;if(Math.abs(rake.speed)>.05){this.emergency=id;if(id!==this.engine){this.running.set(id,{alone:0,stop:true});}this.host.notify(cs?'Nouzová brzda':'Emergency brake','Emergency brake');}this.host.sound('train.stop',this.deskAt(u),.5);return true;}
    this.host.sound('train.switch',this.deskAt(u));return true;
  }
  /** Uses what the driver looks at, if it is a part of the cab. */
  touch():boolean{const at=this.host.interactions.current;if(!at?.id.startsWith(CONTROL))return false;at.interact();return true;}
  /** Movement of the eye in the cab the player stands in: motor, rails, joints, braking. */
  sway():Sway|null{
    const u=this.units.get(this.aboard);if(!u?.spec.engine||!this.inCab(u))return null;const speed=findCar(this.state,u.id)?.rake.speed??0;return cabSway(CABS[u.car.kind as keyof typeof CABS],this.time,speed,this.works(u.id)&&u.car.fuel!>0?Math.max(.01,this.powers.get(u.id)??0):0,this.jolt,this.slowing*(u.car.flip?-1:1));
  }
  private world(p:CarPose,x:number,y:number,z:number):Vec3{const v=this.v.set(x,y,z).applyQuaternion(this.q.setFromEuler(this.e.set(p.pitch,p.yaw,0)));return{x:p.x+v.x,y:p.y+v.y,z:p.z+v.z};}
  /** A place in the frame of a vehicle, for tests and pictures. */
  place(id:number,x:number,y:number,z:number):(Vec3&{yaw:number})|null{const p=this.units.get(id)?.now;return p?{...this.world(p,x,y,z),yaw:p.yaw}:null;}
  private local(p:CarPose,w:Vec3):Vec3{const v=this.v.set(w.x-p.x,w.y-p.y,w.z-p.z).applyQuaternion(this.q.setFromEuler(this.e.set(p.pitch,p.yaw,0)).invert());return{x:v.x,y:v.y,z:v.z};}
  /** One physics step, before the player moves. */
  tick(dt:number,playing:boolean):void{
    this.time+=dt;const {line,physics,player}=this.host,state=this.state,me=this.host.state().player.position,keys=this.host.keys();
    if(this.driving&&this.aboard!==this.engine)this.toggle(false);const mine=this.units.get(this.engine??-1);
    if(mine&&playing){const want=Number(this.host.down(keys.forward))-Number(this.host.down(keys.backward));if(want!==this.held){this.held=want;this.hold=0;}if(want){if(this.hold<=0){const was=mine.car.notch!;mine.car.notch=Math.max(-TRAIN.STEPS,Math.min(TRAIN.FAST,was+want));/* a stop at zero, so that nobody reverses by accident */this.hold=mine.car.notch===0&&was!==0?.8:.38;if(mine.car.notch!==was)this.host.sound('train.lever',this.deskAt(mine),.6);}this.hold-=dt;}}
    if(mine&&playing&&this.host.down('KeyH')&&this.honk>0)this.honk=Math.max(this.honk,this.time+.08);this.braking=!!mine&&playing&&this.host.down(keys.jump)||!!mine&&this.emergency===mine.id;if(this.braking&&mine)mine.car.notch=0;
    const sets=state.rakes.length,events=stepRailway(line,state,dt,{car:this.engine,brake:this.braking,running:this.running});this.stalled=events.stalled;if(this.emergency>=0){const f=findCar(state,this.emergency);if(!f||Math.abs(f.rake.speed)<.02)this.emergency=-1;}this.cabs(dt);if(events.empty)this.host.notify('Došlo palivo','Out of fuel');
    const spot=(at:number,aside:number):Vec3=>{const i=Math.floor(((at%line.length)+line.length)%line.length/RAIL_STEP)%line.points.length,p=line.points[i]!,n=line.points[(i+1)%line.points.length]!,l=Math.hypot(n.x-p.x,n.z-p.z)||1,d=trackOffset(line,at,aside);return{x:p.x-(n.z-p.z)/l*d,y:p.y+.8,z:p.z+(n.x-p.x)/l*d};};
    for(const j of events.joined)this.host.sound('train.stop',spot(j.at,j.aside),Math.min(1,.5+j.speed*.25));for(const b of events.bumped)if(this.time-this.hit>.4||b.speed>1){this.host.sound('train.stop',spot(b.at,b.aside),1);this.host.sound('train.points',spot(b.at,b.aside),1);if(this.aboard>=0&&b.speed>5&&this.time-this.hit>1){this.hit=this.time;this.host.hurt(Math.min(35,b.speed*3));}}
    if(state.rakes.length<sets)this.host.notify('Vozy spojeny','Coupled');
    this.aboard=-1;for(const rake of state.rakes)rake.cars.forEach((car,i)=>{const u=this.units.get(car.id);if(!u)return;const moved=events.moved.get(car.id)??0,near=Math.abs(u.now.x-me.x)+Math.abs(u.now.z-me.z)<26;u.before=u.now;if(moved){u.now=carPose(line,rake,i);u.roll+=moved*(car.flip?-1:1)/TRAIN.WHEEL;physics.placeMover(`train-${car.id}`,u.now,this.quaternion(u.now));}if(!near)return;
      const l=this.local(u.before,me),h=u.spec.half,w=u.spec.width;if(this.aboard<0&&Math.abs(l.z)<h+COUPLER/2+.01&&Math.abs(l.x)<w+.12&&l.y>.75&&l.y<4.6){this.aboard=car.id;if(moved){const n=this.world(u.now,l.x,l.y,l.z),turn=u.now.yaw-u.before.yaw;physics.carry={x:n.x-me.x,y:n.y-me.y,z:n.z-me.z};player.turn(Math.atan2(Math.sin(turn),Math.cos(turn)));}}
      else if(moved&&Math.abs(l.x)<w+.32&&Math.abs(l.z)<h+.75&&l.y<=.75&&l.y>-1.6){/* knocked out of the way, never crushed */const side=l.x<0?-1:1,n=this.world(u.now,side*(w+.42),l.y,l.z),fast=Math.abs(rake.speed);physics.carry={x:n.x-me.x,y:.02,z:n.z-me.z};if(fast>1.5&&this.time-this.hit>1){this.hit=this.time;this.host.hurt(Math.min(70,fast*7));}}});
    // The dead man's handle: an engine keeps its power while somebody is on its train, and stops by itself soon after nobody is.
    for(const [id,r] of this.running){const f=findCar(state,id);if(!f||!f.rake.speed&&!f.car.notch||f.car.fuel===0&&!f.rake.speed){this.running.delete(id);continue;}const on=f.rake.cars.some(c=>c.id===this.aboard);r.alone=on?0:r.alone+dt;r.stop=r.stop&&!on||r.alone>TRAIN.ALONE;}
    for(const u of this.units.values()){if(!u.spec.engine)continue;const goal=this.works(u.id)&&u.car.fuel!>0?Math.min(1.25,Math.abs(u.car.notch??0)/TRAIN.STEPS):0,was=this.powers.get(u.id)??0,now=THREE.MathUtils.damp(was,goal,2.2,dt);if(now>.002)this.powers.set(u.id,now);else this.powers.delete(u.id);}
    if(this.settle&&mine){const s=this.settle,cab=mine.spec.engine!.cab;s.t=Math.min(1,s.t+dt/.42);const k=s.t*s.t*(3-2*s.t),goal=mine.now.yaw+Math.PI,way=Math.atan2(Math.sin(goal-s.yaw),Math.cos(goal-s.yaw));player.stand(this.world(mine.now,s.from.x*(1-k),s.from.y+(cab.floor+.02-s.from.y)*k,s.from.z+(cab.to-STAND-s.from.z)*k));player.face(s.yaw+way*k,s.pitch+(-.10-s.pitch)*k);this.aboard=mine.id;if(s.t>=1)this.settle=null;}
    this.next=mine?pointsAhead(line,state,mine.id):null;this.joints(events.moved);
    const heard=mine?findCar(state,mine.id)?.rake:state.rakes.find(r=>Math.abs(r.speed)>.05),speed=Math.abs(heard?.speed??0),slowing=speed<this.lastSpeed-.9*dt&&speed>1.2;this.squeal=THREE.MathUtils.damp(this.squeal,slowing?1:0,4,dt);if(this.lastSpeed>.01&&!speed&&mine)this.host.sound('train.stop',this.world(mine.now,0,.5,-mine.spec.half),.7);this.lastSpeed=speed;
    this.warned-=dt;if(mine&&this.warned<=0&&speed>1&&obstacle(line,state,mine.id,this.sight(speed))<Infinity){this.warned=1.1;this.host.sound('train.bell',this.deskAt(mine),.35);}
    // The train keeps its speed over points, so a chime tells the driver in time, once for each.
    const points=this.next,soon=points&&points.metres<Math.max(45,speed*4.5)&&points.metres>1?`${points.siding}:${points.end}`:'';if(!points||points.metres>Math.max(60,speed*6))this.chimed='';if(mine&&speed>2&&soon&&soon!==this.chimed){this.chimed=soon;this.host.sound('train.warn',this.deskAt(mine),.6);}
    // Crossings: bell and barriers.
    let ring:number|null=null;for(const a of this.arms){const shut=crossingShut(line,state,a.at);a.shut=THREE.MathUtils.clamp(a.shut+(shut?1:-1)*dt/2.6,0,1);if(shut&&a.shut<1)ring=a.at;}
    this.bell-=dt;if(ring!==null&&this.bell<=0){this.bell=.62;const i=this.arms.findIndex(a=>a.at===ring);this.host.sound('train.bell',this.arms[i]!.arm.getWorldPosition(new THREE.Vector3()));}
  }
  private readonly braked=new Set<number>();private readonly ran=new Set<number>();
  /** How closed the cab round the player is, 0 to 1. */
  cabin():number{const u=this.units.get(this.aboard);if(!u||!this.inCab(u)||u.car.kind==='open')return 0;return 1-.32*(u.open[0]+u.open[1]);}
  /** Air, doors and the feeling of the ride. */
  private cabs(dt:number):void{
    for(const u of this.units.values()){if(!u.spec.engine)continue;const run=this.works(u.id)&&u.car.fuel!>0,brake=u.id===this.engine?this.braking:!!this.running.get(u.id)?.stop;{const near=Math.hypot(u.now.x-this.host.camera.position.x,u.now.z-this.host.camera.position.z)<90;/* air leaves when the brake is laid on and once more when it lets go; an engine that stops says so */if(near&&brake!==this.braked.has(u.id))this.host.sound('train.air',this.world(u.now,0,.8,0),brake?.7:1);if(brake)this.braked.add(u.id);else this.braked.delete(u.id);if(near&&!run&&this.ran.has(u.id))this.host.sound('train.engine.stop',this.world(u.now,0,1.8,-1));if(run)this.ran.add(u.id);else this.ran.delete(u.id);}u.air=brakePipe(u.air,brake,run,dt);for(const k of [0,1] as const)u.open[k]=THREE.MathUtils.clamp(u.open[k]+(this.shut(u,k)?-1:1)*dt/DOOR_TIME,0,1);}
    const v=findCar(this.state,this.aboard)?.rake.speed??0;this.slowing=THREE.MathUtils.damp(this.slowing,this.aboard>=0?THREE.MathUtils.clamp((this.wasSpeed-v)/dt,-2,2):0,3,dt);this.wasSpeed=v;this.jolt=THREE.MathUtils.damp(this.jolt,0,13,dt);
  }
  /** Strokes of the axles over the joints of the rails: one every rail length, as far apart in time as the train really is fast. */
  private joints(moved:ReadonlyMap<number,number>):void{
    const {line}=this.host,eye=this.host.camera.position,near:{u:Unit;at:number;d:number;v:number}[]=[];for(const rake of this.state.rakes){if(Math.abs(rake.speed)<.3)continue;rake.cars.forEach((car,i)=>{const u=this.units.get(car.id);if(!u||!moved.get(car.id))return;const d=Math.hypot(u.now.x-eye.x,u.now.y-eye.y,u.now.z-eye.z);if(d<60)near.push({u,at:rake.at-this.behind(rake,i),d,v:Math.abs(rake.speed)});});}
    near.sort((a,b)=>a.d-b.d);const heard=near.slice(0,2);for(const {u,at,d,v} of heard){
      const step=moved.get(u.id)!,RAIL=v>12?25:12.5,n=line.points.length;for(const axle of [-u.spec.bogie-.9,-u.spec.bogie+.9,u.spec.bogie-.9,u.spec.bogie+.9]){
        const now=at+axle,was=now-step,frog=line.sidings.some(s=>[s.from,s.to].some(e=>{const a=along(line,e+3,now),b=along(line,e+3,was);return Math.abs(a)<2&&a>0!==b>0;})),joint=Math.floor(now/RAIL)!==Math.floor(was/RAIL);
        if(!frog&&!joint)continue;const bed=line.bed[((Math.floor(now/RAIL_STEP)%n)+n)%n],inside=u.id===this.aboard&&u.spec.engine?.cab?.72:1;if(u.id===this.aboard)this.jolt=Math.max(this.jolt,Math.min(1,.25+v*.05));const loud=Math.min(1,.34+v*.045)*inside*(d>12?.8:1);
        this.host.sound(frog?'train.frog':bed==='bridge'?'train.joint.bridge':'train.joint',this.world(u.now,0,.2,axle*(u.car.flip?-1:1)),loud);}}
  }
  private behind(rake:RailState['rakes'][number],i:number):number{let d=0;for(let k=1;k<=i;k++)d+=STOCK[rake.cars[k-1]!.kind].half+STOCK[rake.cars[k]!.kind].half+COUPLER;return d;}
  /** How far ahead the desk looks for an obstacle: a full stop and a little more. */
  private sight(speed:number):number{return 14+speed*speed*.75;}
  /** A ladder at the doors lets the player climb aboard from the ballast. */
  ladder(p:Vec3,towards:{x:number;z:number}):number|null{
    for(const u of this.units.values()){if(Math.abs(u.now.x-p.x)+Math.abs(u.now.z-p.z)>14)continue;const l=this.local(u.now,p);if(l.y<-1.2)continue;for(const d of u.spec.doors){if(l.y>d.y-.02||u.spec.engine&&d.x===u.spec.width&&this.shut(u,d.side>0?0:1)&&u.spec.doors.indexOf(d)<2)continue;const out=l.x*d.side-d.x;if(out<-.1||out>.62||l.z<d.from-.15||l.z>d.to+.15)continue;const c=Math.cos(u.now.yaw),s=Math.sin(u.now.yaw);if((towards.x*c-towards.z*s)*d.side<-.2)return u.now.y+d.y+.1;}}return null;
  }
  /** Sound of a step on the vehicle underfoot. */
  footing():'wood'|'metal'|null{const u=this.units.get(this.aboard);return u?u.spec.engine&&u.car.kind!=='open'&&u.car.kind!=='covered'||u.car.kind==='fuelTank'?'metal':'wood':null;}
  private readonly sparks=new BrakeSparks();/** Pictures that wait for their shaders although nothing is seen of them yet. */get effects():THREE.Object3D[]{return[this.sparks.mesh];}
  /** A firm brake at speed strikes sparks from the wheels of the engine and the cars behind it. */
  private sparked=0;private sparkle(dt:number):void{
    const wheels:Vec3[]=[],motion={x:0,y:0,z:0},eye=this.host.camera.position;let hard=0;
    for(const rake of this.state.rakes){if(Math.abs(rake.speed)<=SPARKS.FROM)continue;const pulled=rake.cars.some(c=>c.id===this.emergency),held=rake.cars.some(c=>c.id===this.engine)&&this.braking,force=pulled?1:held?.55:0;if(force<=hard)continue;
      wheels.length=0;for(const car of rake.cars){const u=this.units.get(car.id);if(!u||Math.hypot(u.now.x-eye.x,u.now.y-eye.y,u.now.z-eye.z)>SPARKS.SEEN)continue;const s=Math.sin(u.now.yaw),c=Math.cos(u.now.yaw),v=Math.hypot(u.now.x-u.before.x,u.now.z-u.before.z)||1;motion.x=(u.now.x-u.before.x)/v*Math.abs(rake.speed);motion.z=(u.now.z-u.before.z)/v*Math.abs(rake.speed);
        for(const b of [-u.spec.bogie-.9,-u.spec.bogie+.9,u.spec.bogie-.9,u.spec.bogie+.9])for(const x of [-.72,.72])wheels.push({x:u.now.x+c*x+s*b,y:u.now.y+.02,z:u.now.z-s*x+c*b});}
      if(wheels.length)hard=force;}
    /* nothing is struck while the train itself waits, as in a flight of the tester */const ran=this.time-this.sparked;this.sparked=this.time;this.sparks.update(dt,hard?wheels:[],motion,dt>0?hard*Math.min(1,ran/dt):0);
  }
  /** Pictures between two physics steps, so the train and the eyes of its passenger move together. */
  draw(alpha:number):void{
    const state=this.state,line=this.host.line,now=performance.now()/1000,dt=Math.min(.1,Math.max(0,now-this.cabTime));this.cabTime=now;const mine=this.units.get(this.engine??-1),weather=this.host.weather();cabin.rain.value=weather.rain;cabin.day.value=weather.day;/* ice grows and melts slowly */cabin.frost.value+=(weather.frost-cabin.frost.value)*(1-Math.exp(-dt/(weather.frost>cabin.frost.value?14:22)));cabin.time.value=this.time;
    this.light();
    const at=new THREE.Vector3(),turn=new THREE.Euler(0,0,0,'YXZ');let beam:Unit|null=null,way:1|-1=1;
    for(const rake of state.rakes){
      // White lamps where the set is going, red ones at its tail; both only while an engine of it runs.
      const lead=rake.cars.find(c=>c.id===this.engine)??rake.cars.find(c=>this.running.has(c.id))??null,live=!!lead&&lead.fuel!>0&&!!lead.lights,dir=rake.speed?Math.sign(rake.speed):(lead?.notch??0)<0===!!lead?.flip?1:-1;
      rake.cars.forEach((car,i)=>{const u=this.units.get(car.id);if(!u)return;const {now:n,before:b}=u,k=alpha,spin=Math.atan2(Math.sin(n.yaw-b.yaw),Math.cos(n.yaw-b.yaw));at.set(b.x+(n.x-b.x)*k,b.y+(n.y-b.y)*k,b.z+(n.z-b.z)*k);turn.set(b.pitch+(n.pitch-b.pitch)*k,b.yaw+spin*k,0,'YXZ');
        // Ends as the vehicle looks: a turned one has its front towards the rear of the set.
        const first=i===0,last=i===rake.cars.length-1,end=(forward:boolean):number=>{if(!live)return 0;const outer=forward?first:last,ahead=forward===(dir>0);return ahead?(outer||car===lead?1:0):outer?-1:0;},lit:[number,number]=car.flip?[end(false),end(true)]:[end(true),end(false)];
        this.stock.place(car,at,turn,lit);const anchor=this.anchors.get(car.id);if(anchor){anchor.position.copy(at);anchor.rotation.copy(turn);anchor.updateMatrixWorld();}if(car===lead&&live&&(!beam||car.id===this.engine)){beam=u;way=(dir>0)!==car.flip?1:-1;}});}
    this.sparkle(dt);
    this.stock.draw(this.host.camera.position,id=>{const u=this.units.get(id);return u?{bogies:u.now.bogies,roll:u.roll}:null;});
    const lit=beam as Unit|null;if(lit){const a=this.anchors.get(lit.id)!;headlight.at.value.set(0,1.6,way*(lit.spec.half+.1)).applyMatrix4(a.matrixWorld);headlight.way.value.set(0,-.05,way).applyQuaternion(a.quaternion);headlight.on.value=1;}else headlight.on.value=0;
    cabin.lamp.value=mine||this.staged?1:0;for(const u of this.units.values()){const cab=this.stock.cab(u.id);if(!cab||Math.hypot(u.now.x-this.host.camera.position.x,u.now.z-this.host.camera.position.z)>14)continue;const rake=findCar(state,u.id)!.rake,speed=Math.abs(rake.speed),far=u===mine?obstacle(line,state,u.id,this.sight(speed)):Infinity;
      cab.update(dt,{speed:speed*3.6,notch:u.car.notch!,fuel:u.car.fuel!/u.spec.engine!.tank,brake:u===mine?this.braking:!this.works(u.id)||!!this.running.get(u.id)?.stop,engine:this.works(u.id)&&u.car.fuel!>0,lights:!!u.car.lights&&this.works(u.id),obstacle:Number.isFinite(far)?far:null,mass:rakeMass(rake),cars:rake.cars.length,stalled:u===mine&&this.stalled,language:this.host.language(),pressure:u.air,effort:Math.min(1,this.powers.get(u.id)??0),start:u===mine&&this.time-this.started<START_TIME?Math.max(.001,(this.time-this.started)/START_TIME):0,fan:u.fan,doors:u.open,wipe:weather.rain>.05&&this.works(u.id)&&u.car.fuel!>0,stop:this.emergency===u.id},weather.day);}
    const a=aspects(line,this.host.rail.signals.map(s=>s.at),state);this.signalDots.forEach((d,i)=>{for(const k of ['red','amber','green'] as const)d[k].material=a[i]===k?d[k].userData.lit:d[k].userData.dark;});
    // A lamp is a few points across from here; a lit one is seen much further than the black glass of the others.
    const eye=this.host.camera.position,near=(o:THREE.Object3D,metres:number)=>{const e=o.matrix.elements;return Math.hypot(e[12]!-eye.x,e[14]!-eye.z)<metres;};this.signalDots.forEach((d,i)=>{for(const k of ['red','amber','green'] as const)d[k].visible=near(d[k],this.stock.farSight?1e4:a[i]===k?320:80);});for(const arm of this.arms)arm.arm.parent!.visible=near(arm.arm.parent!,this.stock.farSight?1e4:260);for(const h of this.handles)h.mesh.parent!.visible=near(h.mesh.parent!,110);
    for(const arm of this.arms){arm.arm.rotation.x=-(1-arm.shut*arm.shut*(3-2*arm.shut))*1.5;const flash=arm.shut>0?Math.floor(this.time*2.2)%2:-1;arm.lamps.forEach((m,i)=>{m.material=(i>>1)===flash?m.userData.lit:m.userData.dark;});}
    for(const h of this.handles){const goal=state.points[h.siding]?.[h.end]?-.62:.62;h.mesh.rotation.x+=(goal-h.mesh.rotation.x)*.18;}
    this.refresh(false);
  }
  /** Only the keys: everything else is on the desk. */
  private refresh(force:boolean):void{
    const {panel}=this.host,cs=this.host.language()==='cs',keys=this.host.keys(),name=(c:string)=>c==='Space'?(cs?'MEZERNÍK':'SPACE'):c.replace(/^Key/,'');panel.hidden=!this.driving;/* the instruments of the cab lie where the belt is drawn */panel.parentElement?.classList.toggle('driving-train',this.driving);panel.parentElement?.classList.toggle('in-cab',this.driving);if(!this.driving)return;
    const p=this.next,side=(hand:'left'|'right')=>{if(!p)return'';const aside=p.aside===hand,on=p.open===aside,what=aside?(cs?'vedlejší kolej':'passing track'):(cs?'hlavní trať':'main line'),key=name(hand==='left'?keys.left:keys.right);return`<b class="${on?'on':''}">${hand==='left'?`◀ ${key} · ${what}`:`${what} · ${key} ▶`}</b>`;},metres=p?Math.round(p.metres/10)*10:0;
    const text=`${p?`<span class="points">${side('left')}<i>${p.free?`${cs?'výhybka':'points'} ${metres} m`:cs?'výhybka zamknutá':'points locked'}</i>${side('right')}</span>`:''}${name(keys.forward)}/${name(keys.backward)} ${cs?'výkon':'power'} · ${name(keys.jump)} ${cs?'brzda':'brake'} · H ${cs?'houkačka':'horn'} · L ${cs?'světla':'lights'} · ${this.host.interactKey()} ${cs?'použít, na co se díváš, jinak pustit řízení (vlak jede dál)':'use what you look at, or let go (the train runs on)'}`;if(!force&&text===this.panelText)return;this.panelText=text;panel.innerHTML=text;
  }
  emitters():LoopEmitter[]{
    const out:LoopEmitter[]=[],me=this.host.camera.position;
    for(const mine of this.units.values()){if(!mine.spec.engine||!this.works(mine.id)&&!(mine.id===this.honked&&this.time<this.honk))continue;const driven=mine.id===this.engine,tag=driven?'':`:${mine.id}`,power=Math.min(1,this.powers.get(mine.id)??0),speed=Math.abs(findCar(this.state,mine.id)?.rake.speed??0),heavy=mine.car.kind==='heavy',position=this.world(mine.now,0,1.8,heavy?-1.4:-1),share=Math.min(1.4,speed/mine.spec.engine.top),voice=ENGINE_VOICE[mine.car.kind as keyof typeof ENGINE_VOICE],turns=heavy?.94+power*.15+share*.08:(.93+power*.18+share*.10)*voice.turn,max=heavy?150:110,ref=heavy?7:5,ready=!driven||this.time-this.started>1.8;
      // Idle and full load are two recordings; the lever fades one into the other.
      if(driven&&mine.car.fuel!>0&&this.time-this.started<3.6)out.push({id:'train:start',kind:'engineStart',position,gain:heavy?.7:.5,max,ref,rate:heavy?.78:voice.turn});
      if(mine.car.fuel!>0&&ready&&this.works(mine.id)){out.push({id:`train:idle${tag}`,kind:heavy?'heavyIdle':'diesel',position,gain:voice.idle*(1-.7*power),max,ref,rate:turns});if(power>.03)out.push({id:`train:work${tag}`,kind:heavy?'heavyWork':'dieselWork',position,gain:voice.work*power,max,ref,rate:turns});
        // Gears sing with the wheels, the charger with the load, and the pump fills the brake pipe.
        if(voice.gear&&speed>.4)out.push({id:`train:gear${tag}`,kind:'gear',position,gain:voice.gear*Math.min(1,.25+share),max:60,ref:3.5,rate:.45+1.25*share});if(voice.turbo&&power>.12)out.push({id:`train:turbo${tag}`,kind:'turbo',position,gain:voice.turbo*power,max:90,ref:6,rate:.62+.5*power});if(mine.air<.97)out.push({id:`train:pump${tag}`,kind:'compressor',position,gain:.24,max:38,ref:2.8,rate:heavy?.85:1.1});}
      if((driven||mine.id===this.honked)&&this.time<this.honk)out.push({id:'train:horn',kind:heavy?'hornLow':'hornHigh',rate:voice.horn,position:this.world(mine.now,0,heavy?4:3.4,1.5),gain:heavy?.95:.75,max:heavy?420:300,ref:heavy?16:12});}
    let best:{u:Unit;v:number}|null=null,near=Infinity;for(const rake of this.state.rakes){const v=Math.abs(rake.speed);if(v<.25)continue;for(const c of rake.cars){const u=this.units.get(c.id)!,d=Math.hypot(u.now.x-me.x,u.now.z-me.z);if(d<near){near=d;best={u,v};}}}
    if(best){const {u,v}=best,position=this.world(u.now,0,.4,0);const {line}=this.host,f=findCar(this.state,u.id)!,at=f.rake.at-this.behind(f.rake,f.i),bed=line.bed[((Math.floor(at/RAIL_STEP)%line.points.length)+line.points.length)%line.points.length],kind=bed==='tunnel'?'rollingTunnel':bed==='bridge'?'rollingBridge':'rolling';/* faster means louder and brighter, never a quicker rattle */out.push({id:`train:roll:${kind}`,kind,position,gain:Math.min(.75,.10+v*.042),max:90,ref:5,rate:.72+Math.min(20,v)*.026});if(this.squeal>.08)out.push({id:'train:brake',kind:'squeal',position,gain:.16*this.squeal,max:70,ref:4});}return out;
  }
  /** Middle of the light the head lamps throw on the track above the ground, or null. */
  lamp(out:THREE.Vector3):boolean{if(!headlight.on.value)return false;out.copy(headlight.at.value).addScaledVector(headlight.way.value,8.5);out.y+=1.7;return true;}
  /** Where every vehicle is, for the map and for tests. */
  report():{id:number;kind:Car['kind'];x:number;y:number;z:number;yaw:number;engine:boolean;rake:number}[]{return this.state.rakes.flatMap((r,k)=>r.cars.map(c=>{const p=this.units.get(c.id)!.now;return{id:c.id,kind:c.kind,x:p.x,y:p.y,z:p.z,yaw:p.yaw,engine:isEngine(c.kind),rake:k};}));}
  cabPivots(id:number):Record<string,[number,number,number]>|null{const u=this.units.get(id);return u?.spec.engine?cabPivots(u.car.kind as keyof typeof CABS):null;}
  /** State of the cabs, for tests. */
  cabReport():{id:number;air:number;open:[number,number];fan:boolean;lights:boolean;doors:number;emergency:boolean;parts:Record<string,number[]>|null}[]{return[...this.units.values()].filter(u=>u.spec.engine).map(u=>({id:u.id,air:u.air,open:[...u.open],fan:u.fan,lights:!!u.car.lights,doors:u.car.doors??0,emergency:this.emergency===u.id,parts:this.stock.cab(u.id)?.pose()??null}));}
  /** Trains and points for the map, and whether the player is in the tunnels. */
  mapFrame():RailFrame&{below:boolean}{
    const {line}=this.host,me=this.host.state().player.position,under=(p:{x:number;y:number;z:number})=>line.points.some((q,i)=>line.bed[i]==='tunnel'&&Math.hypot(q.x-p.x,q.z-p.z)<14&&Math.abs(q.y-p.y)<9);
    return{points:this.state.points,below:under(me),trains:this.state.rakes.flatMap(r=>{const lead=r.cars.find(c=>isEngine(c.kind))??r.cars[0],p=lead&&this.units.get(lead.id)?.now;return lead&&p?[{x:p.x,z:p.z,yaw:p.yaw,under:under(p),engine:isEngine(lead.kind),beam:isEngine(lead.kind)&&lead.lights&&(lead.fuel??0)>0?(lead.notch??0)<0?-1:1:0,cars:r.cars.length,name:{cs:VEHICLE_NAME[lead.kind][0],en:VEHICLE_NAME[lead.kind][1]},mine:r.cars.some(c=>c.id===this.engine||c.id===this.aboard)}]:[];})};}
  dispose():void{this.sparks.dispose();this.root.removeFromParent();this.stock.dispose();for(const t of [...this.own,this.ghost])t.dispose();for(const u of this.units.values())u.spots.forEach(id=>this.host.interactions.remove(id));for(const h of this.handles)this.host.interactions.remove(this.pointsId(h.siding,h.end));this.host.panel.parentElement?.classList.remove('driving-train','in-cab');this.host.panel.remove();headlight.on.value=0;cabin.lamp.value=0;cabin.frost.value=0;}
}
