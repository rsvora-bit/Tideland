import * as THREE from 'three';
import {PlantQuarters,anyInView,type PlantView} from './vegetationDistance';

export interface DistanceInstanceOptions {
  /** Metres up to which the source geometry is drawn, with the shadow setting of the source. */
  near:number;
  /** Coarser geometry drawn beyond `near`, without shadows. Without it nothing is drawn there. */
  distant?:THREE.BufferGeometry;
  /** Metres after which the coarser geometry ends as well; it shrinks away over the last part. Without it, it is drawn at any distance. */
  far?:number;
  /** Shrink instances over the last part of `near` instead of removing them at full size. */
  fade?:boolean;
}

/**
 * Draws a static island-wide InstancedMesh by distance. The source stays the owner of every matrix, colour and count, so
 * statistics, colliders and quality settings keep reading it; it is only taken out of rendering through its layers.
 */
export class DistanceInstances {
  readonly near:THREE.InstancedMesh;
  readonly distant:THREE.InstancedMesh|null=null;
  private readonly last=new THREE.Vector3(Infinity,Infinity,Infinity);private lastCount=-1;private lastVersion=-1;
  private readonly nearNow:Uint8Array;/** Furthest reach of a placed model from its root. */private width=0;
  private readonly matrix=new THREE.Matrix4();private readonly color=new THREE.Color();private readonly scale=new THREE.Vector3();

  constructor(private readonly source:THREE.InstancedMesh,private readonly options:DistanceInstanceOptions){
    // Copies carry their own name, so counts by name see every placement once.
    const capacity=source.instanceMatrix.count,create=(geometry:THREE.BufferGeometry,shadow:boolean)=>{
      const mesh=new THREE.InstancedMesh(geometry,source.material,capacity);mesh.name=`Drawn · ${source.name}`;mesh.castShadow=shadow;mesh.receiveShadow=source.receiveShadow;mesh.renderOrder=source.renderOrder;mesh.frustumCulled=false;mesh.count=0;
      if(source.instanceColor)mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3);
      source.parent?.add(mesh);return mesh;
    };
    this.near=create(source.geometry,source.castShadow);if(options.distant)this.distant=create(options.distant,false);
    this.nearNow=new Uint8Array(capacity);source.layers.disableAll();
  }

  /** With a view, a few models that are all behind the back are not drawn. Those that cast shadows always are. */
  update(camera:THREE.Vector3,view:PlantView|null=null):void {
    this.renew(camera);if(!view)return;for(const mesh of [this.near,this.distant])if(mesh?.visible&&!mesh.castShadow&&mesh.count<=PlantQuarters.FEW&&!anyInView(mesh,view,this.width))mesh.visible=false;
  }
  private renew(camera:THREE.Vector3):void {
    const {source,near,distant}=this;near.visible=source.visible&&near.count>0;near.geometry=source.geometry;near.material=source.material;if(distant){distant.visible=source.visible&&distant.count>0;distant.material=source.material;}
    // A new matrix version means that a building covered or uncovered plants.
    const version=source.instanceMatrix.version;if(this.lastCount===source.count&&this.lastVersion===version&&this.last.distanceToSquared(camera)<9)return;this.last.copy(camera);this.lastCount=source.count;this.lastVersion=version;
    const array=source.instanceMatrix.array,limit=this.options.near,fadeStart=limit*.8;let nearCount=0,distantCount=0;this.width=0;const sphere=(near.geometry.boundingSphere??(near.geometry.computeBoundingSphere(),near.geometry.boundingSphere))!,size=sphere.radius+sphere.center.length();
    for(let index=0;index<source.count;index++){
      const o=index*16,distance=Math.hypot(array[o+12]!-camera.x,array[o+13]!-camera.y,array[o+14]!-camera.z),isNear=distance<(this.nearNow[index]?limit*1.06:limit);this.nearNow[index]=isNear?1:0;
      const target=isNear?near:distant,end=this.options.far??Infinity;if(!target||!isNear&&distance>end)continue;const slot=isNear?nearCount++:distantCount++;source.getMatrixAt(index,this.matrix);this.width=Math.max(this.width,size*this.matrix.getMaxScaleOnAxis());
      if(isNear&&this.options.fade&&distance>fadeStart)this.matrix.scale(this.scale.setScalar(Math.max(.05,1-(distance-fadeStart)/(limit*1.06-fadeStart))));
      if(!isNear&&distance>end*.8)this.matrix.scale(this.scale.setScalar(Math.max(.05,1-(distance-end*.8)/(end*.2))));
      target.setMatrixAt(slot,this.matrix);if(source.instanceColor){source.getColorAt(index,this.color);target.setColorAt(slot,this.color);}
    }
    for(const [mesh,count] of [[near,nearCount],[distant,distantCount]] as const){if(!mesh)continue;mesh.count=count;mesh.visible=source.visible&&count>0;mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,count*16);mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor){mesh.instanceColor.clearUpdateRanges();mesh.instanceColor.addUpdateRange(0,count*3);mesh.instanceColor.needsUpdate=true;}}
  }
}
