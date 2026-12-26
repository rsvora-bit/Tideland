import * as THREE from 'three';

/** Models drawn through a shared mesh keep this layer: the camera does not draw them, rays of the game still hit them. */
export const REPEATED_LAYER=29;
/** Lets a ray hit models that are drawn through a shared mesh. */
export function seesRepeated(ray:THREE.Raycaster):THREE.Raycaster{ray.layers.enable(REPEATED_LAYER);return ray;}

/** Metres around the camera in which a model behind the player is still drawn, because its shadow may fall into view. */
const SHADOW_REACH=70;
/** A model whose radius is below this share of half the height of the picture is less than about two pixels wide and is left out. */
const SMALLEST=.0024;

interface Batch {mesh:THREE.InstancedMesh;parts:THREE.Mesh[];sphere:THREE.Sphere;shadow:boolean}

/**
 * Draws parts that many placed models share (crates, barrels, chests) with one call for all of them instead of one for each.
 * The placed models stay in the scene as owners of place, animation, visibility and hits; every frame the shared mesh takes
 * over the matrices of those that are in view, so an opening lid moves as before.
 */
export class RepeatedProps {
  readonly group=new THREE.Group();
  private readonly batches=new Map<string,Batch>();private readonly owners=new Map<THREE.Object3D,{key:string;mesh:THREE.Mesh}[]>();
  private readonly frustum=new THREE.Frustum();private readonly matrix=new THREE.Matrix4();private readonly sphere=new THREE.Sphere();private readonly eye=new THREE.Vector3();
  private readonly before:THREE.Scene['onBeforeRender'];private readonly hook:THREE.Scene['onBeforeRender'];

  constructor(private readonly scene:THREE.Scene,name='Repeated props'){
    this.group.name=name;scene.add(this.group);this.before=scene.onBeforeRender;const before=this.before,update=(camera:THREE.Camera)=>this.update(camera);
    this.hook=function(this:THREE.Scene,...args:Parameters<THREE.Scene['onBeforeRender']>){before.apply(this,args);update(args[2]);} as THREE.Scene['onBeforeRender'];scene.onBeforeRender=this.hook;
  }
  /** Takes over every plain mesh below `root`. Models added under the same `kind` must be equal part by part. */
  add(root:THREE.Object3D,kind:string,skip:(mesh:THREE.Mesh)=>boolean=()=>false):void {
    if(this.owners.has(root))return;const own:{key:string;mesh:THREE.Mesh}[]=[];let index=0;root.updateWorldMatrix(true,true);
    root.traverse(object=>{
      if(!(object instanceof THREE.Mesh)||object instanceof THREE.InstancedMesh||Array.isArray(object.material)||skip(object))return;
      const material=object.material as THREE.Material,key=`${kind}|${index++}|${object.name}|${material.uuid}`;let batch=this.batches.get(key);
      if(!batch){
        const geometry=(object.geometry as THREE.BufferGeometry).clone();geometry.computeBoundingSphere();const mesh=this.create(geometry,material,8,object);
        batch={mesh,parts:[],sphere:geometry.boundingSphere!,shadow:object.castShadow};this.batches.set(key,batch);
      }
      batch.parts.push(object);own.push({key,mesh:object});object.layers.set(REPEATED_LAYER);
    });
    this.owners.set(root,own);
  }
  /** Gives the model back to the scene, for example before it falls apart. */
  remove(root:THREE.Object3D):void {
    const own=this.owners.get(root);if(!own)return;this.owners.delete(root);
    for(const {key,mesh} of own){mesh.layers.set(0);const batch=this.batches.get(key)!;batch.parts.splice(batch.parts.indexOf(mesh),1);if(!batch.parts.length){this.drop(batch);this.batches.delete(key);}}
  }
  update(camera:THREE.Camera):void {
    if(!this.batches.size)return;this.eye.setFromMatrixPosition(camera.matrixWorld);this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
    const magnify=camera.projectionMatrix.elements[5]!;
    for(const batch of this.batches.values()){
      if(batch.parts.length>batch.mesh.instanceMatrix.count)this.grow(batch);const {mesh}=batch;let count=0;
      for(const part of batch.parts){
        this.sphere.copy(batch.sphere).applyMatrix4(part.matrixWorld);const distance=this.sphere.center.distanceTo(this.eye);
        if(this.sphere.radius*magnify<distance*SMALLEST||!(batch.shadow&&distance<SHADOW_REACH)&&!this.frustum.intersectsSphere(this.sphere)||!shown(part,this.scene))continue;
        mesh.setMatrixAt(count++,part.matrixWorld);
      }
      mesh.count=count;mesh.visible=count>0;if(count){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,count*16);mesh.instanceMatrix.needsUpdate=true;}
    }
  }
  get stats():{models:number;parts:number;batches:number;drawn:number}{let parts=0,drawn=0;for(const batch of this.batches.values()){parts+=batch.parts.length;drawn+=batch.mesh.visible?1:0;}return {models:this.owners.size,parts,batches:this.batches.size,drawn};}
  dispose():void {for(const root of [...this.owners.keys()])this.remove(root);this.group.removeFromParent();if(this.scene.onBeforeRender===this.hook)this.scene.onBeforeRender=this.before;}

  private create(geometry:THREE.BufferGeometry,material:THREE.Material,capacity:number,like:THREE.Mesh):THREE.InstancedMesh {
    const mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.name=`Shared · ${like.name}`;mesh.castShadow=like.castShadow;mesh.receiveShadow=like.receiveShadow;mesh.renderOrder=like.renderOrder;mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.group.add(mesh);return mesh;
  }
  private grow(batch:Batch):void {const old=batch.mesh;batch.mesh=this.create(old.geometry,old.material as THREE.Material,Math.ceil(batch.parts.length*1.5),old);batch.mesh.name=old.name;old.removeFromParent();old.dispose();}
  private drop(batch:Batch):void {batch.mesh.removeFromParent();batch.mesh.geometry.dispose();batch.mesh.dispose();}
}
function shown(object:THREE.Object3D,scene:THREE.Object3D):boolean{for(let node:THREE.Object3D|null=object;node;node=node.parent){if(!node.visible)return false;if(node===scene)return true;}return false;}
