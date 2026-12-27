import * as THREE from 'three';
import {ROOF_GLSL,snowUniforms} from './snowCover';

export const FLAKES={low:1400,medium:3600,high:8000,ultra:14000} as const;
/** Most fall close to the eye, the rest fills the distance. */
const NEAR=[9,9],FAR=[27,17];
/** Falling snow round the eye. A flake is a point that wraps round with the viewer; under a roof there is none, so a door is a clean line between snow and room. */
export class SnowFlakes{
  readonly points:THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>;private readonly drift=new THREE.Vector3();
  constructor(){
    const n=FLAKES.ultra,seat=new Float32Array(n*3),kind=new Float32Array(n);let s=1;const random=()=>{s=s*16807%2147483647;return s/2147483647;};for(let i=0;i<n;i++){seat.set([random(),random(),random()],i*3);kind[i]=random();}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(seat,3));g.setAttribute('kind',new THREE.BufferAttribute(kind,1));
    this.points=new THREE.Points(g,new THREE.ShaderMaterial({name:'Snow flakes',transparent:true,depthWrite:false,uniforms:{drift:{value:this.drift},clock:{value:0},amount:{value:0},pixels:{value:700},tint:{value:new THREE.Color(1,1,1)},tideRoofs:snowUniforms.tideRoofs,tideRoofsAt:snowUniforms.tideRoofsAt},
      vertexShader:`attribute float kind;uniform vec3 drift;uniform float clock,amount,pixels;varying float vA;
${ROOF_GLSL}
void main(){bool wide=fract(kind*7.)>.62;float reach=wide?${FAR[0]}.:${NEAR[0]}.;vec3 box=vec3(reach*2.,wide?${FAR[1]}.:${NEAR[1]}.,reach*2.),p=position*box+drift*(.75+.5*kind);p+=vec3(sin(clock*(.7+kind)+kind*40.),0.,cos(clock*(.6+kind*.8)+kind*70.))*(.22+.2*kind);
vec3 low=cameraPosition-box*vec3(.5,.42,.5);p=low+mod(p-low,box);vec4 v=viewMatrix*vec4(p,1.);float d=max(.05,-v.z),far=length(p.xz-cameraPosition.xz);
float size=(.023+.030*kind*kind)*(wide?2.1:1.)*pixels/d;vA=smoothstep(.35,1.1,d)*(1.-smoothstep(reach*.68,reach,far))*min(1.,size/1.5)*tideOpen(p-vec3(0.,.35,0.))*step(.02,p.y);
gl_Position=vA>.004?projectionMatrix*v:vec4(2.,2.,2.,1.);gl_PointSize=clamp(size,1.5,26.);}`,
      fragmentShader:`uniform vec3 tint;uniform float amount;varying float vA;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;gl_FragColor=vec4(tint,(1.-r)*(1.-r*.35)*vA);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));
    this.points.name='Snow flakes';this.points.frustumCulled=false;this.points.visible=false;this.points.renderOrder=6;
  }
  setView(pixels:number,fov:number):void{this.points.material.uniforms.pixels!.value=pixels/(2*Math.tan(fov*Math.PI/360));}
  /** `amount` 0 to 1 sets how many fall; the drift is summed up, so a change of wind never throws them about. */
  update(dt:number,amount:number,quality:keyof typeof FLAKES,windX:number,windZ:number,light:THREE.Color):void{
    this.points.visible=amount>.004;const u=this.points.material.uniforms;this.drift.x+=windX*dt;this.drift.z+=windZ*dt;this.drift.y-=dt*(1.15+.7*amount);u.clock!.value+=dt;u.amount!.value=amount;(u.tint!.value as THREE.Color).copy(light);
    this.points.geometry.setDrawRange(0,Math.ceil(FLAKES[quality]*Math.min(1,.05+.95*amount)));
  }
  dispose():void{this.points.removeFromParent();this.points.geometry.dispose();this.points.material.dispose();}
}
