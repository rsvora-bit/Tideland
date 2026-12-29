import * as THREE from 'three';
import {seaMaterial} from '../sea/seaLight';

/**
 * Traces of the water on the outside of a hull: green growth under the waterline, a pale rim of salt and a wet band above it. The models lie with
 * their waterline at height 0, and every part keeps the frame of the craft, so the height in the model is enough. The inside of the hull faces
 * the middle and stays as it is.
 */
export function hullLine(material:THREE.Material):void{
  if(!(material instanceof THREE.MeshStandardMaterial))return;seaMaterial(material,'hull-sea',true);const before=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);
    s.vertexShader=s.vertexShader.replace('void main() {','varying vec3 vHull;varying float vHullOut;\nvoid main() {vHull=position;vHullOut=max(dot(normalize(position.xz+1e-4),normal.xz),-normal.y);');
    s.fragmentShader=s.fragmentShader.replace('void main() {',`varying vec3 vHull;varying float vHullOut;
float hlH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float hlN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hlH(i),hlH(i+vec2(1,0)),f.x),mix(hlH(i+vec2(0,1)),hlH(i+vec2(1,1)),f.x),f.y);}
void main() {`).replace('#include <metalnessmap_fragment>',`{float out_=smoothstep(.12,.4,vHullOut),run=vHull.z+vHull.x*.6,n=hlN(vec2(run*3.1,vHull.y*5.)),fine=hlN(vec2(run*19.,vHull.y*23.)),edge=.035+(n-.5)*.07,h=vHull.y-edge;
float grown=(1.-smoothstep(-.045,.012,h))*(.45+.55*smoothstep(.25,.7,fine*.6+n*.4)),wet=(1.-smoothstep(.02,.13,h))*out_,salt=smoothstep(.03,.07,h)*(1.-smoothstep(.075,.13,h))*smoothstep(.35,.75,fine);
diffuseColor.rgb*=1.-.35*wet;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.085,.034)*(.55+.9*fine),grown*out_*.80);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.46,.42),salt*out_*.30);roughnessFactor=mix(roughnessFactor,.30,wet*.7*(1.-grown*.5));}
#include <metalnessmap_fragment>`);};
  material.customProgramCacheKey=function(){return `${key.call(this)}|hull-line1`;};material.needsUpdate=true;
}
