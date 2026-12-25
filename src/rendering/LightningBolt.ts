import * as THREE from 'three';
import {randomSource} from '../world/noise';

const MAX_SEGMENTS=110,TOP=380;
/** Centre lines of one bolt from the cloud to the ground: [from, to, width] with side branches that end in the air. */
export function boltPath(seed:number,top=TOP):{a:THREE.Vector3;b:THREE.Vector3;width:number}[]{
  const rand=randomSource(seed^0x3a71),out:{a:THREE.Vector3;b:THREE.Vector3;width:number}[]=[],walk=(from:THREE.Vector3,to:THREE.Vector3,steps:number,spread:number,width:number,branch:boolean)=>{
    let last=from.clone();for(let i=1;i<=steps;i++){const t=i/steps,next=from.clone().lerp(to,t),sway=spread*Math.sin(Math.PI*Math.min(.98,t));if(i<steps){next.x+=(rand()-.5)*sway;next.z+=(rand()-.5)*sway;next.y+=(rand()-.5)*spread*.18;}
      out.push({a:last,b:next,width:width*(branch?1-t*.8:1)});if(!branch&&i>3&&i<steps-3&&rand()<.26&&out.length<MAX_SEGMENTS-28){const reach=45+rand()*80,turn=rand()*Math.PI*2;walk(next,next.clone().add(new THREE.Vector3(Math.cos(turn)*reach,-reach*(.5+rand()*.7),Math.sin(turn)*reach)),6,24,width*.5,true);}last=next;}};
  walk(new THREE.Vector3((rand()-.5)*120,top,(rand()-.5)*120),new THREE.Vector3(0,-6,0),30,46,1,false);return out.slice(0,MAX_SEGMENTS);
}
/** One bolt and its glow in the cloud: a single additive draw that exists only during a flash. */
export class LightningBolt {
  readonly mesh:THREE.Mesh;private readonly uniforms={level:{value:0}};private readonly geometry=new THREE.BufferGeometry();
  constructor(scene:THREE.Scene){
    const count=(MAX_SEGMENTS+1)*4,index:number[]=[];for(let i=0;i<=MAX_SEGMENTS;i++){const v=i*4;index.push(v,v+1,v+2,v+2,v+1,v+3);}
    this.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));this.geometry.setAttribute('along',new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));this.geometry.setAttribute('trait',new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));this.geometry.setIndex(index);
    const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:this.uniforms,
      vertexShader:`attribute vec3 along;attribute vec3 trait;varying vec3 vT;varying vec2 vQ;void main(){vT=trait;vec4 c=modelViewMatrix*vec4(position,1.);
if(trait.z>1.5){vQ=along.xy;c.xy+=along.xy*vec2(300.,130.);}else{vec3 d=(modelViewMatrix*vec4(along,0.)).xyz;vec2 n=normalize(vec2(-d.y,d.x)+1e-5);float w=(3.+-c.z*.0075)*trait.y;c.xy+=n*trait.x*w;}gl_Position=projectionMatrix*c;}`,
      fragmentShader:`uniform float level;varying vec3 vT;varying vec2 vQ;void main(){if(vT.z>1.5){float g=exp(-dot(vQ,vQ)*3.4)*smoothstep(1.,.75,length(vQ));gl_FragColor=vec4(vec3(.50,.58,.86)*g*level*.42,1.);}else{float x=abs(vT.x),core=smoothstep(.16,.05,x),halo=exp(-x*x*7.)*.24;gl_FragColor=vec4((vec3(1.)*core*2.2+vec3(.45,.56,1.)*halo)*level*vT.z*(.45+.55*vT.y),1.);}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
    this.mesh=new THREE.Mesh(this.geometry,material);this.mesh.name='Lightning bolt';this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=3;this.mesh.raycast=()=>{};scene.add(this.mesh);
  }
  strike(x:number,ground:number,z:number,viewer:{x:number;z:number},seed:number):void{
    // Far strikes are drawn closer in the same direction and at the same apparent size, or the sky dome would hide them.
    const dx=x-viewer.x,dz=z-viewer.z,distance=Math.hypot(dx,dz)||1,shown=Math.min(distance,1150),k=shown/distance;this.mesh.position.set(viewer.x+dx*k,Math.max(0,ground)*k,viewer.z+dz*k);this.mesh.scale.setScalar(Math.max(.6,k));
    const p=this.geometry.getAttribute('position') as THREE.BufferAttribute,a=this.geometry.getAttribute('along') as THREE.BufferAttribute,t=this.geometry.getAttribute('trait') as THREE.BufferAttribute,path=boltPath(seed),d=new THREE.Vector3();
    path.forEach((s,i)=>{d.subVectors(s.b,s.a);for(let k=0;k<4;k++){const v=i*4+k,at=k<2?s.a:s.b,fade=THREE.MathUtils.smoothstep(TOP-at.y,0,70);p.setXYZ(v,at.x,at.y,at.z);a.setXYZ(v,d.x,d.y,d.z);t.setXYZ(v,k%2?1:-1,s.width,fade);}});
    const top=path[0]!.a,g=path.length*4;for(let k=0;k<4;k++){p.setXYZ(g+k,top.x,top.y-10,top.z);a.setXYZ(g+k,k%2?1:-1,k<2?-1:1,0);t.setXYZ(g+k,0,1,2);}
    p.needsUpdate=a.needsUpdate=t.needsUpdate=true;this.geometry.setDrawRange(0,(path.length+1)*6);
  }
  show(level:number):void{this.uniforms.level.value=level;this.mesh.visible=level>.015;}
  dispose():void{this.mesh.removeFromParent();this.geometry.dispose();(this.mesh.material as THREE.Material).dispose();}
}
