import * as THREE from 'three';
import {withoutSnow} from '../snowCover';
import {SEA_GLSL,seaMaterial,seaUniforms} from './seaLight';

/** State of the laboratory the player is in or near: power of its lamps 0 to 1, and 1 while the eye is inside. */
export const labUniforms={labPower:{value:0},labInside:{value:0},labTime:{value:0}};
import '../steadyLights';
const NO_SUN=THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_DIR_LIGHTS > 0 )','( 0 > 0 )');
const FOG='#ifdef USE_FOG\n{vec3 dry=gl_FragColor.rgb;gl_FragColor.rgb=seaLoss(gl_FragColor.rgb,vFogDepth);float ff=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);gl_FragColor.rgb=mix(mix(gl_FragColor.rgb,fogColor,ff),dry,labInside);}\n#endif';
/** Rooms get the light written into their shape: `bake` always burns, `live` waits for the power. Neither sun nor sky comes in; the water lies between the eye and the room only from outside. */
export function labMaterial(material:THREE.Material,slot:string):void{
  if(!(material instanceof THREE.MeshStandardMaterial))return;withoutSnow(material);const before=material.onBeforeCompile,key=material.customProgramCacheKey,glow=slot==='glow'||slot==='lamp',lamp=slot==='lamp';
  material.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);Object.assign(s.uniforms,seaUniforms,labUniforms);
    s.vertexShader=s.vertexShader.replace('void main() {',`${lamp?'':'attribute vec3 bake,live;'}uniform float labPower,labTime;varying vec3 vLab;\nvoid main() {${lamp?'vLab=vec3(.75);':`float beat=1.-.12*step(.985,fract(sin(floor(labTime*9.)*12.9898)*43758.5453));vLab=bake+live*labPower*beat;`}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\n${SEA_GLSL}\nuniform float labInside;varying vec3 vLab;`).replace('#include <fog_fragment>',FOG);
    // Indoor paint is chipped less than a car left in the rain.
    if(slot==='enamel')s.fragmentShader=s.fragmentShader.replace('clamp(enamelWear*5.5,.42,1.18)','clamp(.72+enamelWear*1.6,.78,1.06)');
    // The dark plastic of tools would leave coloured boxes black.
    if(slot==='plastic')s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ndiffuseColor.rgb=max(diffuseColor.rgb,vColor.rgb*.8+.012);');
    if(glow){/* blue lights of the pool and screens burn on the battery */s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\nfloat spare=step(vColor.r,.3);totalEmissiveRadiance=vColor*1.7*${lamp?'1.':'mix(.04+.96*vLab.r,1.,spare*.85)'};diffuseColor.rgb*=.1;`);}
    s.fragmentShader=s.fragmentShader.replace('*skOpen;','*0.;').replace('#include <lights_fragment_begin>',NO_SUN).replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse=diffuseColor.rgb*vLab;reflectedLight.indirectSpecular=vLab*mix(vec3(.02),material.specularColor*.5,metalnessFactor)*(1.-.5*material.roughness);');};
  material.customProgramCacheKey=function(){return `${key.call(this)}|lab|${slot==='lamp'?'l':glow?'g':''}`;};material.needsUpdate=true;
}
const HULL_NOISE=`float hullH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float hullN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hullH(i),hullH(i+vec3(1,0,0)),f.x),mix(hullH(i+vec3(0,1,0)),hullH(i+vec3(1,1,0)),f.x),f.y),mix(mix(hullH(i+vec3(0,0,1)),hullH(i+vec3(1,0,1)),f.x),mix(hullH(i+vec3(0,1,1)),hullH(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** The hull has stood in the sea for years: a film of algae in patches, thicker on whatever faces up. */
export function hullMaterial(material:THREE.Material):void{
  withoutSnow(material);seaMaterial(material,'lab',true);const before=material.onBeforeCompile;material.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);s.fragmentShader=s.fragmentShader.replace('void main() {',`${HULL_NOISE}\nvoid main() {`).replace('#include <metalnessmap_fragment>','{vec3 q=vSeaAt;/* the sheets share one picture: large stains of paint and rust of their own hide it */float big=hullN(q*.31)*.66+hullN(q*1.15+7.)*.34,fine=hullN(q*6.),lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));vec3 paint=vec3(.105,.150,.150)*(.62+.62*fine)*(.80+lum*1.6),rust=vec3(.17,.070,.028)*(.5+.9*fine)*(.75+lum*1.6);diffuseColor.rgb=mix(diffuseColor.rgb,paint,.93*smoothstep(.38,.50,big));diffuseColor.rgb=mix(diffuseColor.rgb,rust,.80*smoothstep(.40,.30,big));float g=sin(q.x*1.3+sin(q.y*2.1))*sin(q.z*1.1+sin(q.x*1.9))+.5*sin(q.y*3.7+q.x*2.3)*sin(q.z*4.1);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.045),clamp(smoothstep(.15,1.1,g)*.42+max(0.,vSeaN.y)*.4,0.,.65));}\n#include <metalnessmap_fragment>');};
}
/** Thick panes: a faint green body, brighter where one looks along them. */
export function labGlass():THREE.ShaderMaterial{return new THREE.ShaderMaterial({name:'Laboratory glass',transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:'varying vec3 vN,vV,vP;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;vP=position;gl_Position=projectionMatrix*p;}',
  fragmentShader:'varying vec3 vN,vV,vP;void main(){float c=abs(dot(normalize(vN),normalize(vV))),f=pow(1.-c,3.),streak=smoothstep(.72,.9,sin(vP.x*1.7+vP.y*2.9+vP.z*1.7))*.05;gl_FragColor=vec4(mix(vec3(.05,.17,.17),vec3(.45,.65,.66),f),.10+.42*f+streak);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});}
/** Surface of a moon pool: small ripples, blue light from the lamps in the shaft, darker towards the open sea below. */
export function poolSurface():THREE.ShaderMaterial{return new THREE.ShaderMaterial({name:'Moon pool',transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:labUniforms.labTime,power:labUniforms.labPower},
  vertexShader:'varying vec3 vP;uniform float time;void main(){vec4 w=modelMatrix*vec4(position,1.);w.y+=.012*sin(w.x*3.1+time*1.7)+.010*sin(w.z*3.9-time*1.3);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`varying vec3 vP;uniform float time,power;
vec2 wave(vec2 p){vec2 g=vec2(0.);float a=1.,f=2.6;for(int i=0;i<4;i++){float t=time*(.9+.35*float(i));vec2 d=vec2(cos(float(i)*2.3+.4),sin(float(i)*2.3+.4));g+=d*cos(dot(p,d)*f+t)*a;a*=.62;f*=1.75;}return g*.10;}
void main(){vec2 g=wave(vP.xz);vec3 n=normalize(vec3(-g.x,1.,-g.y)),v=normalize(cameraPosition-vP);bool above=v.y>0.;float c=abs(dot(n,v)),f=.03+.97*pow(1.-c,4.);vec3 r=reflect(-v,n);
float tube=exp(-pow(abs(r.x/max(.05,abs(r.y))*2.7)-1.45,2.)*9.)*smoothstep(.05,.4,abs(r.y));vec3 room=mix(vec3(.05,.03,.03),vec3(.42,.47,.45),power)+vec3(1.,1.05,.95)*tube*power*1.6;
vec3 body=vec3(.015,.30,.38)*(.65+.8*smoothstep(.0,.16,g.x+g.y));float net=smoothstep(.10,.19,abs(g.x*g.y)*9.+.04);
vec3 col=above?mix(body+vec3(.02,.18,.2)*net,room,f):mix(vec3(.10,.45,.52)+room*.5*(.6+.8*net),body,smoothstep(.55,.2,c));gl_FragColor=vec4(col,above?mix(.62,.95,f):.72);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});}
