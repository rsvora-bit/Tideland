import * as THREE from 'three';
import type {TextureFiltering} from '../core/types';

/** Apply effective sampler state to every currently-created material texture. */
export function applyAnisotropicFiltering(root:THREE.Object3D,requested:TextureFiltering,maximum:number):number{
  const anisotropy=Math.max(1,Math.min(requested,maximum));
  root.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    const materials=Array.isArray(object.material)?object.material:[object.material];
    for(const material of materials){
      for(const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','bumpMap'] as const){
        const texture=(material as THREE.MeshStandardMaterial)[key];
        if(texture&&texture.anisotropy!==anisotropy){texture.anisotropy=anisotropy;texture.needsUpdate=true;}
      }
      if(material instanceof THREE.ShaderMaterial&&material.uniforms){
        for(const uniform of Object.values(material.uniforms)){
          const value=uniform?.value;
          if(value instanceof THREE.Texture&&value.anisotropy!==anisotropy){value.anisotropy=anisotropy;value.needsUpdate=true;}
        }
      }
    }
  });
  return anisotropy;
}
