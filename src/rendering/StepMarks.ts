import * as THREE from 'three';
import type {Vec3} from '../core/types';

/** Prints in the pool, puffs of breath, and seconds each lasts. */
export const MARKS={PRINTS:96,PUFFS:6,PRINT_LIFE:30,PUFF_LIFE:1.7,RINGS:4,RING_LIFE:1.1} as const;
const TOTAL=MARKS.PRINTS+MARKS.PUFFS;
/** Steps into puddles for the shader of the ground, which alone knows where water stands: x, z, age and strength. */
export const stepRings={value:Array.from({length:MARKS.RINGS},()=>new THREE.Vector4(0,0,99,0))};
/**
 * Prints of boots in snow and mud, and breath in the frost: one mesh with a fixed number of places, one draw, moved by the graphics card.
 * The oldest place is used again. Nothing of it is saved.
 */
export class StepMarks{
  readonly mesh:THREE.InstancedMesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;
  private readonly at:THREE.InstancedBufferAttribute;private readonly lean:THREE.InstancedBufferAttribute;private readonly look:THREE.InstancedBufferAttribute;
  private time=0;private print=0;private puff=0;private ring=0;private last:Vec3|null=null;private quietAt=0;private nextBreath=0;
  constructor(scene:THREE.Scene){
    const g=new THREE.PlaneGeometry(2,2),four=()=>new THREE.InstancedBufferAttribute(new Float32Array(TOTAL*4),4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    /* place and turn; the ground's normal or the way of the puff; birth, kind (0 snow, 1 mud, 2 breath) and side */
    g.setAttribute('markAt',this.at=four());g.setAttribute('markLean',this.lean=four());g.setAttribute('markLook',this.look=four());
    const m=new THREE.ShaderMaterial({name:'Step marks',transparent:true,depthWrite:false,/* the left foot is the right one mirrored */side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{time:{value:0},day:{value:1}},
      vertexShader:`attribute vec4 markAt,markLean,markLook;uniform float time;varying vec2 vUv2;varying float vAge,vKind,vFar;
void main(){vUv2=position.xy;vKind=markLook.y;float puff=step(1.5,vKind),life=mix(${MARKS.PRINT_LIFE.toFixed(1)},${MARKS.PUFF_LIFE.toFixed(1)},puff);vAge=(time-markLook.x)/life;vec4 v;
if(markLook.x<=0.||vAge>=1.||vAge<0.){vFar=99.;gl_Position=vec4(2.,2.,2.,1.);return;}
if(puff>.5){float t=vAge*life;vec3 p=markAt.xyz+markLean.xyz*(1.-exp(-1.6*t))/1.6+vec3(0.,.05*t,0.);v=viewMatrix*vec4(p,1.);v.xy+=position.xy*(.035+.15*sqrt(vAge));}
else{vec3 n=markLean.xyz,f=normalize(cross(n,cross(vec3(sin(markAt.w),0.,cos(markAt.w)),n))),r=cross(n,f);v=viewMatrix*vec4(markAt.xyz+n*.012+r*position.x*.085*markLook.z+f*position.y*.175,1.);/* the drawn ground lies some centimetres off the heights: a little towards the eye, which moves nothing on the screen */float len=length(v.xyz);v.xyz*=1.-min(.15,len*.10)/max(len,1e-3);}
vFar=-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader:`uniform float day;varying vec2 vUv2;varying float vAge,vKind,vFar;
float mh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+1.),f.x),f.y);}
/* sole and heel of a boot, narrower inside */float boot(vec2 p){vec2 s=vec2(p.x-.10*p.y,p.y);float sole=length((s-vec2(.06,.36))/vec2(.74,.56)),heel=length((p-vec2(-.02,-.62))/vec2(.60,.32));return min(sole,heel);}
void main(){vec3 c;float a;
if(vKind>1.5){float r=length(vUv2);a=.46*(1.-vAge)*(1.-vAge)*smoothstep(0.,.10,vAge)*(1.-smoothstep(.10,.95,r+(mn(vUv2*2.2+vKind*7.+vAge*2.)-.5)*.7));c=vec3(.86,.90,.95)*mix(.30,1.05,day);}
else{float d=boot(vUv2),in_=1.-smoothstep(.86,1.,d),rim=smoothstep(.86,1.02,d)*(1.-smoothstep(1.02,1.32,d)),wall=in_*smoothstep(.45,.95,boot(vUv2+vec2(.16,.10))),tread=in_*step(.55,fract(vUv2.y*4.6))*.35;
float fade=1.-smoothstep(.55,1.,vAge);fade*=1.-smoothstep(16.,26.,vFar);
if(vKind<.5){a=min(.86,in_*.56+wall*.30+tread*.45)*fade;c=mix(vec3(.05,.07,.11),vec3(.20,.27,.38),day);float light=rim*.40*fade;c=mix(c,vec3(.80,.84,.88)*mix(.08,.95,day),light/max(.001,a+light));a=max(a,light);}
else{a=min(.88,in_*.60+wall*.25+tread*.45)*fade;c=vec3(.040,.030,.020)*mix(.3,1.,day);float light=rim*.24*fade;c=mix(c,vec3(.16,.12,.08)*mix(.15,1.,day),light/max(.001,a+light));a=max(a,light);}}
if(a<.004)discard;gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
    this.mesh=new THREE.InstancedMesh(g,m,TOTAL);this.mesh.name='Step marks';this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=2;scene.add(this.mesh);
  }
  private put(i:number,at:Vec3,turn:number,lean:Vec3,kind:number,side:number,life:number):void{
    this.at.setXYZW(i,at.x,at.y,at.z,turn);this.lean.setXYZW(i,lean.x,lean.y,lean.z,0);this.look.setXYZW(i,this.time,kind,side,0);for(const a of [this.at,this.lean,this.look])a.needsUpdate=true;this.quietAt=Math.max(this.quietAt,this.time+life);this.mesh.visible=true;
  }
  /** One stride, which is two steps: the foot that is heard and the one before it, half way back. `yaw` is that of the player, whose forward is −z. */
  step(kind:'snow'|'mud',feet:Vec3,yaw:number,heightAt:(x:number,z:number)=>number):void{
    const from=this.last,far=from?Math.hypot(feet.x-from.x,feet.z-from.z):99;this.last={...feet};if(far>.5&&far<3.2)this.lay(kind,{x:(feet.x+from!.x)/2,y:(feet.y+from!.y)/2,z:(feet.z+from!.z)/2},yaw,-1,heightAt);this.lay(kind,feet,yaw,1,heightAt);
  }
  private lay(kind:'snow'|'mud',feet:Vec3,yaw:number,s:1|-1,heightAt:(x:number,z:number)=>number):void{
    const x=feet.x+Math.cos(yaw)*.11*s,z=feet.z-Math.sin(yaw)*.11*s,y=heightAt(x,z);if(Math.abs(y-feet.y)>.35)return;
    const e=.12,nx=heightAt(x-e,z)-heightAt(x+e,z),nz=heightAt(x,z-e)-heightAt(x,z+e),l=Math.hypot(nx,2*e,nz);
    this.put(this.print,{x,y,z},yaw+Math.PI-s*.10,{x:nx/l,y:2*e/l,z:nz/l},kind==='snow'?0:1,s,MARKS.PRINT_LIFE);this.print=(this.print+1)%MARKS.PRINTS;
  }
  /** Rings where the foot met standing water; dry ground shows nothing. */
  wet(feet:Vec3,speed:number):void{stepRings.value[this.ring]!.set(feet.x,feet.z,0,Math.min(1,.45+speed*.09));this.ring=(this.ring+1)%MARKS.RINGS;}
  breathe(eye:Vec3,look:Vec3,walk:Vec3):void{this.put(MARKS.PRINTS+this.puff,{x:eye.x+look.x*.34,y:eye.y+look.y*.34-.09,z:eye.z+look.z*.34},0,{x:look.x*.42+walk.x,y:look.y*.42+.10,z:look.z*.42+walk.z},2,1,MARKS.PUFF_LIFE);this.puff=(this.puff+1)%MARKS.PUFFS;}
  /** `cold`: breath can be seen; `effort` 0 to 1 makes it come faster. */
  update(dt:number,day:number,cold:boolean,effort:number,breathe:()=>void):void{
    this.time+=dt;for(const r of stepRings.value)if(r.z<9)r.z+=dt;this.mesh.material.uniforms.time!.value=this.time;this.mesh.material.uniforms.day!.value=day;
    if(cold&&(this.nextBreath-=dt)<=0){this.nextBreath=3.6-1.9*effort;breathe();}if(this.mesh.visible&&this.time>this.quietAt)this.mesh.visible=false;
  }
  warm():void{this.mesh.visible=true;}
  reset():void{this.time=1;this.quietAt=0;this.last=null;this.look.array.fill(0);this.look.needsUpdate=true;this.mesh.visible=false;for(const r of stepRings.value)r.set(0,0,99,0);}
  get stats(){let prints=0,puffs=0;for(let i=0;i<TOTAL;i++){const born=this.look.getX(i),puff=i>=MARKS.PRINTS;if(born>0&&this.time-born<(puff?MARKS.PUFF_LIFE:MARKS.PRINT_LIFE))puff?puffs++:prints++;}return{prints,puffs,rings:stepRings.value.filter(r=>r.z<MARKS.RING_LIFE).length,visible:this.mesh.visible,places:this.mesh.count,last:[...this.at.array.slice(((this.print+MARKS.PRINTS-1)%MARKS.PRINTS)*4,((this.print+MARKS.PRINTS-1)%MARKS.PRINTS)*4+3)]};}
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose();}
}
