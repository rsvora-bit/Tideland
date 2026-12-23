import * as THREE from 'three';
import {landformMatrix,type Landform} from '../../world/landforms';
import type {NatureLibrary,NatureSlot} from './natureAssets';

interface Batch{meshes:THREE.InstancedMesh[][];items:{matrix:THREE.Matrix4;x:number;y:number;z:number;radius:number;big:boolean}[]}
/** Draws the planned landforms, each at the detail level of its distance. Nothing here decides where they stand. */
export class IslandLandforms{
  readonly root=new THREE.Group();private readonly batches:Batch[]=[];private readonly last=new THREE.Vector3(1e9,0,0);private readonly lastDirection=new THREE.Vector3();private readonly sphere=new THREE.Sphere();private readonly seenEye=new THREE.Vector3(1e9,0,0);private readonly seenDirection=new THREE.Vector3();private settled=false;private quality=1;
  constructor(readonly forms:readonly Landform[],library:NatureLibrary,materials:Record<NatureSlot,THREE.Material>,heightAt:(x:number,z:number)=>number){
    this.root.name='Island landforms';const byAsset=new Map<string,Landform[]>();for(const form of forms){const list=byAsset.get(form.asset);if(list)list.push(form);else byAsset.set(form.asset,[form]);}
    for(const [asset,list] of byAsset){const levels=library.get(asset);if(!levels)throw new Error(`Landform model ${asset} is missing`);
      this.batches.push({items:list.map(form=>({matrix:landformMatrix(form,heightAt),x:form.x,y:form.y,z:form.z,radius:Math.max(form.radius,form.scale*5),big:form.big})),meshes:levels.map((parts,lod)=>parts.map(part=>{const mesh=new THREE.InstancedMesh(part.geometry,materials[part.slot],list.length);mesh.name=`Landform ${asset} lod${lod}`;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.castShadow=lod<2;mesh.receiveShadow=true;this.root.add(mesh);return mesh;}))});}
  }
  setQuality(quality:'low'|'medium'|'high'|'ultra'):void{this.quality=quality==='low'?.55:quality==='medium'?.75:quality==='high'?1:1.6;this.last.x=1e9;}
  update(eye:THREE.Vector3,direction:THREE.Vector3|null,frustum:THREE.Frustum|null):void{
    // Small movements reuse the last selection. Once the view rests it is made again, so the same view always draws the same rocks however it was reached.
    const rests=this.seenEye.equals(eye)&&(!direction||this.seenDirection.equals(direction)),near=this.last.distanceToSquared(eye)<4&&(!direction||this.lastDirection.dot(direction)>.996);this.seenEye.copy(eye);if(direction)this.seenDirection.copy(direction);
    if(near&&(this.settled||!rests)){if(!rests)this.settled=false;return;}this.settled=rests;this.last.copy(eye);if(direction)this.lastDirection.copy(direction);
    const first=26*this.quality,second=95*this.quality;
    for(const batch of this.batches){const counts=[0,0,0];
      for(const item of batch.items){const d=Math.hypot(item.x-eye.x,item.y-eye.y,item.z-eye.z)-item.radius;if(d>(item.big?1100:240+item.radius*60)*Math.min(1.3,.6+this.quality*.4))continue;
        if(frustum&&d>85){this.sphere.center.set(item.x,item.y,item.z);this.sphere.radius=item.radius+3+d*.09;/* the view may turn about 5 degrees before the next selection */if(!frustum.intersectsSphere(this.sphere))continue;}
        const lod=d<first?0:d<second?1:2;for(const mesh of batch.meshes[lod]!)mesh.setMatrixAt(counts[lod]!,item.matrix);counts[lod]!++;}
      batch.meshes.forEach((meshes,lod)=>{for(const mesh of meshes){mesh.count=counts[lod]!;mesh.visible=mesh.count>0;if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;}});}
  }
  /** Every placed model with its nearest shape, for ground-contact checks. */
  visit(each:(asset:string,geometry:THREE.BufferGeometry,matrix:THREE.Matrix4)=>void):void{for(const batch of this.batches){const mesh=[...batch.meshes[0]!].sort((a,b)=>b.geometry.getAttribute('position').count-a.geometry.getAttribute('position').count)[0]!,asset=mesh.name.replace(/^Landform | lod\d$/g,'');for(const item of batch.items)each(asset,mesh.geometry,item.matrix);}}
  stats():{placed:number;drawn:number;triangles:number;draws:number}{let drawn=0,triangles=0,draws=0;for(const batch of this.batches)for(const level of batch.meshes)level.forEach((mesh,i)=>{if(!mesh.count)return;draws++;triangles+=mesh.count*(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3;if(!i)drawn+=mesh.count;});return{placed:this.forms.length,drawn,triangles:Math.round(triangles),draws};}
}
