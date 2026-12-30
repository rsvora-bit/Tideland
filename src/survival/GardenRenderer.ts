import * as THREE from 'three';
import type {Station} from './stations';
import {CROP_IDS,GARDEN,gardenOf,isPlanter,plotAt,stageOf,type CropId} from './garden';

/** Metres to which each detail level of the plants is drawn; behind the last one only the planters are seen. */
const REACH=[13,38,95] as const;
/** Seconds between two looks at the planters; nothing of this happens in a frame without need. */
const LOOK=.25;
const ASSET:Readonly<Record<CropId,string>>={berries:'cropBerries',herbs:'cropHerbs',flax:'cropFlax'};
interface Shape{geometry:THREE.BufferGeometry;material:THREE.Material}
interface Item{shape:string;matrix:THREE.Matrix4;color:THREE.Color}

/** Soil and plants of all planters: one shared mesh per plant, stage, detail level and surface, rebuilt only when something grew, dried or came closer. */
export class GardenRenderer{
  readonly group=new THREE.Group();
  private readonly shapes=new Map<string,Shape[]>();private readonly meshes=new Map<string,THREE.InstancedMesh>();
  private readonly owned:{dispose():void}[]=[];private readonly wind={value:0};private readonly time={value:0};
  private next=0;private signature='';

  constructor(private readonly scene:THREE.Scene,models?:THREE.Object3D){
    this.group.name='Garden plants';scene.add(this.group);const swaying=new Map<THREE.Material,THREE.Material>();
    models?.updateMatrixWorld(true);models?.traverse(object=>{
      if(!(object instanceof THREE.Mesh)||Array.isArray(object.material)||!/^(crop|gardenSoil__)/.test(object.name))return;
      const [asset,lod]=object.name.split('__') as [string,string],key=`${asset}|${lod.slice(3)}`,base=object.material as THREE.Material,geometry=(object.geometry as THREE.BufferGeometry).clone().applyMatrix4(object.matrixWorld);this.owned.push(geometry);
      let material=base;if(asset!=='gardenSoil'){material=swaying.get(base)??this.sway(base);swaying.set(base,material);}
      this.shapes.set(key,[...this.shapes.get(key)??[],{geometry,material}]);object.visible=false;
    });
    if(!this.shapes.size)this.simple();
  }
  /** Plants bend with the wind, more at the top. */
  private sway(base:THREE.Material):THREE.Material{
    const material=base.clone(),before=base.onBeforeCompile,key=base.customProgramCacheKey.call(base);
    material.onBeforeCompile=(shader,renderer)=>{before.call(base,shader,renderer);shader.uniforms.uGardenTime=this.time;shader.uniforms.uGardenWind=this.wind;
      shader.vertexShader=`uniform float uGardenTime;uniform float uGardenWind;\n${shader.vertexShader}`.replace('#include <project_vertex>',`#ifdef USE_INSTANCING
  float gardenBend=max(0.,transformed.y);gardenBend*=gardenBend*(.05+uGardenWind*.22);float gardenPhase=uGardenTime*(1.5+uGardenWind)+instanceMatrix[3].x*2.7+instanceMatrix[3].z*1.9;
  transformed.x+=gardenBend*(sin(gardenPhase)+.45*sin(gardenPhase*2.3));transformed.z+=gardenBend*.6*cos(gardenPhase*.8);
#endif
#include <project_vertex>`);};
    material.customProgramCacheKey=()=>`garden-sway|${key}`;this.owned.push(material);return material;
  }
  /** Without the authored models the plants are plain cones, so that the garden stays usable. */
  private simple():void{
    const add=(key:string,geometry:THREE.BufferGeometry,color:number)=>{const material=new THREE.MeshStandardMaterial({color,roughness:1});this.owned.push(geometry,material);this.shapes.set(key,[{geometry,material}]);};
    for(let lod=0;lod<3;lod++){add(`gardenSoil|${lod}`,new THREE.BoxGeometry(.52,.05,.52).translate(0,-.025,0),0x4a3526);
      for(const id of CROP_IDS)for(let stage=0;stage<GARDEN.STAGES;stage++){const h=[.06,.2,.36,.44][stage]!;add(`${ASSET[id]}${stage+1}|${lod}`,new THREE.ConeGeometry(.06+stage*.04,h,6).translate(0,h/2,0),stage===3?{berries:0xa33a30,herbs:0xe6e2cc,flax:0xc9a552}[id]:0x56773a);}}
  }
  update(stations:readonly Station[],elapsed:number,eye:THREE.Vector3,wind:number):void{
    this.time.value=elapsed;this.wind.value+=(Math.min(1,Math.max(0,wind))-this.wind.value)*.05;
    if(elapsed>=this.next-LOOK*4&&elapsed<this.next)return;this.next=elapsed+LOOK;
    const near:{s:Station;lod:number}[]=[];let signature='';
    for(const s of stations){
      if(!isPlanter(s.kind))continue;const d=Math.hypot(s.position.x-eye.x,s.position.y-eye.y,s.position.z-eye.z),lod=REACH.findIndex(r=>d<r);if(lod<0)continue;const garden=gardenOf(s)!;near.push({s,lod});
      signature+=`${s.id}:${lod}:${s.position.x},${s.position.y},${s.position.z},${s.rotation}:${Math.round(garden.water*12)}:${garden.plots.map(p=>p?`${p.crop[0]}${stageOf(p.growth)}${Math.round(p.growth*30)}${Math.round(p.health*5)}`:'-').join('')};`;
    }
    if(signature===this.signature)return;this.signature=signature;this.rebuild(near);
  }
  private rebuild(near:readonly{s:Station;lod:number}[]):void{
    const items:Item[]=[],place=new THREE.Matrix4(),local=new THREE.Matrix4(),turn=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
    for(const {s,lod} of near){
      if(!isPlanter(s.kind))continue;const garden=gardenOf(s)!;place.compose(new THREE.Vector3(s.position.x,s.position.y,s.position.z),turn.setFromAxisAngle(up,s.rotation),new THREE.Vector3(1,1,1));
      garden.plots.forEach((plot,i)=>{
        const at=plotAt(s.kind as 'planterBox',i),dry=3.1-garden.water*1.5;
        items.push({shape:`gardenSoil|${lod}`,matrix:place.clone().multiply(local.makeTranslation(at.x,GARDEN.SOIL,at.z)),color:new THREE.Color(dry,dry*.97,dry*.90)});if(!plot)return;
        // Each plant has its own turn and size, and grows a little within its stage.
        const seed=(i*2.399+s.position.x*1.7+s.position.z)%6.283,stage=stageOf(plot.growth),within=stage===3?1:Math.min(1,plot.growth*3-stage),size=(.84+.16*within)*(.94+.1*Math.abs(Math.sin(seed*5)))*(.72+.28*plot.health);
        items.push({shape:`${ASSET[plot.crop]}${stage+1}|${lod}`,matrix:place.clone().multiply(local.compose(new THREE.Vector3(at.x,GARDEN.SOIL,at.z),turn.setFromAxisAngle(up,seed),new THREE.Vector3(size,size,size))),color:new THREE.Color(1,1,1).lerp(new THREE.Color(1.5,1.05,.5),1-plot.health)});
      });
    }
    const wanted=new Map<string,Item[]>();for(const item of items){const list=wanted.get(item.shape);if(list)list.push(item);else wanted.set(item.shape,[item]);}
    for(const [key,mesh] of this.meshes)if(!wanted.has(key.slice(0,key.lastIndexOf('|'))))mesh.visible=false;
    for(const [shape,list] of wanted)(this.shapes.get(shape)??[]).forEach((part,n)=>{
      const key=`${shape}|${n}`;let mesh=this.meshes.get(key);
      if(!mesh||mesh.instanceMatrix.count<list.length){if(mesh){this.group.remove(mesh);mesh.dispose();}mesh=new THREE.InstancedMesh(part.geometry,part.material,Math.max(9,Math.ceil(list.length*1.5)));mesh.name=`Garden ${key}`;mesh.receiveShadow=true;mesh.castShadow=!shape.startsWith('gardenSoil')&&!shape.endsWith('|2');mesh.matrixAutoUpdate=false;this.meshes.set(key,mesh);this.group.add(mesh);}
      list.forEach((item,i)=>{mesh.setMatrixAt(i,item.matrix);mesh.setColorAt(i,item.color);});mesh.count=list.length;mesh.visible=true;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true;mesh.computeBoundingSphere();
    });
  }
  stats():{meshes:number;instances:number}{let meshes=0,instances=0;for(const mesh of this.meshes.values())if(mesh.visible){meshes++;instances+=mesh.count;}return{meshes,instances};}
  dispose():void{this.scene.remove(this.group);for(const mesh of this.meshes.values())mesh.dispose();this.meshes.clear();for(const thing of this.owned)thing.dispose();this.owned.length=0;}
}
