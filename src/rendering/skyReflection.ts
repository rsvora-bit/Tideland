import * as THREE from 'three';
import type {Atmosphere} from '../world/atmosphere';
import {styleUniforms} from './shaderStyle';

/** The sky as wet ground, puddles, glass and bare metal see it. One set of values for the whole scene, refreshed once per frame from the sky that is drawn. */
const white=new THREE.DataTexture(new Uint8Array([128,128,64,255]),1,1,THREE.RGBAFormat);white.needsUpdate=true;
export const SKY_REFLECTION={
  skHorizon:{value:new THREE.Color(.5,.6,.7)},skZenith:{value:new THREE.Color(.1,.3,.6)},skLit:{value:new THREE.Color(1,1,1)},skShade:{value:new THREE.Color(.5,.5,.55)},skSun:{value:new THREE.Color(0,0,0)},skSunDir:{value:new THREE.Vector3(0,1,0)},
  skLand:{value:new THREE.Color(.1,.12,.1)},skCloud:{value:white as THREE.Texture},skCover:{value:.5},skClock:{value:0},/** Rain falling right now, 0 to 1; wetness lasts longer. */skRain:{value:0},/** 1 under the open sky, less in a closed room. */skOpen:{value:1},skStyle:styleUniforms.shaderStyle,
};
/** The clouds belong to a world. Without this the next world would upload the freed picture again and never release it. */
export function releaseSkyReflection(clouds:THREE.Texture):void{if(SKY_REFLECTION.skCloud.value===clouds)SKY_REFLECTION.skCloud.value=white;}
/** x, y, z of whoever walks through the undergrowth. */
export const TREAD={value:new THREE.Vector3(0,-1e4,0)};
export function updateSkyReflection(a:Atmosphere,rain:number,walker:THREE.Vector3Like):void{
  const u=a.sky.material.uniforms,s=SKY_REFLECTION,tone=a.reflectedSky;s.skHorizon.value.copy(tone.horizon);s.skZenith.value.copy(tone.zenith);s.skLit.value.copy(tone.cloudLit);s.skShade.value.copy(tone.cloudShade);
  const weather=u.weather!.value as number,storm=u.storm!.value as number;s.skSun.value.copy(tone.sun).multiplyScalar(a.sunGlare()*2.2);s.skSunDir.value.copy(a.sunDirection);s.skLand.value.copy(tone.horizon).multiplyScalar(.34).lerp(a.fog.color,.25);
  s.skCloud.value=u.cloudTex!.value as THREE.Texture;s.skCover.value=THREE.MathUtils.lerp(THREE.MathUtils.lerp(.5,.78,weather),.97,storm);s.skClock.value=u.clock!.value as number;s.skRain.value=rain;s.skOpen.value=1-.85*a.roomShade;TREAD.value.copy(walker);
}
export const SKY_REFLECTION_UNIFORMS=/* glsl */`uniform vec3 skHorizon,skZenith,skLit,skShade,skSun,skSunDir,skLand;uniform sampler2D skCloud;uniform float skCover,skClock,skRain,skOpen,skStyle;`;
/** `rough` blurs clouds and the sun; below the skyline the reflection turns into the dark shapes that stand there. A rough upright sheet still sees part of the sky. */
export const SKY_REFLECTION_GLSL=/* glsl */`${SKY_REFLECTION_UNIFORMS}
vec3 skyMirror(vec3 d,float rough){float y=max(d.y,0.);vec3 c=mix(skHorizon,skZenith,pow(y,.62));vec2 pl=d.xz/(y+.16),q=pl*.062+vec2(skClock*.00042,skClock*.00012);float lod=rough*6.;float body=textureLod(skCloud,q,lod).r*.66+textureLod(skCloud,q*2.7+.31,lod).r*.34;
float cl=smoothstep(1.-skCover,1.3-skCover,body+.02)*smoothstep(.02,.2,y);c=mix(c,mix(skLit,skShade,.45),cl*.9);float al=max(dot(d,skSunDir),0.);c+=skSun*(pow(al,mix(700.,40.,min(1.,rough*2.)))*(1.-cl)+pow(al,14.)*.05);return mix(skLand,c,smoothstep(-.02-max(0.,rough-.3)*.8,.16+rough*.2,d.y));}
/** Rings of drops on standing water: xy is the slope they add. */
vec2 rainRings(vec2 p){vec2 s=vec2(0.);for(int i=0;i<2;i++){vec2 q=p*(i==0?2.6:4.1)+float(i)*7.3,c=floor(q);vec3 h=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453);float t=fract(skClock*.35*(.8+h.z*.6)+h.z*9.),r=t*.46;vec2 v=fract(q)-.5-(h.xy-.5)*.5;float d=length(v);s+=v/max(d,.001)*sin(clamp((d-r)*46.,-3.14,3.14))*(1.-t)*(1.-t)*step(h.z,skRain*1.1);}return s;}`;
export function bindSkyReflection(shader:{uniforms:Record<string,THREE.IUniform>}):void{Object.assign(shader.uniforms,SKY_REFLECTION);}
/** Adds the mirrored sky to a standard material. `strength` is a GLSL expression from 0 to 1 that may use roughnessFactor and any uniform of the material. */
export function reflectSky(material:THREE.Material,tag:string,strength:string):void{
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(compile,this,[shader,renderer]);bindSkyReflection(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\n${SKY_REFLECTION_GLSL}`).replace('#include <opaque_fragment>',`{float skK=clamp(${strength},0.,1.)*skOpen;if(skK>.012){vec3 skV=normalize(vViewPosition),skN=inverseTransformDirection(normal,viewMatrix),skD=inverseTransformDirection(reflect(-skV,normal),viewMatrix);float skF=.04+.96*pow(1.-clamp(dot(normal,skV),0.,1.),5.);if(skStyle>2.5)skK*=mix(1.,1.28,smoothstep(.2,1.,skF+metalnessFactor*.5));outgoingLight+=skyMirror(skD,roughnessFactor)*mix(vec3(skF),max(diffuseColor.rgb,vec3(skF)),metalnessFactor)*skK*(.35+.65*smoothstep(-.6,.5,skN.y));}}\n#include <opaque_fragment>`);};
  material.customProgramCacheKey=()=>`${key.call(material)}|sky-${tag}`;
}
