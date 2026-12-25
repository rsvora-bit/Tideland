import * as THREE from 'three';
import {freshLevelAt,lakeEdge,streamAt,type FreshWaterPlan} from '../world/freshWater';
import {reflectSky} from './skyReflection';

/** One sheet over all lakes and streams: a fine grid that keeps only the squares with water in them. Depth, flow and fall are stored per corner. */
export function freshWaterGeometry(plan:FreshWaterPlan,heightAt:(x:number,z:number)=>number,step=.8):THREE.BufferGeometry{
  const position:number[]=[],water:number[]=[],flow:number[]=[],index:number[]=[],seen=new Map<string,number>();
  const corner=(i:number,k:number):number=>{
    const key=`${i}:${k}`,old=seen.get(key);if(old!==undefined)return old;const x=i*step,z=k*step;let level=-Infinity,fx=0,fz=0,fall=0;
    for(const l of plan.lakes)if(lakeEdge(l,x,z)<2.2)level=Math.max(level,l.level);
    for(const s of plan.streams){const n=streamAt(s,x,z);if(n.edge<2&&n.level>=level-.02){level=Math.max(level,n.level);const w=1-Math.max(0,n.edge)/2;fx=n.fx*w;fz=n.fz*w;fall=n.fall*w;}}
    if(!Number.isFinite(level)){seen.set(key,-1);return -1;}
    const at=position.length/3;position.push(x,level,z);water.push(level-heightAt(x,z),fall);flow.push(fx,fz);seen.set(key,at);return at;
  };
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;const cover=(x:number,z:number,r:number)=>{x0=Math.min(x0,x-r);x1=Math.max(x1,x+r);z0=Math.min(z0,z-r);z1=Math.max(z1,z+r);};
  for(const l of plan.lakes)cover(l.x,l.z,Math.max(l.rx,l.rz)*1.2+3);for(const s of plan.streams)for(const p of s)cover(p.x,p.z,p.half+3);
  for(let i=Math.floor(x0/step);i<x1/step;i++)for(let k=Math.floor(z0/step);k<z1/step;k++){
    const a=corner(i,k),b=corner(i+1,k),c=corner(i,k+1),d=corner(i+1,k+1);if(a<0||b<0||c<0||d<0)continue;
    // A square that lies under the ground with all corners is never seen.
    if([a,b,c,d].every(v=>water[v*2]!<-.12))continue;index.push(a,c,b,b,c,d);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(position.map((_,i)=>i%3===1?1:0),3));g.setAttribute('freshWater',new THREE.Float32BufferAttribute(water,2));g.setAttribute('freshFlow',new THREE.Float32BufferAttribute(flow,2));g.setIndex(index);g.computeBoundingSphere();return g;
}
/** Clear water over a dark bed: the bed shows at the edge and fades with depth; ripples run with the stream and break into foam where it falls. */
function freshWaterMaterial(time:{value:number}):THREE.MeshStandardMaterial{
  const m=new THREE.MeshStandardMaterial({name:'Fresh water',color:0xffffff,roughness:.08,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{
    s.uniforms.fwTime=time;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 freshWater,freshFlow;varying vec2 vWater,vFlow,vAt;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWater=freshWater;vFlow=freshFlow;vAt=position.xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float fwTime;varying vec2 vWater,vFlow,vAt;
float fwH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fwN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fwH(i),fwH(i+vec2(1.,0.)),f.x),mix(fwH(i+vec2(0.,1.)),fwH(i+1.),f.x),f.y);}
// Two copies of the pattern slide with the stream and take turns, so it never stretches.
float fwWave(vec2 p,float scale){float t=fwTime*.55,a=fract(t),b=fract(t+.5);vec2 f=vFlow*(1.4+vWater.y*9.);vec2 drift=vec2(fwTime*.07,-fwTime*.05);float wa=fwN((p-f*a*1.8)*scale+drift+floor(t)*3.7),wb=fwN((p-f*b*1.8)*scale+drift+floor(t+.5)*3.7+9.1);return mix(wa,wb,abs(a*2.-1.));}
float fwFoam=0.;`).replace('#include <color_fragment>',`if(vWater.x<=0.)discard;
{float d=vWater.x,run=length(vFlow),rough=run*smoothstep(.035,.13,vWater.y);float web=fwWave(vAt,3.1)*.6+fwWave(vAt+4.3,7.3)*.4;
fwFoam=max(rough*smoothstep(.52,.7,web),smoothstep(.09,.0,d)*smoothstep(.42,.62,web)*(.35+.4*run));
vec3 deep=vec3(.010,.034,.030),shallow=vec3(.045,.075,.052);diffuseColor.rgb=mix(shallow,deep,1.-exp(-d*1.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.77,.75),fwFoam);
diffuseColor.a=max(smoothstep(.0,.05,d)*mix(.30,.93,1.-exp(-d*1.15)),fwFoam*.85);}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float e=.09,run=length(vFlow),amp=.045+.16*run*(.4+vWater.y*6.);vec2 slope=vec2(fwWave(vAt+vec2(e,0.),2.4)-fwWave(vAt-vec2(e,0.),2.4),fwWave(vAt+vec2(0.,e),2.4)-fwWave(vAt-vec2(0.,e),2.4))/(2.*e)*amp;slope+=vec2(fwWave(vAt+vec2(e,7.),6.1)-fwWave(vAt+vec2(-e,7.),6.1),fwWave(vAt+vec2(7.,e),6.1)-fwWave(vAt+vec2(7.,-e),6.1))/(2.*e)*amp*.22;
vec3 up=normalize(vec3(-slope.x,1.,-slope.y));normal=normalize((viewMatrix*vec4(up,0.)).xyz)*(gl_FrontFacing?1.:-1.);}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.08,.75,fwFoam);');
  };
  m.customProgramCacheKey=()=>'tideland-fresh-water-v1';reflectSky(m,'fresh','1.-fwFoam');return m;
}
export class FreshWaterSurface {
  readonly mesh:THREE.Mesh;private readonly time={value:0};
  constructor(scene:THREE.Object3D,readonly plan:FreshWaterPlan,heightAt:(x:number,z:number)=>number){
    this.mesh=new THREE.Mesh(freshWaterGeometry(plan,heightAt),freshWaterMaterial(this.time));this.mesh.name='Fresh water';this.mesh.receiveShadow=true;this.mesh.renderOrder=3;scene.add(this.mesh);
  }
  levelAt(x:number,z:number):number|null{return freshLevelAt(this.plan,x,z);}
  update(dt:number):void{this.time.value+=dt;}
  /** Where the water is heard: the nearest point of each stream, louder where it falls. */
  voices(x:number,z:number):{x:number;y:number;z:number;loud:number}[]{
    return this.plan.streams.map(s=>{let best=Infinity,at={x:0,y:0,z:0,loud:0};for(let i=0;i+1<s.length;i++){const a=s[i]!,b=s[i+1]!,dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz))),px=a.x+dx*t,pz=a.z+dz*t,d=Math.hypot(px-x,pz-z);if(d<best){best=d;at={x:px,y:a.level+(b.level-a.level)*t,z:pz,loud:Math.min(1,.45+(a.level-b.level)/Math.hypot(dx,dz)*4)};}}return at;});
  }
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();}
}
