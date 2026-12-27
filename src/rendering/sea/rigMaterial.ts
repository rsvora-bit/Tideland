import * as THREE from 'three';
import {seaMaterial} from './seaLight';

/** Night outside 0 to 1, and power of the locked room 0 to 1. */
export const rigUniforms={rigNight:{value:0},rigPower:{value:0},rigTime:{value:0}};
/** Light of the lamps is written into the shape: `bake` burns from dusk on the rig's own generator, `live.x` waits for a fuse, `live.y` is the share of the sky that gets there. Sun, shadows and snow stay as on land. */
export function rigMaterial(material:THREE.Material,slot:string):void{
  if(!(material instanceof THREE.MeshStandardMaterial))return;seaMaterial(material,'rig-sea',true);const before=material.onBeforeCompile,key=material.customProgramCacheKey,glow=slot==='glow';
  material.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);Object.assign(s.uniforms,rigUniforms);
    s.vertexShader=s.vertexShader.replace('void main() {','attribute vec3 bake,live;uniform float rigNight,rigPower;varying vec4 vRig;\nvoid main() {vRig=vec4(bake*mix(.62,1.,rigNight)+vec3(.80,.94,1.)*live.x*rigPower,live.y);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vRig;uniform float rigNight;').replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=vRig.w;reflectedLight.indirectSpecular*=vRig.w;reflectedLight.indirectDiffuse+=diffuseColor.rgb*vRig.rgb;reflectedLight.indirectSpecular+=vRig.rgb*.05*(1.-.6*material.roughness);');
    // Paint that is looked after: chips stay small and few. Worn plates do not mirror the sky.
    if(slot==='enamel')s.fragmentShader=s.fragmentShader.replace('clamp(enamelWear*5.5,.42,1.18)','clamp(.76+enamelWear*1.3,.80,1.05)');
    if(slot==='steel')s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nroughnessFactor=max(roughnessFactor,.66);metalnessFactor*=.55;');
    if(glow)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance=vColor*mix(.55,1.9,rigNight);diffuseColor.rgb*=.12;');};
  material.customProgramCacheKey=function(){return `${key.call(this)}|rig|${glow?'g':slot==='enamel'||slot==='steel'?slot:''}`;};material.needsUpdate=true;
}
/** The flame at the end of the boom: two crossed sheets that always burn. */
export function flameMaterial():THREE.ShaderMaterial{return new THREE.ShaderMaterial({name:'Rig flare',transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{time:rigUniforms.rigTime,night:rigUniforms.rigNight},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;uniform float time,night;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float y=vUv.y,t=time*2.4;float w=(n(vec2(vUv.x*3.,y*3.-t))-.5)*.5*y+(n(vec2(7.,y*1.6-t*.6))-.5)*.5*y;float x=abs(vUv.x-.5+w)*2.;float body=smoothstep(.62*(1.-y)*(.35+y*1.2)+.04,0.,x)*smoothstep(1.,.55,y+n(vec2(vUv.x*5.,y*4.-t*1.6))*.35)*smoothstep(0.,.05,y);
vec3 c=mix(vec3(1.,.82,.42),vec3(1.,.26,.05),smoothstep(.1,.9,y+x*.4));gl_FragColor=vec4(c*body*mix(1.1,1.8,night),body);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});}
