import {SEA_LEVEL} from '../world/oceanSurface';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {CollisionBox} from '../physics/PhysicsWorld';
import {addModelsV6,loadModelsV6} from './envArt/modelsV6';
import {tubeLit} from './transport/underMaterial';
import {HINGES,EMPTY,Hinged,type HingedPart} from './hinged';
import {disposeObject3DResources} from './resourceOwnership';

export const CONTAINER_KINDS=['barrelBlue','barrelYellow','scrapPile','foodCrate','foodBag','redBarrel','supplyCrate','toolChest','medicalCase','sunkenChest'] as const;
export type ContainerKind=typeof CONTAINER_KINDS[number];
export interface ContainerView{id:string;kind:ContainerKind;x:number;y:number;z:number;yaw:number;shown:boolean;/** Emptied, with its lid up. */open?:boolean;/** Swims on the sea. */float?:boolean}
export interface ContainerHit{id:string;point:THREE.Vector3;normal:THREE.Vector3;distance:number}
export interface ContainerSolid{readonly half:readonly [number,number,number];readonly centreY:number;readonly shape:'cylinder'|'box'|'heap';/** Height of what cannot be walked through, when more than the body stands there. */readonly tall?:number}

/** Solid size of each kind, in metres, standing on y = 0. */
export const CONTAINER_SOLIDS:Readonly<Record<ContainerKind,ContainerSolid>>={
  barrelBlue:{half:[.3,.45,.3],centreY:.45,shape:'cylinder'},barrelYellow:{half:[.3,.45,.3],centreY:.45,shape:'cylinder'},
  scrapPile:{half:[1,.42,.86],centreY:.42,shape:'heap'},foodCrate:{half:[.39,.25,.28],centreY:.25,shape:'box'},foodBag:{half:[.30,.27,.20],centreY:.27,shape:'box'},
  redBarrel:{half:[.3,.45,.3],centreY:.45,shape:'cylinder',tall:1.2},supplyCrate:{half:[.65,.44,.42],centreY:.44,shape:'box'},toolChest:{half:[.45,.38,.26],centreY:.38,shape:'box'},medicalCase:{half:[.34,.165,.21],centreY:.165,shape:'box'},sunkenChest:{half:[.50,.36,.34],centreY:.36,shape:'box'},
};
/** Metres at which a kind changes to its middle and far model, and at which it is no longer drawn. */
const RANGE:Readonly<Record<ContainerKind,readonly [number,number,number]>>={barrelBlue:[14,42,190],barrelYellow:[14,42,190],scrapPile:[18,52,260],foodCrate:[11,30,120],foodBag:[9,26,90],redBarrel:[14,42,190],supplyCrate:[16,46,190],toolChest:[13,36,140],medicalCase:[9,28,100],sunkenChest:[12,30,90]};
/** Average colour of each surface: the far model is one draw without textures. */
const FAR:Readonly<Record<string,readonly [number,number,number]>>={wood:[.30,.23,.16],planks:[.36,.25,.15],steel:[.24,.25,.25],enamel:[.62,.62,.60],sheet:[.24,.13,.085],rust:[.24,.11,.06],canvas:[.46,.42,.33],concrete:[.32,.30,.27],leather:[.16,.11,.07],hide:[.40,.32,.24],plastic:[.035,.035,.038],glass:[.35,.42,.40]};
const FLAT:Readonly<Record<ContainerKind,number>>={barrelBlue:0x31566f,barrelYellow:0xa5792b,scrapPile:0x5e4231,foodCrate:0x7c6040,foodBag:0x65694a,redBarrel:0x8a2f22,supplyCrate:0x7a5c3a,toolChest:0x7e2a1e,medicalCase:0xb9bcae,sunkenChest:0x4a4a36};
/** Colours of the pieces of containers that are not plain boards. */
const FLAT_PIECES:Partial<Record<ContainerKind,readonly [number,number]>>={toolChest:[0x7e2a1e,0x55585a],medicalCase:[0xb9bcae,0x8a8d84],sunkenChest:[0x4a4a36,0x3a3426]};
const SHAKE=.32,BURST=1.5,FADE=.4,GRAVITY=9.8;

interface Entry extends ContainerView{hinged?:Hinged;shake:number;broken:boolean;proxy:THREE.Object3D|null;/** Metres the sea lifts it above its place in the plan, and how that water leans. */rise:number;lean:[number,number]}
interface Level{mesh:THREE.InstancedMesh;kind:ContainerKind;lod:number}
interface Piece{mesh:THREE.Mesh;velocity:THREE.Vector3;spin:THREE.Vector3;rest:number}
interface Burst{group:THREE.Group;pieces:Piece[];age:number}

/** Packed vertex data becomes plain floats, so parts can be merged. */
function plain(source:THREE.BufferGeometry,matrix:THREE.Matrix4):THREE.BufferGeometry{
  const out=new THREE.BufferGeometry();for(const [name,attribute] of Object.entries(source.attributes)){const n=attribute.itemSize,data=new Float32Array(attribute.count*n);for(let i=0;i<attribute.count;i++)for(let c=0;c<n;c++)data[i*n+c]=attribute.getComponent(i,c);out.setAttribute(name,new THREE.BufferAttribute(data,n));}
  if(source.index)out.setIndex(source.index.clone());return out.applyMatrix4(matrix);
}
function paint(geometry:THREE.BufferGeometry,r:number,g:number,b:number):THREE.BufferGeometry{const count=geometry.getAttribute('position').count,data=new Float32Array(count*4);for(let i=0;i<count;i++)data.set([r,g,b,1],i*4);geometry.setAttribute('color',new THREE.BufferAttribute(data,4));return geometry;}

/** Barrels, scrap heaps and food containers of the whole island: one instanced draw per surface and level of detail. */
export class LootContainers{
  /** What rays meet. Nothing of it is drawn, so it stays out of the scene the renderer walks through. */private readonly proxies=new THREE.Group();
  readonly root=new THREE.Group();private readonly entries=new Map<string,Entry>();private levels:Level[]=[];private readonly materials=new Map<string,THREE.Material>();private readonly bursts:Burst[]=[];
  private readonly fallback=new THREE.MeshStandardMaterial({name:'container far',vertexColors:true,roughness:.88});private readonly pieceMaterial=new THREE.MeshStandardMaterial({name:'container pieces',vertexColors:true,roughness:.8,side:THREE.DoubleSide});
  private readonly eye=new THREE.Vector3();private readonly drawnFrom=new THREE.Vector3(Infinity,0,0);private dirty=true;private disposed=false;private source:THREE.Object3D|null=null;private modelled=false;private near=new Map<ContainerKind,HingedPart[]>();private clock=0;
  private readonly dummy=new THREE.Object3D();private readonly inverse=new THREE.Matrix4();private readonly local=new THREE.Ray();
  constructor(scene:THREE.Scene,/** Height of the drawn sea, for whatever swims on it. */private readonly seaAt?:(x:number,z:number)=>number){this.root.name='Loot containers';tubeLit(this.fallback);scene.add(this.root);this.useFallback();}
  /** True once the authored models replaced the plain shapes. */
  get authored():boolean{return this.modelled;}
  /** Loads the pack; `applySurfaces` gives its slots their materials. On failure the plain shapes stay, so nothing solid is ever invisible. */
  async load(applySurfaces:(roots:THREE.Object3D[])=>Promise<unknown>):Promise<void>{
    let source:THREE.Object3D|null=null;
    try{source=await loadModelsV6('containers_v6');await addModelsV6(source,'containers_v9');await applySurfaces([source]);if(this.disposed){disposeObject3DResources(source);return;}this.useModels(source);}
    catch(error){if(source&&source!==this.source)disposeObject3DResources(source);if(!this.disposed)console.warn('Container models unavailable; keeping plain shapes.',error);}
  }
  sync(list:readonly ContainerView[]):void{
    const seen=new Set<string>();
    for(const view of list){seen.add(view.id);const entry=this.entries.get(view.id);
      if(!entry){this.entries.set(view.id,{...view,shake:0,broken:false,proxy:null,rise:0,lean:[0,0]});this.dirty=true;continue;}
      if(!view.shown)entry.broken=false;
      if(entry.kind!==view.kind||entry.x!==view.x||entry.y!==view.y||entry.z!==view.z||entry.yaw!==view.yaw||entry.shown!==view.shown||!!entry.open!==!!view.open){Object.assign(entry,{open:false},view);if(entry.proxy)this.placeProxy(entry);this.dirty=true;}
    }
    for(const [id,entry] of this.entries)if(!seen.has(id)){entry.proxy?.removeFromParent();this.entries.delete(id);this.dirty=true;}
  }
  /** Short shake after a blow. */
  hit(id:string):void{const entry=this.entries.get(id);if(entry&&this.visible(entry))entry.shake=SHAKE;}
  /** Hides the container and throws its pieces about; they are gone after 1.5 s. It stays hidden until `sync` reports it hidden and then shown again. */
  break(id:string):void{const entry=this.entries.get(id);if(!entry||!this.visible(entry))return;entry.broken=true;entry.shake=0;this.dirty=true;this.burst(entry);}
  /** Object for the interaction system: a ray meets the solid shape, `userData.containerId` names the container. */
  objectFor(id:string):THREE.Object3D|null{
    const entry=this.entries.get(id);if(!entry)return null;if(entry.proxy)return entry.proxy;
    const proxy=new THREE.Object3D();proxy.name=`Container ${id}`;proxy.userData.containerId=id;entry.proxy=proxy;
    proxy.raycast=(caster,hits)=>{const hit=this.visible(entry)?this.meet(entry,caster.ray,caster.far):null;if(hit&&hit.distance>=caster.near)hits.push({distance:hit.distance,point:hit.point,normal:hit.normal,object:proxy});};
    this.placeProxy(entry);this.proxies.add(proxy);return proxy;
  }
  /** Nearest shown container along the ray. */
  raycast(ray:THREE.Ray,far:number):ContainerHit|null{let best:ContainerHit|null=null;for(const entry of this.entries.values()){if(!this.visible(entry))continue;const hit=this.meet(entry,ray,best?.distance??far);if(hit)best=hit;}return best;}
  solids():Readonly<Record<ContainerKind,ContainerSolid>>{return CONTAINER_SOLIDS;}
  /** Collision of one container in world space, null while it is hidden. Physics uses the convex pieces, quick tests the box. */
  box(id:string):CollisionBox|null{const entry=this.entries.get(id);return entry&&this.visible(entry)?containerBox({...entry,y:entry.y+entry.rise}):null;}
  /** How high the sea carries a container now, above its place in the plan. */
  riseOf(id:string):number{return this.entries.get(id)?.rise??0;}
  /** Follows the swell: a crate is longer than a ripple, so it takes the height and the slope of the water over its own length, a little late. */
  private swim(entry:Entry,dt:number):void{
    if(!this.seaAt)return;const {x,z}=entry,r=.9,h=this.seaAt(x,z),a=(this.seaAt(x+r,z)-this.seaAt(x-r,z))/(2*r),b=(this.seaAt(x,z+r)-this.seaAt(x,z-r))/(2*r),k=entry.lean[0]===0&&entry.lean[1]===0&&entry.rise===0?1:1-Math.exp(-dt*3.5),c=Math.cos(entry.yaw),s=Math.sin(entry.yaw);
    entry.rise+=(h-SEA_LEVEL-entry.rise)*k;entry.lean[0]+=(-(a*s+b*c)-entry.lean[0])*k;entry.lean[1]+=((a*c-b*s)-entry.lean[1])*k;if(entry.proxy)this.placeProxy(entry);
  }
  update(dt:number,camera?:THREE.Vector3):void{
    if(camera)this.eye.copy(camera);
    for(const entry of this.entries.values())if(entry.shake>0){entry.shake=Math.max(0,entry.shake-dt);this.dirty=true;}
    this.clock+=dt;for(const entry of this.entries.values()){
      if(entry.float&&this.visible(entry)&&Math.hypot(entry.x-this.eye.x,entry.z-this.eye.z)<90){this.swim(entry,dt);this.dirty=true;}
      const wanted=!!entry.open&&this.visible(entry)&&this.modelled&&this.near.has(entry.kind);
      if(wanted&&!entry.hinged){entry.hinged=new Hinged(this.near.get(entry.kind)!,HINGES[entry.kind]!);this.root.add(entry.hinged.group);this.dirty=true;}
      else if(!wanted&&entry.hinged){entry.hinged.dispose();delete entry.hinged;this.dirty=true;}
      if(entry.hinged){entry.hinged.update(dt);entry.hinged.group.matrixAutoUpdate=false;entry.hinged.group.matrix.copy(this.matrix(entry));}
    }
    if(this.dirty||this.eye.distanceToSquared(this.drawnFrom)>1)this.arrange();
    for(let i=this.bursts.length-1;i>=0;i--){const burst=this.bursts[i]!;burst.age+=dt;
      if(burst.age>=BURST){this.clearBurst(burst);this.bursts.splice(i,1);continue;}
      const size=Math.min(1,(BURST-burst.age)/FADE);
      for(const piece of burst.pieces){const p=piece.mesh.position;piece.velocity.y-=GRAVITY*dt;p.addScaledVector(piece.velocity,dt);if(p.y<piece.rest){p.y=piece.rest;piece.velocity.y=Math.abs(piece.velocity.y)*.28;piece.velocity.x*=.55;piece.velocity.z*=.55;piece.spin.multiplyScalar(.45);}piece.mesh.rotation.x+=piece.spin.x*dt;piece.mesh.rotation.y+=piece.spin.y*dt;piece.mesh.rotation.z+=piece.spin.z*dt;piece.mesh.scale.setScalar(size);}
    }
  }
  get stats():{shown:number;drawn:number;bursts:number;draws:number}{const drawn=new Map<string,number>();for(const level of this.levels)drawn.set(`${level.kind}${level.lod}`,level.mesh.count);return {shown:[...this.entries.values()].filter(entry=>this.visible(entry)).length,drawn:[...drawn.values()].reduce((sum,n)=>sum+n,0),bursts:this.bursts.length,draws:this.levels.filter(level=>level.mesh.count>0).length};}
  dispose():void{
    if(this.disposed)return;this.disposed=true;for(const burst of this.bursts)this.clearBurst(burst);this.bursts.length=0;for(const entry of this.entries.values())entry.hinged?.dispose();this.clearLevels();
    if(this.source)disposeObject3DResources(this.source);for(const material of this.materials.values())material.dispose();this.materials.clear();this.fallback.dispose();this.pieceMaterial.dispose();this.entries.clear();this.root.clear();this.root.removeFromParent();
  }

  private visible(entry:Entry):boolean{return entry.shown&&!entry.broken;}
  private placeProxy(entry:Entry):void{entry.proxy!.position.set(entry.x,entry.y+entry.rise,entry.z);entry.proxy!.rotation.y=entry.yaw;entry.proxy!.updateMatrixWorld(true);}
  private clearLevels():void{for(const {mesh} of this.levels){mesh.removeFromParent();mesh.geometry.dispose();mesh.dispose();}this.levels=[];}
  private add(kind:ContainerKind,lod:number,geometry:THREE.BufferGeometry,material:THREE.Material,shadow:boolean):void{
    const mesh=new THREE.InstancedMesh(geometry,material,16);mesh.name=`Container ${kind} lod${lod}`;mesh.count=0;mesh.visible=false;mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.raycast=()=>{};this.root.add(mesh);this.levels.push({mesh,kind,lod});
  }
  /**
   * Shut containers are drawn as instances, an opened chest and flying pieces as single meshes, and that is another shader of the same material.
   * One hidden mesh of every such kind stands here from the start, so that the shaders are made while the game loads and not at the first chest: that stopped the game for up to two seconds.
   */
  private rehearse():void{
    const group=new THREE.Group(),seen=new Set<string>();group.name='Containers ahead';group.visible=false;group.position.y=-4000;
    const one=(geometry:THREE.BufferGeometry,material:THREE.Material,shadow:boolean):void=>{const key=`${material.uuid}|${shadow}|${Object.keys(geometry.attributes).sort().join()}`;if(seen.has(key))return;seen.add(key);const mesh=new THREE.Mesh(geometry,material);mesh.name='Container ahead';mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.raycast=()=>{};group.add(mesh);};
    for(const parts of this.near.values())for(const part of parts)one(part.geometry,part.material,part.shadow);
    const plate=new THREE.BoxGeometry(.1,.1,.1);one(plate,EMPTY,false);one(paint(plate.clone(),1,1,1),this.pieceMaterial,true);this.root.add(group);
  }
  private useModels(source:THREE.Object3D):void{
    source.updateMatrixWorld(true);const far=new Map<ContainerKind,THREE.BufferGeometry[]>(),near:[ContainerKind,number,THREE.BufferGeometry,THREE.Material,string][]=[];
    source.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const [kind,level,slot]=object.name.split('__') as [ContainerKind,string,string],lod=Number(level.slice(3)),geometry=plain(object.geometry as THREE.BufferGeometry,object.matrixWorld);
      if(!CONTAINER_KINDS.includes(kind))return;
      if(lod<2){near.push([kind,lod,geometry,object.material as THREE.Material,slot]);return;}
      const tint=FAR[slot]??[.3,.3,.3],color=geometry.getAttribute('color'),data=new Float32Array(color.count*4);for(let i=0;i<color.count;i++){for(let c=0;c<3;c++)data[i*4+c]=color.getComponent(i,c)*2*tint[c]!;data[i*4+3]=1;}geometry.setAttribute('color',new THREE.BufferAttribute(data,4));geometry.deleteAttribute('uv');far.set(kind,[...(far.get(kind)??[]),geometry]);
    });
    if(CONTAINER_KINDS.some(kind=>!far.has(kind)||!near.some(part=>part[0]===kind)))throw new Error('Container pack is incomplete');
    for(const [kind,lod,geometry,material,slot] of near)if(lod===0&&HINGES[kind])this.near.set(kind,[...this.near.get(kind)??[],{geometry,material,slot,shadow:slot!=='glass'}]);
    this.clearLevels();for(const [kind,lod,geometry,material,slot] of near){this.materials.set(slot,material);tubeLit(material);this.add(kind,lod,geometry,material,slot!=='glass'&&lod===0||slot==='enamel'||slot==='planks'||slot==='sheet'||slot==='canvas');}
    for(const [kind,parts] of far){const merged=mergeGeometries(parts,false);parts.forEach(part=>part.dispose());if(!merged)throw new Error(`Container ${kind} far model is inconsistent`);this.add(kind,2,merged,this.fallback,false);}
    source.traverse(object=>{if(object instanceof THREE.Mesh)(object.geometry as THREE.BufferGeometry).dispose();});this.rehearse();this.modelled=true;this.dirty=true;
  }
  /** Plain shapes of the right size and colour; also what shows while the models load. */
  private useFallback():void{
    const color=new THREE.Color();
    for(const kind of CONTAINER_KINDS){const solid=CONTAINER_SOLIDS[kind],[w,h,d]=solid.half,geometry=solid.shape==='cylinder'?new THREE.CylinderGeometry(w,w,h*2,14):solid.shape==='heap'?new THREE.SphereGeometry(1,10,5,0,Math.PI*2,0,Math.PI/2).scale(w,h*2,d):new THREE.BoxGeometry(w*2,h*2,d*2);
      if(solid.shape!=='heap')geometry.translate(0,solid.centreY,0);color.set(FLAT[kind]);this.add(kind,-1,paint(geometry,color.r,color.g,color.b),this.fallback,true);}
  }
  private arrange():void{
    this.dirty=false;this.drawnFrom.copy(this.eye);const buckets=new Map<string,Entry[]>();
    for(const entry of this.entries.values()){if(!this.visible(entry)||entry.hinged)continue;const distance=Math.hypot(entry.x-this.eye.x,entry.y-this.eye.y,entry.z-this.eye.z),range=RANGE[entry.kind];if(distance>range[2])continue;const lod=this.modelled?distance<range[0]?0:distance<range[1]?1:2:-1,key=`${entry.kind}${lod}`,bucket=buckets.get(key);if(bucket)bucket.push(entry);else buckets.set(key,[entry]);}
    for(const level of this.levels){const list=buckets.get(`${level.kind}${level.lod}`)??[],{mesh}=level;
      if(list.length>mesh.instanceMatrix.count){mesh.dispose();mesh.instanceMatrix=new THREE.InstancedBufferAttribute(new Float32Array(Math.ceil(list.length*1.5)*16),16);}
      list.forEach((entry,i)=>mesh.setMatrixAt(i,this.matrix(entry)));mesh.count=list.length;mesh.visible=list.length>0;mesh.instanceMatrix.needsUpdate=true;}
  }
  private matrix(entry:Entry):THREE.Matrix4{
    const left=entry.shake/SHAKE,time=SHAKE-entry.shake,sway=entry.kind==='scrapPile'?.012:.055;this.dummy.position.set(entry.x,entry.y+entry.rise,entry.z);
    this.dummy.rotation.set(Math.sin(time*58)*sway*left*left,entry.yaw,Math.cos(time*47)*sway*left*left*(left>0?1:0),'YXZ');if(entry.float){const t=this.clock,p=entry.x*.7+entry.z*.3;this.dummy.position.y+=Math.sin(t*.95+p)*.055;this.dummy.rotation.x+=.05+entry.lean[0]+Math.sin(t*.8+p)*.06;this.dummy.rotation.z+=.07+entry.lean[1]+Math.cos(t*.67+p*1.7)*.07;}this.dummy.updateMatrix();return this.dummy.matrix;
  }
  private meet(entry:Entry,ray:THREE.Ray,far:number):ContainerHit|null{
    const solid=CONTAINER_SOLIDS[entry.kind],[w,h,d]=solid.half,reach=far+Math.max(w,d)+h*2;if((entry.x-ray.origin.x)**2+(entry.y+entry.rise-ray.origin.y)**2+(entry.z-ray.origin.z)**2>reach*reach)return null;
    this.dummy.position.set(entry.x,entry.y+entry.rise,entry.z);this.dummy.rotation.set(0,entry.yaw,0);this.dummy.updateMatrix();const matrix=this.dummy.matrix.clone();this.local.copy(ray).applyMatrix4(this.inverse.copy(matrix).invert());
    const o=this.local.origin,v=this.local.direction,normal=new THREE.Vector3();let at=Infinity;
    if(solid.shape==='box'){at=slab(o,v,[-w,0,-d],[w,h*2,d],normal);}
    else if(solid.shape==='cylinder'){
      const a=v.x*v.x+v.z*v.z,b=o.x*v.x+o.z*v.z,c=o.x*o.x+o.z*o.z-w*w,disc=b*b-a*c;
      if(a>1e-9&&disc>=0){const t=(-b-Math.sqrt(disc))/a,y=o.y+v.y*t;if(t>=0&&y>=0&&y<=h*2){at=t;normal.set(o.x+v.x*t,0,o.z+v.z*t).normalize();}}
      if(Math.abs(v.y)>1e-9){const top=v.y<0?h*2:0,t=(top-o.y)/v.y;if(t>=0&&t<at&&(o.x+v.x*t)**2+(o.z+v.z*t)**2<=w*w){at=t;normal.set(0,v.y<0?1:-1,0);}}
    }else{ // half ellipsoid standing on the ground
      const sx=1/w,sy=1/(h*2),sz=1/d,ox=o.x*sx,oy=o.y*sy,oz=o.z*sz,vx=v.x*sx,vy=v.y*sy,vz=v.z*sz,a=vx*vx+vy*vy+vz*vz,b=ox*vx+oy*vy+oz*vz,c=ox*ox+oy*oy+oz*oz-1,disc=b*b-a*c;
      if(disc>=0){const t=(-b-Math.sqrt(disc))/a;if(t>=0&&o.y+v.y*t>=0){at=t;normal.set((ox+vx*t)*sx,(oy+vy*t)*sy,(oz+vz*t)*sz).normalize();}}
    }
    if(!(at<=far))return null;return {id:entry.id,point:ray.at(at,new THREE.Vector3()),normal:normal.transformDirection(matrix),distance:at};
  }
  private burst(entry:Entry):void{
    const group=new THREE.Group(),pieces:Piece[]=[];group.name=`Container pieces ${entry.id}`;group.position.set(entry.x,entry.y+entry.rise,entry.z);group.rotation.y=entry.yaw;let seed=0;for(const char of entry.id)seed=(Math.imul(seed,31)+char.charCodeAt(0))>>>0;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},color=new THREE.Color();
    const piece=(geometry:THREE.BufferGeometry,hex:number,x:number,y:number,z:number,ry:number,speed:number)=>{color.set(hex);const shade=.75+random()*.45,mesh=new THREE.Mesh(paint(geometry,color.r*shade,color.g*shade,color.b*shade),this.pieceMaterial);mesh.position.set(x,y,z);mesh.rotation.set((random()-.5)*.5,ry,(random()-.5)*.5);mesh.castShadow=true;mesh.receiveShadow=true;mesh.raycast=()=>{};group.add(mesh);const out=Math.atan2(z,x)+(random()-.5)*.7;pieces.push({mesh,velocity:new THREE.Vector3(Math.cos(out)*speed*(.6+random()*.7),1.3+random()*2.1,Math.sin(out)*speed*(.6+random()*.7)),spin:new THREE.Vector3((random()-.5)*13,(random()-.5)*9,(random()-.5)*13),rest:.04});};
    if(entry.kind==='barrelBlue'||entry.kind==='barrelYellow'||entry.kind==='redBarrel'){const base=FLAT[entry.kind],rust=0x5a3320;
      for(let i=0;i<6;i++)for(const y of [.24,.66]){const turn=(i+(y>.5?.5:0))/6*Math.PI*2;piece(new THREE.CylinderGeometry(.29,.29,.36+random()*.08,4,1,true,-.5,.95).translate(0,0,-.29),random()<.22?rust:base,Math.sin(turn)*.29,y,Math.cos(turn)*.29,turn,1.7);}
      piece(new THREE.CylinderGeometry(.27,.27,.014,14),base,.02,.9,0,0,.7);piece(new THREE.TorusGeometry(.29,.013,5,16,3.6),rust,0,.6,.05,0,1.2);for(let i=0;i<5;i++)piece(new THREE.BoxGeometry(.05+random()*.05,.015,.04+random()*.05),rust,(random()-.5)*.4,.3+random()*.5,(random()-.5)*.4,0,2.4);
    }else if(entry.kind==='foodBag'){for(let i=0;i<7;i++)piece(new THREE.PlaneGeometry(.18+random()*.12,.14+random()*.12,2,2),FLAT.foodBag,(random()-.5)*.34,.1+random()*.3,(random()-.5)*.2,random()*6,1.1);for(let i=0;i<4;i++)piece(new THREE.CylinderGeometry(.036,.036,.1,9),[0x8c3526,0xb98a35,0x8f908a,0x486a55][i]!,(random()-.5)*.3,.15+random()*.2,(random()-.5)*.2,0,1.4);
    }else{const heap=entry.kind==='scrapPile',n=heap?16:14;for(let i=0;i<n;i++){const hex=heap?[0x6e3f28,0x4b4d4c,0x5a3320,0x3f5550][i%4]!:FLAT_PIECES[entry.kind]?.[i%2]??[0x7c6040,0x8d6f4a,0x695038][i%3]!;piece(heap?new THREE.BoxGeometry(.12+random()*.3,.02+random()*.03,.08+random()*.2):new THREE.BoxGeometry(.24+random()*.4,.018,.07+random()*.05),hex,(random()-.5)*(heap?1.4:.6),.1+random()*.4,(random()-.5)*(heap?1.1:.4),random()*6,1.7);}
      if(entry.kind==='foodCrate')for(let i=0;i<5;i++)piece(new THREE.CylinderGeometry(.036,.036,.1,9),[0x8c3526,0xb98a35,0x8f908a,0x486a55,0x385464][i]!,(random()-.5)*.5,.3,(random()-.5)*.3,0,1.3);}
    this.root.add(group);this.bursts.push({group,pieces,age:0});
  }
  private clearBurst(burst:Burst):void{for(const {mesh} of burst.pieces)mesh.geometry.dispose();burst.group.removeFromParent();}
}
function slab(o:THREE.Vector3,v:THREE.Vector3,min:readonly [number,number,number],max:readonly [number,number,number],normal:THREE.Vector3):number{
  let near=-Infinity,far=Infinity,axis=0;const from=[o.x,o.y,o.z],along=[v.x,v.y,v.z];
  for(let i=0;i<3;i++){if(Math.abs(along[i]!)<1e-9){if(from[i]!<min[i]!||from[i]!>max[i]!)return Infinity;continue;}const a=(min[i]!-from[i]!)/along[i]!,b=(max[i]!-from[i]!)/along[i]!,lo=Math.min(a,b),hi=Math.max(a,b);if(lo>near){near=lo;axis=i;}far=Math.min(far,hi);}
  if(near>far||near<0)return Infinity;normal.set(0,0,0).setComponent(axis,-Math.sign(along[axis]!));return near;
}
/** Collision of one container: a box for quick tests and an exact convex piece for physics. */
export function containerBox(view:Pick<ContainerView,'kind'|'x'|'y'|'z'|'yaw'>):CollisionBox{
  const solid=CONTAINER_SOLIDS[view.kind],[w,,d]=solid.half,h=solid.tall?solid.tall/2:solid.half[1],cos=Math.cos(view.yaw),sin=Math.sin(view.yaw),box:CollisionBox={position:{x:view.x,y:view.y+(solid.tall?h:solid.centreY),z:view.z},halfExtents:{x:w,y:h,z:d},rotation:view.yaw};
  if(solid.shape==='box')return box;
  const points:number[]=[],n=solid.shape==='cylinder'?12:9,rings:readonly (readonly [number,number])[]=solid.shape==='cylinder'?[[1,0],[1,1]]:[[1,0],[.84,.5],[.34,1]];
  for(const [r,t] of rings)for(let i=0;i<n;i++){const a=i/n*Math.PI*2,x=Math.cos(a)*w*r,z=Math.sin(a)*d*r;points.push(view.x+x*cos+z*sin,view.y+h*2*t,view.z-x*sin+z*cos);}
  box.hulls=[new Float32Array(points)];return box;
}
