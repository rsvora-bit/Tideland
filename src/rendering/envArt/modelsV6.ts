import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {disposeObject3DResources} from '../resourceOwnership';

export type ModelPackV6='stations_v6'|'containers_v6'|'items_v6'|'held_v6'|'stations_v7'|'items_v7'|'containers_v9'|'items_v11'|'items_v14'|'items_v16'|'items_v21'|'weapons_v21'|'gear_v21'|'stations_v21'|'stations_defence_v21'|'stations_v11'|'rig_props_v21'|'lab_props_v21'|'trains_v12'|'trains_v21'|'wagons_v21'|'air_v13'|'craft_v15'|'bike_v15'|'balloon_v22'|'garden_v22'|'items_v22'|'outpost_v22'|'crane_v22'|'fittings_v22'|'horse_gear_v22';
/** One pack of tools/world-art/build_stations_v6.py, build_items_v7.py or build_containers_v9.py. Its meshes carry no materials: `V4SurfaceLibrary.apply` gives every slot its surface. */
export async function loadModelsV6(pack:ModelPackV6):Promise<THREE.Group>{
  const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  return (await loader.loadAsync(new URL(`assets/world-art/models-${pack.slice(pack.lastIndexOf('v'))}/${pack}.glb`,document.baseURI).toString())).scene;
}
/** Puts a newer pack over an older one before surfaces are applied: assets of the same name are replaced, a missing pack leaves the older models. */
export async function addModelsV6(base:THREE.Object3D,pack:ModelPackV6):Promise<void>{
  let newer:THREE.Group;try{newer=await loadModelsV6(pack);}catch(error){console.warn(`Model pack ${pack} unavailable; keeping the older models.`,error);return;}
  replaceModels(base,newer);
}
/** Assets are named `<asset>__...`: those of the newer scene take the place of the older ones. */
export function replaceModels(base:THREE.Object3D,newer:THREE.Object3D):void{
  const names=new Set<string>();newer.traverse(object=>{const at=object.name.indexOf('__');if(at>0)names.add(object.name.slice(0,at));});
  const older:THREE.Object3D[]=[];base.traverse(object=>{const at=object.name.indexOf('__');if(at>0&&names.has(object.name.slice(0,at)))older.push(object);});
  for(const object of older){object.removeFromParent();disposeObject3DResources(object);}
  base.add(newer);
}
/** Longest side in metres of a station that lies on the ground as an item. */
const KIT_SIZE=.62;
/** The stations of v0.20 lie on the ground as small copies of themselves, so they need no second set of models. */
export async function addStationKits(base:THREE.Object3D):Promise<void>{
  for(const pack of ['stations_v7','stations_v11','stations_v21','garden_v22'] as const)try{base.add(stationKits(await loadModelsV6(pack)));}catch(error){console.warn(`Station kits of ${pack} unavailable; they lie on the ground as bags.`,error);}
}
export function stationKits(stations:THREE.Object3D):THREE.Group{
  const kits=new THREE.Group(),assets=new Map<string,THREE.Mesh[]>();stations.updateMatrixWorld(true);stations.traverse(object=>{if(object instanceof THREE.Mesh&&object.name.includes('__')){const id=object.name.slice(0,object.name.indexOf('__'));assets.set(id,[...assets.get(id)??[],object]);}});
  for(const [id,meshes] of assets){const bounds=new THREE.Box3();for(const mesh of meshes)bounds.expandByObject(mesh);const size=bounds.getSize(new THREE.Vector3()),kit=new THREE.Group();kit.name=`Kit of ${id}`;kit.scale.setScalar(Math.min(1,KIT_SIZE/Math.max(size.x,size.y,size.z)));for(const mesh of meshes)kit.add(mesh);kits.add(kit);}
  return kits;
}
