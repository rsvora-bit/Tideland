import * as THREE from 'three';

/** Light below the surface, shared by the bed, plants, rocks and everything built there. `seaView` is 0 above the water, so nothing changes on land. */
export const seaUniforms={/** 1 while the eye is under water. */seaView:{value:0},seaTime:{value:0},/** Strength of the sun that dances on the bed: none at night and in a storm. */seaSun:{value:1}};
/** Nets of light that waves throw on the bed, weaker with depth, and red that is lost on the way to the eye. */
export const SEA_GLSL=`uniform float seaView,seaTime,seaSun;
/* p far from zero, so that the net repeats without a seam */float seaNet(vec2 p,float t){vec2 i=p;float c=1.;for(int n=0;n<4;n++){float a=t*(1.-3.5/float(n+1));i=p+vec2(cos(a-i.x)+sin(a+i.y),sin(a-i.y)+cos(a+i.x));c+=1./length(vec2(p.x/(sin(i.x+a)/.005),p.y/(cos(i.y+a)/.005)));}c=1.17-pow(c/4.,1.4);return pow(abs(c),8.);}
float seaCaustics(vec3 p,vec3 n){float deep=max(0.,-p.y),fade=exp(-deep*.085)*smoothstep(.1,.9,deep)*max(0.,n.y)*seaSun;if(fade<.01)return 0.;vec2 q=mod(p.xz*.92+.35*sin(p.zx*.21),6.28318)-250.;float a=min(1.,seaNet(q,seaTime*.45+23.));return (a*3.4-.26)*fade;}
vec3 seaLoss(vec3 c,float far){return mix(c,c*exp(-far*vec3(.060,.010,.008)),seaView);}`;
const FOG='#ifdef USE_FOG\ngl_FragColor.rgb=seaLoss(gl_FragColor.rgb,vFogDepth);\n#endif\n#include <fog_fragment>';
/** Adds both to a shader. `at` and `normal` are GLSL for the place and direction of the surface in the world. */
export function lightUnderSea(s:THREE.WebGLProgramParametersWithUniforms,at:string,normal:string,/** Hulls, legs and walls: light thrown back by the bed plays on their sides and from below. */sides=false):void{
  Object.assign(s.uniforms,seaUniforms);s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\n${SEA_GLSL}`)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>\nif(seaView>.01)reflectedLight.directDiffuse*=1.+seaView*seaCaustics(${at},${normal});${sides?`\nif(seaView>.01&&${normal}.y<.8)reflectedLight.indirectDiffuse*=1.+seaView*1.15*max(0.,seaCaustics(vec3(${at}.x+${at}.y*.6,${at}.y,${at}.z+${at}.y*.4),vec3(0.,.8-.8*max(0.,${normal}.y),0.)));`:''}`).replace('#include <fog_fragment>',FOG);
}
/** The same for a standard material that knows nothing about the world yet. */
export function seaMaterial(m:THREE.Material,key='sea',sides=false):void{
  if(!(m instanceof THREE.MeshStandardMaterial))return;const before=m.onBeforeCompile,name=m.customProgramCacheKey;
  m.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSeaAt,vSeaN;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 sp=vec4(transformed,1.);vec3 sn=objectNormal;\n#ifdef USE_INSTANCING\nsp=instanceMatrix*sp;sn=mat3(instanceMatrix)*sn;\n#endif\n#ifdef USE_BATCHING\nsp=batchingMatrix*sp;sn=mat3(batchingMatrix)*sn;\n#endif\nvSeaAt=(modelMatrix*sp).xyz;vSeaN=normalize(mat3(modelMatrix)*sn);}');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSeaAt,vSeaN;');lightUnderSea(s,'vSeaAt','vSeaN',sides);};
  m.customProgramCacheKey=function(){return `${name.call(this)}|${key}`;};m.needsUpdate=true;
}
