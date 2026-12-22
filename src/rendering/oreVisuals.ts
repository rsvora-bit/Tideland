import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {stoneMaterial} from '../world/materials';

/** Ores of the ordinary world: V4 host rock with its own ore body, shaded without extra textures, and four stages of being mined away. */
export type OreKind='stone'|'metal'|'sulfur'|'hqmetal';
export const ORE_STAGES=4;
/** 0 = untouched, 3 = last quarter. Derived from the saved amount, so nothing new is stored. */
export const oreStage=(remaining:number,capacity:number):number=>capacity<=0?0:Math.max(0,Math.min(ORE_STAGES-1,Math.floor((1-remaining/capacity)*ORE_STAGES)));

const LOOK:Record<OreKind,{rock:number;ore:number;dark:number;metal:number;rough:number;veins:number;grain:number}>={
  stone:{rock:0x7d7a71,ore:0xb3aea0,dark:0x66635b,metal:0,rough:.8,veins:.3,grain:18},
  metal:{rock:0x5d534d,ore:0x8f4a27,dark:0x3f2016,metal:.35,rough:.5,veins:.85,grain:26},
  sulfur:{rock:0x6e695e,ore:0xc4a728,dark:0x83691a,metal:0,rough:.55,veins:.8,grain:34},
  hqmetal:{rock:0x3c444c,ore:0xc3d2da,dark:0x6c7f8d,metal:.62,rough:.27,veins:.7,grain:20},
};

/** LOD meshes `…__rock` and `…__ore` merged into one draw. COLOR_0.r of the source holds ray-cast occlusion. */
export function oreLevels(asset:THREE.Object3D):THREE.BufferGeometry[]|null{
  asset.updateMatrixWorld(true);const levels:THREE.BufferGeometry[]=[];
  for(const name of ['LOD0','LOD1','LOD2']){
    const lod=asset.getObjectByName(name),parts:THREE.BufferGeometry[]=[];if(!lod){levels.forEach(g=>g.dispose());return null;}
    const inverse=lod.matrixWorld.clone().invert();
    lod.traverse(object=>{
      if(!(object instanceof THREE.Mesh))return;const source=object.geometry as THREE.BufferGeometry,count=source.getAttribute('position').count,shade=source.getAttribute('color'),part=new THREE.BufferGeometry();
      const position=new Float32Array(count*3),color=new Float32Array(count*3),ore=new Float32Array(count).fill(/__ore/.test(object.name)?1:0),fresh=new Float32Array(count),p=source.getAttribute('position'),v=new THREE.Vector3(),matrix=inverse.clone().multiply(object.matrixWorld);
      for(let i=0;i<count;i++){v.fromBufferAttribute(p,i).applyMatrix4(matrix);position.set([v.x,v.y,v.z],i*3);const light=shade?.55+.6*shade.getX(i):1;color.set([light,light,light],i*3);}
      part.setAttribute('position',new THREE.BufferAttribute(position,3));part.setAttribute('color',new THREE.BufferAttribute(color,3));part.setAttribute('ore',new THREE.BufferAttribute(ore,1));part.setAttribute('fresh',new THREE.BufferAttribute(fresh,1));
      const normal=source.getAttribute('normal').clone();part.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(count*3),3));const turn=new THREE.Matrix3().getNormalMatrix(matrix);for(let i=0;i<count;i++){v.fromBufferAttribute(normal as THREE.BufferAttribute,i).applyMatrix3(turn).normalize();part.getAttribute('normal').setXYZ(i,v.x,v.y,v.z);}
      part.setIndex(source.index?[...source.index.array]:Array.from({length:count},(_,i)=>i));parts.push(part);
    });
    const merged=parts.length?mergeGeometries(parts,false):null;parts.forEach(g=>g.dispose());if(!merged){levels.forEach(g=>g.dispose());return null;}levels.push(merged);
  }
  return levels;
}

/**
 * Break pieces off: vertices outside a cutting plane move onto it, which leaves flat fresh faces and a smaller silhouette.
 * The same seed cuts the same planes in every LOD, a later stage only adds planes, and the rim on the ground stays in place.
 */
export function minedGeometry(source:THREE.BufferGeometry,stage:number,seed:number,reference:THREE.Box3):THREE.BufferGeometry{
  const geometry=source.index?source.toNonIndexed():source.clone(),position=geometry.getAttribute('position'),ore=geometry.getAttribute('ore'),fresh=geometry.getAttribute('fresh'),centre=reference.getCenter(new THREE.Vector3()),half=reference.getSize(new THREE.Vector3()).multiplyScalar(.5),v=new THREE.Vector3(),step=new THREE.Vector3();
  let state=(seed*2654435761)>>>0||1;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;},turn=rand()*Math.PI*2;
  for(let cut=0;cut<stage*3;cut++){
    // Three cuts per stage: one from above, two from opposite sides, turned a little further each time.
    const angle=turn+cut*2.4+rand()*.5,lift=cut%3===0?1.5+rand()*.8:.25+rand()*.45,n=new THREE.Vector3(Math.cos(angle),lift,Math.sin(angle)).normalize(),depth=[.22,.42,.6][Math.floor(cut/3)]!*(.85+rand()*.3);
    const reach=Math.sqrt((n.x*half.x)**2+(n.y*half.y)**2+(n.z*half.z)**2)*(1-depth);
    for(let i=0;i<position.count;i++){v.fromBufferAttribute(position,i);const body=ore.getX(i)>.5,over=step.copy(v).sub(centre).dot(n)-reach-(body?.012:0);if(over<=0)continue;v.addScaledVector(n,-over);position.setXYZ(i,v.x,v.y,v.z);fresh.setX(i,1);}
  }
  geometry.computeVertexNormals();
  // Weld equal corners again: the flat faces keep their own normals and the mesh stays small.
  const welded=mergeVertices(geometry,1e-4);geometry.dispose();welded.computeBoundingBox();welded.computeBoundingSphere();return welded;
}

const NOISE='float orHash(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat orNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(orHash(i),orHash(i+vec3(1,0,0)),f.x),mix(orHash(i+vec3(0,1,0)),orHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(orHash(i+vec3(0,0,1)),orHash(i+vec3(1,0,1)),f.x),mix(orHash(i+vec3(0,1,1)),orHash(i+vec3(1,1,1)),f.x),f.y),f.z);}';
/** The live stone shader (same textures) plus an ore body, thin veins in the host rock and paler fresh breaks. */
export function oreMaterial(kind:OreKind,wetness?:{value:number}):THREE.MeshStandardMaterial{
  const look=LOOK[kind],material=stoneMaterial(look.rock,true,wetness),stone=material.onBeforeCompile,key=material.customProgramCacheKey;material.name=`Ore ${kind}`;
  material.onBeforeCompile=function(shader,renderer){
    Reflect.apply(stone,this,[shader,renderer]);
    Object.assign(shader.uniforms,{orBody:{value:new THREE.Color(look.ore)},orDark:{value:new THREE.Color(look.dark)},orLook:{value:new THREE.Vector4(look.metal,look.rough,look.veins,look.grain)}});
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float ore;attribute float fresh;varying float vOre;varying float vFresh;varying vec3 vOrePos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOre=ore;vFresh=fresh;vOrePos=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vOre;varying float vFresh;varying vec3 vOrePos;uniform vec3 orBody;uniform vec3 orDark;uniform vec4 orLook;float orMask;${NOISE}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
{float orGrain=orNoise(vOrePos*orLook.w),orWide=orNoise(vOrePos*2.6+3.1);
float orLine=1.-smoothstep(.0,.055,abs(orNoise(vOrePos*3.1+orNoise(vOrePos*7.)*.35)-.5));
orMask=max(smoothstep(.35,.65,vOre+(orGrain-.5)*.35),orLine*smoothstep(.38,.62,orWide+vFresh*.18)*orLook.z);
vec3 orTone=mix(orDark,orBody,smoothstep(.22,.72,orGrain*.6+orWide*.4));
diffuseColor.rgb*=1.+vFresh*.22*(1.-orMask);
diffuseColor.rgb=mix(diffuseColor.rgb,orTone*mix(vec3(1.),vColor.rgb,.7),orMask);}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,orLook.y,orMask);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,orLook.x,orMask);');
  };
  material.customProgramCacheKey=()=>`${key.call(material)}|ore`;return material;
}
