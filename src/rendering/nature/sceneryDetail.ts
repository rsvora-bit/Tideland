import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {reflectSky} from '../skyReflection';
import type {NatureLibrary} from './natureAssets';

/** Name under which the authored COLOR_0 of a rock (cavity, moss, tone, seat) waits until the rock surface is loaded. */
export const ROCK_DATA='rockData';
/** Swaps the painted tint of a rock for its authored surface data. False when the rock has none. */
export function useRockData(geometry:THREE.BufferGeometry):boolean{
  const data=geometry.getAttribute(ROCK_DATA);if(!data)return geometry.userData.rockSurface===true;
  geometry.setAttribute('color',data);geometry.deleteAttribute(ROCK_DATA);geometry.userData.rockSurface=true;return true;
}
/** What one placement does to the surface data: x cavity, y how much moss the climate allows, z tone. */
export function rockPlacementTint(biome:string,x:number,z:number,target=new THREE.Color()):THREE.Color{
  const moss=biome==='TEMPERATE FOREST'||biome==='WETLAND / MARSH'?1.25:biome==='TEMPERATE GRASSLAND'?.9:biome==='COAST'?.3:biome==='ARID'?0:.22,wave=Math.sin(x*1.71+z*.93),other=Math.sin(x*.37-z*.61);
  return target.setRGB(1,moss*(.75+.25*other),.9+.22*wave,THREE.LinearSRGBColorSpace);
}
const size=new THREE.Vector3(),centre=new THREE.Vector3(),goal=new THREE.Vector3(),middle=new THREE.Vector3();
/** A copy of a stone that fills the bounds of the shape it replaces; `height` flattens it onto the same underside. */
export function stoneInBounds(stone:THREE.BufferGeometry,reference:THREE.BufferGeometry,height=1):THREE.BufferGeometry{
  const geometry=stone.clone();geometry.computeBoundingBox();reference.computeBoundingBox();const from=geometry.boundingBox!,to=reference.boundingBox!;from.getSize(size);from.getCenter(centre);to.getSize(goal);to.getCenter(middle);
  geometry.translate(-centre.x,-from.min.y,-centre.z);geometry.scale(goal.x/Math.max(size.x,1e-5),goal.y*height/Math.max(size.y,1e-5),goal.z/Math.max(size.z,1e-5));geometry.translate(middle.x,to.min.y,middle.z);geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}
/** One detail level of a ground detail as a single geometry, scaled evenly. */
export function detailGeometry(library:NatureLibrary,asset:string,lod:number,scale:number):THREE.BufferGeometry{
  const parts=library.get(asset)?.[lod];if(!parts?.length)throw new Error(`Ground detail ${asset} LOD${lod} is missing`);
  const geometry=parts.length===1?parts[0]!.geometry.clone():mergeGeometries(parts.map(part=>part.geometry));if(!geometry)throw new Error(`Ground detail ${asset} has mixed parts`);geometry.scale(scale,scale,scale);geometry.computeBoundingSphere();return geometry;
}
/** Vertices per ring of `marshPoolGeometry`. */
const POOL_SEGMENTS=40;
/** Depth of the pool from 1 in the middle to 0 at the rim, per vertex. */
export function addPoolDepth(geometry:THREE.BufferGeometry):THREE.BufferGeometry{
  const count=geometry.getAttribute('position').count,rings=(count-1)/POOL_SEGMENTS,depth=new Float32Array(count);for(let i=0;i<count;i++)depth[i]=i===0?1:1-(Math.floor((i-1)/POOL_SEGMENTS)+1)/rings;
  geometry.setAttribute('poolDepth',new THREE.BufferAttribute(depth,1));return geometry;
}
/** Still, peat-dark water that mirrors the sky and runs out into soaked soil instead of a painted rim. */
export function marshPoolMaterial(time:{value:number}):THREE.MeshStandardMaterial{
  const material=new THREE.MeshStandardMaterial({name:'marsh pool water',color:0xffffff,roughness:.9,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  material.onBeforeCompile=shader=>{
    shader.uniforms.poolTime=time;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float poolDepth;varying float vPool;varying vec2 vPoolAt;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPool=poolDepth;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 p=vec4(transformed,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\nvPoolAt=(modelMatrix*p).xz;}');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform float poolTime;varying float vPool;varying vec2 vPoolAt;
float poolHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float poolNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(poolHash(i),poolHash(i+vec2(1.,0.)),f.x),mix(poolHash(i+vec2(0.,1.)),poolHash(i+1.),f.x),f.y);}
float poolWater=0.;`)
      .replace('#include <color_fragment>',`float poolEdge=vPool+(poolNoise(vPoolAt*3.1)-.5)*.16+(poolNoise(vPoolAt*9.)-.5)*.07;poolWater=smoothstep(.27,.33,poolEdge);
vec3 peat=mix(vec3(.030,.034,.020),vec3(.012,.016,.013),smoothstep(.3,.8,poolEdge));float scum=smoothstep(.62,.74,poolNoise(vPoolAt*2.3+4.7)*.7+poolNoise(vPoolAt*13.)*.3)*smoothstep(.75,.4,poolEdge);peat=mix(peat,vec3(.075,.095,.025),scum*.75);
diffuseColor.rgb=mix(vec3(.040,.031,.018),peat,poolWater);diffuseColor.a=mix(smoothstep(.0,.27,poolEdge)*.62,.95,poolWater);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.5,mix(.07,.55,scum),poolWater);')
      .replace('#include <normal_fragment_maps>','{vec2 q=vPoolAt*2.2;float t=poolTime*.35;vec2 slope=vec2(poolNoise(q+vec2(t,0.))-poolNoise(q+vec2(t+.35,0.)),poolNoise(q+vec2(3.,t))-poolNoise(q+vec2(3.,t+.35)))*.05*poolWater;normal=normalize(normal+(viewMatrix*vec4(slope.x,0.,slope.y,0.)).xyz);}');
  };
  material.customProgramCacheKey=()=>'marsh-pool';reflectSky(material,'pool','poolWater*(1.-scum)*.95');return material;
}
