import * as THREE from 'three';
import {BIKE,type Bike,type BikeMotion} from '../../world/bicycle';
import {loadModelsV6} from '../envArt/modelsV6';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {trainMaterial} from '../transport/underMaterial';

type V=readonly [number,number,number];
/** Pivots of build_bike_v15.py. The bar turns about the slanting head tube. */
const PIVOT:Readonly<Record<string,V>>={steer:[0,.865,-.355],hands:[0,.865,-.355],wheelF:[0,.335,-.555],wheelR:[0,.335,.505],crank:[0,.285,.085],thighL:[-.10,.96,.24],thighR:[.10,.96,.24],shinL:[-.10,.53,.24],shinR:[.10,.53,.24]};
const HEAD=new THREE.Vector3(0,.200,.065).normalize(),LOD=[14,45,220] as const,THIGH=.43,SHIN=.465,PEDAL=.165;
interface View{root:THREE.Group;levels:THREE.Group[];pivots:Map<string,THREE.Group>;rider:THREE.Object3D[];shown:number}
/** Pictures of the bicycles, with the hands and legs of whoever rides one. */
export class BikeView{
  readonly root=new THREE.Group();private ready=false;private readonly parts:{geometry:THREE.BufferGeometry;material:THREE.Material;part:string;slot:string}[][]=[[],[],[]];private readonly own:(THREE.Material|THREE.BufferGeometry)[]=[];private readonly views=new Map<string,View>();
  constructor(){this.root.name='Bicycles';}
  async load(surfaces:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{
    const scene=await loadModelsV6('bike_v15'),made=await surfaces.apply([scene],'prop',wetness);for(const [slot,m] of made){this.own.push(m);trainMaterial(m,slot);}
    scene.updateMatrixWorld(true);scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const [,lod,slot,part='']=o.name.split('__') as [string,string,string,string?],geometry=o.geometry as THREE.BufferGeometry;geometry.applyMatrix4(o.matrixWorld);this.own.push(geometry);this.parts[Number(lod.slice(3))]!.push({geometry,material:made.get(slot)!,slot,part:part.replace(/\.\d+$/,'')});});this.ready=true;
  }
  /** Both gloves of the rider, in the frame of the bicycle. */
  get gloves():{geometry:THREE.BufferGeometry;material:THREE.Material}[]{return this.parts[0]!.filter(p=>p.part==='hands');}
  sync(list:readonly Bike[]):void{if(!this.ready)return;const live=new Set(list.map(b=>b.id));for(const [id,v] of this.views)if(!live.has(id)){v.root.removeFromParent();this.views.delete(id);}for(const b of list)if(!this.views.has(b.id))this.views.set(b.id,this.make());}
  private make():View{
    const root=new THREE.Group(),v:View={root,levels:[],pivots:new Map(),rider:[],shown:-1};root.name='Bicycle';
    this.parts.forEach((parts,lod)=>{const g=new THREE.Group(),hubOf=(name:string):THREE.Group=>{const key=`${lod}:${name}`;let hub=v.pivots.get(key);if(hub)return hub;hub=new THREE.Group();v.pivots.set(key,hub);const at=PIVOT[name]!;if(name==='wheelF'||name==='hands'){const steer=PIVOT.steer!;hub.position.set(at[0]-steer[0],at[1]-steer[1],at[2]-steer[2]);hubOf('steer').add(hub);}else{hub.position.set(...at);g.add(hub);}if(/^(hands|thigh|shin)/.test(name)){v.rider.push(hub);hub.visible=false;}return hub;};
      for(const p of parts){const mesh=new THREE.Mesh(p.geometry,p.material);mesh.castShadow=lod<2&&!/^(hands|thigh|shin)/.test(p.part);mesh.receiveShadow=true;const at=PIVOT[p.part];if(!at){g.add(mesh);continue;}mesh.position.set(-at[0],-at[1],-at[2]);hubOf(p.part).add(mesh);}
      g.visible=false;root.add(g);v.levels.push(g);});
    this.root.add(root);return v;
  }
  place(b:Bike,at:THREE.Vector3,turn:THREE.Quaternion,m:BikeMotion,eye:THREE.Vector3,ridden:boolean):void{
    const v=this.views.get(b.id);if(!v)return;v.root.position.copy(at);v.root.quaternion.copy(turn);const d=at.distanceTo(eye),lod=d<LOD[0]?0:d<LOD[1]?1:d<LOD[2]?2:-1;if(lod!==v.shown){v.shown=lod;v.levels.forEach((g,i)=>{g.visible=i===lod;});v.root.visible=lod>=0;}if(lod<0)return;
    const hub=(name:string)=>v.pivots.get(`${lod}:${name}`);hub('steer')?.quaternion.setFromAxisAngle(HEAD,-m.steer);for(const w of ['wheelF','wheelR'])hub(w)?.rotation.set(-m.roll,0,0);hub('crank')?.rotation.set(-m.crank,0,0);for(const o of v.rider)o.visible=ridden;if(!ridden||lod)return;
    // Two bones from the hip to the ankle above the pedal; the knee points ahead.
    for(const [n,s] of [['L',-1],['R',1]] as const){const thigh=hub(`thigh${n}`),shin=hub(`shin${n}`);if(!thigh||!shin)continue;const hip=PIVOT[`thigh${n}`]!,a=-m.crank,py=PIVOT.crank![1]+Math.cos(a)*s*PEDAL,pz=PIVOT.crank![2]+Math.sin(a)*s*PEDAL,/* the ankle lies above and behind the ball of the foot */ay=py+.075,az=pz+.115,dy=ay-hip[1],dz=az-hip[2],l=Math.min(THIGH+SHIN-.004,Math.hypot(dy,dz)),down=Math.atan2(-dz,-dy),bend=Math.acos(Math.max(-1,Math.min(1,(THIGH*THIGH+l*l-SHIN*SHIN)/(2*THIGH*l)))),lift=down+bend;
      thigh.rotation.x=lift;const ky=hip[1]-Math.cos(lift)*THIGH,kz=hip[2]-Math.sin(lift)*THIGH;shin.position.set(hip[0],ky,kz);shin.rotation.x=Math.atan2(-(az-kz),-(ay-ky));}
  }
  dispose():void{this.root.removeFromParent();for(const o of this.own)o.dispose();this.views.clear();}
}
export const bikeEye=BIKE.EYE;
