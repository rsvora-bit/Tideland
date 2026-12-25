import * as THREE from 'three';

/** Loops over the sun leave the program: below the ground it never shines, whatever the shadow map knows. */
const NO_SUN=THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_DIR_LIGHTS > 0 )','( 0 > 0 )');
/** The lamp of the train, the only moving light the tunnels know. */
export const headlight={at:{value:new THREE.Vector3()},way:{value:new THREE.Vector3(0,0,1)},on:{value:0}};
/** The train has its own lamp in the cab: it stays readable in a tunnel, where neither sun nor sky lights it. */
export function trainMaterial(material:THREE.Material):void{
  if(!(material instanceof THREE.MeshStandardMaterial)||material.name.includes('glow')||material.transparent)return;const before=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(before,this,[shader,renderer]);shader.uniforms.trainOn=headlight.on;shader.fragmentShader=shader.fragmentShader.replace('void main() {','uniform float trainOn;\nvoid main() {').replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(vec3(.035,.04,.045),vec3(.34,.28,.19),trainOn);');};
  material.customProgramCacheKey=function(){return `${key.call(this)}|train`;};material.needsUpdate=true;
}
/** Ballast: loose stones of the granite texture, each with its own shade and a dark gap round it. */
export function gravelMaterial(material:THREE.Material):void{
  if(!(material instanceof THREE.MeshStandardMaterial))return;const before=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(before,this,[shader,renderer]);
    shader.fragmentShader=shader.fragmentShader.replace('void main() {','vec2 gravelAt(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.xx+p.yy)*p.yx);}\nvoid main() {')
      .replace('#include <map_fragment>','#include <map_fragment>\n{vec2 gp=vMapUv*6.5,gi=floor(gp),gf=fract(gp);float near=9.,next=9.;vec2 who=gi;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=vec2(float(i),float(j)),o=c+gravelAt(gi+c)-gf;float d=dot(o,o);if(d<near){next=near;near=d;who=gi+c;}else next=min(next,d);}float gap=sqrt(next)-sqrt(near),fade=1.-smoothstep(.25,.9,fwidth(gp.x)+fwidth(gp.y));vec2 r=gravelAt(who+7.);diffuseColor.rgb*=mix(.62,(.34+.66*smoothstep(.03,.24,gap))*(.55+.75*r.x),fade)*mix(vec3(1.),vec3(1.06,.97,.86),r.y);}');};
  material.customProgramCacheKey=function(){return `${key.call(this)}|gravel`;};material.needsUpdate=true;
}
/** Turns a surface of the island into one below the ground: its light is the `bake` in the shape, point lights still work. */
export function underMaterial(material:THREE.Material,glow=false):void{
  if('fog' in material)material.fog=false;if(glow||!(material instanceof THREE.MeshStandardMaterial))return;
  const before=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(before,this,[shader,renderer]);Object.assign(shader.uniforms,{trainAt:headlight.at,trainWay:headlight.way,trainOn:headlight.on});
    shader.vertexShader=shader.vertexShader.replace('void main() {','attribute vec3 bake;varying vec3 vBake,vUnder;\nvoid main() {vBake=bake;vUnder=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('void main() {','varying vec3 vBake,vUnder;uniform vec3 trainAt,trainWay;uniform float trainOn;\nvoid main() {').replace('#include <lights_fragment_begin>',NO_SUN)
      .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse=diffuseColor.rgb*vBake;if(trainOn>0.){vec3 ray=vUnder-trainAt;float far=length(ray);ray/=max(far,.01);float cone=smoothstep(.72,.97,dot(ray,trainWay));reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.93,.76)*cone*trainOn*(.25+.75*abs(dot(ray,normalize((vec4(normal,0.)*viewMatrix).xyz))))*5./(1.+far*.12+far*far*.006);}reflectedLight.indirectSpecular=vBake*mix(.012,.05,metalnessFactor);');};
  material.customProgramCacheKey=function(){return `${key.call(this)}|under`;};material.needsUpdate=true;
}
