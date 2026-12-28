import * as THREE from 'three';
import {withoutSnow} from '../snowCover';
import {SEA_GLSL,seaMaterial,seaUniforms} from './seaLight';
import {PIECE_LIGHT} from './rigMaterial';

/** State of the laboratory the player is in or near: power of its lamps 0 to 1, and 1 while the eye is inside. */
export const labUniforms={labPower:{value:0},labInside:{value:0},labTime:{value:0}};
import '../steadyLights';
const NO_SUN=THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_DIR_LIGHTS > 0 )','( 0 > 0 )');
const FOG='#ifdef USE_FOG\n{vec3 dry=gl_FragColor.rgb;gl_FragColor.rgb=seaLoss(gl_FragColor.rgb,vFogDepth);float ff=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);gl_FragColor.rgb=mix(mix(gl_FragColor.rgb,fogColor,ff),dry,labInside);}\n#endif';
const HULL_NOISE=`vec4 hullH(vec4 x,vec4 y,float c){vec4 z=vec4(c),d=x*(y+33.33)+y*(z+33.33)+z*(x+33.33);return fract((x+y+2.*d)*(z+d));}
float hullN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec3 a=fract(i*.1031),b=fract((i+1.)*.1031);vec4 x=vec4(a.x,b.x,a.x,b.x),y=vec4(a.y,a.y,b.y,b.y),v=mix(hullH(x,y,a.z),hullH(x,y,b.z),f.z);vec2 w=mix(v.xy,v.zw,f.y);return mix(w.x,w.y,f.x);}`;
/** Uniforms of one laboratory: into its own metres, and the middle of its pools there. */
export interface LabPlace{[name:string]:{value:unknown};labInverse:{value:THREE.Matrix4};labPools:{value:THREE.Vector3[]}}
/** Forty years of damp: rust climbs from the foot of the walls and runs from the seams, and water stands on the floor, most of it round the pool, where the tubes of the ceiling shine back. */
const DAMP=(slot:string)=>`{vec3 q=vAt;float up=mod(q.y+.35,3.9)-.35;vec2 cell=q.xz-8.*floor(q.xz/8.+.5);float fine=hullN(q*5.1),grit=hullN(q*19.),run=hullN(vec3(q.x*3.1,q.y*.35,q.z*3.1)),side=1.-smoothstep(.3,.7,abs(vNo.y));vec3 rusty=vec3(.20,.078,.030)*(.45+.7*fine+.6*grit);
float foot=side*(1.-smoothstep(.10,.44,up+(run-.5)*.62+(grit-.5)*.16))*step(-.05,up),seam=side*smoothstep(.60,.74,run)*smoothstep(.50,.62,fine*.5+grit*.5)*.55;
${slot==='enamel'?'diffuseColor.rgb=mix(diffuseColor.rgb,rusty,max(foot*.86,seam*.7));roughnessFactor=mix(roughnessFactor,.5,foot);':'diffuseColor.rgb=mix(diffuseColor.rgb,rusty,foot*.5);'}
${slot==='steel'?`float level=smoothstep(.9,.97,vNo.y)*step(abs(up),.05);if(level>.01){float pool=0.;for(int i=0;i<2;i++){vec2 d=max(abs(q.xz-labPools[i].xz)-vec2(1.3,1.6),0.);if(abs(q.y-labPools[i].y)<.6)pool=max(pool,1.-smoothstep(.15,1.75,length(d)));}
float stand=hullN(vec3(q.x*.95,2.,q.z*.95))*.65+hullN(vec3(q.x*3.1,5.,q.z*3.1))*.27+grit*.08,water=level*smoothstep(0.,.035,stand+pool*.17-.615),ring=level*smoothstep(-.06,0.,stand+pool*.17-.615)*(1.-water);
diffuseColor.rgb=mix(diffuseColor.rgb,rusty*.8,ring*.45);diffuseColor.rgb*=1.-.62*water;roughnessFactor=mix(roughnessFactor,.07,water);
vec3 e=normalize(vEye-q),n=normalize(vec3((hullN(vec3(q.xz*2.6,labTime*.35))-.5)*.05,1.,(hullN(vec3(q.zx*2.9,labTime*.31+4.))-.5)*.05)),r=reflect(-e,n);vec2 rs=step(0.,r.xz)*2.-1.,far=(3.*rs-cell)/(r.xz+rs*1e-4);float t=min(far.x,far.y),high=up+r.y*t,roof=smoothstep(2.80,2.92,high);/* the room mirrored: dark foot of the wall, white above, tubes in the ceiling */vec2 hit=cell+r.xz*(2.86-up)/max(.08,r.y);float wide=.05+.03*length(hit-cell),tube=exp(-pow((abs(hit.x)-1.45)/wide,2.))*(1.-smoothstep(.66,.82,abs(hit.y)))*step(1.36,max(abs(cell.x),abs(cell.y)))*roof;
vec3 mirrored=mix(mix(vec3(.07,.21,.22),vec3(.66,.72,.70),smoothstep(.90,1.04,high)),vec3(.42,.46,.45),roof);wetGlint=water*(.045+.955*pow(1.-max(0.,dot(e,n)),3.2))*(mirrored+vec3(6.,6.6,6.2)*tube*labPower);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.030,.031),water*.55);}`:''}}
`;
/** Rooms get the light written into their shape: `bake` always burns, `live` waits for the power. Neither sun nor sky comes in; the water lies between the eye and the room only from outside. */
export function labMaterial(material:THREE.Material,slot:string,/** Where the laboratory stands and its pools: damp gathers there. */place?:LabPlace,/** A piece out of the model pack brings its own light. */fitting=false):void{
  if(!(material instanceof THREE.MeshStandardMaterial))return;withoutSnow(material);const before=material.onBeforeCompile,key=material.customProgramCacheKey,glow=slot==='glow'||slot==='lamp',lamp=slot==='lamp',damp=!!place&&!fitting&&(slot==='enamel'||slot==='steel');
  material.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);Object.assign(s.uniforms,seaUniforms,labUniforms,damp?place:{});
    s.vertexShader=s.vertexShader.replace('void main() {',`${lamp||fitting?'':'attribute vec3 bake,live;'}${damp?'uniform mat4 labInverse;varying vec3 vAt,vNo,vEye;':''}${fitting?'varying vec3 vTint;':''}uniform float labPower,labTime;varying vec3 vLab;\nvoid main() {${lamp?'vLab=vec3(.75);':fitting?'':`float beat=1.-.12*step(.985,fract(sin(floor(labTime*9.)*12.9898)*43758.5453));vLab=bake+live*labPower*beat;`}${damp?'vAt=(labInverse*vec4(position,1.)).xyz;vNo=mat3(labInverse)*normal;vEye=(labInverse*vec4(cameraPosition,1.)).xyz;':''}`);
    if(fitting)s.vertexShader=s.vertexShader.replace('#include <batching_pars_vertex>',PIECE_LIGHT).replace('#include <color_vertex>','#if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)\nvColor=color;\n#else\nvColor=vec3(1.);\n#endif').replace('#include <batching_vertex>',`#include <batching_vertex>\n{vec4 own=pieceLight();bool tube=own.a>1.5;vec3 up=mat3(batchingMatrix)*normal;vTint=tube?own.rgb*1.9:vec3(1.);${glow?'vLab=vec3(labPower);':'vLab=(vec3(.75,1.,1.08)*(tube?own.a-2.:own.a)+own.rgb*labPower)*(.80+.30*normalize(up).y);'}}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\n${SEA_GLSL}\nuniform float labInside;${damp?'uniform float labPower,labTime;':''}varying vec3 vLab;${fitting?'varying vec3 vTint;':''}${damp?`uniform vec3 labPools[2];varying vec3 vAt,vNo,vEye;vec3 wetGlint=vec3(0.);\n${HULL_NOISE}`:''}`).replace('#include <fog_fragment>',FOG);
    if(damp)s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>\n${DAMP(slot)}`);
    // Indoor paint is chipped less than a car left in the rain.
    if(slot==='enamel')s.fragmentShader=s.fragmentShader.replace('clamp(enamelWear*5.5,.42,1.18)','clamp(.72+enamelWear*1.6,.78,1.06)');
    // The dark plastic of tools would leave coloured boxes black.
    if(slot==='plastic')s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ndiffuseColor.rgb=max(diffuseColor.rgb,vColor.rgb*.8+.012);');
    if(glow){/* blue lights of the pool and screens burn on the battery */s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\nfloat spare=step(vColor.r,.3);totalEmissiveRadiance=vColor*${fitting?'vTint*':''}1.7*${lamp?'1.':'mix(.04+.96*vLab.r,1.,spare*.85)'};diffuseColor.rgb*=.1;`);}
    s.fragmentShader=s.fragmentShader.replace('*skOpen;','*0.;').replace('#include <lights_fragment_begin>',NO_SUN).replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse=diffuseColor.rgb*vLab;reflectedLight.indirectSpecular=vLab*mix(vec3(.02),material.specularColor*.5,metalnessFactor)*(1.-.5*material.roughness);'+(damp?'\nreflectedLight.indirectSpecular+=wetGlint*vLab;':''));};
  material.customProgramCacheKey=function(){return `${key.call(this)}|lab2|${slot==='lamp'?'l':glow?'g':''}${fitting?'f':''}${damp?slot:''}`;};material.needsUpdate=true;
}
/** The hull has stood in the sea for years: a film of algae in patches, thicker on whatever faces up. */
export function hullMaterial(material:THREE.Material):void{
  withoutSnow(material);seaMaterial(material,'lab',true);const before=material.onBeforeCompile;material.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);s.fragmentShader=s.fragmentShader.replace('void main() {',`${HULL_NOISE}\nvoid main() {`).replace('#include <fog_fragment>','#ifdef USE_FOG\n/* a dark hull stands out from the water behind it further than stones do */{float hf=fogDensity*vFogDepth*mix(1.,.58,seaView);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*mix(1.,mix(.62,1.,1.-exp(-hf*hf*.55)),seaView),1.-exp(-hf*hf));}\n#endif').replace('#include <metalnessmap_fragment>','{vec3 q=vSeaAt;/* the sheets share one picture: large stains of paint and rust of their own hide it */float big=hullN(q*.31)*.66+hullN(q*1.15+7.)*.34,fine=hullN(q*6.),lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));vec3 paint=vec3(.105,.150,.150)*(.62+.62*fine)*(.80+lum*1.6),rust=vec3(.17,.070,.028)*(.5+.9*fine)*(.75+lum*1.6);diffuseColor.rgb=mix(diffuseColor.rgb,paint,.93*smoothstep(.38,.50,big));diffuseColor.rgb=mix(diffuseColor.rgb,rust,.80*smoothstep(.40,.30,big));float g=sin(q.x*1.3+sin(q.y*2.1))*sin(q.z*1.1+sin(q.x*1.9))+.5*sin(q.y*3.7+q.x*2.3)*sin(q.z*4.1);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.045),clamp(smoothstep(.15,1.1,g)*.42+max(0.,vSeaN.y)*.4,0.,.65));}\n#include <metalnessmap_fragment>');};
}
const TONE='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** Thick panes: a blue-green body that deepens along the glass, lamps of the room mirrored in it, and drops that hang on the cold side. */
export function labGlass():THREE.ShaderMaterial{return new THREE.ShaderMaterial({name:'Laboratory glass',transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{power:labUniforms.labPower},
  vertexShader:'varying vec3 vN,vP;void main(){vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`varying vec3 vN,vP;uniform float power;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec3 v=normalize(cameraPosition-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float c=dot(n,v),f=pow(1.-c,3.5);vec3 r=reflect(-v,n);
float lamp=smoothstep(.10,.55,r.y)*exp(-pow((r.y-.42)*5.,2.))*(.35+.65*smoothstep(.2,.9,sin(vP.x*1.7+vP.z*1.7+r.x*3.+r.z*3.)));vec2 g=vec2(vP.x*.8+vP.z*.6,vP.y)*34.,i=floor(g);float drop=step(.93,h(i))*smoothstep(.34,.10,length(fract(g)-.5+(vec2(h(i+3.),h(i+7.))-.5)*.4));
gl_FragColor=vec4(mix(vec3(.03,.20,.22),vec3(.34,.62,.64),f)+vec3(.8,1.,.95)*(lamp*.55+drop*.10)*(.15+.85*power),clamp(.16+.55*f+lamp*.28*power+drop*.16,0.,.9));${TONE}}`});}
/** Round ports in the walls: looked through, the deep sea with its blue-green light from above, motes that drift and the shine of the glass. The wall behind stays whole. */
export function portGlass():THREE.ShaderMaterial{return new THREE.ShaderMaterial({name:'Laboratory port',uniforms:{time:labUniforms.labTime,power:labUniforms.labPower},
  vertexShader:'attribute vec3 centre;varying vec3 vN,vP,vC;void main(){vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vC=(modelMatrix*vec4(centre,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`varying vec3 vN,vP,vC;uniform float time,power;float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
void main(){vec3 e=normalize(vP-cameraPosition),n=normalize(vN),d=normalize(refract(e,n,.80)),t=normalize(cross(vec3(0.,1.,0.),n));vec2 q=vec2(dot(vP-vC,t),vP.y-vC.y);float edge=length(q)/.32;
vec3 sea=mix(vec3(.004,.030,.042),vec3(.030,.235,.250),smoothstep(-.75,.85,d.y+.16*q.y));float shaft=sin(dot(vP+d*5.,t)*1.3+time*.11)*.5+.5;sea*=.72+.55*shaft*smoothstep(-.3,.6,d.y);
for(int k=0;k<3;k++){float far=.7+1.3*float(k);vec3 p=vP+d*far;vec2 g=vec2(dot(p,t)*5.+time*.05,p.y*5.+time*.09)/(.6+.4*float(k)),i=floor(g);float a=h(vec3(i,float(k)));vec2 o=fract(g)-.5-(vec2(a,h(vec3(i.yx,float(k)+3.)))-.5)*.7;sea+=vec3(.20,.42,.40)*step(.62,a)*smoothstep(.055,.0,length(o))*(.8-.2*float(k));}
float f=pow(1.-max(0.,dot(-e,n)),3.);vec3 r=reflect(e,n);float shine=smoothstep(.62,.70,q.x*1.6+q.y*1.9+r.x*.35)*(1.-smoothstep(.80,.92,q.x*1.6+q.y*1.9+r.x*.35));
vec3 col=sea*(1.-.55*smoothstep(.72,1.05,edge))+vec3(.10,.40,.38)*smoothstep(.80,.97,edge)*.35+vec3(.75,.95,.9)*(f*.30+shine*.16)*(.12+.88*power);gl_FragColor=vec4(col,1.);${TONE}}`});}
/** Surface of a moon pool: small ripples, blue light from the lamps in the shaft, darker towards the open sea below. */
export function poolSurface():THREE.ShaderMaterial{return new THREE.ShaderMaterial({name:'Moon pool',transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:labUniforms.labTime,power:labUniforms.labPower},
  vertexShader:'varying vec3 vP;uniform float time;void main(){vec4 w=modelMatrix*vec4(position,1.);w.y+=.012*sin(w.x*3.1+time*1.7)+.010*sin(w.z*3.9-time*1.3);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`varying vec3 vP;uniform float time,power;
vec2 wave(vec2 p){vec2 g=vec2(0.);float a=1.,f=2.6;for(int i=0;i<4;i++){float t=time*(.9+.35*float(i));vec2 d=vec2(cos(float(i)*2.3+.4),sin(float(i)*2.3+.4));g+=d*cos(dot(p,d)*f+t)*a;a*=.62;f*=1.75;}return g*.10;}
void main(){vec2 g=wave(vP.xz);vec3 n=normalize(vec3(-g.x,1.,-g.y)),v=normalize(cameraPosition-vP);bool above=v.y>0.;float c=abs(dot(n,v)),f=.03+.97*pow(1.-c,4.);vec3 r=reflect(-v,n);
float tube=exp(-pow(abs(r.x/max(.05,abs(r.y))*2.7)-1.45,2.)*9.)*smoothstep(.05,.4,abs(r.y));vec3 room=mix(vec3(.05,.03,.03),vec3(.42,.47,.45),power)+vec3(1.,1.05,.95)*tube*power*1.6;
vec3 body=vec3(.015,.30,.38)*(.65+.8*smoothstep(.0,.16,g.x+g.y));float net=smoothstep(.10,.19,abs(g.x*g.y)*9.+.04);
vec3 col=above?mix(body+vec3(.02,.18,.2)*net,room,f):mix(vec3(.10,.45,.52)+room*.5*(.6+.8*net),body,smoothstep(.55,.2,c));gl_FragColor=vec4(col,above?mix(.62,.95,f):.72);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});}
