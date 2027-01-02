import * as THREE from 'three';

/** Cloth of the three keepers: ochre of the farmer, sea blue of the fisher, wine red of the quartermaster (linear colours). */
export const CLOTH:Readonly<Record<string,readonly [number,number,number]>>={trader0:[.40,.25,.08],trader1:[.09,.20,.30],trader2:[.30,.07,.07]};
/** How much of the old colour stays, so that seams, dirt and folds are still seen. */
const KEEP=.22;
/** Dyes the canvas of one person. The shapes are shared by everybody, so each gets its own copy here; the caller disposes what comes back. No material and no draw is added. */
export function dyeCloth(lods:readonly (readonly THREE.Mesh[])[],dye:readonly [number,number,number]):THREE.BufferGeometry[]{
  const made:THREE.BufferGeometry[]=[];
  for(const mesh of lods.flat()){
    if(mesh.name.split('__')[2]!=='canvas')continue;const from=mesh.geometry.getAttribute('color');if(!from)continue;
    // The brightness of a point against the mean of the cloth carries the wear over to the new colour.
    const n=from.count,light=(i:number)=>.2126*from.getX(i)+.7152*from.getY(i)+.0722*from.getZ(i);let mean=0;for(let i=0;i<n;i++)mean+=light(i)/n;if(!(mean>0))continue;
    const size=from.itemSize,out=new Float32Array(n*size);
    for(let i=0;i<n;i++){const shade=Math.min(1.8,light(i)/mean),old=[from.getX(i),from.getY(i),from.getZ(i)];for(let k=0;k<3;k++)out[i*size+k]=Math.min(1,old[k]!*KEEP+dye[k]!*shade*(1-KEEP));if(size>3)out[i*size+3]=from.getW(i);}
    const own=mesh.geometry.clone();own.setAttribute('color',new THREE.BufferAttribute(out,size));mesh.geometry=own;made.push(own);
  }
  return made;
}
