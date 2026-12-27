import * as THREE from 'three';
import type {LoopEmitter} from '../audio/AudioMixer';
import {PLAYER} from '../config/balance';
import type {GameState,ItemId,Language,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {PlayerController} from '../player/PlayerController';
import {CraftView,CraftWake} from '../rendering/craft/craftView';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {ensureProgression} from '../survival/progression';
import {dryHulls} from '../world/atmosphere';
import {ahead,bumpWear,cargoShare,CRAFT,CRAFT_NAME,craftSpeed,HULL_FULL,IDLE,newCraftMemory,renewCraft,REST,spawnCraft,stepCraft,still,validCraft,type Craft,type CraftInput,type CraftKind,type CraftMemory,type CraftMotion,type CraftSpot,type CraftWater} from '../world/craft';
import {LAB,labWorld,type Lab} from '../world/labPlan';

export interface CraftHost{scene:THREE.Scene;camera:THREE.Camera;physics:PhysicsWorld;player:PlayerController;interactions:InteractionSystem;panel:HTMLElement;spots:readonly CraftSpot[];labs:readonly Lab[];/** Pools of the rigs: moored under the open sky, with a landing beside them. */docks:readonly {id:string;x:number;y:number;z:number;yaw:number;exit:Vec3}[];/** Sunken boats and other large things on the bed. */wrecks:readonly {x:number;z:number}[];
  state():GameState;language():Language;interactKey():string;down(code:string):boolean;keys():{forward:string;backward:string;left:string;right:string;jump:string;crouch:string};/** False while the player flies or sleeps. */able():boolean;
  heightAt(x:number,z:number):number;seaAt(x:number,z:number,y?:number):number;isItem(id:string):boolean;active():ItemId|null;count(item:ItemId):number;take(item:ItemId,n:number):void;give(item:ItemId,n:number):void;
  notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;splash(at:Vec3,strength:number):void;ring(at:Vec3,size:number):void;hurt(amount:number):void;cargo(craft:Craft):void;moved(p:Vec3):void;save():void;/** Under water 0 to 1, and daylight. */view():{under:number;day:number}}
interface Unit{craft:Craft;motion:CraftMotion;before:Pose;now:Pose;ids:string[];anchor:THREE.Group;own:THREE.BufferGeometry[]}
interface Pose{x:number;y:number;z:number;yaw:number;pitch:number;roll:number}
/** Seen, felt and worked out within these distances of the player. */
const CRADLE=.36,/* a moored submarine is held a little higher, so its cabin is above the pool */LIVE=130,SONAR=100;
/** Where goods lie, in the frame of the craft: middle and size. */
const HOLD:Readonly<Record<CraftKind,readonly [at:readonly [number,number,number],size:readonly [number,number,number]]>>={kayak:[[0,.12,1.10],[.8,.62,.62]],motorBoat:[[0,.22,-1.92],[1.7,.95,1.16]],speedBoat:[[0,.28,2.78],[2.2,1.05,1.0]],submarine:[[0,.1,1.16],[1.5,1.6,.72]]};
/** The rest of the hull, for getting in: from bow to stern. */
const HELM:Readonly<Record<CraftKind,readonly [from:number,to:number]>>={kayak:[-2.2,.78],motorBoat:[-1.32,2.6],speedBoat:[-3.1,2.26],submarine:[-1.42,.78]};
const REPAIR:Readonly<Record<CraftKind,readonly [ItemId,number]>>={kayak:['wood',20],motorBoat:['metal',12],speedBoat:['metal',20],submarine:['metal',25]};
const pick=(c:Craft,m:CraftMotion):Pose=>({x:c.x,y:c.y,z:c.z,yaw:c.yaw,pitch:m.pitch,roll:m.roll});

/** Boats and submarines of the island: who sits in them, where they float, what they carry. */
export class CraftService{
  readonly view=new CraftView();private readonly wake=new CraftWake();private readonly units=new Map<string,Unit>();private pilot:Unit|null=null;private readonly ghost=new THREE.MeshBasicMaterial({visible:false});
  private time=0;private renewed=0;private input:CraftInput=REST;private steer=0;private stroke=0;private phase=0;private side=1;private warned=0;private hit=-9;private bubbles=0;private echo:boolean[]=[];private echoAt=0;private panelText='';private readTime=0;/** When the motor was started, and last given power; -9 while it stands. */private started=-9;private pushed=0;
  /** Way into or out of the pool of a laboratory. */
  private docking:{unit:Unit;pool:Pool;out:boolean;stage:0|1}|null=null;private readonly pools:Pool[];
  private readonly e=new THREE.Euler(0,0,0,'YXZ');private readonly q=new THREE.Quaternion();private readonly v=new THREE.Vector3();
  private readonly water:CraftWater;
  constructor(private readonly host:CraftHost){
    const p=ensureProgression(host.state());p.craft=validCraft(p.craft,host.isItem)?p.craft:newCraftMemory();host.scene.add(this.view.root,this.wake.mesh);
    this.pools=[...host.labs.flatMap(lab=>lab.rooms.filter(r=>r.kind==='pool').map((r):Pool=>{const gx=r.gx*LAB.PITCH,gz=r.gz*LAB.PITCH;return{id:`${lab.id}-${r.id}`,yaw:lab.yaw,rig:false,exits:([[2.15,0],[-2.15,0],[0,2.4],[0,-2.4],[2.15,1.4],[-2.15,-1.4]] as const).map(([x,z])=>labWorld(lab,gx+x,.06,gz+z)),...labWorld(lab,gx,-LAB.WATER,gz)};})),...host.docks.map((d):Pool=>({...d,rig:true,exits:[d.exit]}))];
    this.water={level:(x,z,y)=>host.seaAt(x,z,y),bed:(x,z)=>host.heightAt(x,z),blocked:(c,x,y,z,yaw)=>{const s=CRAFT[c.kind];return host.physics.hullBlocked(`craft-${c.id}`,{x,y:y+(s.high-s.draft)/2+.04,z},this.q.setFromAxisAngle(UP,yaw),[s.width*.86,(s.high+s.draft)/2-.09,s.half*.94]);}};
    this.renew();this.refit();const helm=this.memory.helm,u=helm?this.units.get(helm):undefined;/* somebody who saved at the helm wakes up there, with the motor idle */if(u)this.board(u,true);else{delete this.memory.helm;}
  }
  /** Boats of a benchmark scene: they stand in for those of the world and never enter it. */
  private staged:CraftMemory|null=null;
  get memory():CraftMemory{return this.staged??ensureProgression(this.host.state()).craft!;}
  stage(list:Craft[]|null):void{if(!list&&!this.staged)return;this.pilot=null;this.staged=list?{...newCraftMemory(),list}:null;this.refit();this.draw(1,0);}
  /** The staged boat on its way, with its motor running. */
  show(at:Pose,speed:number,dt:number):void{
    const u=this.staged&&[...this.units.values()].find(q=>q.craft===this.staged!.list[0]);if(!u)return;const f=ahead(at.yaw);Object.assign(u.craft,{x:at.x,y:at.y,z:at.z,yaw:at.yaw});Object.assign(u.motion,{vx:f.x*speed,vz:f.z*speed,pitch:at.pitch,roll:at.roll,power:.8});u.now=u.before={...at};this.time+=dt;this.pilot=u;this.draw(1,dt);this.pilot=null;this.host.panel.hidden=true;this.host.panel.parentElement?.classList.remove('driving-train');
  }
  get driving():boolean{return !!this.pilot;}
  get craft():Craft|null{return this.pilot?.craft??null;}
  get speed():number{return this.pilot?craftSpeed(this.pilot.craft,this.pilot.motion):0;}
  /** A submarine with its pilot below the surface: the sea is outside. */
  get dived():boolean{const c=this.pilot?.craft;return !!c&&c.kind==='submarine'&&c.y<this.host.seaAt(c.x,c.z,c.y)-.55;}
  async dress(library:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{try{await this.view.load(library,wetness);this.view.sync(this.memory.list);this.draw(1,0);}catch(error){console.warn('Boats unavailable.',error);}}
  private get now():number{return this.host.state().elapsed;}
  private renew():void{const m=this.memory,p=this.host.state().player.position;renewCraft(m,this.host.spots,this.now,p,-.12);for(const c of m.list){if(c.id===m.helm||c.last===undefined)continue;const idle=this.now-c.last;if(idle>IDLE.AFTER&&c.hull>IDLE.LEAST){c.hull=Math.max(IDLE.LEAST,c.hull-IDLE.PER_HOUR/3600*Math.max(0,this.time-this.renewed));}}this.renewed=this.time;}
  private turn(p:Pose,out:THREE.Quaternion):THREE.Quaternion{return out.setFromEuler(this.e.set(p.pitch,p.yaw,p.roll,'YXZ'));}
  /** Gives every craft of the state its body and its places to use. */
  refit():void{
    const live=new Set<string>();for(const c of this.memory.list){live.add(c.id);if(this.units.has(c.id))continue;const motion=still(),unit:Unit={craft:c,motion,before:pick(c,motion),now:pick(c,motion),ids:[],anchor:new THREE.Group(),own:[]};this.units.set(c.id,unit);this.host.scene.add(unit.anchor);this.host.physics.addMover(`craft-${c.id}`,CRAFT[c.kind].solids);this.settle(unit);this.register(unit);}
    for(const [id,u] of this.units)if(!live.has(id)){this.drop(u);this.units.delete(id);}this.view.sync(this.memory.list);
  }
  private drop(u:Unit):void{u.ids.forEach(id=>this.host.interactions.remove(id));u.anchor.removeFromParent();u.own.forEach(g=>g.dispose());this.host.physics.removeMover(`craft-${u.craft.id}`);if(this.pilot===u)this.pilot=null;}
  private settle(u:Unit):void{const p=u.now;this.host.physics.placeMover(`craft-${u.craft.id}`,p,this.turn(p,this.q));u.anchor.position.set(p.x,p.y,p.z);u.anchor.quaternion.copy(this.q);u.anchor.updateMatrixWorld(true);}
  private register(u:Unit):void{
    const c=u.craft,s=CRAFT[c.kind],spot=(id:string,at:readonly [number,number,number],size:readonly [number,number,number],info:()=>{title:string;action:string;detail?:string},use:()=>void)=>{const g=new THREE.BoxGeometry(...size),o=new THREE.Mesh(g,this.ghost);o.position.set(...at);u.anchor.add(o);u.own.push(g);u.ids.push(id);this.host.interactions.register({id,kind:'train',object:o,position:()=>o.getWorldPosition(new THREE.Vector3()),enabled:()=>!this.pilot&&this.host.able(),info:()=>({key:this.host.interactKey(),...info()}),interact:use});};
    const cs=()=>this.host.language()==='cs',name=()=>CRAFT_NAME[c.kind][cs()?0:1],[bow,stern]=HELM[c.kind],front=c.kind==='submarine'?[0,.05,(bow+stern)/2,1.8,1.95,stern-bow] as const:[0,.10,(bow+stern)/2,s.width*2+.1,s.high*.9+.1,stern-bow] as const;
    spot(`${c.id}-helm`,[front[0],front[1],front[2]],[front[3],front[4],front[5]],()=>{
      const item=this.host.active(),worn=`${cs()?'Trup':'Hull'} ${Math.round(c.hull)} %`,fuel=s.tank?` · ${cs()?'palivo':'fuel'} ${Math.round(c.fuel/s.tank*100)} %`:'';
      if(item==='fuel'&&s.tank)return{title:name(),action:c.fuel>s.tank-.5?(cs()?'NÁDRŽ JE PLNÁ':'THE TANK IS FULL'):cs()?'DOLÍT PALIVO':'ADD FUEL',detail:worn+fuel};
      if(item==='hammer'){const [need,n]=REPAIR[c.kind],full=c.hull>=HULL_FULL;return{title:name(),action:full?c.kind==='kayak'?(cs()?'SLOŽIT KAJAK':'FOLD THE KAYAK'):(cs()?'TRUP JE CELÝ':'THE HULL IS SOUND'):cs()?'OPRAVIT TRUP':'REPAIR THE HULL',detail:full?worn+fuel:`${worn} · ${cs()?'potřeba':'needs'} ${n}× ${need==='wood'?(cs()?'dřevo':'wood'):cs()?'kov':'metal'}`};}
      return{title:name(),action:c.hull<=0?(cs()?'NABÍRÁ VODU':'TAKING IN WATER'):cs()?'NASTOUPIT':'GET IN',detail:c.hull<=0?(cs()?'Trup oprav kladivem':'Repair the hull with a hammer'):worn+fuel+(c.kind==='kayak'&&!this.host.count('paddle')?(cs()?' · chybí pádlo, budeš hrabat rukama':' · no paddle, only your hands'):'')};},()=>this.use(u));
    spot(`${c.id}-hold`,HOLD[c.kind][0],HOLD[c.kind][1],()=>({title:name(),action:cs()?'NÁKLAD':'CARGO',detail:`${cs()?'Naloženo':'Loaded'} ${Math.round(cargoShare(c)*100)} %`}),()=>this.host.cargo(c));
  }
  private use(u:Unit):void{
    const c=u.craft,s=CRAFT[c.kind],item=this.host.active(),at={x:c.x,y:c.y+.4,z:c.z};
    if(item==='fuel'&&s.tank){if(c.fuel>s.tank-.5){this.host.notify('Nádrž je plná','The tank is full');return;}this.host.take('fuel',1);c.fuel=Math.min(s.tank,c.fuel+1);c.last=this.now;this.host.sound('foley.pour',at);this.host.notify(`Dolito · v nádrži ${Math.floor(c.fuel)} z ${s.tank}`,`Added · ${Math.floor(c.fuel)} of ${s.tank} in the tank`);return;}
    if(item==='hammer'){
      if(c.hull>=HULL_FULL){if(c.kind==='kayak')this.fold(u);else this.host.notify('Trup je v pořádku','The hull is sound');return;}const [need,n]=REPAIR[c.kind];if(this.host.count(need)<n){this.host.notify(`Na opravu je potřeba ${n}× ${need==='wood'?'dřevo':'kov'}`,`A repair needs ${n}× ${need}`);return;}
      this.host.take(need,n);c.hull=Math.min(HULL_FULL,c.hull+25);c.last=this.now;this.host.sound('foley.repair',at);return;}
    if(c.hull<=0){this.host.notify('Trup nabírá vodu · oprav ho kladivem','The hull takes in water · repair it with a hammer');return;}
    this.board(u);
  }
  private fold(u:Unit):void{const c=u.craft;if(Object.keys(c.cargo).length){this.host.notify('Nejdřív vylož náklad','Unload the cargo first');return;}this.memory.list=this.memory.list.filter(q=>q!==c);this.host.give('foldingKayak',1);this.host.sound('foley.bag',{x:c.x,y:c.y+.3,z:c.z});this.refit();}
  /** Unfolds a kayak on the water in front of the player. */
  launch():boolean{
    const p=this.host.state().player.position,f=ahead(this.host.player.yaw),s=CRAFT.kayak;for(const d of [2.6,3.6,4.6]){const x=p.x+f.x*d,z=p.z+f.z*d,level=this.host.seaAt(x,z,p.y),c:Craft={id:'craft-0',kind:'kayak',x,y:level,z,yaw:this.host.player.yaw+Math.PI/2,fuel:0,hull:HULL_FULL,cargo:{}};if(Math.abs(level-p.y)>2.6||level-this.host.heightAt(x,z)<s.draft+.12||this.water.blocked(c,x,level,z,c.yaw))continue;
      if(!spawnCraft(this.memory,'kayak',{x,y:level,z,yaw:c.yaw},this.now)){this.host.notify('Na ostrově je už moc lodí','There are too many boats on the island');return false;}this.refit();this.host.sound('foley.splash',{x,y:level,z},.6);this.host.splash({x,y:level,z},.3);return true;}
    this.host.notify('Kajak patří na vodu · postav se k ní blíž','A kayak belongs on the water · stand closer to it');return false;
  }
  private board(u:Unit,quiet=false):void{
    const {player}=this.host,c=u.craft;this.pilot=u;this.memory.helm=c.id;c.last=this.now;c.used=true;this.input=REST;this.steer=0;this.stroke=0;this.warned=0;this.docking=null;player.autoRun=false;player.face(c.yaw,c.kind==='motorBoat'||c.kind==='speedBoat'?-.15:-.06);this.seat(u,true);this.wake.clear();this.panelText='';this.started=-9;if(quiet)return;this.host.sound(c.kind==='kayak'?'foley.bag':'foley.crate',{x:c.x,y:c.y+.4,z:c.z},.5);this.host.save();
  }
  private seat(u:Unit,first:boolean):void{const s=CRAFT[u.craft.kind],p=u.now;this.v.set(...s.eye).applyQuaternion(this.turn(p,this.q));const feet={x:p.x+this.v.x,y:p.y+this.v.y-PLAYER.EYE_HEIGHT,z:p.z+this.v.z};this.host.player.glide(feet,first);this.host.moved(feet);}
  /** Gets out: onto a jetty or the shore when there is one within reach, into the laboratory from its pool, else into the water beside the hull. */
  leave(force=false):boolean{
    const u=this.pilot;if(!u)return false;if(this.docking&&!force)return false;const c=u.craft,s=CRAFT[c.kind],{physics}=this.host;let spot:Vec3|null=null;
    if(c.dock){const pool=this.pools.find(q=>q.id===c.dock);if(pool)for(const at of pool.exits){if(physics.hasRoom({x:at.x,y:at.y+.03,z:at.z})){spot=at;break;}}}
    else if(c.kind==='submarine'&&!force&&c.y<this.host.seaAt(c.x,c.z,c.y)-.6){this.host.notify('Nejdřív se vynoř nebo zakotvi v laboratoři','Surface first, or moor in a laboratory');return false;}
    if(!spot){const level=this.host.seaAt(c.x,c.z,c.y);let best=Infinity;
      for(let ring=0;ring<4;ring++)for(let i=0;i<20;i++){const a=i/20*Math.PI*2,f=ahead(c.yaw),long=s.half+.55+ring*.5,wide=s.width+.55+ring*.5,/* along the outline of the hull, corners included */reach=Math.min(long/Math.max(1e-6,Math.abs(Math.cos(a))),wide/Math.max(1e-6,Math.abs(Math.sin(a)))),along=Math.cos(a)*reach,across=Math.sin(a)*reach,x=c.x+f.x*along-f.z*across,z=c.z+f.z*along+f.x*across,ground=this.host.heightAt(x,z),deck=physics.floorBelow({x,y:c.y+1.9,z},3.2),dry=deck!==null&&deck>=ground-.05&&deck>level-.45&&deck<c.y+1.5,y=dry?deck!+.05:Math.max(ground+.05,level-1.2),at={x,y,z};
        if(!dry&&deck!==null&&deck>y+.05)continue;/* never below something, such as a jetty or the hull */if(!physics.hasRoom({x,y:y+.03,z}))continue;const score=(dry?0:level-ground<1.3?4:8)+ring*1.2+Math.abs(Math.cos(a))*.6;if(score<best){best=score;spot=at;}}}
    if(!spot){if(!force){this.host.notify('Tady není kam vystoupit','There is no room to get out here');return false;}spot={x:c.x,y:c.y+s.high+.1,z:c.z};}
    this.pilot=null;delete this.memory.helm;c.last=this.now;this.docking=null;this.input=REST;u.motion.power=0;this.host.player.glide(spot,true);this.host.moved(spot);this.host.player.letGo(0,0);physics.refresh();this.host.panel.hidden=true;this.host.panel.parentElement?.classList.remove('driving-train');if(!force){this.host.sound(c.kind==='submarine'?'foley.crate':'foley.bag',spot,.5);this.host.save();}return true;
  }
  lights():boolean{const c=this.pilot?.craft;if(!c||c.kind==='kayak')return false;c.lights=!c.lights;this.host.sound('train.lever',{x:c.x,y:c.y+.5,z:c.z},.4);return true;}
  /** The key of use at the helm: moor or cast off at a pool, otherwise get out. */
  act():void{
    const u=this.pilot;if(!u||this.docking)return;const c=u.craft;if(c.kind==='submarine'&&!c.dock){const pool=this.near(c);if(pool){this.docking={unit:u,pool,out:false,stage:0};pool.rig?this.host.notify('Automat vede ponorku do doku','The guide takes the submarine into the dock'):this.host.notify('Automat vede ponorku do bazénu','The guide takes the submarine into the pool');return;}}this.leave();
  }
  private near(c:Craft):Pool|null{return this.pools.find(p=>Math.hypot(p.x-c.x,p.z-c.z)<6.5&&c.y<p.y-1.2&&c.y>p.y-9)??null;}
  private guide(dt:number):void{
    const d=this.docking!,c=d.unit.craft,m=d.unit.motion,low=d.pool.y-3.1,to=d.out||d.stage===0?low:d.pool.y+CRADLE,yaw=d.pool.yaw,near=(a:number,b:number,v:number)=>a+Math.max(-v,Math.min(v,b-a));Object.assign(m,still());m.power=.35;
    const bend=Math.atan2(Math.sin(yaw-c.yaw),Math.cos(yaw-c.yaw)),half=Math.abs(bend)>Math.PI/2?bend-Math.sign(bend)*Math.PI:bend;c.yaw+=Math.max(-.5*dt,Math.min(.5*dt,half));const x=c.x,z=c.z;
    if(d.out){c.y=near(c.y,to,.9*dt);if(Math.abs(c.y-to)<.01){this.docking=null;delete c.dock;}return;}
    if(d.stage===0){c.y=near(c.y,to,.9*dt);const k=Math.hypot(d.pool.x-x,d.pool.z-z),step=Math.min(k,1.1*dt);if(k>1e-6){c.x+=(d.pool.x-x)/k*step;c.z+=(d.pool.z-z)/k*step;}if(k<.01&&Math.abs(c.y-to)<.01&&Math.abs(half)<.02)d.stage=1;return;}
    c.y=near(c.y,to,.7*dt);if(Math.abs(c.y-to)<.01){this.docking=null;c.dock=d.pool.id;this.host.splash({x:c.x,y:d.pool.y,z:c.z},.3);this.host.sound('foley.splash',{x:c.x,y:d.pool.y,z:c.z},.6);d.pool.rig?this.host.notify('Zakotveno v doku plošiny','Moored in the dock of the rig'):this.host.notify('Zakotveno v bazénu laboratoře','Moored in the pool of the laboratory');}
  }
  /** One step of 1/60 s. True while the player sits in a craft and does not walk. */
  tick(dt:number,playing:boolean):boolean{
    this.time+=dt;if(this.time-this.renewed>10){const n=this.memory.list.length;this.renew();if(this.memory.list.length!==n)this.refit();}
    const p=this.host.state().player.position,able=this.host.able();if(this.pilot&&(!able||this.host.state().player.stats.health<=0)){this.leave(true);}
    // Somebody was taken elsewhere, by a test or a new start of the day.
    if(this.pilot){const s=CRAFT[this.pilot.craft.kind];if(Math.hypot(p.x-this.pilot.now.x,p.z-this.pilot.now.z)>s.half+3){this.pilot=null;delete this.memory.helm;this.host.panel.hidden=true;this.host.panel.parentElement?.classList.remove('driving-train');}}
    this.drive(playing);let best:Unit|null=null;
    for(const u of this.units.values()){
      const c=u.craft;u.before=u.now;/* a boat adrift does not run over a swimmer, and somebody who holds on to it can load it */if(u!==this.pilot&&(u.motion.vx||u.motion.vz)&&this.beside(u,p))u.motion.vx=u.motion.vz=u.motion.spin=0;if(u!==this.pilot&&Math.hypot(c.x-p.x,c.z-p.z)>LIVE)continue;if(this.docking?.unit===u)this.guide(dt);
      else if(c.dock){const pool=this.pools.find(q=>q.id===c.dock);if(!pool)delete c.dock;else{c.x=pool.x;c.z=pool.z;c.y=pool.y+CRADLE+.012*Math.sin(this.time*1.1);Object.assign(u.motion,still());if(u===this.pilot&&this.input.rise<0&&playing)this.docking={unit:u,pool,out:true,stage:0};}}
      else{const step=stepCraft(c,u.motion,u===this.pilot?this.input:REST,this.water,dt);if(u===this.pilot)this.after(u,step);}
      u.now=pick(c,u.motion);const a=u.before,b=u.now;if(a.x!==b.x||a.y!==b.y||a.z!==b.z||a.yaw!==b.yaw||a.pitch!==b.pitch||a.roll!==b.roll){this.settle(u);if(u!==this.pilot&&this.aboard(u,p))best=u;}}
    if(best){/* somebody stands in a boat that rocks */const a=best.before,b=best.now;this.host.physics.carry={x:b.x-a.x,y:Math.max(-.02,Math.min(.02,b.y-a.y)),z:b.z-a.z};}
    const u=this.pilot;if(!u)return false;this.host.player.turn(Math.atan2(Math.sin(u.now.yaw-u.before.yaw),Math.cos(u.now.yaw-u.before.yaw)));this.seat(u,false);this.host.physics.refresh();u.craft.last=this.now;return true;
  }
  private beside(u:Unit,p:Vec3):boolean{const s=CRAFT[u.craft.kind],f=ahead(u.now.yaw),dx=p.x-u.now.x,dz=p.z-u.now.z;return Math.abs(dx*f.x+dz*f.z)<s.half+1.1&&Math.abs(dx*f.z-dz*f.x)<s.width+1.1&&Math.abs(p.y+1-u.now.y)<2;}
  private aboard(u:Unit,p:Vec3):boolean{const s=CRAFT[u.craft.kind],f=ahead(u.now.yaw),dx=p.x-u.now.x,dz=p.z-u.now.z;return Math.abs(dx*f.x+dz*f.z)<s.half&&Math.abs(dx*f.z-dz*f.x)<s.width+.1&&p.y>u.now.y-.3&&p.y<u.now.y+1.2;}
  /** Is this place inside a hull that keeps the sea out? */
  dry(x:number,z:number,y:number):boolean{for(const u of this.units.values()){const c=u.craft,s=CRAFT[c.kind];if(!s.dry||Math.abs(c.x-x)+Math.abs(c.z-z)>6)continue;if(u===this.pilot){if(!this.dived&&Math.hypot(c.x-x,c.z-z)<s.half)return true;continue;}if(c.kind!=='submarine'&&this.aboard(u,{x,y,z}))return true;}return false;}
  private drive(playing:boolean):void{
    const u=this.pilot;if(!u){this.input=REST;return;}const k=this.host.keys(),on=(c:string)=>playing&&this.host.down(c),axis=(a:string,b:string)=>(on(a)?1:0)-(on(b)?1:0),drive=axis(k.forward,k.backward),steer=axis(k.right,k.left),rise=axis(k.jump,k.crouch);this.input={drive,steer,rise,paddle:this.host.count('paddle')>0};this.steer+=(steer-this.steer)*.09;const c=u.craft;if(CRAFT[c.kind].tank){if((drive||rise)&&c.fuel>0){this.pushed=this.time;if(this.started<0)this.started=this.time;}else if(c.fuel<=0||this.time-this.pushed>25)this.started=-9;}
    if(u.craft.kind==='kayak'){const work=Math.max(Math.abs(drive),Math.abs(steer)*.8);this.stroke+=(work-this.stroke)*.08;if(work){this.phase+=(drive<0?-1:1)*4.1/60*(.75+.25*work);const s=Math.sin(this.phase),side=s>0?1:-1;if(side!==this.side&&Math.abs(s)>.12){this.side=side;const f=ahead(u.now.yaw),at={x:u.now.x-f.z*side*-1*.85+f.x*.5,y:0,z:u.now.z+f.x*side*-1*.85+f.z*.5};at.y=this.host.seaAt(at.x,at.z,u.now.y);this.host.ring(at,.5);this.host.splash(at,.03);this.host.sound('foley.splash',at,.16);}}}
  }
  private after(u:Unit,step:{bump:number;empty:boolean;aground:boolean}):void{
    const c=u.craft,at={x:c.x,y:c.y+.2,z:c.z};if(step.empty)this.host.notify(c.kind==='submarine'?'Došla energie · ponorka se sama vynoří':'Došlo palivo',c.kind==='submarine'?'Out of power · the submarine comes up by itself':'Out of fuel');
    const wear=bumpWear(step.bump);if(step.bump>1.2&&this.time-this.hit>.6){this.hit=this.time;this.host.sound('foley.crate',at,Math.min(1,.25+step.bump*.09));if(wear){c.hull=Math.max(0,c.hull-wear);if(step.bump>8)this.host.hurt(Math.min(18,(step.bump-7)*2));if(c.hull<=0){this.host.notify('Trup je proražený · loď je nutné opravit','The hull is broken · the boat must be repaired');this.leave(true);}else if(c.hull<30)this.host.notify(`Trup je ve špatném stavu: ${Math.round(c.hull)} %`,`The hull is in a bad state: ${Math.round(c.hull)} %`);}}
    if(CRAFT[c.kind].tank&&c.fuel>0&&c.fuel<CRAFT[c.kind].tank*.15&&this.warned<1){this.warned=1;this.host.notify('Dochází palivo','Fuel is running low');}
  }
  draw(alpha:number,dt:number):void{
    const eye=this.host.camera.position,{under,day}=this.host.view(),near:{u:Unit;d:number}[]=[];for(const u of this.units.values()){
      const a=u.before,b=u.now,k=alpha,spin=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw)),p:Pose={x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,z:a.z+(b.z-a.z)*k,yaw:a.yaw+spin*k,pitch:a.pitch+(b.pitch-a.pitch)*k,roll:a.roll+(b.roll-a.roll)*k},mine=u===this.pilot;this.v.set(p.x,p.y,p.z);
      this.view.place(u.craft,this.v,this.turn(p,this.q),eye,{steer:mine?this.steer:0,power:mine?u.motion.power*(this.input.drive<0?-1:1):0,paddle:this.phase,stroke:mine?.25+.75*this.stroke:0,manned:mine,withPaddle:!!this.input.paddle},dt,under,day);if(CRAFT[u.craft.kind].dry&&!u.craft.dock)near.push({u,d:this.v.distanceTo(eye)});}
    near.sort((a,b)=>a.d-b.d);for(const i of [0,1] as const){const at=dryHulls.at.value[i]!,n=near[i],c=n?.u.craft;if(!n||!c||n.d>90||c.kind==='submarine'&&(n.u!==this.pilot||this.dived)){at.set(0,0,0,0);continue;}const f=ahead(n.u.now.yaw),[w,l]=CRAFT[c.kind].dry!;at.set(n.u.before.x+(n.u.now.x-n.u.before.x)*alpha,n.u.before.z+(n.u.now.z-n.u.before.z)*alpha,f.x,f.z);dryHulls.size.value[i]!.set(w,l,n.u.before.y+(n.u.now.y-n.u.before.y)*alpha-(c.kind==='submarine'?1:.04));}
    const u=this.pilot,c=u?.craft,v=Math.abs(this.speed),s=c&&CRAFT[c.kind];if(u&&c&&s&&!this.dived&&v>.35){const f=ahead(u.now.yaw),q=c.kind==='submarine'?.4:1;this.wake.update(dt,{x:u.now.x-f.x*s.half*.96,z:u.now.z-f.z*s.half*.96,rx:-f.z,rz:f.x,half:s.width,force:Math.min(1,v/(c.kind==='speedBoat'?11:c.kind==='kayak'?9:7.5))*q},c.kind==='speedBoat'?5.5:c.kind==='kayak'?2.4:4,this.host.seaAt,day);
      if(c.kind!=='kayak'&&v>s.top*.45&&(this.bubbles-=dt)<=0){this.bubbles=.10;const side=Math.random()<.5?-1:1,x=u.now.x+f.x*s.half*.55-f.z*side*s.width*.8,z=u.now.z+f.z*s.half*.55+f.x*side*s.width*.8;this.host.splash({x,y:this.host.seaAt(x,z),z},.05+.12*v/s.top);}}
    else this.wake.update(dt,null,4,this.host.seaAt,day);
    if(this.dived&&u&&u.motion.power>.1&&(this.bubbles-=dt)<=0)this.bubbles=.3;this.instruments(dt);
  }
  private instruments(dt:number):void{
    const u=this.pilot,{panel}=this.host;panel.hidden=!u;if(!u)return;panel.parentElement?.classList.add('driving-train');const c=u.craft,s=CRAFT[c.kind],cs=this.host.language()==='cs',keys=this.host.keys(),name=(k:string)=>k==='Space'?(cs?'MEZERNÍK':'SPACE'):k.replace(/^Key/,'').replace(/^(Control|Shift).*/,m=>m.startsWith('C')?'CTRL':'SHIFT'),level=this.host.seaAt(c.x,c.z,c.dock?c.y:undefined),depth=Math.max(0,level-c.y),bed=c.y-s.draft-this.host.heightAt(c.x,c.z),heading=((-c.yaw*180/Math.PI)%360+360)%360,f=ahead(c.yaw);
    this.readTime-=dt;if(this.readTime<=0){this.readTime=.12;if(c.kind==='submarine'&&this.time-this.echoAt>.8){this.echoAt=this.time;this.echo=[];for(let k=0;k<5;k++)for(let i=0;i<24;i++){const a=i/24*Math.PI*2,r=(k+.6)*SONAR/5,x=c.x+(f.x*Math.cos(a)-f.z*Math.sin(a))*r,z=c.z+(f.z*Math.cos(a)+f.x*Math.sin(a))*r;this.echo.push(this.host.heightAt(x,z)>c.y-1.5);}}
      const seen:{right:number;ahead:number;kind:'lab'|'wreck'|'craft'}[]=[];if(c.kind==='submarine'){const see=(x:number,z:number,kind:'lab'|'wreck'|'craft')=>{const dx=x-c.x,dz=z-c.z;if(Math.hypot(dx,dz)<SONAR*(kind==='lab'?4:1))seen.push({right:-dx*f.z+dz*f.x,ahead:dx*f.x+dz*f.z,kind});};for(const p of this.pools)see(p.x,p.z,'lab');for(const w of this.host.wrecks)see(w.x,w.z,'wreck');for(const o of this.units.values())if(o!==u)see(o.craft.x,o.craft.z,'craft');}
      this.view.read(c.kind,{speed:Math.abs(this.speed)*3.6,fuel:s.tank?c.fuel/s.tank:1,hull:c.hull,depth,under:Math.max(0,bed),heading,lights:!!c.lights,language:this.host.language(),contacts:seen,echo:this.echo},this.time*.35%1);}
    const gauges=[`${Math.round(Math.abs(this.speed)*3.6)} km/h`,...(s.tank?[`${c.kind==='submarine'?(cs?'energie':'power'):cs?'palivo':'fuel'} ${Math.round(c.fuel/s.tank*100)} %`]:[]),...(c.kind==='submarine'?[`${cs?'hloubka':'depth'} ${depth.toFixed(1)} m`]:[]),`${cs?'trup':'hull'} ${Math.round(c.hull)} %`].join(' · '),pool=c.kind==='submarine'&&!c.dock?this.near(c):null,
      how=c.dock?`${name(keys.crouch)} ${cs?'odplout':'cast off'} · ${this.host.interactKey()} ${this.pools.find(q=>q.id===c.dock)?.rig?cs?'na plošinu':'onto the rig':cs?'do laboratoře':'into the laboratory'}`:`${name(keys.forward)}/${name(keys.backward)} ${c.kind==='kayak'?(cs?'pádlovat':'paddle'):cs?'plyn':'throttle'} · ${name(keys.left)}/${name(keys.right)} ${cs?'řídit':'steer'}${c.kind==='submarine'?` · ${name(keys.jump)}/${name(keys.crouch)} ${cs?'nahoru/dolů':'up/down'}`:''}${c.kind==='kayak'?'':` · L ${cs?'světla':'lights'}`} · ${this.host.interactKey()} ${pool?pool.rig?(cs?'ZAKOTVIT V DOKU PLOŠINY':'MOOR IN THE DOCK OF THE RIG'):(cs?'ZAKOTVIT V LABORATOŘI':'MOOR IN THE LABORATORY'):cs?'vystoupit':'get out'}`,text=`${gauges}\n${how}`;
    if(text!==this.panelText){this.panelText=text;panel.textContent=text;}
  }
  emitters():LoopEmitter[]{
    const u=this.pilot;if(!u)return[];const c=u.craft,v=Math.abs(this.speed),s=CRAFT[c.kind],out:LoopEmitter[]=[],at=(z:number)=>{const f=ahead(u.now.yaw);return{x:u.now.x-f.x*z,y:u.now.y+.2,z:u.now.z-f.z*z};},p=u.motion.power;
    if(!c.dock&&v>.4&&!this.dived)out.push({id:'craft:water',kind:'stream',position:at(-s.half*.6),gain:Math.min(.5,.05+v*.035),max:60,ref:3,rate:.75+Math.min(.5,v*.03)});
    if(!s.tank||c.fuel<=0||c.kind!=='submarine'&&this.started<0)return out;const fast=c.kind==='speedBoat',on=this.time-this.started;
    if(c.kind==='submarine'){if(p>.04||this.input.rise)out.push({id:'craft:hum',kind:'machine',position:at(.9),gain:.05+.20*p,max:40,ref:2.2,rate:.55+.5*p});if(this.dived)out.push({id:'craft:deep',kind:'deep',position:at(-8),gain:.12,max:60,ref:12});return out;}
    // The motor starts with the first push of the lever, ticks over between pushes and stops when nobody needs it for a while.
    if(on<1.6)out.push({id:'craft:start',kind:'engineStart',position:at(s.half),gain:.4,max:70,ref:4,rate:fast?1.5:1.7});if(on>1)out.push({id:'craft:idle',kind:'diesel',position:at(s.half+.2),gain:.26*(1-.75*p),max:80,ref:3.2,rate:fast?1.5:1.75});if(p>.05)out.push({id:'craft:work',kind:'dieselWork',position:at(s.half+.2),gain:(fast?.62:.44)*p,max:fast?190:120,ref:4,rate:(fast?1.45:1.7)+.45*p*v/s.top});return out;
  }
  /** Light of the lamps for the one lamp the player carries. */
  lamp(out:THREE.Vector3):boolean{const u=this.pilot;if(!u||!u.craft.lights||u.craft.fuel<=0||u.craft.kind==='kayak')return false;const f=ahead(u.now.yaw),d=u.craft.kind==='submarine'?5:7;out.set(u.now.x+f.x*d,u.now.y+(u.craft.kind==='submarine'?.4:1.3),u.now.z+f.z*d);return true;}
  report():{id:string;kind:CraftKind;x:number;y:number;z:number;yaw:number;speed:number;mine:boolean;fuel:number;hull:number;dock:string|null;used:boolean}[]{return [...this.units.values()].map(u=>({id:u.craft.id,kind:u.craft.kind,x:u.craft.x,y:u.craft.y,z:u.craft.z,yaw:u.craft.yaw,speed:craftSpeed(u.craft,u.motion),mine:u===this.pilot,fuel:u.craft.fuel,hull:u.craft.hull,dock:u.craft.dock??null,used:!!u.craft.used}));}
  boardById(id:string):boolean{const u=this.units.get(id);if(!u)return false;this.board(u);return true;}
  dispose():void{for(const u of this.units.values())this.drop(u);this.units.clear();this.view.dispose();this.wake.dispose();this.ghost.dispose();this.host.panel.remove();for(const at of dryHulls.at.value)at.set(0,0,0,0);}
}
interface Pool{id:string;yaw:number;/** Under the open sky. */rig:boolean;/** Where the crew steps out, best first. */exits:readonly Vec3[];/** Middle of the pool at the height of its water. */x:number;y:number;z:number}
const UP=new THREE.Vector3(0,1,0);
