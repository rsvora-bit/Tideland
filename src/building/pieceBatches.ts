import {batched} from '../rendering/batched';
import * as THREE from 'three';

export type PiecePart={name:string;geometry:THREE.BufferGeometry;material:THREE.Material|THREE.Material[]};
type Batch={mesh:THREE.BatchedMesh;ids:Map<THREE.BufferGeometry,number>;instances:number;room:number;vertices:number;indices:number;vertexRoom:number;indexRoom:number};
const ROOM=64;
/** Geometries can share buffers only when their attributes are of the same kind. */
const layout=(g:THREE.BufferGeometry):string=>Object.keys(g.attributes).sort().map(name=>{const a=g.getAttribute(name);return `${name}${a.itemSize}${a.normalized?'n':''}${a.array.constructor.name}`;}).join()+(g.index?'|i':'');

/**
 * Draws every building piece of one material with a single call, whatever its shape: a base of 400 pieces used to add over six hundred.
 * Pieces outside the picture are still left out one by one, and a door only changes its own matrix when it opens.
 */
export class PieceBatches {
  private readonly batches=new Map<string,Batch>();private readonly pieces=new Map<string,{key:string;places:{batch:Batch;id:number}[]}>();
  constructor(private readonly parent:THREE.Object3D){}
  get meshes():THREE.BatchedMesh[]{return [...this.batches.values()].map(batch=>batch.mesh);}
  has(id:string):boolean{return this.pieces.has(id);}
  /** Puts a piece in place, or moves it. `key` names its shape: another key means other parts. */
  put(id:string,key:string,parts:readonly PiecePart[],matrix:THREE.Matrix4):void{
    let piece=this.pieces.get(id);
    if(piece&&piece.key!==key){this.remove(id);piece=undefined;}
    if(!piece){piece={key,places:parts.flatMap(part=>Array.isArray(part.material)?[]:[this.add(part.geometry,part.material)])};this.pieces.set(id,piece);}
    for(const {batch,id:place} of piece.places)batch.mesh.setMatrixAt(place,matrix);
  }
  remove(id:string):void{const piece=this.pieces.get(id);if(!piece)return;for(const {batch,id:place} of piece.places){batch.mesh.deleteInstance(place);batch.instances--;batch.mesh.visible=batch.instances>0;}this.pieces.delete(id);}
  /** Forgets every piece that no longer stands. */
  keep(standing:ReadonlySet<string>):void{for(const id of [...this.pieces.keys()])if(!standing.has(id))this.remove(id);}
  private add(geometry:THREE.BufferGeometry,material:THREE.Material):{batch:Batch;id:number}{
    const key=`${material.uuid}|${layout(geometry)}`,vertices=geometry.getAttribute('position').count,indices=geometry.index?.count??0;let batch=this.batches.get(key);
    if(!batch){
      const mesh=batched(ROOM,vertices*4,Math.max(1,indices*4),material);mesh.name=`V4 structure batch ${material.name}`;mesh.castShadow=mesh.receiveShadow=true;
      // Each piece is tested on its own; aiming meets the pieces, not the shared mesh.
      mesh.frustumCulled=false;mesh.raycast=()=>{};this.parent.add(mesh);batch={mesh,ids:new Map(),instances:0,room:ROOM,vertices:0,indices:0,vertexRoom:vertices*4,indexRoom:Math.max(1,indices*4)};this.batches.set(key,batch);
    }
    let shape=batch.ids.get(geometry);
    if(shape===undefined){
      if(batch.vertices+vertices>batch.vertexRoom||batch.indices+indices>batch.indexRoom){batch.vertexRoom=Math.max(batch.vertexRoom*2,batch.vertices+vertices);batch.indexRoom=Math.max(batch.indexRoom*2,batch.indices+indices);batch.mesh.setGeometrySize(batch.vertexRoom,batch.indexRoom);}
      shape=batch.mesh.addGeometry(geometry);batch.ids.set(geometry,shape);batch.vertices+=vertices;batch.indices+=indices;
    }
    if(batch.instances>=batch.room){batch.room*=2;batch.mesh.setInstanceCount(batch.room);}
    batch.instances++;batch.mesh.visible=true;return {batch,id:batch.mesh.addInstance(shape)};
  }
  dispose():void{for(const {mesh} of this.batches.values()){mesh.removeFromParent();mesh.dispose();}this.batches.clear();this.pieces.clear();}
}
