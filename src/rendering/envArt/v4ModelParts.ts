import * as THREE from 'three';

/** Clone a named LOD0 family out of a packed V4 GLB while keeping shared materials owned by the source scene. */
export function cloneV4Lod0Parts(source:THREE.Object3D,prefix:string,pivots:Readonly<Record<string,readonly [number,number,number]>>={}):THREE.Group|null{
  source.updateMatrixWorld(true);const group=new THREE.Group();group.name=`V4 ${prefix}`;const pivotGroups=new Map<string,THREE.Group>();let count=0;
  source.traverse(object=>{
    if(!(object instanceof THREE.Mesh)||!object.name.startsWith(prefix))return;
    const pivotName=Object.keys(pivots).find(name=>object.name.endsWith(`__${name}`));let parent:THREE.Object3D=group,offset:THREE.Vector3|undefined;
    if(pivotName){let pivot=pivotGroups.get(pivotName);if(!pivot){pivot=new THREE.Group();pivot.name=`V4 pivot ${pivotName}`;pivot.position.fromArray(pivots[pivotName]!);group.add(pivot);pivotGroups.set(pivotName,pivot);}parent=pivot;offset=pivot.position;}
    const mesh=object.clone(false);mesh.geometry=object.geometry.clone().applyMatrix4(object.matrixWorld);if(offset)mesh.geometry.translate(-offset.x,-offset.y,-offset.z);mesh.position.set(0,0,0);mesh.quaternion.identity();mesh.scale.set(1,1,1);mesh.matrix.identity();mesh.matrixAutoUpdate=false;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);count++;
  });
  return count?group:null;
}
