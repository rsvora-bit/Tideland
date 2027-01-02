import * as THREE from 'three';
import type {Vec3} from '../core/types';
import type {WildlifeSpecies} from '../combat/fauna/species';

/** Prints in the pool; seconds they last in dry, still weather; how far from the player animals leave them. */
export const TRACKS={PLACES:320,LIFE:300,REACH:75,DRAWN:34} as const;
export type TrackGround='snow'|'mud'|'sand';
/** Shape: 0 dog, 1 bear, 2 cloven hoof, 3 hare, 4 hen, 5 belly of a snake, 6 lizard hand, 7 iron-shod horse. Half length and width in metres, half the distance between left and right, metres between prints. */
export interface TrackLook{shape:number;long:number;wide:number;apart:number;step:number}
export const TRACK_LOOKS:Partial<Record<WildlifeSpecies|'horse',TrackLook>>={
  islandWolf:{shape:0,long:.065,wide:.052,apart:.09,step:.42},islandFox:{shape:0,long:.036,wide:.028,apart:.035,step:.27},brownBear:{shape:1,long:.125,wide:.085,apart:.18,step:.52},polarBear:{shape:1,long:.150,wide:.105,apart:.21,step:.58},
  islandDeer:{shape:2,long:.048,wide:.032,apart:.08,step:.44},coastalBoar:{shape:2,long:.040,wide:.034,apart:.10,step:.34},mountainGoat:{shape:2,long:.040,wide:.028,apart:.08,step:.36},
  islandHare:{shape:3,long:.120,wide:.065,apart:0,step:.62},chicken:{shape:4,long:.034,wide:.032,apart:.035,step:.14},snake:{shape:5,long:.170,wide:.075,apart:0,step:.33},crocodile:{shape:6,long:.085,wide:.080,apart:.26,step:.40},horse:{shape:7,long:.070,wide:.062,apart:.14,step:.62},
};
export interface Track{species:string;x:number;y:number;z:number;yaw:number;age:number}
interface Walker{x:number;z:number;side:1|-1}
/** Rain, falling snow and thaw wear prints away. 1 is a dry, still day. */
export const wearOf=(rain:number,snowfall:number,wind:number):number=>1+rain*9+snowfall*7+Math.max(0,wind-1)*.6;
/** Prints of animals in snow, mud and wet sand: one mesh, one draw, a fixed number of places used in turn. Nothing is saved. */
export class TrackMarks{
  readonly mesh:THREE.InstancedMesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;private readonly at:THREE.InstancedBufferAttribute;private readonly lean:THREE.InstancedBufferAttribute;private readonly look:THREE.InstancedBufferAttribute;private readonly size:THREE.InstancedBufferAttribute;
  private readonly who:(string|null)[]=Array.from({length:TRACKS.PLACES},()=>null);private readonly walkers=new Map<string,Walker>();/** Runs faster in bad weather, so that everything ages with it. */private clock=1;private next=0;private quietAt=0;
  constructor(scene:THREE.Scene){
    const g=new THREE.PlaneGeometry(2,2),make=(n:number)=>new THREE.InstancedBufferAttribute(new Float32Array(TRACKS.PLACES*n),n).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    g.setAttribute('markAt',this.at=make(4));g.setAttribute('markLean',this.lean=make(3));/* birth, shape, ground (0 snow, 1 mud, 2 sand), side */g.setAttribute('markLook',this.look=make(4));g.setAttribute('markSize',this.size=make(2));
    const m=new THREE.ShaderMaterial({name:'Animal tracks',transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{time:{value:1},day:{value:1}},
      vertexShader:`attribute vec4 markAt,markLook;attribute vec3 markLean;attribute vec2 markSize;uniform float time;varying vec2 vP;varying float vAge,vFar;varying vec3 vKind;
void main(){vP=position.xy*1.25;vKind=vec3(markLook.y,markLook.z,markAt.w);vAge=(time-markLook.x)/${TRACKS.LIFE.toFixed(1)};if(markLook.x<=0.||vAge>=1.){vFar=99.;gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 n=markLean,f=normalize(cross(n,cross(vec3(sin(markAt.w),0.,cos(markAt.w)),n))),r=cross(n,f);vec4 v=viewMatrix*vec4(markAt.xyz+n*.012+(r*position.x*markSize.y*markLook.w+f*position.y*markSize.x)*1.25,1.);float len=length(v.xyz);v.xyz*=1.-min(.15,len*.10)/max(len,1e-3);vFar=-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader:`uniform float day;varying vec2 vP;varying float vAge,vFar;varying vec3 vKind;
float el(vec2 p,vec2 c,vec2 r){return length((p-c)/r);}float el(vec2 p,vec2 c,vec2 r,float a){float s=sin(a),k=cos(a);p-=c;return length(vec2(k*p.x-s*p.y,s*p.x+k*p.y)/r);}
float seg(vec2 p,vec2 a,vec2 b,float w){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.))/w;}
/* below 1 inside the print */
float shape(vec2 p,float k){float q=abs(p.x);
if(k<.5)return min(min(el(p,vec2(0.,-.38),vec2(.52,.40)),el(vec2(q,p.y),vec2(.62,.14),vec2(.22,.31),.25)),min(el(vec2(q,p.y),vec2(.25,.58),vec2(.20,.31)),min(seg(vec2(q,p.y),vec2(.27,.92),vec2(.28,1.02),.045),seg(vec2(q,p.y),vec2(.70,.50),vec2(.74,.60),.045))));
if(k<1.5){float d=el(p,vec2(0.,-.30),vec2(.82,.48));for(int i=0;i<5;i++){float x=float(i)-2.;d=min(d,el(p,vec2(x*.36,.44-.055*x*x),vec2(.17,.20)));d=min(d,seg(p,vec2(x*.38,.78-.06*x*x),vec2(x*.40,.98-.06*x*x),.045));}return d;}
if(k<2.5)return min(el(vec2(q,p.y),vec2(.40,.08),vec2(.33,.86),-.10),el(vec2(q,p.y),vec2(.46,-1.02),vec2(.13,.12)));
if(k<3.5)return min(el(vec2(q,p.y),vec2(.58,.52),vec2(.24,.42)),min(el(p,vec2(-.08,-.30),vec2(.19,.20)),el(p,vec2(.10,-.80),vec2(.19,.20))));
if(k<4.5)return min(min(seg(p,vec2(0.,-.25),vec2(0.,.95),.10),seg(vec2(q,p.y),vec2(0.,-.25),vec2(.78,.52),.10)),seg(p,vec2(0.,-.25),vec2(-.10,-.82),.09));
if(k<5.5)return abs(p.x-.55*sin(p.y*3.14159))/.20;
if(k<6.5){float d=el(p,vec2(0.,-.35),vec2(.42,.40));for(int i=0;i<5;i++){float a=(float(i)-2.)*.46;d=min(d,seg(p,vec2(0.,-.2),vec2(sin(a),cos(a))*.92,.10));}return d;}
float ring=abs(length(p*vec2(1.,.92))-.74)/.20;return p.y<-.30?max(ring,(-.30-p.y)*3.2):ring;}
void main(){float d=shape(vP,vKind.x),in_=1.-smoothstep(.78,1.,d),rim=smoothstep(.85,1.05,d)*(1.-smoothstep(1.05,1.55,d));vec2 sun=vec2(sin(vKind.z+.7),cos(vKind.z+.7))*.12;float wall=in_*smoothstep(.5,1.,shape(vP+sun,vKind.x));
float fade=(1.-smoothstep(.25,1.,vAge))*(1.-smoothstep(${(TRACKS.DRAWN-10).toFixed(1)},${TRACKS.DRAWN.toFixed(1)},vFar));vec3 c,l;float a,b;
if(vKind.y<.5){c=mix(vec3(.05,.07,.11),vec3(.20,.27,.38),day);l=vec3(.80,.84,.88)*mix(.08,.95,day);a=in_*.60+wall*.28;b=rim*.42;}else if(vKind.y<1.5){c=vec3(.016,.012,.009)*mix(.3,1.,day);l=vec3(.20,.155,.105)*mix(.15,1.,day);a=in_*.78+wall*.20;b=rim*.46;}else{c=vec3(.13,.10,.065)*mix(.2,1.,day);l=vec3(.50,.42,.30)*mix(.12,1.,day);a=in_*.58+wall*.30;b=rim*.28;}
a*=fade;b*=fade;c=mix(c,l,b/max(.001,a+b));a=max(a,b);if(a<.006)discard;gl_FragColor=vec4(c,min(.9,a));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
    this.mesh=new THREE.InstancedMesh(g,m,TRACKS.PLACES);this.mesh.name='Animal tracks';this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=2;this.mesh.raycast=()=>{};scene.add(this.mesh);
  }
  /** An animal is at this place now; a print is left once it has gone one step. */
  walk(id:string,species:WildlifeSpecies|'horse',p:Vec3,groundAt:(x:number,z:number)=>TrackGround|null,heightAt:(x:number,z:number)=>number):void{
    const L=TRACK_LOOKS[species];if(!L)return;const w=this.walkers.get(id);if(!w){if(this.walkers.size>160)this.walkers.clear();this.walkers.set(id,{x:p.x,z:p.z,side:1});return;}
    const dx=p.x-w.x,dz=p.z-w.z,far=Math.hypot(dx,dz);if(far<L.step)return;if(far>L.step*7){w.x=p.x;w.z=p.z;return;}
    const n=Math.min(4,Math.floor(far/L.step)),yaw=Math.atan2(dx,dz),ground=groundAt(p.x,p.z);
    for(let i=1;i<=n;i++){const k=i*L.step/far,s=w.side,x=w.x+dx*k+Math.cos(yaw)*L.apart*s,z=w.z+dz*k-Math.sin(yaw)*L.apart*s;w.side=s===1?-1:1;if(ground)this.lay(species,L,x,z,yaw,s,ground,heightAt,p.y);}
    w.x+=dx*n*L.step/far;w.z+=dz*n*L.step/far;
  }
  private lay(species:string,L:TrackLook,x:number,z:number,yaw:number,side:number,ground:TrackGround,heightAt:(x:number,z:number)=>number,feet:number):void{
    const y=heightAt(x,z),e=.12;if(Math.abs(y-feet)>.5)return;const nx=heightAt(x-e,z)-heightAt(x+e,z),nz=heightAt(x,z-e)-heightAt(x,z+e),l=Math.hypot(nx,2*e,nz),i=this.next;this.next=(i+1)%TRACKS.PLACES;
    this.at.setXYZW(i,x,y,z,yaw);this.lean.setXYZ(i,nx/l,2*e/l,nz/l);this.look.setXYZW(i,this.clock,L.shape,ground==='snow'?0:ground==='mud'?1:2,side);this.size.setXY(i,L.long,L.wide);this.who[i]=species;for(const a of [this.at,this.lean,this.look,this.size])a.needsUpdate=true;this.quietAt=this.clock+TRACKS.LIFE;this.mesh.visible=true;
  }
  /** `wear` comes from `wearOf`. */
  update(dt:number,day:number,wear:number):void{this.clock+=dt*wear;this.mesh.material.uniforms.time!.value=this.clock;this.mesh.material.uniforms.day!.value=day;if(this.mesh.visible&&this.clock>this.quietAt)this.mesh.visible=false;}
  /** The freshest print near a place; `age` is 0 for a new one and 1 when it is gone. */
  nearest(x:number,z:number,reach:number):Track|null{
    let best:Track|null=null;for(let i=0;i<TRACKS.PLACES;i++){const s=this.who[i],age=(this.clock-this.look.getX(i))/TRACKS.LIFE;if(!s||age>=.95||Math.hypot(this.at.getX(i)-x,this.at.getZ(i)-z)>reach||best&&best.age<=age)continue;best={species:s,x:this.at.getX(i),y:this.at.getY(i),z:this.at.getZ(i),yaw:this.at.getW(i),age};}return best;
  }
  get count():number{let n=0;for(let i=0;i<TRACKS.PLACES;i++)if(this.who[i]&&this.clock-this.look.getX(i)<TRACKS.LIFE)n++;return n;}
  warm():void{this.mesh.visible=true;}
  reset():void{this.clock=1;this.quietAt=0;this.next=0;this.who.fill(null);this.walkers.clear();this.look.array.fill(0);this.look.needsUpdate=true;this.mesh.visible=false;}
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose();}
}
