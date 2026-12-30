import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {PackedPair} from './envArt/worldArtMaterials';

/** Ores of the ordinary world (models: tools/world-art/build_ores_v22.py, high quality metal build_ores_v5.py): host rock with its own ore body, shaded without extra textures, and four stages of being mined away. */
export type OreKind='stone'|'metal'|'sulfur'|'hqmetal';
export const ORE_STAGES=4;
/** 0 = untouched, 3 = last quarter. Derived from the saved amount, so nothing new is stored. */
export const oreStage=(remaining:number,capacity:number):number=>capacity<=0?0:Math.max(0,Math.min(ORE_STAGES-1,Math.floor((1-remaining/capacity)*ORE_STAGES)));

const LOOK:Record<OreKind,{rock:number;ore:number;dark:number;metal:number;rough:number;veins:number;grain:number}>={
  stone:{rock:0xa9a496,ore:0xc4beae,dark:0x77736a,metal:0,rough:.82,veins:.22,grain:18},
  metal:{rock:0x806657,ore:0xaebac2,dark:0x7a3d1f,metal:.45,rough:.36,veins:.62,grain:26},
  sulfur:{rock:0x8b877c,ore:0xd8cc36,dark:0x9a8a1e,metal:0,rough:.42,veins:.85,grain:34},
  hqmetal:{rock:0x5a636b,ore:0xc3d2da,dark:0x6c7f8d,metal:.62,rough:.27,veins:.7,grain:20},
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

/** The part of a model that stands above the ground: ore models continue 0.7 m below it, so that no slope shows their underside. */
export function visibleBounds(geometry:THREE.BufferGeometry,matrix:THREE.Matrix4=new THREE.Matrix4(),groundAt:(x:number,z:number)=>number=()=>0):THREE.Box3{
  const p=geometry.getAttribute('position'),v=new THREE.Vector3(),box=new THREE.Box3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(matrix);if(v.y>groundAt(v.x,v.z)-.02)box.expandByPoint(v);}return box;
}
const wobble=(v:THREE.Vector3)=>Math.sin(v.x*9.1+v.z*4.7)*.4+Math.sin(v.y*11.3-v.x*5.9+1.7)*.35+Math.sin(v.z*17.9+v.y*7.3)*.25;
/** Broken-off pieces around the foot of a partly mined ore; more of them with every stage. */
function rubble(stage:number,rand:()=>number,half:THREE.Vector3,centre:THREE.Vector3,withOre:boolean):THREE.BufferGeometry[]{
  const parts:THREE.BufferGeometry[]=[];
  for(let i=0;i<stage*6;i++){
    const size=.045+rand()*rand()*.12,angle=rand()*6.283,reach=.72+rand()*.42,rock=new THREE.IcosahedronGeometry(size,1),p=rock.getAttribute('position'),stretch=[1+rand()*.6,.6+rand()*.3,.8+rand()*.4],spin=rand()*6,own=rand()*50;
    for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),w=.82+.3*Math.abs(Math.sin(x/size*2.1+own)*Math.cos(z/size*1.7+own)*Math.sin(y/size*1.9+2));p.setXYZ(k,x*w*stretch[0]!,y*w*stretch[1]!,z*w*stretch[2]!);}
    rock.rotateX(rand()*.8);rock.rotateY(spin);rock.translate(centre.x+Math.cos(angle)*half.x*reach,size*.18,centre.z+Math.sin(angle)*half.z*reach);rock.deleteAttribute('uv');rock.computeVertexNormals();
    const n=p.count;rock.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3).fill(.95),3));rock.setAttribute('ore',new THREE.BufferAttribute(new Float32Array(n).fill(withOre&&i%4===1?1:0),1));rock.setAttribute('fresh',new THREE.BufferAttribute(new Float32Array(n).fill(.8),1));parts.push(rock);
  }
  return parts;
}
/** Joins corners whose every attribute agrees to a tenth of a millimetre. Whole numbers in one table instead of a text key per corner, so a stage is ready several times sooner. */
export function weldEqual(source:THREE.BufferGeometry):THREE.BufferGeometry{
  const names=Object.keys(source.attributes),attributes=names.map(name=>source.getAttribute(name)),count=attributes[0]!.count,width=attributes.reduce((sum,a)=>sum+a.itemSize,0),keys=new Int32Array(count*width);
  let column=0;for(const a of attributes)for(let k=0;k<a.itemSize;k++,column++)for(let i=0;i<count;i++)keys[i*width+column]=Math.round(a.getComponent(i,k)*1e4);
  let slots=1;while(slots<count*2)slots*=2;const table=new Int32Array(slots).fill(-1),kept:number[]=[],index=new Uint32Array(count);
  for(let i=0;i<count;i++){
    let h=2166136261;for(let k=0;k<width;k++)h=Math.imul(h^keys[i*width+k]!,16777619);h^=h>>>15;let slot=(h>>>0)&(slots-1);
    for(;;){const known=table[slot]!;if(known<0){table[slot]=kept.length;index[i]=kept.length;kept.push(i);break;}const from=kept[known]!*width,to=i*width;let same=true;for(let k=0;k<width;k++)if(keys[from+k]!==keys[to+k]){same=false;break;}if(same){index[i]=known;break;}slot=(slot+1)&(slots-1);}
  }
  const result=new THREE.BufferGeometry();attributes.forEach((a,n)=>{const values=new Float32Array(kept.length*a.itemSize);for(let i=0;i<kept.length;i++)for(let k=0;k<a.itemSize;k++)values[i*a.itemSize+k]=a.getComponent(kept[i]!,k);result.setAttribute(names[n]!,new THREE.BufferAttribute(values,a.itemSize));});
  result.setIndex(new THREE.BufferAttribute(kept.length>65535?index:Uint16Array.from(index),1));return result;
}
/**
 * Break pieces off: vertices outside a cutting plane move onto it and roughen, which leaves uneven fresh faces and a smaller
 * silhouette. The same seed cuts the same planes in every LOD, a later stage only adds planes, and the buried foot stays in place.
 */
export function minedGeometry(source:THREE.BufferGeometry,stage:number,seed:number,reference:THREE.Box3):THREE.BufferGeometry{
  let geometry=source.index?source.toNonIndexed():source.clone();const position=geometry.getAttribute('position'),ore=geometry.getAttribute('ore'),fresh=geometry.getAttribute('fresh'),centre=reference.getCenter(new THREE.Vector3()),half=reference.getSize(new THREE.Vector3()).multiplyScalar(.5),v=new THREE.Vector3(),step=new THREE.Vector3();
  let state=(seed*2654435761)>>>0||1;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;},turn=rand()*Math.PI*2;
  const original=Float32Array.from(position.array),support=(n:THREE.Vector3)=>{let most=0;for(let i=0;i<original.length;i+=3)if(original[i+1]!>reference.min.y)most=Math.max(most,(original[i]!-centre.x)*n.x+(original[i+1]!-centre.y)*n.y+(original[i+2]!-centre.z)*n.z);return most;};
  for(let cut=0;cut<stage*3;cut++){
    // Three cuts per stage: one from above, two from opposite sides, turned a little further each time.
    const angle=turn+cut*2.4+rand()*.5,lift=cut%3===0?2.6+rand()*1.2:.25+rand()*.45,n=new THREE.Vector3(Math.cos(angle),lift,Math.sin(angle)).normalize(),depth=[.22,.42,.6][Math.floor(cut/3)]!*(.85+rand()*.3);
    // Measured on the rock itself, not on its box, so that every cut takes a real piece.
    const reach=support(n)*(1-depth);
    for(let i=0;i<position.count;i++){v.fromBufferAttribute(position,i);const body=ore.getX(i)>.5,over=step.copy(v).sub(centre).dot(n)-reach-wobble(v)*.032*half.y-(body?.012:0);if(over<=0)continue;v.addScaledVector(n,-over);position.setXYZ(i,v.x,v.y,v.z);fresh.setX(i,1);}
  }
  const chips=rubble(stage,rand,half,centre,ore.array.some(value=>value>.5)).map(chip=>{const flat=chip.index?chip.toNonIndexed():chip;if(flat!==chip)chip.dispose();return flat;});
  for(const name of Object.keys(geometry.attributes))if(!['position','normal','color','ore','fresh'].includes(name))geometry.deleteAttribute(name);
  if(chips.length){const joined=mergeGeometries([geometry,...chips],false);if(joined){geometry.dispose();geometry=joined;}chips.forEach(chip=>chip.dispose());}
  geometry.computeVertexNormals();
  // Weld equal corners again: the flat faces keep their own normals and the mesh stays small.
  const welded=weldEqual(geometry);geometry.dispose();welded.computeBoundingBox();welded.computeBoundingSphere();return welded;
}

const NOISE='float orHash(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat orNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(orHash(i),orHash(i+vec3(1,0,0)),f.x),mix(orHash(i+vec3(0,1,0)),orHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(orHash(i+vec3(0,0,1)),orHash(i+vec3(1,0,1)),f.x),mix(orHash(i+vec3(0,1,1)),orHash(i+vec3(1,1,1)),f.x),f.y),f.z);}';
/**
 * Rock surface projected from three sides in the model's own space, so the pattern stays on the rock while it is mined. Ore runs through
 * the body as slanting sheets: a break shows the continuation of the vein that was visible outside. Weathering, lichen and soil sit only on old faces.
 */
export function oreMaterial(kind:OreKind,surface:PackedPair,wetness:{value:number}):THREE.MeshStandardMaterial{
  const look=LOOK[kind],material=new THREE.MeshStandardMaterial({name:`Ore ${kind}`,vertexColors:true,roughness:.9,metalness:0});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{orMap:{value:surface.albedo},orNr:{value:surface.nr},orRock:{value:new THREE.Color(look.rock)},orBody:{value:new THREE.Color(look.ore)},orDark:{value:new THREE.Color(look.dark)},orLook:{value:new THREE.Vector4(look.metal,look.rough,look.veins,look.grain)},orWet:wetness});
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float ore;attribute float fresh;varying float vOre;varying float vFresh;varying vec3 vOrePos;varying vec3 vOreNormal;varying vec3 vOreOwn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOreOwn=fract(sin(vec3(dot(modelMatrix[3].xz,vec2(12.99,78.23)),dot(modelMatrix[3].xz,vec2(39.35,11.14)),dot(modelMatrix[3].xz,vec2(73.16,52.24))))*4375.85);vOre=ore;vFresh=fresh;vOrePos=position;vOreNormal=normal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying float vOre;varying float vFresh;varying vec3 vOrePos;varying vec3 vOreNormal;varying vec3 vOreOwn;uniform sampler2D orMap;uniform sampler2D orNr;uniform vec3 orRock;uniform vec3 orBody;uniform vec3 orDark;uniform vec4 orLook;uniform float orWet;float orMask;float orRough;vec3 orTilt;${NOISE}
float orSheet(vec3 p,vec3 n,float d,float w){float wide=orNoise(p*1.9+d*7.);return 1.-smoothstep(w*.55,w*1.25,abs(dot(p,n)-d+(orNoise(p*2.7)-.5)*.34+(orNoise(p*11.)-.5)*.07)/max(.08,wide*1.5-.32));}`)
      .replace('#include <color_fragment>',`{
vec3 orN=normalize(vOreNormal),orW=pow(abs(orN),vec3(5.));orW/=orW.x+orW.y+orW.z;vec3 orP=vOrePos*.72;
vec3 orTex=texture2D(orMap,orP.zy).rgb*orW.x+texture2D(orMap,orP.xz).rgb*orW.y+texture2D(orMap,orP.xy).rgb*orW.z;
vec4 orA=texture2D(orNr,orP.zy),orB=texture2D(orNr,orP.xz),orC=texture2D(orNr,orP.xy);orRough=orA.a*orW.x+orB.a*orW.y+orC.a*orW.z;
orTilt=vec3(0.,orA.y-.5,orA.x-.5)*orW.x+vec3(orB.x-.5,0.,orB.y-.5)*orW.y+vec3(orC.x-.5,orC.y-.5,0.)*orW.z;
float orGrain=orNoise(vOrePos*orLook.w),orWide=orNoise(vOrePos*2.6+3.1),orLum=dot(orTex,vec3(.3,.59,.11));
float orVein=max(orSheet(vOrePos,normalize(vec3(.55,.72,.42)),.30+(vOreOwn.x-.5)*.5,.040+vOreOwn.y*.034),max(orSheet(vOrePos,normalize(vec3(-.68,.61,.40)),.16-(vOreOwn.y-.5)*.4,.034+vOreOwn.z*.028),orSheet(vOrePos,normalize(vec3(.12,.80,-.59)),.46,.038)))*orLook.z;
orMask=max(smoothstep(.35,.65,vOre+(orGrain-.5)*.3),smoothstep(.42,.6,orVein*(.72+orGrain*.5)));
/* Every deposit has a tone of its own: greyer, warmer, lighter or darker host rock. */vec3 orOwn=mix(vec3(.80,.86,.94),vec3(1.16,1.04,.86),vOreOwn.x)*(.82+.36*vOreOwn.z);vec3 orStone=orRock*orOwn*mix(.5,1.5,smoothstep(.12,.62,orLum))*(.86+orWide*.28);
float orStain=smoothstep(.0,.5,orVein)*(1.-orMask)*.55;orStone=mix(orStone,orStone*mix(vec3(1.),orDark*3.2,.6),orStain);
float orOld=1.-smoothstep(.2,.7,vFresh),orLichen=smoothstep(.56,.74,orNoise(vOrePos*5.3+9.)*.6+orWide*.4)*smoothstep(.1,.8,orN.y)*orOld*(1.-orMask);
orStone=mix(orStone*(1.+vFresh*.30),vec3(.235,.26,.15)*(.6+orLum),orLichen*.62);
vec3 orTone=mix(orDark,orBody,smoothstep(.24,.7,orGrain*.55+orWide*.45))*(.8+orLum*.55);
float orSoil=(1.-smoothstep(-.02,.17,vOrePos.y+(orWide-.5)*.16))*(1.-vFresh*.5);
diffuseColor.rgb=mix(mix(orStone,orTone,orMask),vec3(.115,.088,.058)*(.7+orLum*.7),orSoil*.72)*vColor.rgb*(1.-orWet*.32);orMask*=1.-orSoil*.8;}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(clamp(.55+orRough*.45,.5,1.),orLook.y,orMask),.3,orWet*.7);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=orLook.x*orMask;')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+normalMatrix*orTilt*mix(1.35,.7,orMask));');
    shader.fragmentShader=shader.fragmentShader.replace('uniform vec4 orLook;','uniform vec4 orLook;uniform mat3 normalMatrix;');
  };
  material.customProgramCacheKey=()=>'tideland-ore-v5';return material;
}
