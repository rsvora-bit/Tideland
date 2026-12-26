import * as THREE from 'three';
import {isEngine,STOCK,VEHICLES,type EngineKind,type VehicleKind} from '../../world/rollingStock';
import {cargoLayout,type CargoProp} from '../../world/freight';
import {filled,TRAIN,type Car} from '../../world/train';
import {loadModelsV6} from '../envArt/modelsV6';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {cabGlass,trainMaterial} from './underMaterial';

/** What the driver reads: every value comes from the simulation of the same step. */
export interface CabReading{/** km/h of the wheels, and the step of the lever. */speed:number;notch:number;/** 0 to 1. */fuel:number;brake:boolean;engine:boolean;lights:boolean;/** Metres to an obstacle, or null. */obstacle:number|null;/** Tonnes behind and with the engine, vehicles. */mass:number;cars:number;stalled:boolean;language:'cs'|'en'}
interface Part{geometry:THREE.BufferGeometry;material:THREE.Material;slot:string;part:string}
const LOD=[24,75,300] as const,REACH=60;
/** Middle of the instrument pod, its tilt, and the pivots of the levers, in the frame of the cab of build_trains_v12.py. */
const TILT=.42,pod=(kind:EngineKind)=>{const {to,floor}=STOCK[kind].engine!.cab;return{y:floor+.8,z:to-.075};};
const W=1024,H=236,WIDE=1.02,HIGH=.235;
/** Angle of a needle for a value from 0 to 1, seen by the driver. */
export const needleAngle=(v:number):number=>(225-270*Math.min(1,Math.max(0,v)))*Math.PI/180;
/** End of the scale of the speedometer, km/h. */
export const DIAL=90;

/** Moving parts and lit instruments of one cab. */
export class Cab{
  readonly root=new THREE.Group();private readonly canvas=document.createElement('canvas');private readonly texture:THREE.CanvasTexture;private readonly face:THREE.MeshBasicMaterial;private readonly own:(THREE.BufferGeometry|THREE.Material|THREE.Texture)[]=[];private readonly needles:THREE.Group[]=[];private readonly parts=new Map<string,THREE.Group>();private text='';private horn=0;
  constructor(kind:EngineKind,parts:readonly Part[]){
    const {y,z}=pod(kind);this.root.name='Cab instruments';this.canvas.width=W;this.canvas.height=H;this.texture=new THREE.CanvasTexture(this.canvas);this.texture.colorSpace=THREE.SRGBColorSpace;this.texture.anisotropy=8;this.face=new THREE.MeshBasicMaterial({map:this.texture,toneMapped:false,name:'Cab display'});const plane=new THREE.PlaneGeometry(WIDE,HIGH),panel=new THREE.Group();
    // The face looks at the driver: its own +x is the driver's right.
    panel.rotation.set(TILT,0,0);panel.position.set(0,y+.304+.012*Math.sin(TILT),z-.22-.012*Math.cos(TILT));const turned=new THREE.Group();turned.rotation.y=Math.PI;panel.add(turned);turned.add(new THREE.Mesh(plane,this.face));this.root.add(panel);this.own.push(plane,this.face,this.texture);
    const hand=new THREE.BoxGeometry(.074,.0055,.002),hub=new THREE.CylinderGeometry(.010,.010,.006,14),red=new THREE.MeshBasicMaterial({color:0xd8492c,toneMapped:false}),dark=new THREE.MeshBasicMaterial({color:0x1a1c1d});hand.translate(.026,0,0);hub.rotateX(Math.PI/2);this.own.push(hand,hub,red,dark);
    for(const x of [-.4,.4]){const g=new THREE.Group();g.position.set(x,.022,.005);const h=new THREE.Mesh(hand,red);g.add(h,new THREE.Mesh(hub,dark));turned.add(g);this.needles.push(g);}
    const pivots:Record<string,[number,number,number]>={power:[-.74,y+.06,z-.4],brake:[.74,y+.06,z-.4],horn:[-.3,y+.085,z-.47],light:[-.12,y+.08,z-.47]};
    for(const p of parts){const at=pivots[p.part];if(!at)continue;let g=this.parts.get(p.part);if(!g){g=new THREE.Group();g.position.set(...at);this.parts.set(p.part,g);this.root.add(g);}const m=new THREE.Mesh(p.geometry,p.material);m.position.set(-at[0],-at[1],-at[2]);g.add(m);}
  }
  press():void{this.horn=1;}
  /** `day` 0 to 1 dims the display at night so that it does not blind. */
  update(dt:number,r:CabReading,day:number):void{
    const [speed,fuel]=this.needles;const ease=(o:THREE.Object3D,axis:'x'|'z',goal:number,rate:number)=>{o.rotation[axis]=THREE.MathUtils.damp(o.rotation[axis],goal,rate,dt);};ease(speed!,'z',needleAngle(r.speed/DIAL),9);ease(fuel!,'z',needleAngle(r.fuel),5);
    const power=this.parts.get('power'),brake=this.parts.get('brake'),horn=this.parts.get('horn'),light=this.parts.get('light');if(power)ease(power,'x',r.notch*.19,14);if(brake)ease(brake,'x',r.brake?-.5:.35,12);if(light)light.rotation.x=r.lights?.45:-.45;this.horn=Math.max(0,this.horn-dt*2.2);if(horn)horn.scale.y=1-.55*Math.min(1,this.horn*1.6);
    this.face.color.setScalar(.62+.38*day);const blink=r.obstacle!==null&&Math.floor(performance.now()/260)%2===0,text=[Math.round(r.speed),r.notch,Math.round(r.fuel*50),r.brake,r.engine,r.lights,r.obstacle===null?'':Math.round(r.obstacle/5),blink,Math.round(r.mass),r.cars,r.stalled,r.language].join('|');if(text===this.text)return;this.text=text;this.paint(r,blink);this.texture.needsUpdate=true;
  }
  private paint(r:CabReading,blink:boolean):void{
    const c=this.canvas.getContext('2d')!,cs=r.language==='cs',font=(px:number,weight=600)=>{c.font=`${weight} ${px}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;};c.fillStyle='#17191a';c.fillRect(0,0,W,H);c.textBaseline='middle';
    const dial=(x:number,marks:readonly string[],unit:string,low:number)=>{const y=96,R=94;c.fillStyle='#ded8c4';c.beginPath();c.arc(x,y,R,0,7);c.fill();c.textAlign='center';for(let i=0;i<=30;i++){const v=i/30,a=needleAngle(v),big=i%5===0,k=Math.cos(a),s=-Math.sin(a);c.strokeStyle=v<low?'#b23a22':'#26282a';c.lineWidth=big?5:2;c.beginPath();c.moveTo(x+k*(R-5),y+s*(R-5));c.lineTo(x+k*(R-(big?22:14)),y+s*(R-(big?22:14)));c.stroke();}
      c.fillStyle='#26282a';font(24);marks.forEach((m,i)=>{const a=needleAngle(i/(marks.length-1));c.fillText(m,x+Math.cos(a)*(R-37),y-Math.sin(a)*(R-37)+1);});font(20,500);c.fillText(unit,x,y+R-22);};
    dial(512-402,['0','15','30','45','60','75','90'],'km/h',0);dial(512+402,cs?['0','½','P']:['E','½','F'],cs?'palivo':'fuel',.17);
    // Display: real speed large, the chosen step apart from it.
    c.fillStyle='#07130d';c.fillRect(306,0,412,194);const lit='#8df0a4',dim='#2d6a43';c.textAlign='right';c.fillStyle=lit;font(118,700);c.fillText(String(Math.round(r.speed)),470,72);font(28);c.textAlign='left';c.fillText('km/h',478,98);
    const steps=[4,3,2,1,0,-1,-2,-3];steps.forEach((s,i)=>{const y=14+i*22.4,on=s===r.notch,half=s>0?s<=r.notch:s<0?s>=r.notch:true;c.fillStyle=on?lit:half&&s?'#4fae69':dim;c.fillRect(640,y-8.5,66,17);c.fillStyle=on||half&&s?'#07130d':'#8bc79a';font(20,700);c.textAlign='center';c.fillText(s===0?'N':s>0?`▲${s}`:`▼${-s}`,673,y+1);});
    c.textAlign='left';font(23);c.fillStyle=lit;const state=!r.engine&&r.fuel<=0?(cs?'NÁDRŽ PRÁZDNÁ':'TANK EMPTY'):r.obstacle!==null?`${cs?'PŘEKÁŽKA':'OBSTACLE'} ${Math.round(r.obstacle/5)*5} m`:r.stalled?(cs?'PŘÍLIŠ TĚŽKÁ SOUPRAVA':'TRAIN TOO HEAVY'):r.brake?(cs?'BRZDA':'BRAKE'):r.notch===0?(cs?'NEUTRÁL':'NEUTRAL'):r.notch>0?`${cs?'VPŘED':'AHEAD'} ${r.notch}/4`:`${cs?'VZAD':'BACK'} ${-r.notch}/3`;if(r.obstacle!==null||r.stalled)c.fillStyle='#ffc04a';c.fillText(state,318,146);c.fillStyle='#5fbd79';font(21,500);c.fillText(`${Math.round(r.mass)} t · ${cs?'vozidel':'vehicles'} ${r.cars}`,318,175);
    const lamps:readonly (readonly [string,boolean,string,string])[]=[[cs?'MOTOR':'ENGINE',r.engine,'#6dff8c','#17341e'],[cs?'SVĚTLA':'LIGHTS',r.lights,'#d9ecff','#26303a'],[cs?'BRZDA':'BRAKE',r.brake,'#ff4b32','#3c1610'],[cs?'POZOR':'CAUTION',blink,'#ffb52e','#3b2a0c']];
    lamps.forEach(([name,on,color,off],i)=>{const x=322+i*104;c.fillStyle=on?color:off;c.beginPath();c.arc(x,215,13,0,7);c.fill();c.fillStyle='#b9b6a8';font(20,600);c.textAlign='left';c.fillText(name,x+19,216);});
  }
  dispose():void{for(const o of this.own)o.dispose();}
}

interface View{kind:VehicleKind;root:THREE.Group;levels:THREE.Group[];cab:Cab|null;load:THREE.Object3D|null;level:THREE.Object3D|null;lamps:{mesh:THREE.Mesh;end:1|-1;own:boolean}[];shown:number;cargo:string;goods:THREE.InstancedMesh[]}
/** Pictures of all vehicles: one group each, bogies and axles of all of them in shared instances. */
export class TrainStock{
  readonly root=new THREE.Group();ready=false;private readonly library=new Map<string,Part[][]>();private readonly views=new Map<number,View>();private readonly own:(THREE.Material|THREE.BufferGeometry)[]=[];private readonly gear:{mesh:THREE.InstancedMesh;lod:number;axle:boolean}[]=[];private readonly lens:{geometry:THREE.CircleGeometry;white:THREE.MeshBasicMaterial;red:THREE.MeshBasicMaterial;dark:THREE.MeshBasicMaterial};
  private readonly m=new THREE.Matrix4();private readonly t=new THREE.Matrix4();
  constructor(){this.root.name='Rolling stock';this.lens={geometry:new THREE.CircleGeometry(1,20),white:new THREE.MeshBasicMaterial({color:0xfff2d0,toneMapped:false}),red:new THREE.MeshBasicMaterial({color:0xff2a16,toneMapped:false}),dark:new THREE.MeshBasicMaterial({color:0x35342f})};this.own.push(this.lens.geometry,this.lens.white,this.lens.red,this.lens.dark);}
  async load(surfaces:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{
    const scene=await loadModelsV6('trains_v12'),made=await surfaces.apply([scene],'prop',wetness);for(const [slot,m] of made){this.own.push(m);if(slot==='glass'){const glass=cabGlass();this.own.push(glass);made.set(slot,glass);}else trainMaterial(m,slot);}
    scene.updateMatrixWorld(true);scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const [name,lod,slot,part='']=o.name.split('__') as [string,string,string,string?],level=Number(lod.slice(3)),geometry=o.geometry as THREE.BufferGeometry;geometry.applyMatrix4(o.matrixWorld);this.own.push(geometry);inCab(geometry,name as VehicleKind);const list=this.library.get(name)??[[],[],[]];list[level]!.push({geometry,material:made.get(slot)!,slot,part:part.replace(/\.\d+$/,'')});this.library.set(name,list);});
    for(const [name,axle] of [['bogie',false],['axle',true]] as const)this.library.get(name)?.forEach((parts,lod)=>{for(const p of parts){const mesh=new THREE.InstancedMesh(p.geometry,p.material,REACH*(axle?4:2));mesh.name=`${name} ${lod}`;mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=lod<2;mesh.receiveShadow=true;this.root.add(mesh);this.gear.push({mesh,lod,axle});}});this.ready=true;
  }
  /** Makes and removes pictures so that there is exactly one for every vehicle. */
  sync(cars:readonly Car[]):void{
    if(!this.ready)return;const live=new Set(cars.map(c=>c.id));for(const [id,v] of this.views)if(!live.has(id)){v.root.removeFromParent();v.cab?.dispose();v.goods.forEach(g=>g.dispose());this.views.delete(id);}for(const car of cars)if(!this.views.has(car.id))this.views.set(car.id,this.make(car.kind));
  }
  private make(kind:VehicleKind):View{
    const root=new THREE.Group(),view:View={kind,root,levels:[],cab:null,load:null,level:null,lamps:[],shown:-1,cargo:'',goods:[]},moving=new Set(['power','brake','horn','light']);root.name=`Vehicle ${kind}`;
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
  dispose():void{this.root.removeFromParent();for(const v of this.views.values()){v.cab?.dispose();v.goods.forEach(g=>g.dispose());}this.views.clear();for(const g of this.gear)g.mesh.dispose();for(const o of this.own)o.dispose();}
}
/** Marks what lies inside a cab: only there does the ceiling lamp shine. */
function inCab(geometry:THREE.BufferGeometry,kind:VehicleKind):void{
  const cab=STOCK[kind]?.engine?.cab;if(!cab||!VEHICLES.includes(kind))return;const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),w=STOCK[kind].width,out=new Float32Array(p.count),top=cab.floor+2.3;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),inside=Math.abs(x)<w-.055&&y>cab.floor-.01&&y<top&&z>cab.from+.055&&z<cab.to-.055,wall=n&&(Math.abs(x)>w-.09&&n.getX(i)*x>0||z>cab.to-.09&&n.getZ(i)>.5||z<cab.from+.09&&n.getZ(i)<-.5);out[i]=inside&&!wall?1:0;}
  geometry.setAttribute('cabin',new THREE.BufferAttribute(out,1));
}
