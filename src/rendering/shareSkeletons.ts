import * as THREE from 'three';

/**
 * A copy of a model gets a skeleton for every skinned part, although all parts hang on the same bones. Each of them is worked out and
 * sent to the graphics card on its own in every frame. Parts with the same bones in the same rest pose use one here.
 */
export function shareSkeletons(root:THREE.Object3D):number{
  const kept:THREE.Skeleton[]=[];
  root.traverse(object=>{
    if(!(object instanceof THREE.SkinnedMesh))return;const own=object.skeleton;
    const same=kept.find(s=>s===own||s.bones.length===own.bones.length&&s.bones.every((bone,i)=>bone===own.bones[i])&&s.boneInverses.every((m,i)=>m.equals(own.boneInverses[i]!)));
    if(!same)kept.push(own);else if(same!==own){object.skeleton=same;own.dispose();}
  });
  return kept.length;
}
