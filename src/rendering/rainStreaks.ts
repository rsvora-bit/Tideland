import * as THREE from 'three';

/** Shared look of both rain layers: thin ribbons turned to the camera, lit by the sky behind them, soft at both ends. */
const VERTEX_TAIL=`vec3 eye=cameraPosition,mid=(a+b)*.5,run=b-a,side=normalize(cross(run,mid-eye)+vec3(1e-5,0.,0.));float dist=distance(mid,eye);
float px=dist/rainScale,w=max(rainWidth,px*.75);vSoft=vec2(position.x*2.,position.y);vFade=min(1.,rainWidth/w)*smoothstep(.9,2.4,dist);
for(int i=0;i<CROWNS;i++){vec4 c=rainCrowns[i];if(c.w<=0.)break;float away=length(mid.xz-c.xz),reach=c.w*.27;vFade*=1.-(1.-smoothstep(reach*.72,reach,away))*(1.-smoothstep(c.y+c.w*.72,c.y+c.w,mid.y))*mix(.72,1.,smoothstep(c.y+c.w*.16,c.y+c.w*.34,mid.y));}
float cover=rainShelter*(1.-smoothstep(2.6,4.4,length(mid.xz-eye.xz)));vFade*=1.-cover;vec4 v=viewMatrix*vec4(mix(a,b,position.y)+side*position.x*w,1.);gl_Position=projectionMatrix*v;`;
/** Crowns that keep the rain off at one time. */
export const RAIN_CROWNS=14;
const CROWN_HEAD=`#define CROWNS ${RAIN_CROWNS}\nuniform vec4 rainCrowns[CROWNS];`;
const FRAGMENT=`uniform vec3 rainColor;uniform float rainOpacity;varying vec2 vSoft;varying float vFade;void main(){float a=(1.-vSoft.x*vSoft.x)*smoothstep(0.,.35,vSoft.y)*(1.-smoothstep(.75,1.,vSoft.y))*vFade*rainOpacity;if(a<.004)discard;gl_FragColor=vec4(rainColor,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const ribbon=()=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0]),3));g.setIndex([0,1,2,0,2,3]);return g;};
export const FAR_RAIN={low:0,medium:900,high:2600,ultra:5200} as const;
export class RainStreaks {
  readonly near:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;readonly far:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;
  private readonly buffer:THREE.InstancedInterleavedBuffer;
  private readonly shared={rainColor:{value:new THREE.Color(.7,.77,.82)},rainShelter:{value:0},rainScale:{value:700},rainClock:{value:0},rainWind:{value:new THREE.Vector2()},rainCrowns:{value:Array.from({length:RAIN_CROWNS},()=>new THREE.Vector4())}};
  /** `positions` holds start and end of every near streak and stays owned by the weather simulation. */
  constructor(positions:Float32Array){
    this.buffer=new THREE.InstancedInterleavedBuffer(positions,6,1);this.buffer.setUsage(THREE.DynamicDrawUsage);const g=ribbon();g.setAttribute('from',new THREE.InterleavedBufferAttribute(this.buffer,3,0));g.setAttribute('to',new THREE.InterleavedBufferAttribute(this.buffer,3,3));
    const make=(geometry:THREE.InstancedBufferGeometry,name:string,width:number,body:string)=>{const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({name,transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{...this.shared,rainOpacity:{value:0},rainWidth:{value:width}},vertexShader:CROWN_HEAD+body,fragmentShader:FRAGMENT}));mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=6;return mesh;};
    this.near=make(g,'Rain streaks',.011,`attribute vec3 from,to;uniform float rainWidth,rainShelter,rainScale;varying vec2 vSoft;varying float vFade;void main(){vec3 a=(modelMatrix*vec4(from,1.)).xyz,b=(modelMatrix*vec4(to,1.)).xyz;${VERTEX_TAIL}}`);
    const count=FAR_RAIN.ultra,seed=new Float32Array(count*3);/* evenly spaced sequences line up into a visible lattice, so the places are random */let r=0x9e3779b9;for(let i=0;i<count*3;i++){r=r+0x6d2b79f5|0;let t=Math.imul(r^r>>>15,1|r);t=t+Math.imul(t^t>>>7,61|t)^t;seed[i]=((t^t>>>14)>>>0)/4294967296;}const f=ribbon();f.setAttribute('seed',new THREE.InstancedBufferAttribute(seed,3));
    // The far curtain needs no simulation: every streak is a function of the weather clock, wrapped around the camera.
    this.far=make(f,'Distant rain',.026,`attribute vec3 seed;uniform float rainWidth,rainShelter,rainScale,rainClock;uniform vec2 rainWind;varying vec2 vSoft;varying float vFade;void main(){const float S=76.,H=34.;float speed=13.+seed.y*5.;vec3 p=vec3(seed.x*S,seed.y*H-rainClock*speed,seed.z*S);p.xz+=rainWind*rainClock;p=vec3(mod(p.x-cameraPosition.x,S)-S*.5+cameraPosition.x,mod(p.y,H)-9.+cameraPosition.y,mod(p.z-cameraPosition.z,S)-S*.5+cameraPosition.z);vec3 fall=normalize(vec3(rainWind.x,-speed,rainWind.y));vec3 b=p,a=p+fall*.95;${VERTEX_TAIL}vFade*=smoothstep(17.,24.,dist)*(1.-smoothstep(32.,38.,dist));}`);
  }
  update(count:number,far:number,clock:number,windX:number,windZ:number,opacity:number,light:THREE.Color,shelter:number,origin:THREE.Vector3Like):void{
    this.near.geometry.instanceCount=count;this.buffer.clearUpdateRanges();this.buffer.addUpdateRange(0,count*6);this.buffer.needsUpdate=true;this.near.position.set(origin.x,origin.y,origin.z);this.far.geometry.instanceCount=far;this.far.visible=far>0;
    this.near.material.uniforms.rainOpacity!.value=opacity;this.far.material.uniforms.rainOpacity!.value=opacity*.85;this.shared.rainClock.value=clock;this.shared.rainWind.value.set(windX,windZ);this.shared.rainColor.value.copy(light);this.shared.rainShelter.value=shelter;
  }
  /** Foot and height of the nearest trees, nearest first. Inside a crown no streak is drawn and under it only the drip. */
  setCrowns(list:readonly {x:number;y:number;z:number;top:number}[]):void{this.shared.rainCrowns.value.forEach((c,i)=>{const t=list[i];if(t)c.set(t.x,t.y,t.z,t.top);else c.set(0,0,0,0);});}
  set visible(on:boolean){this.near.visible=on;if(!on)this.far.visible=false;}
  get visible():boolean{return this.near.visible;}
  /** Height of the picture and field of view decide how thin a ribbon may get before it is widened and faded instead. */
  setView(pixels:number,fov:number):void{this.shared.rainScale.value=pixels/(2*Math.tan(fov*Math.PI/360));}
  dispose():void{for(const mesh of [this.near,this.far]){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}}
}
