import * as THREE from 'three';
import {rigUniforms} from './rigMaterial';

const NOISE='float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';
const card=(count:number):THREE.InstancedBufferGeometry=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=count;return g;};
/** Steam from tired flanges: a dozen soft cards for each mouth, moved by their shader alone. One draw for a rig. */
export class Steam{
  static readonly CARDS=14;readonly mesh:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;
  constructor(mouths:readonly {at:THREE.Vector3;/** Direction of the breath in the world. */way:number}[]){
    const n=Steam.CARDS,g=card(mouths.length*n),at=new Float32Array(mouths.length*n*3),own=new Float32Array(mouths.length*n*3);mouths.forEach((m,i)=>{for(let k=0;k<n;k++){at.set([m.at.x,m.at.y,m.at.z],(i*n+k)*3);own.set([m.way,k/n,i*7.31+k*1.73],(i*n+k)*3);}});g.setAttribute('at',new THREE.InstancedBufferAttribute(at,3));g.setAttribute('own',new THREE.InstancedBufferAttribute(own,3));
    const box=new THREE.Box3().setFromPoints(mouths.map(m=>m.at)).expandByScalar(4);g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());g.boundingBox=box;
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({name:'Rig steam',transparent:true,depthWrite:false,uniforms:{time:rigUniforms.rigTime,night:rigUniforms.rigNight},
      vertexShader:`attribute vec3 at,own;uniform float time;varying vec2 vUv;varying vec3 vOwn;void main(){float gust=.55+.45*sin(time*.23+own.z*.07+at.x),life=fract(time*.42+own.y),out_=1.-pow(1.-life,2.2);vec3 p=at+vec3(sin(own.x),0.,cos(own.x))*out_*.95+vec3(0.,-.16*sin(min(1.,life*3.)*1.57)+life*life*2.3,0.)+vec3(sin(own.z*3.1+time*.9),0.,cos(own.z*4.7+time*.7))*.20*life;float size=.07+.62*out_;vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*size;vUv=position.xy;vOwn=vec3(life,own.z,smoothstep(.12,.55,gust));gl_Position=projectionMatrix*v;}`,
      fragmentShader:`varying vec2 vUv;varying vec3 vOwn;uniform float time,night;${NOISE}void main(){float r=length(vUv);if(r>1.)discard;float puff=n(vUv*1.7+vOwn.y*9.+time*.35)*.6+n(vUv*3.9-vOwn.y*5.-time*.5)*.4,a=smoothstep(1.,.15,r+(.5-puff)*.75)*smoothstep(0.,.07,vOwn.x)*pow(1.-vOwn.x,1.7)*.30*vOwn.z;gl_FragColor=vec4(mix(vec3(.72,.76,.78),vec3(.085,.095,.11),night)*(.8+.35*puff),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));
    this.mesh.name='Rig steam';this.mesh.renderOrder=8;this.mesh.raycast=()=>{};
  }
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
/** Halo and turning beam of the alarm lamps. Drawn only while the vault calls; light of it is picture alone, no lamp of the scene. */
export class AlarmGlow{
  readonly mesh:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;private readonly phase={value:0};
  constructor(lamps:readonly THREE.Vector3[]){
    const g=card(lamps.length);g.setAttribute('at',new THREE.InstancedBufferAttribute(new Float32Array(lamps.flatMap(p=>[p.x,p.y,p.z])),3));const box=new THREE.Box3().setFromPoints(lamps as THREE.Vector3[]).expandByScalar(3);g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({name:'Rig alarm glow',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{phase:this.phase,time:rigUniforms.rigTime},
      vertexShader:'attribute vec3 at;varying vec2 vUv;varying float vTurn;uniform float time;void main(){vec4 v=viewMatrix*vec4(at,1.);float len=length(v.xyz);if(len>1e-4)v.xyz-=v.xyz/len*.25;v.xy+=position.xy*1.7;vUv=position.xy;vTurn=time*5.2+at.x;gl_Position=projectionMatrix*v;}',
      fragmentShader:'varying vec2 vUv;varying float vTurn;uniform float phase;void main(){float r=length(vUv),sweep=pow(abs(cos(vTurn)),6.),halo=exp(-r*r*9.)*.9+exp(-r*3.2)*.25,ray=exp(-abs(vUv.y)*16.)*exp(-abs(vUv.x)*2.1)*sweep;float a=max(0.,(halo+ray*1.3)*(1.-smoothstep(.7,1.,r))*phase);gl_FragColor=vec4(vec3(1.,.09,.035)*a*1.5,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
    this.mesh.name='Rig alarm glow';this.mesh.renderOrder=9;this.mesh.raycast=()=>{};this.mesh.visible=false;
  }
  set(phase:number):void{this.phase.value=phase;this.mesh.visible=phase>.01;}
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
