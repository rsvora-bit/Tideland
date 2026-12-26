import {CROWN_HIGHLIGHT} from './worldArtMaterials';
import {addLeafGlow} from '../shaderStyle';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** One V4 plant that takes over an existing ground-cover batch. Placement, counts and seeds stay with the environment. */
export interface UnderstoryChoice {variant:string;scale:number;/** Metres up to which the detailed and the middle model are drawn. */levels:readonly [number,number];/** Bushes are drawn further than herbs. */shrub:boolean;/** Brightness of the batch next to the ground it grows on. */tone:number}
export const UNDERSTORY_BATCHES:Readonly<Record<string,UnderstoryChoice>>={
  'Forest fern understory':{variant:'fern_a',scale:1.4,levels:[11,30],shrub:false,tone:0.6},
  'Forest shrub understory':{variant:'shrub_hazel',scale:.75,levels:[16,42],shrub:true,tone:0.68},
  'Coastal shrubs':{variant:'shrub_oak',scale:.9,levels:[16,42],shrub:true,tone:0.74},
  'Dry meadow tufts':{variant:'drygrass_a',scale:1.3,levels:[11,28],shrub:false,tone:1},
  'Marsh reeds':{variant:'reed_a',scale:1.1,levels:[12,32],shrub:false,tone:0.9},
};
const MEADOW=['grass_a','meadow_mix','grass_b','meadow_white'] as const,SHORE=['grass_b','drygrass_a'] as const,DRY=['drygrass_a','drygrass_b'] as const,HIGH=['drygrass_b','heather_a'] as const,WET=['grass_b','flax_b'] as const;
export const GRASS_VARIANTS:readonly string[]=[...new Set([...MEADOW,...SHORE,...DRY,...HIGH,...WET])];
/** Plant of a 64 m grass chunk, from the biome at its centre and its seeded variant number. */
export function grassVariantForBiome(biome:string,variant:number):string {
  const set=biome==='SNOW / ALPINE'||biome==='ROCKY MOUNTAIN'?HIGH:biome==='ARID'?DRY:biome==='COAST'?SHORE:biome==='WETLAND / MARSH'?WET:MEADOW;return set[Math.abs(Math.trunc(variant))%set.length]!;
}

/** An opaque leaf area of the foliage atlas (1024 px, top-left origin): stems sample it, so a plant stays one draw call. */
const STEM_UV=[896/1024,396/1024] as const,STEM_TINT=[.41,.235,.30] as const;
/** What the vertex colour must be for that leaf area to show a colour (linear). */
const LEAF=[.307,.376,.149] as const;
/** Slender seed heads on stalks of their own. The heads painted into the atlas are cut out: on a card they looked like bricks. */
function cattails(spread:number,lod:0|1|2):THREE.BufferGeometry {
  const count=[6,4,3][lod]!,sides=[7,5,3][lod]!,position:number[]=[],normal:number[]=[],uv:number[]=[],color:number[]=[],index:number[]=[],at=(i:number,k:number)=>{const v=Math.sin(i*127.1+k*311.7+spread*74.7)*43758.5453;return v-Math.floor(v);};
  const STALK=[.13,.17,.055],HEAD=[.105,.050,.024],TOP=[.30,.24,.12];
  for(let i=0;i<count;i++){
    const a=i*2.399+at(i,1),r=spread*Math.sqrt((i+.4)/count),lean=.10+at(i,2)*.12,tall=1.02+at(i,3)*.36,long=.15+at(i,4)*.06,x=Math.cos(a)*r,z=Math.sin(a)*r,tone=.8+at(i,5)*.4;
    // Height, radius and colour of every ring from the root to the tip; colours change at doubled rings.
    const rings:[number,number,number[]][]=lod===2?[[0,.007,STALK],[tall,.006,STALK],[tall,.013,HEAD],[tall+long,.013,HEAD]]:[[0,.007,STALK],[tall*.55,.006,STALK],[tall,.005,STALK],[tall,.004,HEAD],[tall+.012,.0135,HEAD],[tall+long*.5,.0155,HEAD],[tall+long-.014,.013,HEAD],[tall+long,.004,HEAD],[tall+long,.003,TOP],[tall+long+.13,.0008,TOP]];
    const base=position.length/3;rings.forEach(([h,radius,rgb],j)=>{const k=h/tall,cx=x+Math.cos(a)*lean*k*k*.9,cz=z+Math.sin(a)*lean*k*k*.9;for(let s=0;s<sides;s++){const t=s/sides*Math.PI*2+i,nx=Math.cos(t),nz=Math.sin(t);position.push(cx+nx*radius,h,cz+nz*radius);normal.push(nx*.35,.94,nz*.35);uv.push(...STEM_UV);for(let c=0;c<3;c++)color.push(rgb[c]!*tone/LEAF[c]!);if(j){const p=base+(j-1)*sides,q=base+j*sides,n=(s+1)%sides;index.push(p+s,q+s,q+n,p+s,q+n,p+n);}}});
  }
  const part=new THREE.BufferGeometry();part.setAttribute('position',new THREE.Float32BufferAttribute(position,3));part.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));part.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));part.setAttribute('color',new THREE.Float32BufferAttribute(color,3));part.setIndex(index);return part;
}
/** Merge one variant and LOD into a single geometry with RGB vertex colours. COLOR_0 is half range and its alpha holds sway, not opacity. */
export function understoryGeometry(source:THREE.Object3D,variant:string,lod:0|1|2,scale=1):THREE.BufferGeometry {
  source.updateMatrixWorld(true);const parts:THREE.BufferGeometry[]=[],prefix=`${variant}__lod${lod}__`;
  source.traverse(object=>{
    if(!(object instanceof THREE.Mesh)||!object.name.startsWith(prefix))return;
    const from=object.geometry,stem=/bark/.test(object.name.slice(prefix.length)),count=from.getAttribute('position').count,part=new THREE.BufferGeometry(),position=new Float32Array(count*3),normal=new Float32Array(count*3),uv=new Float32Array(count*2),color=new Float32Array(count*3);
    const p=from.getAttribute('position'),n=from.getAttribute('normal'),t=from.getAttribute('uv'),c=from.getAttribute('color');
    for(let i=0;i<count;i++){
      position.set([p.getX(i),p.getY(i),p.getZ(i)],i*3);normal.set([n.getX(i),n.getY(i),n.getZ(i)],i*3);
      uv.set(stem||!t?STEM_UV:[t.getX(i),t.getY(i)],i*2);
      const rgb=c?[c.getX(i)*2,c.getY(i)*2,c.getZ(i)*2]:[1,1,1];if(stem)for(let k=0;k<3;k++)rgb[k]=rgb[0]!*STEM_TINT[k]!;color.set(rgb,i*3);
    }
    part.setAttribute('position',new THREE.BufferAttribute(position,3));part.setAttribute('normal',new THREE.BufferAttribute(normal,3));part.setAttribute('uv',new THREE.BufferAttribute(uv,2));part.setAttribute('color',new THREE.BufferAttribute(color,3));
    const index=from.index;part.setIndex(index?Array.from({length:index.count},(_,i)=>index.getX(i)):Array.from({length:count},(_,i)=>i));
    part.applyMatrix4(object.matrixWorld);parts.push(part);
  });
  if(parts.length&&variant.startsWith('reed_'))parts.push(cattails(variant==='reed_a'?.30:.55,lod));
  const merged=parts.length?mergeGeometries(parts,false):null;for(const part of parts)part.dispose();
  if(!merged)throw new Error(`Missing V4 plant ${variant} LOD${lod}`);
  merged.scale(scale,scale,scale);merged.computeBoundingBox();merged.computeBoundingSphere();merged.name=`${variant} LOD${lod}`;return merged;
}
/** Leaf cards keep their authored crown normals on both faces; otherwise every card seen from behind turns black. The highlight stays as low as the plants were painted for. */
export function keepAuthoredNormals<T extends THREE.Material>(material:T):T {
  if(material.userData.authoredFoliageNormals)return material;material.userData.authoredFoliageNormals=true;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(compile,this,[shader,renderer]);shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>\n{float leafShine=.15*${CROWN_HIGHLIGHT};material.specularColor*=leafShine;material.specularF90*=leafShine;}`);addLeafGlow(shader);};
  material.customProgramCacheKey=()=>`${key.call(material)}|authored-normals-v3`;return material;
}
/** Leaves the brown heads of the reed cell out; see cattails(). */
function withoutPaintedHeads<T extends THREE.Material>(material:T):T {
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(compile,this,[shader,renderer]);shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(vMapUv.x>.75&&vMapUv.y>.75&&sampledDiffuseColor.r>sampledDiffuseColor.g*1.22)discard;');};
  material.customProgramCacheKey=()=>`${key.call(material)}|reed-heads`;return material;
}
export function understoryMaterial(atlas:THREE.Texture):THREE.MeshLambertMaterial {
  return keepAuthoredNormals(withoutPaintedHeads(new THREE.MeshLambertMaterial({name:'V4 understory',color:new THREE.Color().setScalar(.84),map:atlas,alphaTest:.42,vertexColors:true,side:THREE.DoubleSide})));
}
