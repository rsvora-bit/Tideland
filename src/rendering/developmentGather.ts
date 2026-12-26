import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ACROSS=4,CELL_W=512,CELL_H=160;
export interface Gathered{root:THREE.Group;pieces:THREE.Mesh[];dispose():void}
/** Pieces that never change: the yards and the posts and boards of the zones. A sample whose material the tester switches stays on its own. */
function gatherable(o:THREE.Object3D):o is THREE.Mesh<THREE.BufferGeometry,THREE.Material>{
  if(!(o instanceof THREE.Mesh)||o instanceof THREE.InstancedMesh||Array.isArray(o.material)||o.userData.materialSample)return false;
  return o.parent?.name==='Development Island yards'||/^Development Island sign( post)? · /.test(o.name);
}
/** Where a board has its picture on the shared sheet, for the texture coordinates of one whole board. */
export function boardCell(index:number,rows:number):{x:number;y:number;w:number;h:number}{return{x:index%ACROSS/ACROSS,y:1-(Math.floor(index/ACROSS)+1)/rows,w:1/ACROSS,h:1/rows};}

/**
 * Draws the many small pieces of the test yards with a few calls: one shape for each material and one sheet for all boards.
 * The pieces themselves stay in the scene, hidden, because their shapes also stop the player.
 */
export function gatherDevelopmentPieces(root:THREE.Object3D):Gathered|null{
  const pieces:THREE.Mesh<THREE.BufferGeometry,THREE.Material>[]=[];root.updateWorldMatrix(true,true);root.traverse(o=>{if(gatherable(o))pieces.push(o);});if(!pieces.length)return null;
  const home=root.matrixWorld.clone().invert(),out=new THREE.Group(),mine:{dispose():void}[]=[];out.name='Development Island gathered pieces';
  const board=(m:THREE.Material)=>m.name==='Development Island zone sign'&&!!(m as THREE.MeshStandardMaterial).map,boards=[...new Set(pieces.filter(p=>board(p.material)).map(p=>p.material as THREE.MeshStandardMaterial))],rows=Math.ceil(boards.length/ACROSS);let sheet:THREE.MeshStandardMaterial|null=null;
  if(boards.length&&typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=ACROSS*CELL_W;canvas.height=rows*CELL_H;const c=canvas.getContext('2d');boards.forEach((m,i)=>c?.drawImage(m.map!.image as CanvasImageSource,i%ACROSS*CELL_W,Math.floor(i/ACROSS)*CELL_H));
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;sheet=boards[0]!.clone();sheet.name='Development Island boards';sheet.map=map;mine.push(map,sheet);
  }
  const groups=new Map<string,{material:THREE.Material;cast:boolean;receive:boolean;parts:THREE.BufferGeometry[]}>();
  for(const piece of pieces){
    const onSheet=sheet&&board(piece.material),geometry=piece.geometry.index?piece.geometry.toNonIndexed():piece.geometry.clone();geometry.applyMatrix4(home.clone().multiply(piece.matrixWorld));geometry.clearGroups();
    if(onSheet){const cell=boardCell(boards.indexOf(piece.material as THREE.MeshStandardMaterial),rows),uv=geometry.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,cell.x+uv.getX(i)*cell.w,cell.y+uv.getY(i)*cell.h);}
    const material=onSheet?sheet!:piece.material,key=[material.uuid,piece.castShadow,piece.receiveShadow,...Object.keys(geometry.attributes).sort()].join('|');let g=groups.get(key);if(!g)groups.set(key,g={material,cast:piece.castShadow,receive:piece.receiveShadow,parts:[]});g.parts.push(geometry);
  }
  for(const g of groups.values()){const whole=mergeGeometries(g.parts);g.parts.forEach(p=>p.dispose());if(!whole)throw new Error('Yard pieces could not be joined');mine.push(whole);const mesh=new THREE.Mesh(whole,g.material);mesh.name=`Development Island gathered · ${g.material.name}`;mesh.castShadow=g.cast;mesh.receiveShadow=g.receive;mesh.matrixAutoUpdate=false;out.add(mesh);}
  for(const piece of pieces){piece.visible=false;piece.matrixAutoUpdate=false;}
  root.add(out);
  return{root:out,pieces,dispose(){out.removeFromParent();for(const piece of pieces){piece.visible=true;piece.matrixAutoUpdate=true;}mine.forEach(m=>m.dispose());}};
}
