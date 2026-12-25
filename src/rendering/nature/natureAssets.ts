import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {addInstanceWindResponse} from '../materials';
import {understoryGeometry,understoryMaterial} from '../envArt/v4Understory';
import {triplanar} from '../envArt/environmentArtOverhaul';
import {TREAD} from '../skyReflection';
import {matte,surfaceMaterial,type PackedPair} from '../envArt/worldArtMaterials';

export type NatureSlot='foliage'|'plain'|'moss'|'rock'|'sandstone'|'bark';
export interface NaturePart{geometry:THREE.BufferGeometry;slot:NatureSlot}
/** Up to three detail levels, each with one part per surface. */
export type NatureLibrary=Map<string,NaturePart[][]>;
export interface NatureTextures{granite:PackedPair;sandstone:PackedPair;moss:PackedPair;bark:PackedPair|null;/** Leaf atlas; without it the plant material stays empty. */atlas:THREE.Texture|null}
export interface NatureHost{wetness:{value:number};wind:{time:{value:number};strength:{value:number}}}

async function scene(path:string):Promise<THREE.Group>{const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);return(await loader.loadAsync(new URL(`assets/world-art/${path}.glb`,document.baseURI).toString())).scene;}
function discard(root:THREE.Object3D,keep:ReadonlySet<THREE.BufferGeometry>):void{root.traverse(object=>{if(!(object instanceof THREE.Mesh))return;if(!keep.has(object.geometry))object.geometry.dispose();for(const material of [object.material].flat() as THREE.Material[])material.dispose();});}
const SLOTS:Readonly<Record<string,NatureSlot>>={plain:'plain',moss:'moss',rock:'rock',bark:'bark',cbark:'bark',birchbark:'bark'};
/** Rocks and small ground details: `asset__lodN__slot` meshes of the landscape packs. */
export async function loadNatureParts(files:readonly string[],sandstone:ReadonlySet<string>=new Set()):Promise<NatureLibrary>{
  const library:NatureLibrary=new Map(),roots=await Promise.all(files.map(scene)),keep=new Set<THREE.BufferGeometry>();
  for(const root of roots){root.updateMatrixWorld(true);root.traverse(object=>{if(!(object instanceof THREE.Mesh))return;const [asset,lod,slot]=object.name.split('__'),surface=SLOTS[slot??''];if(!asset||!lod||!surface)return;let levels=library.get(asset);if(!levels)library.set(asset,levels=[[],[],[]]);const geometry=object.geometry as THREE.BufferGeometry;geometry.applyMatrix4(object.matrixWorld);keep.add(geometry);levels[Number(lod.slice(3))]!.push({geometry,slot:sandstone.has(asset)?'sandstone':surface});});discard(root,keep);}
  return library;
}
/** Plants and dead wood that share the foliage atlas: every level becomes one geometry and one draw. */
export async function loadPlantParts(file:string,plants:Readonly<Record<string,number>>,slot:NatureSlot='foliage'):Promise<NatureLibrary>{
  const root=await scene(file),library:NatureLibrary=new Map();try{for(const [asset,scale] of Object.entries(plants))library.set(asset,([0,1,2] as const).map(lod=>[{geometry:understoryGeometry(root,asset,lod,scale),slot}]));}finally{discard(root,new Set());}return library;
}
const half=(shader:{fragmentShader:string;uniforms:Record<string,THREE.IUniform>},wet:{value:number})=>{shader.uniforms.natureWet=wet;shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float natureWet;').replace('#include <color_fragment>','diffuseColor.rgb*=vColor.rgb*(1.-natureWet*.28);').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.4,natureWet*.6);');};
function wrap<T extends THREE.Material>(material:T,key:string,edit:(shader:THREE.WebGLProgramParametersWithUniforms)=>void):T{const compile=material.onBeforeCompile,cache=material.customProgramCacheKey;material.onBeforeCompile=function(shader,renderer){Reflect.apply(compile,this,[shader,renderer]);edit(shader);};material.customProgramCacheKey=()=>`${cache.call(material)}|${key}`;return material;}
/** Grass and herbs give way around the walker's legs and lie down under the feet. */
function yields(material:THREE.Material):void{wrap(material,'nature-tread',shader=>{shader.uniforms.natureTread=TREAD;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 natureTread;').replace('#include <project_vertex>',`#ifdef USE_INSTANCING
{vec3 root=instanceMatrix[3].xyz;vec2 off=root.xz-natureTread.xz;float far=length(off);if(far<1.15&&abs(root.y-natureTread.y)<1.4){float push=1.-smoothstep(.22,1.15,far);vec3 away=transpose(mat3(instanceMatrix))*vec3(off.x,0.,off.y)/max(far*dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),.02);float up=clamp(transformed.y*1.6,0.,1.);transformed+=away*push*up*.34;transformed.y*=1.-push*.45;}}
#endif
#include <project_vertex>`);});}
export function natureMaterials(textures:NatureTextures,host:NatureHost):Record<NatureSlot,THREE.Material>{
  const plain=new THREE.MeshStandardMaterial({name:'nature plain',vertexColors:true,roughness:.82,side:THREE.DoubleSide});addInstanceWindResponse(plain,host.wind.time,host.wind.strength,.10,.22);
  wrap(plain,'nature-half',shader=>{half(shader,host.wetness);shader.vertexShader=shader.vertexShader.replace(/float windHeight=([^;]+);/,'float windHeight=($1)*(1.-color.a);');});
  const moss=new THREE.MeshStandardMaterial({name:'nature moss',vertexColors:true,roughness:.96});
  wrap(moss,'nature-moss',shader=>{shader.uniforms.mossMap={value:textures.moss.albedo};shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMoss;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMoss=position;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D mossMap;varying vec3 vMoss;').replace('#include <map_fragment>','vec3 mossRgb=texture2D(mossMap,vMoss.xz*2.2+vMoss.y).rgb;diffuseColor.rgb=mix(vec3(dot(mossRgb,vec3(.3,.59,.11))),mossRgb,.72)*vec3(1.15,1.,.9);');half(shader,host.wetness);});
  const pbr=(name:string,pair:PackedPair)=>({name,albedo:pair.albedo,nr:pair.nr}),rock=triplanar('nature rock',pbr('granite',textures.granite),{wet:host.wetness,moss:pbr('moss',textures.moss),cavity:.55,tint:new THREE.Color().setScalar(1.35)}),sandstone=triplanar('nature sandstone',pbr('sandstone',textures.sandstone),{wet:host.wetness,cavity:.6,tint:new THREE.Color(1.12,1.16,1.10)});
  const foliage=textures.atlas?understoryMaterial(textures.atlas):new THREE.MeshLambertMaterial();addInstanceWindResponse(foliage,host.wind.time,host.wind.strength,1,.13);
  yields(foliage);yields(plain);
  const bark=surfaceMaterial('nature bark',textures.bark,{gain:2.4,normal:1.3,wet:host.wetness});
  return{foliage,plain:matte(plain,.3),moss:matte(moss,.15),rock:matte(rock,.5),sandstone:matte(sandstone,.5),bark:matte(bark,.4)};
}
export function shrinkWithDistance(material:THREE.Material,eye:{value:THREE.Vector2},reach:{value:number}):void{
  wrap(material,'nature-shrink',shader=>{shader.uniforms.natureEye=eye;shader.uniforms.natureReach=reach;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 natureEye;uniform float natureReach;').replace('#include <project_vertex>','#ifdef USE_INSTANCING\ntransformed*=1.-smoothstep(natureReach*.62,natureReach,distance(instanceMatrix[3].xz,natureEye));\n#endif\n#include <project_vertex>');});
}
