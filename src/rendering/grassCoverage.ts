import * as THREE from 'three';
import {grassChunkMayOverlap} from './vegetationSpatial';

type Footprint={x:number;z:number;width:number;depth:number;rotation:number};
type Chunk={mesh:THREE.InstancedMesh;center:{x:number;z:number};fullCount:number};
type Entry={original:THREE.Matrix4;owners:number};
type Covered={footprint:Footprint;indices:Map<THREE.InstancedMesh,number[]>};

/** Render-only sparse coverage. A blade's original matrix is retained only
 * while one or more live footprints cover it. Never read a hidden matrix as
 * its position; never change instance ordering, count or procedural identity. */
export class GrassCoverage {
  private readonly areas=new Map<string,Covered>();
  private readonly blades=new Map<THREE.InstancedMesh,Map<number,Entry>>();
  private readonly scratch=new THREE.Matrix4();
  private readonly hidden=new THREE.Matrix4().makeScale(0,0,0);
  get areaCount(){return this.areas.size;}
  get coveredBladeCount(){let count=0;for(const entries of this.blades.values())count+=entries.size;return count;}

  cover(id:string,position:{x:number;z:number},width:number,depth:number,rotation:number,chunks:readonly Chunk[],chunkSize:number):void{
    const footprint={x:position.x,z:position.z,width,depth,rotation};
    const previous=this.areas.get(id)?.footprint;
    if(previous&&previous.x===footprint.x&&previous.z===footprint.z&&previous.width===width&&previous.depth===depth&&previous.rotation===rotation)return;
    this.remove(id);
    const indices=new Map<THREE.InstancedMesh,number[]>(),c=Math.cos(rotation),s=Math.sin(rotation);
    for(const chunk of chunks){
      if(!grassChunkMayOverlap(chunk.center,footprint,chunkSize,width,depth,c,s))continue;
      const mesh=chunk.mesh,covered=this.blades.get(mesh)??new Map<number,Entry>(),hits:number[]=[];
      let changed=false;const at=mesh.instanceMatrix.array;
      for(let i=0;i<chunk.fullCount;i++){
        // Only the place is needed to decide; the whole matrix is copied for a hit.
        const entry=covered.size?covered.get(i):undefined,e=entry?.original.elements;
        const dx=(e?e[12]:at[i*16+12]!)-footprint.x,dz=(e?e[14]:at[i*16+14]!)-footprint.z;
        if(Math.abs(dx*c-dz*s)>=width/2||Math.abs(dx*s+dz*c)>=depth/2)continue;
        hits.push(i);
        if(entry){entry.owners++;continue;}
        mesh.getMatrixAt(i,this.scratch);covered.set(i,{original:this.scratch.clone(),owners:1});
        mesh.setMatrixAt(i,this.hidden);changed=true;
      }
      if(hits.length){this.blades.set(mesh,covered);indices.set(mesh,hits);}
      if(changed)mesh.instanceMatrix.needsUpdate=true;
    }
    this.areas.set(id,{footprint,indices});
  }

  remove(id:string):void{
    const area=this.areas.get(id);if(!area)return;
    this.areas.delete(id);
    for(const [mesh,indices] of area.indices){
      const covered=this.blades.get(mesh);if(!covered)continue;
      let changed=false;
      for(const index of indices){
        const entry=covered.get(index);if(!entry)continue;
        if(--entry.owners>0)continue;
        mesh.setMatrixAt(index,entry.original);covered.delete(index);changed=true;
      }
      if(!covered.size)this.blades.delete(mesh);
      if(changed)mesh.instanceMatrix.needsUpdate=true;
    }
  }
}
