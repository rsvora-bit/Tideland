import * as THREE from 'three';
import {isEngine,STOCK,VEHICLES,type EngineKind,type VehicleKind} from '../../world/rollingStock';
import {cargoLayout,type CargoProp} from '../../world/freight';
import {filled,TRAIN,type Car} from '../../world/train';
import {CAB_PARTS,CABS,DOOR_SLIDE,startSweep,type DialRead} from '../../world/cabs';
import {addModelsV6,loadModelsV6} from '../envArt/modelsV6';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {cabGlass,trainMaterial} from './underMaterial';

/** What the driver reads: every value comes from the simulation of the same step. */
export interface CabReading{/** km/h of the wheels, and the step of the lever. */speed:number;notch:number;/** 0 to 1. */fuel:number;brake:boolean;engine:boolean;lights:boolean;/** Metres to an obstacle, or null. */obstacle:number|null;/** Tonnes behind and with the engine, vehicles. */mass:number;cars:number;stalled:boolean;language:'cs'|'en';
  /** Air in the brake pipe and work of the motor, 0 to 1. */pressure:number;effort:number;/** 0 to 1 through the start, 0 when it is over. */start:number;fan:boolean;/** How far the left and the right half door stand open, 0 to 1. */doors:readonly [number,number];/** The wipers run. */wipe:boolean;/** Emergency brake. */stop:boolean}
interface Part{geometry:THREE.BufferGeometry;material:THREE.Material;slot:string;part:string}
const LOD=[24,75,300] as const,REACH=60;
/** Middle of the instrument board and its tilt, in the frame of the cab of build_trains_v12.py. */
const TILT=.42,pod=(kind:EngineKind)=>{const {to,floor}=STOCK[kind].engine!.cab;return{y:floor+.8,z:to-.075};};
const W=1024,H=236,WIDE=1.02,HIGH=.235,DOT=W/WIDE;
/** Angle of a needle for a value from 0 to 1, seen by the driver. */
export const needleAngle=(v:number):number=>(225-270*Math.min(1,Math.max(0,v)))*Math.PI/180;
/** End of the scale of the speedometer, km/h. */
export const DIAL=120;
/** Pivot of every moving part of an engine in the frame of the vehicle; half doors and wipers follow from the walls. */
export function cabPivots(kind:EngineKind):Record<string,[number,number,number]>{
  const {cab}=STOCK[kind].engine!,w=STOCK[kind].width,z=cab.to-.075,door=STOCK[kind].doors[0]!,mid=(door.from+door.to)/2,out:Record<string,[number,number,number]>={doorL:[w-.1,cab.floor,mid],doorR:[-w+.1,cab.floor,mid],wiperL:[.42,cab.floor+1.07,cab.to+.015],wiperR:[-.42,cab.floor+1.07,cab.to+.015]};
  for(const part of CAB_PARTS){const [x,h,d]=CABS[kind].parts[part];out[part]=[x,cab.floor+h,z-d];}return out;
}
/** Colours of a board: ground of the dials, ink, warning field, needle. */
interface Look{face:string;ink:string;low:string;needle:number;label:string}
const LOOKS:Readonly<Record<EngineKind,Look>>={metro:{face:'#121211',ink:'#ffb13a',low:'#d8401f',needle:0xffd9a0,label:'#c9973f'},open:{face:'#efe3c0',ink:'#33210f',low:'#a8321c',needle:0x1d1410,label:'#2a190b'},covered:{face:'#ded8c4',ink:'#26282a',low:'#b23a22',needle:0xd8492c,label:'#b9b6a8'},heavy:{face:'#0a0d11',ink:'#e8f1f7',low:'#ff5a3c',needle:0xff6a2c,label:'#9fb4c2'}};
const FONT='"Barlow Condensed","Arial Narrow",Arial,sans-serif';

/** Moving parts and lit instruments of one cab. */
export class Cab{
  readonly root=new THREE.Group();private readonly canvas=document.createElement('canvas');private readonly texture:THREE.CanvasTexture;private readonly face:THREE.MeshBasicMaterial;private readonly own:(THREE.BufferGeometry|THREE.Material|THREE.Texture)[]=[];private readonly needles:{g:THREE.Group;read:DialRead}[]=[];private readonly parts=new Map<string,THREE.Group>();private text='';private horn=0;private stop=0;private spin=0;private wiper=0;private readonly rest=new Map<string,number>();
  constructor(private readonly kind:EngineKind,parts:readonly Part[]){
    const {y,z}=pod(kind),look=LOOKS[kind];this.root.name='Cab instruments';this.canvas.width=W;this.canvas.height=H;this.texture=new THREE.CanvasTexture(this.canvas);this.texture.colorSpace=THREE.SRGBColorSpace;this.texture.anisotropy=8;this.face=new THREE.MeshBasicMaterial({map:this.texture,toneMapped:false,alphaTest:.5,name:'Cab display'});const plane=new THREE.PlaneGeometry(WIDE,HIGH),panel=new THREE.Group();
    // The face looks at the driver: its own +x is the driver's right.
    panel.rotation.set(TILT,0,0);panel.position.set(0,y+.304+.012*Math.sin(TILT),z-.22-.012*Math.cos(TILT));const turned=new THREE.Group();turned.rotation.y=Math.PI;panel.add(turned);turned.add(new THREE.Mesh(plane,this.face));this.root.add(panel);this.own.push(plane,this.face,this.texture);
    const hand=new THREE.BoxGeometry(.074,.0055,.002),hub=new THREE.CylinderGeometry(.010,.010,.006,14),paint=new THREE.MeshBasicMaterial({color:look.needle,toneMapped:false}),dark=new THREE.MeshBasicMaterial({color:kind==='open'?0x8a5a1c:0x1a1c1d});hand.translate(.026,0,0);hub.rotateX(Math.PI/2);this.own.push(hand,hub,paint,dark);
    for(const d of CABS[kind].dials){const g=new THREE.Group();g.position.set(-d.u,d.v,.005);g.scale.set(d.r/.094,d.r/.094,1);g.rotation.z=needleAngle(0);g.add(new THREE.Mesh(hand,paint),new THREE.Mesh(hub,dark));turned.add(g);this.needles.push({g,read:d.read});}
    const pivots=cabPivots(kind);for(const p of parts){const at=pivots[p.part];if(!at)continue;let g=this.parts.get(p.part);if(!g){g=new THREE.Group();g.position.set(...at);this.parts.set(p.part,g);this.root.add(g);}const m=new THREE.Mesh(p.geometry,p.material);m.position.set(-at[0],-at[1],-at[2]);g.add(m);}
  }
  press():void{this.horn=1;}
  /** `day` 0 to 1 dims the display at night so that it does not blind. */
  update(dt:number,r:CabReading,day:number):void{
    const plan=CABS[this.kind],sweep=startSweep(r.start),ease=(o:THREE.Object3D,axis:'x'|'y'|'z',goal:number,rate:number)=>{o.rotation[axis]=THREE.MathUtils.damp(o.rotation[axis],goal,rate,dt);},value={speed:r.speed/DIAL,fuel:r.fuel,pressure:r.pressure*.86,effort:r.effort};
    // A running motor makes the needles tremble a little.
    const time=performance.now()/1000,tremble=r.engine?.0035+.006*r.effort:0;this.needles.forEach((n,i)=>{ease(n.g,'z',needleAngle(Math.max(value[n.read],sweep)+(value[n.read]>.01?Math.sin(time*(31+i*7))*tremble:0)),r.start?24:n.read==='fuel'?5:9);});
    const part=(name:string)=>this.parts.get(name),power=part('power'),brake=part('brake'),horn=part('horn'),light=part('light'),fan=part('fan'),stop=part('stop'),rotor=part('rotor');
    if(power)ease(power,plan.turn.axis,r.notch*plan.turn.step,14);if(brake)ease(brake,plan.turn.brakeAxis,plan.turn.brake[r.brake?1:0],r.stop?16:plan.turn.brakeAxis==='z'?6:11);if(light)ease(light,'x',r.lights?.45:-.45,22);if(fan)ease(fan,'x',r.fan?.45:-.45,22);
    this.horn=Math.max(0,this.horn-dt*2.2);if(horn){const down=Math.min(1,this.horn*1.6),base=this.rest.get('horn')??(this.rest.set('horn',horn.position.y),horn.position.y);horn.position.y=base+(plan.horn.move??0)*down;horn.rotation.x=(plan.horn.turn??0)*down;}
    this.stop=THREE.MathUtils.damp(this.stop,r.stop?1:0,20,dt);if(stop){const base=this.rest.get('stop')??(this.rest.set('stop',stop.position.y),stop.position.y);stop.position.y=base-.018*this.stop;}
    this.spin=THREE.MathUtils.damp(this.spin,r.fan&&r.engine?1:0,r.fan?1.4:.7,dt);if(rotor&&this.spin>.002)rotor.rotation.z+=this.spin*34*dt;
    const {doors}=STOCK[this.kind];for(const [i,name] of (['doorL','doorR'] as const).entries()){const g=part(name);if(g)g.position.z=(doors[0]!.from+doors[0]!.to)/2+DOOR_SLIDE*r.doors[i]!;}
    // The wipers finish their stroke and lie down again.
    if(r.wipe||this.wiper>0){this.wiper+=dt*.62;if(this.wiper>=1)this.wiper=r.wipe?this.wiper%1:0;}for(const name of ['wiperL','wiperR'])if(part(name))part(name)!.rotation.z=(1-Math.cos(this.wiper*Math.PI*2))/2*2.3;
    this.face.color.setScalar(.62+.38*day);const blink=r.obstacle!==null&&Math.floor(performance.now()/260)%2===0,test=r.start>0&&r.start<.8,text=[Math.round(r.speed),r.notch,Math.round(r.fuel*50),r.brake,r.engine,r.lights,r.obstacle===null?'':Math.round(r.obstacle/5),blink,Math.round(r.mass),r.cars,r.stalled,r.language,test,r.stop,Math.round(r.pressure*25),Math.round(r.effort*12),r.fan].join('|');if(text===this.text)return;this.text=text;this.paint(r,blink,test);this.texture.needsUpdate=true;
  }
  private paint(r:CabReading,blink:boolean,test:boolean):void{
    const c=this.canvas.getContext('2d')!,cs=r.language==='cs',look=LOOKS[this.kind],kind=this.kind,font=(px:number,weight=600)=>{c.font=`${weight} ${px}px ${FONT}`;},say=(t:string,x:number,y:number,px:number,color:string,align:CanvasTextAlign='left',weight=600)=>{font(px,weight);c.textAlign=align;c.fillStyle=color;c.fillText(t,x,y);},box=(x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    c.clearRect(0,0,W,H);if(kind==='covered')box(0,0,W,H,'#17191a');c.textBaseline='middle';
    const scale:Record<DialRead,{marks:readonly string[];unit:string;low:number}>={speed:{marks:['0','20','40','60','80','100','120'],unit:'km/h',low:0},fuel:{marks:cs?['0','½','P']:['E','½','F'],unit:cs?'palivo':'fuel',low:.17},pressure:{marks:['0','1','2','3','4','5','6'],unit:cs?'vzduch bar':'air bar',low:.42},effort:{marks:['0','½','1'],unit:cs?'výkon':'load',low:0}};
    for(const d of CABS[kind].dials){const {marks,unit,low}=scale[d.read],x=W/2-d.u*DOT,y=H/2-d.v*DOT,R=d.r*DOT,k=R/94;c.fillStyle=look.face;c.beginPath();c.arc(x,y,R,0,7);c.fill();for(let i=0;i<=30;i++){const v=i/30,a=needleAngle(v),big=i%5===0,p=Math.cos(a),q=-Math.sin(a),long=(big?22:14)*k;c.strokeStyle=v<low?look.low:look.ink;c.lineWidth=(big?5:2)*k;c.beginPath();c.moveTo(x+p*(R-5),y+q*(R-5));c.lineTo(x+p*(R-long),y+q*(R-long));c.stroke();}
      marks.forEach((m,i)=>{const a=needleAngle(i/(marks.length-1));say(m,x+Math.cos(a)*(R-37*k),y-Math.sin(a)*(R-37*k)+1,24*k,look.ink,'center');});say(unit,x,y+R-22*k,20*k,look.ink,'center',500);}
    const empty=!r.engine&&r.fuel<=0,warn=r.obstacle!==null||r.stalled||r.stop,state=test?(cs?'START · KONTROLA':'STARTING · TEST'):empty?(cs?'NÁDRŽ PRÁZDNÁ':'TANK EMPTY'):r.stop?(cs?'NOUZOVÁ BRZDA':'EMERGENCY BRAKE'):r.obstacle!==null?`${cs?'PŘEKÁŽKA':'OBSTACLE'} ${Math.round(r.obstacle/5)*5} m`:r.stalled?(cs?'PŘÍLIŠ TĚŽKÁ SOUPRAVA':'TRAIN TOO HEAVY'):r.brake?(cs?'BRZDA':'BRAKE'):r.notch===0?(cs?'NEUTRÁL':'NEUTRAL'):r.notch>0?`${cs?'VPŘED':'AHEAD'} ${r.notch}/4`:`${cs?'VZAD':'BACK'} ${-r.notch}/3`;
    const lamps:readonly (readonly [string,boolean,string,string])[]=[[cs?'MOTOR':'ENGINE',r.engine||test,'#6dff8c','#17341e'],[cs?'SVĚTLA':'LIGHTS',r.lights||test,'#d9ecff','#26303a'],[cs?'BRZDA':'BRAKE',r.brake||test,'#ff4b32','#3c1610'],[cs?'POZOR':'CAUTION',blink||r.stalled||r.stop||test,'#ffb52e','#3b2a0c']],step=r.notch===0?'N':r.notch>0?`▲${r.notch}`:`▼${-r.notch}`;
    const jewel=(i:number,x:number,y:number,size:number,px:number,below=false)=>{const [name,on,color,off]=lamps[i]!;c.fillStyle='#050505';c.beginPath();c.arc(x,y,size+3,0,7);c.fill();c.fillStyle=on?color:off;c.beginPath();c.arc(x,y,size,0,7);c.fill();if(on){c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.arc(x-size*.3,y-size*.3,size*.28,0,7);c.fill();}if(below)say(name,x,y+size+11,px,look.label,'center');else say(name,x+size+9,y+1,px,look.label);};
    const ladder=(x:number,lit:string,mid:string,dim:string)=>[4,3,2,1,0,-1,-2,-3].forEach((s,i)=>{const y=14+i*22.4,on=s===r.notch,half=s>0?s<=r.notch:s<0?s>=r.notch:true;box(x,y-8.5,66,17,on?lit:half&&s?mid:dim);say(s===0?'N':s>0?`▲${s}`:`▼${-s}`,x+33,y+1,20,on||half&&s?'#07130d':lit,'center',700);});
    if(kind==='metro'){
      // Coloured glass in the left box, a drum with the step in the right one.
      lamps.forEach((_,i)=>jewel(i,30,36+i*54,15,25));box(890,42,108,92,'#050505');box(896,48,96,80,'#efe2bd');say(step,944,90,62,'#1b1408','center',700);say(cs?'STUPEŇ':'STEP',944,24,22,look.label,'center');box(886,160,116,44,warn||empty?'#5a1407':'#1c1206');say(empty?(cs?'PALIVO':'FUEL'):r.stop?'STOP':r.stalled?(cs?'TĚŽKÝ':'HEAVY'):r.obstacle!==null?`${Math.round(r.obstacle/5)*5} m`:`${Math.round(r.mass)} t`,944,183,30,warn||empty?'#ffcf8a':'#a8772a','center',700);
    }else if(kind==='open'){
      lamps.forEach((_,i)=>jewel(i,512+(i-1.5)*92,205,10,17,true));box(482,6,60,56,'#7a4d18');box(486,10,52,48,'#efe3c0');say(step,512,35,36,'#33210f','center',700);
    }else if(kind==='covered'){
      // Display: real speed large, the chosen step apart from it.
      box(306,0,412,194,'#07130d');const lit='#8df0a4';say(String(Math.round(r.speed)),470,72,118,lit,'right',700);say('km/h',478,98,28,lit);ladder(640,lit,'#4fae69','#2d6a43');say(state,318,146,23,warn?'#ffc04a':lit);say(`${Math.round(r.mass)} t · ${cs?'vozidel':'vehicles'} ${r.cars}`,318,175,21,'#5fbd79','left',500);lamps.forEach((_,i)=>jewel(i,322+i*104,215,13,20));
    }else{
      const lit='#a9e4ff',dim='#12303f';for(const x of [8,752]){box(x,14,264,208,'#04090d');}
      ladder(196,lit,'#4f9dbd',dim);say(String(Math.round(r.speed)),122,70,92,lit,'center',700);say('km/h',122,122,24,'#6fb4d2','center');say(`${Math.round(r.mass)} t`,22,162,28,lit);say(`${r.cars} ${cs?'vozidel':'vehicles'}`,22,196,24,'#6fb4d2');
      box(762,24,244,40,warn||empty?'#5a2508':'#0a1c26');say(state,884,45,state.length>17?22:26,warn||empty?'#ffc04a':lit,'center',700);const bar=(y:number,name:string,v:number,color:string)=>{say(name,764,y,20,'#6fb4d2');box(842,y-8,162,16,dim);box(842,y-8,162*Math.min(1,Math.max(0,v)),16,color);};bar(86,cs?'PALIVO':'FUEL',r.fuel,r.fuel<.17?'#ff6a3a':lit);bar(112,cs?'VÝKON':'LOAD',r.effort,lit);
      lamps.forEach((_,i)=>jewel(i,778+(i%2)*124,148+Math.floor(i/2)*42,12,21));
    }
  }
  /** Turn and height of every moving part, for tests. */
  pose():Record<string,number[]>{return{...Object.fromEntries([...this.parts].map(([n,g])=>[n,[g.rotation.x,g.rotation.y,g.rotation.z,g.position.y,g.position.z]])),...Object.fromEntries(this.needles.map(n=>[`needle ${n.read}`,[n.g.rotation.z]]))};}
  dispose():void{for(const o of this.own)o.dispose();}
}

const MOVING:ReadonlySet<string>=new Set([...CAB_PARTS,'doorL','doorR','wiperL','wiperR']);
interface View{kind:VehicleKind;root:THREE.Group;levels:THREE.Group[];cab:Cab|null;load:THREE.Object3D|null;level:THREE.Object3D|null;lamps:{mesh:THREE.Mesh;end:1|-1;own:boolean}[];shown:number;cargo:string;goods:THREE.InstancedMesh[]}
/** Pictures of all vehicles: one group each, bogies and axles of all of them in shared instances. */
export class TrainStock{
  readonly root=new THREE.Group();ready=false;private readonly library=new Map<string,Part[][]>();private readonly views=new Map<number,View>();private readonly own:(THREE.Material|THREE.BufferGeometry)[]=[];private readonly gear:{mesh:THREE.InstancedMesh;lod:number;axle:boolean}[]=[];private readonly lens:{geometry:THREE.CircleGeometry;white:THREE.MeshBasicMaterial;red:THREE.MeshBasicMaterial;dark:THREE.MeshBasicMaterial};
  private readonly samples:THREE.InstancedMesh[]=[];
  private readonly m=new THREE.Matrix4();private readonly t=new THREE.Matrix4();
  constructor(){this.root.name='Rolling stock';this.lens={geometry:new THREE.CircleGeometry(1,20),white:new THREE.MeshBasicMaterial({color:0xfff2d0,toneMapped:false}),red:new THREE.MeshBasicMaterial({color:0xff2a16,toneMapped:false}),dark:new THREE.MeshBasicMaterial({color:0x35342f})};this.own.push(this.lens.geometry,this.lens.white,this.lens.red,this.lens.dark);}
  async load(surfaces:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{
    const scene=await loadModelsV6('trains_v21');await addModelsV6(scene,'wagons_v21');const made=await surfaces.apply([scene],'prop',wetness);for(const [slot,m] of made){this.own.push(m);if(slot==='glass'){const glass=cabGlass();this.own.push(glass);made.set(slot,glass);}else trainMaterial(m,slot);}
    scene.updateMatrixWorld(true);scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const [name,lod,slot,part='']=o.name.split('__') as [string,string,string,string?],level=Number(lod.slice(3)),geometry=o.geometry as THREE.BufferGeometry;geometry.applyMatrix4(o.matrixWorld);this.own.push(geometry);inCab(geometry,name as VehicleKind);const list=this.library.get(name)??[[],[],[]];list[level]!.push({geometry,material:made.get(slot)!,slot,part:part.replace(/\.\d+$/,'')});this.library.set(name,list);});
    for(const [name,axle] of [['bogie',false],['axle',true]] as const)this.library.get(name)?.forEach((parts,lod)=>{for(const p of parts){const mesh=new THREE.InstancedMesh(p.geometry,p.material,REACH*(axle?4:2));mesh.name=`${name} ${lod}`;mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=lod<2;mesh.receiveShadow=true;this.root.add(mesh);this.gear.push({mesh,lod,axle});}});
    // Goods come only when a wagon is loaded. One empty sample of each surface lets their shaders be made ahead with the rest, instead of in the middle of the game.
    const sampled=new Set<THREE.Material>();for(const [name,levels] of this.library)if(name!=='bogie'&&name!=='axle'&&!VEHICLES.includes(name as VehicleKind))for(const p of levels.flat())if(!sampled.has(p.material)){sampled.add(p.material);const mesh=new THREE.InstancedMesh(p.geometry,p.material,1);mesh.name=`Goods sample ${p.slot}`;mesh.count=0;mesh.visible=false;mesh.receiveShadow=true;this.root.add(mesh);this.samples.push(mesh);}this.ready=true;
  }
  /** Makes and removes pictures so that there is exactly one for every vehicle. */
  sync(cars:readonly Car[]):void{
    if(!this.ready)return;const live=new Set(cars.map(c=>c.id));for(const [id,v] of this.views)if(!live.has(id)){v.root.removeFromParent();v.cab?.dispose();v.goods.forEach(g=>g.dispose());this.views.delete(id);}for(const car of cars)if(!this.views.has(car.id))this.views.set(car.id,this.make(car.kind));
  }
  private make(kind:VehicleKind):View{
    const root=new THREE.Group(),view:View={kind,root,levels:[],cab:null,load:null,level:null,lamps:[],shown:-1,cargo:'',goods:[]},moving=MOVING;root.name=`Vehicle ${kind}`;
    this.library.get(kind)?.forEach((parts,lod)=>{const g=new THREE.Group();for(const p of parts){if(moving.has(p.part)&&lod===0)continue;const mesh=new THREE.Mesh(p.geometry,p.material);mesh.castShadow=lod<2&&p.slot!=='glass';mesh.receiveShadow=p.slot!=='glass';if(p.slot==='glass')mesh.renderOrder=12;g.add(mesh);if(p.part==='load'){mesh.userData.load=true;}if(p.part==='level')view.level=mesh;}
      if(lod===0&&isEngine(kind)){view.cab=new Cab(kind,parts.filter(p=>moving.has(p.part)));g.add(view.cab.root);}g.visible=false;root.add(g);view.levels.push(g);});
    const spec=STOCK[kind],lamp=(x:number,y:number,z:number,r:number,end:1|-1,own:boolean)=>{const mesh=new THREE.Mesh(this.lens.geometry,this.lens.dark);mesh.position.set(x,y,z+end*.012);mesh.scale.setScalar(r*.9);if(end<0)mesh.rotation.y=Math.PI;root.add(mesh);view.lamps.push({mesh,end,own});};
    if(spec.engine){for(const [x,y,z,r] of spec.engine.head)lamp(x,y,z+.02,r,1,true);for(const [x,y,z,r] of spec.engine.tail)lamp(x,y,z-.02,r,-1,true);}else for(const end of [1,-1] as const)for(const x of [-1.08,1.08])lamp(x,spec.floor-.16,end*(spec.half+.01),.055,end,false);
    this.root.add(root);return view;
  }
  cab(id:number):Cab|null{return this.views.get(id)?.cab??null;}
  /** Sets one vehicle in its place. `lit`: +1 white and -1 red at its front and rear end, 0 dark. */
  place(car:Car,position:THREE.Vector3,rotation:THREE.Euler,lit:readonly [front:number,rear:number]):void{
    const v=this.views.get(car.id);if(!v)return;v.root.position.copy(position);v.root.rotation.copy(rotation);v.root.updateMatrixWorld();const share=filled(car);for(const g of v.levels)for(const o of g.children)if(o.userData.load){o.visible=share>0;o.position.y=(share-1)*.98;}if(v.level)v.level.position.y=share*.84;this.goods(v,car);
    for(const l of v.lamps){const s=lit[l.end>0?0:1]!;l.mesh.visible=l.own||s<0;l.mesh.material=s>0?this.lens.white:s<0?this.lens.red:this.lens.dark;}
  }
  /** Crates, logs and the like that stand on a vehicle; made again when the load changed enough to be seen. */
  private goods(v:View,car:Car):void{
    const pieces=cargoLayout(car),key=pieces.map(p=>p.prop+p.x+p.y+p.z).join();if(key===v.cargo)return;v.cargo=key;v.goods.forEach(g=>{g.removeFromParent();g.dispose();});v.goods=[];const up=new THREE.Vector3(0,1,0),one=new THREE.Vector3(1,1,1);
    for(const prop of new Set<CargoProp>(pieces.map(p=>p.prop))){const mine=pieces.filter(p=>p.prop===prop);this.library.get(prop)?.forEach((parts,lod)=>{for(const p of parts){const mesh=new THREE.InstancedMesh(p.geometry,p.material,mine.length);mine.forEach((q,i)=>mesh.setMatrixAt(i,this.m.compose(new THREE.Vector3(q.x,q.y,q.z),new THREE.Quaternion().setFromAxisAngle(up,q.turn),one)));mesh.castShadow=lod<2;mesh.receiveShadow=true;v.levels[lod]!.add(mesh);v.goods.push(mesh);}});}
  }
  /** Chooses the detail by distance and lays out the running gear. `gear` gives the turn of both bogies and of the wheels. */
  /** Drawn at any distance, for a look at the whole line. */farSight=false;
  draw(eye:THREE.Vector3,gear:(id:number)=>{bogies:readonly [number,number];roll:number}|null):void{
    const counts=new Map<string,number>();for(const [id,v] of this.views){const d=v.root.position.distanceTo(eye),lod=d<LOD[0]?0:d<LOD[1]?1:d<LOD[2]||this.farSight?2:-1;if(lod!==v.shown){v.shown=lod;v.levels.forEach((g,i)=>{g.visible=i===lod;});v.root.visible=lod>=0;}if(lod<0)continue;for(const l of v.lamps)l.mesh.visible=(l.own||l.mesh.material===this.lens.red)&&(lod<2||l.mesh.material!==this.lens.dark);const g=gear(id);if(!g)continue;const h=STOCK[v.kind].bogie;
      for(const e of [0,1] as const){this.t.makeRotationY(g.bogies[e]);this.t.setPosition(0,0,e?h:-h);this.t.premultiply(v.root.matrixWorld);const k=`b${lod}`,n=counts.get(k)??0;if(n>=REACH*2)continue;for(const x of this.gear)if(!x.axle&&x.lod===lod)x.mesh.setMatrixAt(n,this.t);counts.set(k,n+1);
        for(const dz of [-.55,.55]){this.m.makeRotationX(g.roll);this.m.setPosition(0,TRAIN.WHEEL,dz);this.m.premultiply(this.t);const q=`a${lod}`,j=counts.get(q)??0;for(const x of this.gear)if(x.axle&&x.lod===lod)x.mesh.setMatrixAt(j,this.m);counts.set(q,j+1);}}}
    for(const x of this.gear){x.mesh.count=counts.get(`${x.axle?'a':'b'}${x.lod}`)??0;x.mesh.visible=x.mesh.count>0;x.mesh.instanceMatrix.needsUpdate=x.mesh.visible;}
  }
  dispose():void{this.root.removeFromParent();for(const v of this.views.values()){v.cab?.dispose();v.goods.forEach(g=>g.dispose());}this.views.clear();for(const g of this.gear)g.mesh.dispose();for(const mesh of this.samples)mesh.dispose();for(const o of this.own)o.dispose();}
}
/** Marks what lies inside a cab: only there does the ceiling lamp shine. */
function inCab(geometry:THREE.BufferGeometry,kind:VehicleKind):void{
  const cab=STOCK[kind]?.engine?.cab;if(!cab||!VEHICLES.includes(kind))return;const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),w=STOCK[kind].width,out=new Float32Array(p.count),top=cab.floor+2.3;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),inside=Math.abs(x)<w-.055&&y>cab.floor-.01&&y<top&&z>cab.from+.055&&z<cab.to-.055,wall=n&&(Math.abs(x)>w-.09&&n.getX(i)*x>0||z>cab.to-.09&&n.getZ(i)>.5||z<cab.from+.09&&n.getZ(i)<-.5);out[i]=inside&&!wall?1:0;}
  geometry.setAttribute('cabin',new THREE.BufferAttribute(out,1));
}
