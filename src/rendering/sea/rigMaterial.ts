import * as THREE from 'three';
import {seaMaterial} from './seaLight';

/** Night outside 0 to 1, and power of the locked room 0 to 1. */
export const rigUniforms={rigNight:{value:0},rigPower:{value:0},rigTime:{value:0}};
/** Soft noise of eight corners, four at a time and without a sine: a wall of paint asks for it many times. */
const NOISE=`vec4 rigH(vec4 x,vec4 y,float c){vec4 z=vec4(c),d=x*(y+33.33)+y*(z+33.33)+z*(x+33.33);return fract((x+y+2.*d)*(z+d));}
float rigN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec3 a=fract(i*.1031),b=fract((i+1.)*.1031);vec4 x=vec4(a.x,b.x,a.x,b.x),y=vec4(a.y,a.y,b.y,b.y),v=mix(rigH(x,y,a.z),rigH(x,y,b.z),f.z);vec2 w=mix(v.xy,v.zw,f.y);return mix(w.x,w.y,f.x);}`;
/** Years at sea, in the coordinates of the world, so no two plates look alike. From the water up: a dark wet belt with weed and a fringe of salt to 2.5 m, then paint that peels off rusty steel, less of it higher up. Rooms are looked after. */
const PATINA=(slot:string)=>`{vec3 q=vSeaAt;float up=q.y,room=1.-step(.51,vRig.w),big=rigN(q*.23)*.62+rigN(q*.91+11.)*.38,seen=length(vViewPosition),/* far off, the small grain is finer than a point of the picture */fine=seen<120.?mix(rigN(q*5.3),.5,smoothstep(85.,120.,seen)):.5,run=rigN(vec3(q.x*2.3,q.y*.27,q.z*2.3)),grit=seen<45.?.5+(rigN(q*19.)-.5)*(1.-smoothstep(22.,45.,seen)):.5,flat_=smoothstep(.7,.9,vSeaN.y);
vec3 rusty=vec3(.200,.074,.027)*(.35+.75*fine+.75*grit)*(.7+.6*run);diffuseColor.rgb*=.78+.44*big;
${slot==='enamel'?`float edge=mix(mix(.53,.625,smoothstep(2.6,9.,up)),.80,room)+.075*flat_,m=big*.30+fine*.26+run*.22+grit*.22,peel=smoothstep(edge,edge+.018,m),primer=smoothstep(edge-.022,edge-.006,m)*(1.-peel);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.275,.23),primer*.6);diffuseColor.rgb=mix(diffuseColor.rgb,rusty,peel*.92);diffuseColor.rgb=mix(diffuseColor.rgb,rusty*1.15,(1.-room)*.38*smoothstep(.56,.76,run)*(1.-flat_));roughnessFactor=mix(roughnessFactor,.93,peel);`:''}
${slot==='steel'||slot==='grating'?`float worn=smoothstep(.50,.68,big*.7+fine*.3);diffuseColor.rgb=mix(diffuseColor.rgb,rusty,(1.-room*.7)*worn*.42);`:''}
${slot==='steel'?`if(flat_>.01){float pool=rigN(vec3(q.x*.36,3.,q.z*.36))*.62+rigN(vec3(q.x*1.7,9.,q.z*1.7))*.30+fine*.08,oil=flat_*(1.-room*.6)*smoothstep(.635,.675,pool);diffuseColor.rgb*=1.-.80*oil;roughnessFactor=mix(roughnessFactor,.16,oil*.9);}`:''}
float line=up+(run-.5)*1.5+(fine-.5)*.5,wet=(1.-smoothstep(1.6,2.7,line))*smoothstep(-4.,-1.2,up)*(1.-.62*flat_),weed=wet*smoothstep(.34,.60,run*.55+fine*.45)*(1.-smoothstep(1.2,2.3,line));
diffuseColor.rgb*=1.-.62*wet;diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.022,.036,.014),vec3(.060,.082,.022),fine),weed*.88);roughnessFactor=mix(roughnessFactor,.24+.35*weed,wet);
float salt=smoothstep(1.9,2.6,line)*(1.-smoothstep(2.8,4.4,line))*smoothstep(.44,.66,fine*.55+run*.45)*(1.-flat_);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.51,.47),salt*.50);}
`;
/** Bars on edge every 6 cm and rods every 12 cm. A bar has a depth, so the floor closes for an eye that looks along it; far away, where a mesh is smaller than a point, it is a plain plate and does not flicker. The same where the coordinates of the picture have no area: nothing may be divided by zero there. */
const GRATING=`float barTop=1.;{vec2 cell=vec2(.06,.12),g=vMapUv/cell,px=fwidth(g);vec3 e=normalize(cameraPosition-vSeaAt),ax=dFdx(vSeaAt),ay=dFdy(vSeaAt);vec2 ux=dFdx(vMapUv),uy=dFdy(vMapUv);float det=ux.x*uy.y-ux.y*uy.x;
if(max(px.x,px.y)<.48&&abs(det)>1e-8){vec3 T=(ax*uy.y-ay*ux.y)/det,B=(ay*ux.x-ax*uy.x)/det;
vec2 lean=vec2(dot(e,T),dot(e,B))/max(.05,abs(dot(e,normalize(vSeaN))))*vec2(.034,.010)/cell*(vSeaN.y*e.y>0.?-1.:1.),half_=vec2(.065,.038)+px*.55,lo=min(g,g+lean)-half_,hi=max(g,g+lean)+half_;
bvec2 hit=greaterThan(floor(hi),floor(lo)),top=greaterThan(floor(g+half_),floor(g-half_));if(!hit.x&&!hit.y)discard;barTop=top.x||top.y?1.:.42;}}
`;
/** Light of the lamps is written into the shape: `bake` burns from dusk on the rig's own generator, `live.x` waits for a fuse, `live.y` is the share of the sky that gets there. Sun, shadows and snow stay as on land.
 * `fitting`: pieces out of a model pack, whose light comes with each piece instead: colour, and the share of the sky. */
/** Places with a light switch of their own on one rig: 0 is always lit, then the decks, then the rooms. */
export const RIG_ZONES={DECK:1,ROOM:8,ALL:17} as const;
export function rigMaterial(material:THREE.Material,slot:string,fitting=false,lit:{value:Float32Array}={value:new Float32Array(RIG_ZONES.ALL).fill(1)}):void{
  if(!(material instanceof THREE.MeshStandardMaterial))return;seaMaterial(material,'rig-sea',true);const before=material.onBeforeCompile,key=material.customProgramCacheKey,glow=slot==='glow',plain=glow||slot==='glass';if(slot==='grating')material.side=THREE.DoubleSide;
  material.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);Object.assign(s.uniforms,rigUniforms,{rigLit:lit});
    s.vertexShader=fitting?s.vertexShader.replace('void main() {',`uniform float rigNight,rigLit[${RIG_ZONES.ALL}];varying vec4 vRig;\nvoid main() {`).replace('#include <color_vertex>','vColor=color;{vec4 own=pieceLight();/* the whole number says whose switch it obeys */float zone=floor(own.a*.5+.001);vRig=vec4(own.rgb*mix(.62,1.,rigNight)*rigLit[int(zone+.5)],own.a-2.*zone);}').replace('#include <batching_pars_vertex>',PIECE_LIGHT)
      :s.vertexShader.replace('void main() {',`attribute vec3 bake,live;attribute float zone;uniform float rigNight,rigPower,rigLit[${RIG_ZONES.ALL}];varying vec4 vRig;${glow?'varying float vLit;':''}\nvoid main() {float lit=rigLit[int(zone+.5)];${glow?'vLit=lit;':''}vRig=vec4((bake*mix(.62,1.,rigNight)+vec3(.80,.94,1.)*live.x*rigPower)*lit,live.y);`);
    if(fitting)s.vertexShader=s.vertexShader.replace('normalize(mat3(modelMatrix)*sn);}','normalize(mat3(modelMatrix)*sn);vRig.rgb*=.62+.52*vSeaN.y+.14*vSeaN.y*vSeaN.y;}');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec4 vRig;${glow&&!fitting?'varying float vLit;':''}uniform float rigNight;${plain?'':NOISE}`).replace('#include <aomap_fragment>',`#include <aomap_fragment>\n${slot==='grating'?'reflectedLight.directDiffuse*=barTop;reflectedLight.indirectDiffuse*=barTop;reflectedLight.indirectSpecular*=barTop;':''}reflectedLight.indirectDiffuse*=vRig.w;reflectedLight.indirectSpecular*=vRig.w;reflectedLight.indirectDiffuse+=diffuseColor.rgb*vRig.rgb;reflectedLight.indirectSpecular+=vRig.rgb*.05*(1.-.6*material.roughness);`);
    if(slot==='grating')s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`${GRATING}#include <map_fragment>`);
    // The paint of the picture stays calm: the chips come from the patina above.
    if(slot==='enamel')s.fragmentShader=s.fragmentShader.replace('clamp(enamelWear*5.5,.42,1.18)','clamp(.76+enamelWear*1.3,.80,1.05)');
    // Worn plates do not mirror the sky.
    if(!plain)s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>\n${slot==='steel'||slot==='grating'?'roughnessFactor=max(roughnessFactor,.66);metalnessFactor*=.55;':''}${PATINA(slot)}`);
    if(glow)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\ntotalEmissiveRadiance=vColor*mix(.55,1.9,rigNight)${fitting?'':'*(.02+.98*vLit)'};diffuseColor.rgb*=.12;`);};
  material.customProgramCacheKey=function(){return `${key.call(this)}|rig4|${fitting?'f':''}${slot==='enamel'||slot==='steel'||slot==='grating'||plain?slot:''}`;};material.needsUpdate=true;
}
/** Reads the four numbers of a piece made by `batchedLit`. */
export const PIECE_LIGHT=`#include <batching_pars_vertex>
#ifdef USE_BATCHING_COLOR
vec4 pieceLight(){int j=int(getIndirectIndex(gl_DrawID)),size=textureSize(batchingColorTexture,0).x;return texelFetch(batchingColorTexture,ivec2(j%size,j/size),0);}
#else
vec4 pieceLight(){return vec4(.3,.3,.3,.7);}
#endif
`;
/** The shadow of a grating lets half of the light through. */
export function gratingShadow():THREE.MeshDepthMaterial{const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('void main() {','void main() {if(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5)discard;');};m.customProgramCacheKey=()=>'rig-grating-shadow';return m;}
/** The flame at the end of the boom: two crossed sheets that always burn. */
export function flameMaterial():THREE.ShaderMaterial{return new THREE.ShaderMaterial({name:'Rig flare',transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{time:rigUniforms.rigTime,night:rigUniforms.rigNight},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;uniform float time,night;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float y=vUv.y,t=time*2.4;float w=(n(vec2(vUv.x*3.,y*3.-t))-.5)*.5*y+(n(vec2(7.,y*1.6-t*.6))-.5)*.5*y;float x=abs(vUv.x-.5+w)*2.;float body=smoothstep(.62*(1.-y)*(.35+y*1.2)+.04,0.,x)*smoothstep(1.,.55,y+n(vec2(vUv.x*5.,y*4.-t*1.6))*.35)*smoothstep(0.,.05,y);
vec3 c=mix(vec3(1.,.82,.42),vec3(1.,.26,.05),smoothstep(.1,.9,y+x*.4));gl_FragColor=vec4(c*body*mix(1.1,1.8,night),body);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});}
