import * as THREE from 'three';
import type {DroppedItem} from '../core/types';

type ItemModels=()=>Promise<THREE.Object3D>;
/** Metres at which a lying item changes its level of detail. */
const ITEM_LODS=[0,6,14] as const;

/** Cartridges in their true size are lost in the grass; lying about they are shown larger. */
const LYING_SCALE:Readonly<Record<string,number>>={pistolAmmo:2.2,shotgunShells:1.7,rifleAmmo:1.7};
/** Dropped stacks. Items with an authored model show it; the bag stays for the rest and while the models load. */
export class WorldItems {
  readonly root=new THREE.Group();readonly objects=new Map<string,THREE.Group>();private mat=new THREE.MeshStandardMaterial({color:'#bbb093',roughness:1});private strapMat=new THREE.MeshStandardMaterial({color:'#625b47',roughness:.92});
  private models?:THREE.Object3D;private requested=false;private disposed=false;private readonly items=new Map<string,string>();
  /** `loadModels` runs once, at the first drop, so a world without drops loads nothing. */
  constructor(scene:THREE.Scene,private readonly loadModels?:ItemModels){scene.add(this.root);}
  sync(drops:DroppedItem[]){const ids=new Set(drops.map(d=>d.id));for(const [id,g]of this.objects)if(!ids.has(id)){g.removeFromParent();this.clear(g);this.objects.delete(id);this.items.delete(id);}
    for(const d of drops){if(this.objects.has(d.id))continue;const g=new THREE.Group();g.position.set(d.position.x,d.position.y,d.position.z);g.rotation.y=this.yaw(d.id);this.items.set(d.id,d.stack.itemId);this.fill(g,d.id);this.root.add(g);this.objects.set(d.id,g);}
    if(drops.length)this.request();
  }
  /** Where the items lie now. */
  *places():Iterable<THREE.Vector3>{for(const g of this.objects.values())yield g.position;}
  /** Heading an item was given when it was dropped; its body starts with the same one. */
  yaw(id:string):number{return [...id].reduce((hash,char)=>(hash*31+char.charCodeAt(0))%628,7)/100;}
  /** Moves an item with its body. The model stands on the origin of its group. */
  place(id:string,position:THREE.Vector3,rotation:THREE.Quaternion){const g=this.objects.get(id);if(!g)return;g.position.copy(position);g.quaternion.copy(rotation);}
  /** A copy of an item model for other uses, such as an arrow in flight; null until the models are loaded. */
  model(itemId:string):THREE.Object3D|null{this.request();const lod=this.itemModel(itemId);if(!lod)return null;lod.position.y=0;return lod;}
  private request(){
    if(this.requested||!this.loadModels)return;this.requested=true;
    this.loadModels().then(models=>{if(this.disposed){disposeGeometries(models);return;}models.updateMatrixWorld(true);this.models=models;for(const [id,g] of this.objects){this.clear(g);this.fill(g,id);}})
      .catch(error=>console.warn('V4 item models unavailable; dropped items keep the bag.',error));
  }
  private fill(g:THREE.Group,id:string){
    const lod=this.itemModel(this.items.get(id)!);
    if(lod){const scale=LYING_SCALE[this.items.get(id)!]??1;lod.scale.setScalar(scale);lod.position.y*=scale;g.add(lod);}
    else{const bag=new THREE.Mesh(new THREE.DodecahedronGeometry(.18,1),this.mat);bag.scale.set(1,.65,.85);bag.position.y=.12;bag.castShadow=true;bag.userData.ownGeometry=true;g.add(bag);const strap=new THREE.Mesh(new THREE.BoxGeometry(.025,.22,.30),this.strapMat);strap.position.y=.13;strap.userData.ownGeometry=true;g.add(strap);}
    // Small things are hard to point at: aiming close to one is enough.
    const near=new THREE.Vector3(),at=new THREE.Vector3(),sphere=new THREE.Sphere(at,.2);g.raycast=(ray,hits)=>{at.setFromMatrixPosition(g.matrixWorld);at.y+=.1;if(!ray.ray.intersectSphere(sphere,near))return;const distance=near.distanceTo(ray.ray.origin);if(distance>=ray.near&&distance<=ray.far)hits.push({distance,point:near.clone(),object:g});};g.traverse(o=>{o.userData.dropId=id;});
  }
  private itemModel(itemId:string):THREE.LOD|null{
    if(!this.models)return null;const lod=new THREE.LOD(),bounds=new THREE.Box3();
    for(const [index,distance] of ITEM_LODS.entries()){
      const level=new THREE.Group(),prefix=`${itemId}__lod${index}__`;
      this.models.traverse(object=>{if(!(object instanceof THREE.Mesh)||!object.name.startsWith(prefix))return;const mesh=new THREE.Mesh(object.geometry,object.material);mesh.name=object.name;object.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale);mesh.castShadow=index===0;mesh.receiveShadow=true;level.add(mesh);if(index===0)bounds.expandByObject(mesh);});
      if(!level.children.length)return null;lod.addLevel(level,distance);
    }
    lod.position.y=-bounds.min.y;return lod;
  }
  /** Detail levels shown per lying item id; zero means it still wears the bag. */
  get modelLevels():Record<string,number>{return Object.fromEntries([...this.objects].map(([id,g])=>[this.items.get(id)!,g.children[0] instanceof THREE.LOD?g.children[0].levels.length:0]));}
  private clear(g:THREE.Group){g.traverse(o=>{if(o instanceof THREE.Mesh&&o.userData.ownGeometry)o.geometry.dispose();});g.clear();}
  dispose(){if(this.disposed)return;this.disposed=true;for(const g of this.objects.values())this.clear(g);if(this.models)disposeGeometries(this.models);this.mat.dispose();this.strapMat.dispose();this.root.removeFromParent();}
}
/** Textures belong to the session-wide surface library and stay loaded. */
function disposeGeometries(root:THREE.Object3D){root.traverse(o=>{if(!(o instanceof THREE.Mesh))return;o.geometry.dispose();for(const material of Array.isArray(o.material)?o.material:[o.material])material.dispose();});}
