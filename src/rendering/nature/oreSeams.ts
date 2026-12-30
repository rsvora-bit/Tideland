import * as THREE from 'three';
import type {ResourceNode} from '../../core/types';
import type {Landform} from '../../world/landforms';

/** Veins in bare rock beside real deposits. They are only a picture: a vein is never mined and holds nothing, it tells where the ore lies. */
export const SEAMS={DRAWN:8,NEAR:7,REACH:11} as const;
const CODE:Partial<Record<ResourceNode['kind'],number>>={metal:1,sulfur:2,hqmetal:3};
export interface Seam{id:string;x:number;y:number;z:number;code:number;/** Metres the veins run through the rock. */reach:number}
/** Place of the nearest veins, and in w their kind plus a hundredth of their reach; 0 where there is none. */
export const seamUniform={value:Array.from({length:SEAMS.DRAWN},()=>new THREE.Vector4())};
/** Deposits that stand at the foot of a rock. */
export function seamsBeside(nodes:readonly Pick<ResourceNode,'id'|'kind'|'position'>[],forms:readonly Pick<Landform,'x'|'y'|'z'|'radius'>[]):Seam[]{
  return nodes.flatMap(n=>{const code=CODE[n.kind];if(!code)return[];let size=-1;for(const f of forms)if(Math.hypot(f.x-n.position.x,f.z-n.position.z)<f.radius+SEAMS.NEAR)size=Math.max(size,f.radius);return size<0?[]:[{id:n.id,x:n.position.x,y:n.position.y,z:n.position.z,code,reach:Math.min(34,SEAMS.REACH+size*1.6)}];});
}
export class OreSeams{
  private readonly last=new THREE.Vector3(1e9,0,0);constructor(readonly all:readonly Seam[]){for(const v of seamUniform.value)v.set(0,0,0,0);}
  update(eye:THREE.Vector3):void{
    if(this.last.distanceToSquared(eye)<64)return;this.last.copy(eye);const near=this.all.map(s=>({s,d:(s.x-eye.x)**2+(s.z-eye.z)**2})).filter(o=>o.d<260*260).sort((a,b)=>a.d-b.d);
    seamUniform.value.forEach((v,i)=>{const s=near[i]?.s;if(s)v.set(s.x,s.y,s.z,s.code+s.reach/100);else v.set(0,0,0,0);});
  }
}
/** Adds the veins to a rock material: slanting sheets that thin out with the distance from the deposit, stained at their edges. */
export function withSeams<T extends THREE.Material>(material:T):T{
  const compile=material.onBeforeCompile,cache=material.customProgramCacheKey;
  material.onBeforeCompile=function(s,r){
    Reflect.apply(compile,this,[s,r]);s.uniforms.oreSeams=seamUniform;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSeamAt;').replace('#include <project_vertex>',`{vec4 seamP=vec4(transformed,1.);
#ifdef USE_INSTANCING
seamP=instanceMatrix*seamP;
#endif
vSeamAt=(modelMatrix*seamP).xyz;}
#include <project_vertex>`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vSeamAt;uniform vec4 oreSeams[${SEAMS.DRAWN}];float seamGlint=0.,seamMetal=0.;
float smH(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float smN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(smH(i),smH(i+vec3(1,0,0)),f.x),mix(smH(i+vec3(0,1,0)),smH(i+vec3(1,1,0)),f.x),f.y),mix(mix(smH(i+vec3(0,0,1)),smH(i+vec3(1,0,1)),f.x),mix(smH(i+vec3(0,1,1)),smH(i+vec3(1,1,1)),f.x),f.y),f.z);}
/* what is the same for every vein is worked out once: the loop is unrolled when the shader is built, and noise in it made the first start long */
void seamPaint(inout vec3 c){float any=0.;for(int i=0;i<${SEAMS.DRAWN};i++){vec4 o=oreSeams[i];any=max(any,step(.5,o.w)*step(length((vSeamAt-o.xyz)*vec3(1.,.72,1.)),fract(o.w)*100.));}if(any<.5)return;
float bend=(smN(vSeamAt*.55)-.5)*1.5+(smN(vSeamAt*2.6)-.5)*.34,grain=smN(vSeamAt*13.);
for(int i=0;i<${SEAMS.DRAWN};i++){vec4 o=oreSeams[i];if(o.w<.5)continue;vec3 q=vSeamAt-o.xyz;float reach=fract(o.w)*100.,d=length(q*vec3(1.,.72,1.));if(d>reach)continue;
float turn=fract(o.x*.137+o.z*.071)*6.283,near=1.-smoothstep(reach*.45,reach,d);vec3 n=normalize(vec3(cos(turn)*.62,.78,sin(turn)*.62));float s=dot(q,n)+bend;
float band=abs(fract(s/3.4)-.5)*3.4,wide=(.03+.24*smoothstep(.3,.8,smN(vSeamAt*.45+o.z)))*near,vein=1.-smoothstep(wide*.55,wide*1.15,band+(grain-.5)*.07),stain=(1.-smoothstep(wide,wide*4.+.12,band))*near;
vec3 ore=o.w<1.99?mix(vec3(.20,.075,.032),vec3(.46,.40,.36),grain):o.w<2.99?mix(vec3(.42,.34,.03),vec3(.80,.72,.12),grain):mix(vec3(.17,.23,.28),vec3(.56,.66,.72),grain),edge=o.w<1.99?vec3(.62,.36,.22):o.w<2.99?vec3(.86,.80,.46):vec3(.66,.74,.80);
c*=mix(vec3(1.),edge,stain*.7);c=mix(c,ore,vein*.92);seamGlint=max(seamGlint,vein);seamMetal=max(seamMetal,vein*(o.w<1.99?.35:o.w<2.99?0.:.55));}}`)
      .replace('#include <roughnessmap_fragment>','seamPaint(diffuseColor.rgb);\n#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.42,seamGlint*.8);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=max(metalnessFactor,seamMetal);');
  };
  material.customProgramCacheKey=()=>`${cache.call(material)}|ore-seams`;return material;
}
