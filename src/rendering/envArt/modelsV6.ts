import type * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {disposeObject3DResources} from '../resourceOwnership';

export type ModelPackV6='stations_v6'|'containers_v6'|'items_v6'|'held_v6';
/** One pack of tools/world-art/build_stations_v6.py. Its meshes carry no materials: `V4SurfaceLibrary.apply` gives every slot its surface. */
export async function loadModelsV6(pack:ModelPackV6):Promise<THREE.Group>{
  const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  return (await loader.loadAsync(new URL(`assets/world-art/models-v6/${pack}.glb`,document.baseURI).toString())).scene;
}
/** Puts a newer pack over an older one before surfaces are applied: assets of the same name are replaced, a missing pack leaves the older models. */
export async function addModelsV6(base:THREE.Object3D,pack:ModelPackV6):Promise<void>{
  let newer:THREE.Group;try{newer=await loadModelsV6(pack);}catch(error){console.warn(`Model pack ${pack} unavailable; keeping the older models.`,error);return;}
  const names=new Set<string>();newer.traverse(object=>{const at=object.name.indexOf('__');if(at>0)names.add(object.name.slice(0,at));});
  const older:THREE.Object3D[]=[];base.traverse(object=>{const at=object.name.indexOf('__');if(at>0&&names.has(object.name.slice(0,at)))older.push(object);});
  for(const object of older){object.removeFromParent();disposeObject3DResources(object);}
  base.add(newer);
}
