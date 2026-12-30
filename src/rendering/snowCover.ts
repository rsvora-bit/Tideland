import * as THREE from 'three';
import {BAND_TOP,FREEZING,SNOW_BANDS} from '../world/snow';

/**
 * Snow on everything that stands in the open. One piece of shader is part of every lit material of the game, so no surface has to be told
 * about it: it knows the temperature of its place, how steep it is and whether anything stands above it. All materials share the same few
 * numbers and one small picture of the roofs. A material that never carries snow gets the define `TIDE_NO_SNOW`.
 */
const shared=<T extends {clone():unknown}>(value:T):T=>{/* materials copy the values of their uniforms; this one stays the same object */value.clone=()=>value;return value;};
const state=shared(new THREE.Vector4(0,0,1/1000,0)),bands=shared(new THREE.Matrix4().set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0)),place=shared(new THREE.Vector4(0,0,0,0)),iced=shared(new THREE.Matrix4().multiplyScalar(0)),fires=shared(new THREE.Matrix4().multiplyScalar(0));
const roofs=new THREE.WebGLRenderTarget(1024,1024,{format:THREE.RedFormat,type:THREE.HalfFloatType,depthBuffer:true,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
roofs.texture.name='Snow roofs';
export const SNOW_WINDOW=128;
/** Burnt places near the eye: x, y, z of the foot and the size in whole tenths of a metre plus how black it is; the second list holds how much still glows. */
export const SCORCHED=8;
const scorchA=shared(new THREE.Matrix4().multiplyScalar(0)),scorchB=shared(new THREE.Matrix4().multiplyScalar(0)),glowing=shared(new THREE.Matrix4().multiplyScalar(0));
export function setScorch(list:readonly {x:number;y:number;z:number;size:number;burnt:number;fire:number}[]):void{
  for(let i=0;i<SCORCHED;i++){const o=list[i];(i<4?scorchA:scorchB).elements.splice(i%4*4,4,o?.x??0,o?.y??0,o?.z??0,o?Math.round(o.size*10)+Math.min(.98,Math.max(0,o.burnt)):0);glowing.elements[i]=o?.fire??0;}glowing.elements[15]=list.length?1:0;
}
export const snowUniforms={tideSnow:{value:state},tideSnowBands:{value:bands},tideFires:{value:fires},tideScorchA:{value:scorchA},tideScorchB:{value:scorchB},tideGlowing:{value:glowing},/* A list of one: materials copy a list with the same picture in it, while the picture alone would be thrown away. */tideRoofs:{value:[roofs.texture]},tideRoofsAt:{value:place}};

/** Shared by surfaces and flakes: is the point under the open sky? 1 in the open, 0 under a roof. */
export const ROOF_GLSL=`uniform sampler2D tideRoofs[1];uniform vec4 tideRoofsAt;
float tideOpen(vec3 p){if(tideRoofsAt.w<.5)return 1.;vec2 q=(p.xz-tideRoofsAt.xy)/tideRoofsAt.z;float edge=max(abs(q.x),abs(q.y));if(edge>=1.)return 1.;float roof=texture2D(tideRoofs[0],vec2(q.x,-q.y)*.5+.5).r;return mix(1.-smoothstep(.22,.55,roof-p.y),1.,smoothstep(.92,1.,edge));}`;
const LYING=`float tideBand(int i){return tideSnowBands[i/4][i-(i/4)*4];}
float tideLying(vec3 p){float t=.62+p.z*tideSnow.z*.42-max(0.,p.y)*.006+.035*sin(p.x*.011+p.z*.007)+.025*sin(p.z*.017-p.x*.006+1.3);float at=clamp(t/${BAND_TOP.toFixed(2)},0.,1.)*${(SNOW_BANDS-1).toFixed(1)};int i=int(min(${(SNOW_BANDS-2).toFixed(1)},floor(at)));return mix(tideBand(i),tideBand(i+1),at-float(i));}
`;
/** `tideLying(place)`: snow at a place by its temperature, for materials of their own. */
export const SNOW_LYING_GLSL=`uniform vec4 tideSnow;uniform mat4 tideSnowBands;
${LYING}`;
/** `tideIced(place)`: ice of still water at a place, for the shader of the fresh water. */
export const ICE_GLSL=`uniform mat4 tideIce;
float tideIceBand(int i){return tideIce[i/4][i-(i/4)*4];}
float tideIced(vec3 p){float t=.62+p.z*tideSnow.z*.42-max(0.,p.y)*.006+.035*sin(p.x*.011+p.z*.007)+.025*sin(p.z*.017-p.x*.006+1.3),at=clamp(t/${BAND_TOP.toFixed(2)},0.,1.)*${(SNOW_BANDS-1).toFixed(1)};int i=int(min(${(SNOW_BANDS-2).toFixed(1)},floor(at)));return mix(tideIceBand(i),tideIceBand(i+1),at-float(i));}
`;
export const iceUniforms={tideIce:{value:iced},tideSnow:snowUniforms.tideSnow,tideSnowBands:snowUniforms.tideSnowBands};
/** Places of burning fires: x, y, z and how far the snow melts round each. */
export const FIRES=4;
export function setFires(list:readonly {x:number;y:number;z:number;reach:number}[]):void{for(let i=0;i<FIRES;i++){const f=list[i];fires.elements.splice(i*4,4,f?.x??0,f?.y??0,f?.z??0,f?.reach??0);}}
const PARS=`#ifndef TIDE_NO_SNOW
uniform vec4 tideSnow;uniform mat4 tideSnowBands,tideFires,tideScorchA,tideScorchB,tideGlowing;
${ROOF_GLSL}
float tideH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float tideN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tideH(i),tideH(i+vec2(1,0)),f.x),mix(tideH(i+vec2(0,1)),tideH(i+1.),f.x),f.y);}
${LYING}#endif
`;
/** `up` is steepest slope that still holds: flat things turn white first, steep ones only under much snow, walls never. */
const body=(physical:boolean)=>`#if !defined(TIDE_NO_SNOW)&&(defined(OPAQUE)||defined(USE_ALPHATEST)||defined(ALPHA_TO_COVERAGE))
/* Burnt ground and charred trees: black round the foot and up the trunk, leaves and grass gone, embers in the cracks and the light of the flames on everything near. */
if(tideGlowing[3][3]>.5){vec3 burnP=cameraPosition-vViewPosition*mat3(viewMatrix);/* the same for every fire, so outside the loop: it is unrolled in every shader of the world */float grain=tideN(burnP.xz*1.7+burnP.y*1.3),fine=tideN(burnP.xz*9.+burnP.y*7.);for(int i=0;i<8;i++){vec4 o=i<4?tideScorchA[i]:tideScorchB[i-4];if(o.w<1.)continue;float size=floor(o.w)*.1,burnt=fract(o.w),fire=tideGlowing[i/4][i-(i/4)*4];vec3 q=burnP-o.xyz;float flat2=length(q.xz);if(flat2>size*4.)continue;
float high=smoothstep(1.,4.,q.y),edge=flat2/(size*(1.+high*.5))+(grain-.5)*.7+(fine-.5)*.2,black=(1.-smoothstep(.62,1.05,edge))*smoothstep(0.,.25,burnt)*step(-4.,q.y);
#if defined(USE_ALPHATEST)||defined(ALPHA_TO_COVERAGE)
if(black*burnt*1.35>fine*.55+grain*.45)discard;
#endif
diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.012,.011,.010),vec3(.17,.165,.16),smoothstep(.55,.85,fine)*(1.-high)*.8),black*.94);
if(fire>.01){float crack=
#if defined(USE_ALPHATEST)||defined(ALPHA_TO_COVERAGE)
.18*
#endif
smoothstep(.09,.0,abs(fine-.5))*black*(1.-smoothstep(0.,1.4,flat2-size*.35)+high);totalEmissiveRadiance+=vec3(1.4,.32,.05)*crack*fire*.8+diffuseColor.rgb*vec3(1.,.42,.13)*fire*1.5*pow(max(0.,1.-length(q)/(size*4.)),2.);}}}
if(tideSnow.x>.004){vec3 tideP=cameraPosition-vViewPosition*mat3(viewMatrix);float tideS=tideLying(tideP)*smoothstep(.15,.7,tideP.y);
if(tideS>.004){vec3 tideW=normal*mat3(viewMatrix);tideW.y=max(tideW.y,.93*(nonPerturbedNormal*mat3(viewMatrix)).y);
for(int i=0;i<4;i++){vec4 f=tideFires[i];if(f.w>0.)tideS*=smoothstep(f.w*.4,f.w*1.15,distance(tideP,f.xyz)+(tideN(tideP.xz*2.3)-.5)*.9);}
#ifdef TIDE_SNOW_HOLD
tideS*=(TIDE_SNOW_HOLD);
#endif
float tideFar=length(vViewPosition),tideA=tideN(tideP.xz*.9),tideB=mix(tideN(tideP.xz*6.3),.5,smoothstep(20.,70.,tideFar)),tideC=mix(tideN(tideP.xz*43.),.5,smoothstep(4.,16.,tideFar));
/* first in the hollows and in patches, whole only later */float tideBare=1.-tideS,tideHold=mix(.40,1.34,tideBare*sqrt(tideBare)),tideUp=tideW.y+(tideA-.5)*(.17+.42*tideBare)+(tideB-.5)*(.13+.16*tideBare)+(tideC-.5)*(.06+.12*tideBare);
#ifdef USE_ALPHATEST
tideUp+=.24*tideS;
#endif
float tideC1=smoothstep(tideHold,tideHold+.13+.10*tideBare,tideUp);
#ifdef TIDE_SNOW_INSIDE
tideC1*=1.-clamp(TIDE_SNOW_INSIDE,0.,1.);
#endif
if(tideC1>.003){tideC1*=tideOpen(tideP);
vec3 tideWhite=mix(vec3(.60,.655,.72),vec3(.71,.745,.785),tideA*.5+tideB*.5)*(.95+.10*tideC);diffuseColor.rgb=mix(diffuseColor.rgb,tideWhite,tideC1*.97);
${physical?'roughnessFactor=mix(roughnessFactor,.82,tideC1);metalnessFactor*=1.-tideC1;normal=normalize(mix(normal,normalize(nonPerturbedNormal+mat3(viewMatrix)*vec3((tideB-.5)*.22,0.,(tideA-.5)*.12)),tideC1*.8));':''}}}}
#endif
`;
let installed=false;
/** Before the first shader is built. */
export function installSnow():void{
  if(installed)return;installed=true;const chunk=THREE.ShaderChunk as Record<string,string>;
  chunk.lights_physical_pars_fragment+=`\n${PARS}`;chunk.lights_lambert_pars_fragment+=`\n${PARS}`;
  chunk.lights_physical_fragment=body(true)+chunk.lights_physical_fragment;chunk.lights_lambert_fragment=body(false)+chunk.lights_lambert_fragment;
  for(const kind of ['standard','physical','lambert'] as const)Object.assign(THREE.ShaderLib[kind].uniforms,snowUniforms);
}
type Defined=THREE.Material&{defines?:Record<string,string>};
const define=(material:THREE.Material,name:string,value:string):void=>{const m=material as Defined;m.defines={...m.defines,[name]:value};};
/** For water, glass, living things and everything below the ground. */
export function withoutSnow(material:THREE.Material):void{if((material as Defined).defines?.TIDE_NO_SNOW===undefined)define(material,'TIDE_NO_SNOW','');}
/** The same for a whole model. */
export function modelWithoutSnow(root:THREE.Object3D):void{root.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of [o.material].flat() as THREE.Material[])withoutSnow(m);});}
/** Smooth or trodden surfaces hold less of it. */
export function snowHold(material:THREE.Material,share:number):void{define(material,'TIDE_SNOW_HOLD',share.toFixed(3));}
/** The same as an expression of the shader. */
export function snowExpression(material:THREE.Material,share:string):void{define(material,'TIDE_SNOW_HOLD',share);}
/** `inside` is an expression of the shader that is 1 where the surface lies within a vehicle. */
export function snowOutside(material:THREE.Material,inside:string):void{define(material,'TIDE_SNOW_INSIDE',inside);}

let lying=0;
export function setSnow(cover:readonly number[],size:number,ice?:readonly number[]):void{for(let i=0;i<SNOW_BANDS;i++)iced.elements[i]=ice?.[i]??0;lying=Math.max(...cover);state.set(lying,0,1/size,FREEZING);for(let i=0;i<SNOW_BANDS;i++)bands.elements[i]=cover[i]??0;}
/** The hand in front of the eye and other small stages are drawn without snow. */
export function pauseSnow<T>(draw:()=>T):T{const was=state.x;state.x=0;try{return draw();}finally{state.x=was;}}
export const snowLies=():boolean=>lying>.004;

const heights=new THREE.ShaderMaterial({name:'Snow roofs',side:THREE.DoubleSide,uniforms:{eye:{value:0}},
  vertexShader:'uniform float eye;varying float vTop;\n#include <common>\n#include <batching_pars_vertex>\nvoid main(){\n#include <batching_vertex>\n#include <begin_vertex>\n#include <project_vertex>\nvTop=eye+mvPosition.z;}',
  fragmentShader:'varying float vTop;void main(){gl_FragColor=vec4(vTop,0.,0.,1.);}'});
/** Looks straight down at the ground, bridges, stations and buildings round the player and keeps the highest point of every spot. */
export class SnowRoofs{
  private readonly camera=new THREE.OrthographicCamera(-SNOW_WINDOW,SNOW_WINDOW,SNOW_WINDOW,-SNOW_WINDOW,-400,400);private readonly stage=new THREE.Scene();private age=1e9;private stale=true;private readonly color=new THREE.Color();
  constructor(){this.camera.rotation.x=-Math.PI/2;this.stage.overrideMaterial=heights;this.stage.matrixWorldAutoUpdate=false;}
  /** Something was built or fell. */
  change():void{this.stale=true;}
  forget():void{place.w=0;this.age=1e9;}
  update(renderer:THREE.WebGLRenderer,eye:THREE.Vector3,dt:number,needed:boolean,roots:()=>readonly THREE.Object3D[]):boolean{
    this.age+=dt;if(!needed)return false;const far=Math.max(Math.abs(eye.x-place.x),Math.abs(eye.z-place.y));if(place.w>.5&&far<SNOW_WINDOW*.3&&!(this.stale&&this.age>.4)&&this.age<25)return false;
    const step=SNOW_WINDOW*2/roofs.width,x=Math.round(eye.x/step)*step,z=Math.round(eye.z/step)*step,camera=this.camera;camera.position.set(x,eye.y,z);camera.updateMatrixWorld(true);heights.uniforms.eye!.value=eye.y;
    const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),shadows=renderer.shadowMap.autoUpdate;renderer.getClearColor(this.color);this.stage.children=roots().filter(o=>o.visible) as THREE.Object3D[];
    try{renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(roofs);renderer.setClearColor(0x000000,1);renderer.clear();renderer.render(this.stage,camera);}
    finally{this.stage.children=[];renderer.setRenderTarget(target);renderer.setClearColor(this.color,alpha);renderer.shadowMap.autoUpdate=shadows;}
    place.set(x,z,SNOW_WINDOW,1);this.age=0;this.stale=false;return true;
  }
}
