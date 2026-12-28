import * as THREE from 'three';
import type {InteractionInfo,Vec3} from '../core/types';
import {seesRepeated} from '../rendering/repeatedProps';
export interface Interactable {id:string;object:THREE.Object3D;position:()=>Vec3;enabled:()=>boolean;info:()=>InteractionInfo;interact:()=>void;kind:string;/** Plain shape in the space of `object`, asked instead of its triangles. Needed by everything with bones: three.js bends every triangle of it on the processor for each ray. */box?:THREE.Box3}
function effectivelyVisible(object:THREE.Object3D):boolean{for(let node:THREE.Object3D|null=object;node;node=node.parent)if(!node.visible)return false;return true;}
export class InteractionSystem {
  readonly entries=new Map<string,Interactable>();private ray=seesRepeated(new THREE.Raycaster());private center=new THREE.Vector2();current:Interactable|null=null;
  private readonly hits:THREE.Intersection[]=[];
  private readonly local=new THREE.Ray();private readonly inverse=new THREE.Matrix4();private readonly touched=new THREE.Vector3();
  private readonly blocking:THREE.Intersection[]=[];
  register(entry:Interactable){this.entries.set(entry.id,entry);}
  remove(id:string){this.entries.delete(id);if(this.current?.id===id)this.current=null;}
  clear(){this.entries.clear();this.current=null;this.hits.length=0;this.blocking.length=0;}
  update(camera:THREE.PerspectiveCamera,maxDistance:number,occluders:THREE.Object3D[]=[]){
    /* The camera has moved since the last picture; in a fast train by more than the size of a switch. */camera.updateMatrixWorld();
    this.ray.setFromCamera(this.center,camera);this.ray.far=maxDistance;let best=maxDistance,water:Interactable|null=null,waterAt=maxDistance;this.current=null;
    const candidateDistanceSq=(maxDistance+3)**2;
    for(const entry of this.entries.values()){
      if(!entry.enabled())continue;const p=entry.position(),dx=p.x-camera.position.x,dz=p.z-camera.position.z;if(dx*dx+dz*dz>candidateDistanceSq)continue;
      if(entry.box){const distance=this.reach(entry.object,entry.box);if(distance<best){best=distance;this.current=entry;}continue;}
      entry.object.updateWorldMatrix(true,true);this.hits.length=0;this.ray.intersectObject(entry.object,true,this.hits);const hit=this.hits.find(h=>effectivelyVisible(h.object));
      /* What lies in clear water is reached through its surface. */if(hit&&entry.kind==='water'){if(hit.distance<waterAt){waterAt=hit.distance;water=entry;}}else if(hit&&hit.distance<best){best=hit.distance;this.current=entry;}
    }
    if(!this.current&&water){this.current=water;best=waterAt;}
    if(this.current){this.blocking.length=0;this.ray.intersectObjects(occluders,true,this.blocking);const blocker=this.blocking.find(h=>effectivelyVisible(h.object));if(blocker&&blocker.distance<best-.1)this.current=null;}
    return this.current?.info()??null;
  }
  /** Metres to the box along the look, or Infinity. */
  private reach(object:THREE.Object3D,box:THREE.Box3):number{
    if(!effectivelyVisible(object))return Infinity;object.updateWorldMatrix(true,false);
    this.local.copy(this.ray.ray).applyMatrix4(this.inverse.copy(object.matrixWorld).invert());
    return this.local.intersectBox(box,this.touched)?this.touched.applyMatrix4(object.matrixWorld).distanceTo(this.ray.ray.origin):Infinity;
  }
  trigger(){this.current?.interact();}
}
