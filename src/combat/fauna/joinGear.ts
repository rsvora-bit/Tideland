import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const joined=new Map<string,THREE.BufferGeometry>();
/** Clothes and packs of a person come in up to three pieces of one material; the weapon stays on its own, because an unarmed figure lays it down. */
const isWeapon=(name:string):boolean=>{const [,,slot,role,look]=name.split('__');return !!role&&!look&&(slot==='wood'||slot==='steel');};
/**
 * Pieces of one level of detail that share a material and a skeleton become one, so that a guard takes six draws instead of ten and as many for the
 * shadow. The picture is the same. Shapes are shared by everybody dressed alike.
 */
export function joinGear(meshes:THREE.Mesh[]):THREE.Mesh[]{
  const groups=new Map<string,THREE.SkinnedMesh[]>(),out:THREE.Mesh[]=[];
  for(const mesh of meshes){const skinned=mesh as THREE.SkinnedMesh;if(!skinned.isSkinnedMesh||Array.isArray(mesh.material)||isWeapon(mesh.name)){out.push(mesh);continue;}
    const key=[mesh.material.uuid,skinned.skeleton.uuid,mesh.parent?.uuid,mesh.castShadow,skinned.bindMatrix.elements.map(v=>v.toFixed(5)),mesh.matrix.elements.map(v=>v.toFixed(5))].join('|');groups.set(key,[...groups.get(key)??[],skinned]);}
  for(const group of groups.values()){
    const first=group[0]!;out.push(first);if(group.length===1)continue;const key=group.map(m=>m.geometry.uuid).join('|');let whole=joined.get(key);
    if(!whole){const made=mergeGeometries(group.map(m=>m.geometry)) as THREE.BufferGeometry|null;if(!made){out.push(...group.slice(1));continue;}made.addEventListener('dispose',()=>joined.delete(key));joined.set(key,whole=made);}
    first.geometry=whole;first.computeBoundingSphere();first.computeBoundingBox();for(const mesh of group.slice(1))mesh.removeFromParent();
  }
  return out;
}
/** Gives the joined shapes back with the world. */
export function disposeGear():void{for(const g of [...joined.values()])g.dispose();joined.clear();}
