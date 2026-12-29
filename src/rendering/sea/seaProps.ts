import * as THREE from 'three';
import {batchedLit,lightPiece} from '../batched';
import {disposeObject3DResources} from '../resourceOwnership';
import {loadModelsV6,type ModelPackV6} from '../envArt/modelsV6';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {Kit,within} from '../transport/kit';

/** One fitting out of a model pack: where it stands, and the light at that place as four numbers for its material. `solid` is only the size of the box that shows when the pack is missing: collisions belong to whoever placed it. */
export interface PropSpot{name:string;m:THREE.Matrix4;light:readonly [number,number,number,number];solid?:readonly [number,number,number]}
interface Piece{spot:number;lod:number;mesh:THREE.BatchedMesh;id:number}
/** Metres at which a fitting of 1 m changes to its second and third model and at which it is left out. Larger ones go further. */
const FAR=[6.5,17,75] as const;
const plain=(g:THREE.BufferGeometry,m:THREE.Matrix4):THREE.BufferGeometry=>{const out=new THREE.BufferGeometry();for(const [name,size] of [['position',3],['normal',3],['uv',2],['color',3]] as const){const a=g.getAttribute(name),data=new Float32Array(a.count*size);for(let i=0;i<a.count;i++)for(let c=0;c<size;c++)data[i*size+c]=a.getComponent(i,c);out.setAttribute(name,new THREE.BufferAttribute(data,size));}out.setIndex(g.index!.clone());return out.applyMatrix4(m);};

/** Fittings of the rigs and laboratories: every model is in memory once and one draw shows all pieces of a surface, each with the level of detail its distance asks for. */
export class SeaProps{
  readonly root=new THREE.Group();private readonly pieces:Piece[]=[];private readonly at:THREE.Vector3[];private readonly size:number[]=[];private readonly lodOf:number[]=[];private readonly materials:THREE.Material[]=[];
  constructor(name:string,private readonly spots:readonly PropSpot[]){this.root.name=name;this.at=spots.map(s=>new THREE.Vector3().setFromMatrixPosition(s.m));}
  get triangles():number{let n=0;for(const mesh of new Set(this.pieces.map(p=>p.mesh)))n+=(mesh.geometry.index?.count??0)/3;return n;}
  /** Draws that the fittings cost at most. */
  get draws():number{return this.root.children.length;}
  async dress(pack:ModelPackV6,library:V4SurfaceLibrary,adapt:(material:THREE.Material,slot:string)=>void,shadows:boolean):Promise<void>{
    let source:THREE.Group;try{source=await loadModelsV6(pack);}catch(error){console.warn(`Model pack ${pack} unavailable; plain boxes stand in for its solid pieces.`,error);const kit=new Kit();for(const s of this.spots)if(s.solid)kit.box('enamel',within(s.m,0,s.solid[1]/2,0),s.solid,[.3,.34,.34]);const boxes=kit.build('seaprops');this.root.add(boxes);for(const [,m] of await library.apply([boxes],'prop',{value:0}))this.materials.push(m);return;}
    const made=await library.apply([source],'prop',{value:0});source.updateMatrixWorld(true);const wanted=new Set(this.spots.map(s=>s.name)),slots=new Map<string,{name:string;lod:number;g:THREE.BufferGeometry}[]>(),box=new Map<string,THREE.Box3>();
    source.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const [name,level,slot]=o.name.split('__') as [string,string,string];if(!wanted.has(name))return;const lod=Number(level.slice(3)),g=plain(o.geometry as THREE.BufferGeometry,o.matrixWorld);slots.set(slot,[...slots.get(slot)??[],{name,lod,g}]);if(!lod){g.computeBoundingBox();const b=box.get(name);if(b)b.union(g.boundingBox!);else box.set(name,g.boundingBox!.clone());}});
    for(const s of this.spots)if(!box.has(s.name))throw new Error(`${pack} has no "${s.name}"`);
    const span=new THREE.Vector3();for(const s of this.spots)this.size.push(box.get(s.name)!.getSize(span).length()*s.m.getMaxScaleOnAxis());
    for(const [slot,list] of slots){
      const material=made.get(slot)!;adapt(material,slot);const count=this.spots.reduce((n,s)=>n+list.filter(p=>p.name===s.name).length,0),mesh=batchedLit(count,list.reduce((n,p)=>n+p.g.getAttribute('position').count,0),list.reduce((n,p)=>n+p.g.index!.count,0),material);
      for(const {name,lod,g} of list){const shape=mesh.addGeometry(g);g.dispose();this.spots.forEach((s,spot)=>{if(s.name!==name)return;const id=mesh.addInstance(shape);mesh.setMatrixAt(id,s.m);lightPiece(mesh,id,s.light);mesh.setVisibleAt(id,false);this.pieces.push({spot,lod,mesh,id});});}
      mesh.name=`seaprops__lod0__${slot}`;/* the painted bodies are enough for a shadow */mesh.castShadow=shadows&&slot==='enamel';mesh.receiveShadow=shadows;mesh.matrixAutoUpdate=false;mesh.computeBoundingSphere();mesh.computeBoundingBox();this.root.add(mesh);}
    for(const [slot,m] of made)if(slots.has(slot))this.materials.push(m);else m.dispose();source.traverse(o=>{if(o instanceof THREE.Mesh)(o.geometry as THREE.BufferGeometry).dispose();});this.lodOf.length=0;if(this.seen)this.show(this.seen,this.zoom);
  }
  private seen:THREE.Vector3|null=null;private zoom=1;
  /** Chooses the level of detail of every piece. `zoom` is more than 1 through field glasses. */
  show(eye:THREE.Vector3,zoom=1):void{
    this.seen=(this.seen??new THREE.Vector3()).copy(eye);this.zoom=zoom;if(!this.pieces.length)return;let changed=false;
    this.at.forEach((p,i)=>{const d=p.distanceTo(eye)/zoom,k=.45+.55*this.size[i]!,was=this.lodOf[i],/* a little slack, so that nothing flips to and fro on one spot */s=(n:number)=>FAR[n]!*k*(was===n?1.06:1),lod=d<s(0)?0:d<s(1)?1:d<s(2)?2:3;if(lod!==was){this.lodOf[i]=lod;changed=true;}});
    if(changed)for(const p of this.pieces){const on=this.lodOf[p.spot]===p.lod;if(p.mesh.getVisibleAt(p.id)!==on)p.mesh.setVisibleAt(p.id,on);}
  }
  /** Moves one piece, for a grate that swings open. */
  move(spot:number,m:THREE.Matrix4):void{for(const p of this.pieces)if(p.spot===spot)p.mesh.setMatrixAt(p.id,m);}
  dispose():void{this.root.removeFromParent();disposeObject3DResources(this.root);for(const o of this.root.children)if(o instanceof THREE.BatchedMesh)o.dispose();for(const m of this.materials)m.dispose();}
}
