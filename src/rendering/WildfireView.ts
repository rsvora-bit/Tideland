import * as THREE from 'three';
import {WIND_ALONG} from '../survival/stationSmoke';
import {scarLeft,WILDFIRE,type WildfireMemory} from '../survival/wildfire';
import {setScorch} from './snowCover';

const FLAMES=11,EMBERS=10,PUFFS=22,SMOKING=10;
const NOISE=`float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}`;
/** Flames, embers, smoke and steam of burning trees. The shaders move everything; the processor writes numbers only when a fire takes a step. */
export class WildfireView{
  readonly root=new THREE.Group();private readonly quad=new THREE.PlaneGeometry(1,1);private readonly flames:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;private readonly smoke:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;private readonly time={value:0};private readonly wind={value:.3};private readonly day={value:1};
  constructor(scene:THREE.Scene){
    const make=(count:number,material:THREE.ShaderMaterial,name:string)=>{const g=new THREE.InstancedBufferGeometry();g.index=this.quad.index;g.setAttribute('position',this.quad.getAttribute('position')!);for(const [key,size] of [['at',4],['how',4]] as const){const a=new THREE.InstancedBufferAttribute(new Float32Array(count*size),size);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(key,a);}g.instanceCount=0;g.boundingSphere=new THREE.Sphere();const m=new THREE.Mesh(g,material);m.name=name;m.visible=false;m.castShadow=m.receiveShadow=false;this.root.add(m);return m;};
    // `at`: foot and size; `how`: own number, heat, kind (0 flame, 1 ember), height of the fire.
    this.flames=make(WILDFIRE.FIRES*(FLAMES+EMBERS),new THREE.ShaderMaterial({name:'wildfire flames',transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{time:this.time,wind:this.wind},
      vertexShader:`attribute vec4 at,how;uniform float time,wind;varying vec2 q;varying vec3 k;varying float life;
void main(){q=position.xy+.5;k=how.xyz;vec3 p=at.xyz;vec3 side=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 along=vec3(${WIND_ALONG.x},0.,${WIND_ALONG.z});
if(how.z<.5){float s=at.w*(.35+.65*how.y)*(.9+.12*sin(time*7.+how.x*40.));life=1.;p+=side*position.x*s*1.05;p.y+=(q.y-.10)*s*1.3;p+=along*q.y*q.y*s*(.12+wind*.55);}
else{float t=fract(time*(.16+how.x*.12)+how.x*7.);life=(1.-t)*smoothstep(0.,.08,t)*how.y;p+=along*t*t*(3.+wind*16.);p.x+=sin(time*1.7+how.x*60.)*.8*t;p.z+=cos(time*1.3+how.x*37.)*.8*t;p.y+=t*(how.w*.8+6.);vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);p+=(side*position.x+up*position.y)*max(.07,.0016*distance(p,cameraPosition));}
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:`uniform float time;varying vec2 q;varying vec3 k;varying float life;
${NOISE}
void main(){if(k.z>.5){float a=(1.-smoothstep(.15,.5,length(q-.5)))*life;gl_FragColor=vec4(vec3(1.,.42,.08)*a*1.6,0.);if(a<.01)discard;}
else{float y=q.y,t=time*1.15+k.x*31.,w=n2(vec2(q.x*4.+k.x*9.,y*3.2-t*1.7)),f=n2(vec2(q.x*11.-k.x*5.,y*8.-t*3.4)),bend=(n2(vec2(y*2.4,t*.8))-.5)*y*.5;float x=abs(q.x-.5+bend),plume=.36*pow(max(0.,1.-y),.7)*smoothstep(-.02,.16,y)-x+(w-.5)*(.10+y*.34)+(f-.5)*.12;
float a=smoothstep(0.,.10,plume)*(1.-smoothstep(.72,1.,y))*smoothstep(0.,.08,y),core=smoothstep(.06,.26,plume)*(1.-smoothstep(.2,.8,y));if(a<.01)discard;
vec3 c=mix(vec3(.75,.10,.012),vec3(1.,.40,.05),smoothstep(0.,.16,plume));c=mix(c,vec3(1.,.80,.36),core);gl_FragColor=vec4(c*a*(1.05+.35*core),a*.55);}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}),'Wildfire flames');
    // `at`: where the puff starts and its size; `how`: own number, strength, steam 0 to 1, height of the column.
    this.smoke=make(SMOKING*PUFFS,new THREE.ShaderMaterial({name:'wildfire smoke',transparent:true,depthWrite:false,uniforms:{time:this.time,wind:this.wind,day:this.day},
      vertexShader:`attribute vec4 at,how;uniform float time,wind;varying vec2 q;varying vec4 k;varying float t;varying float far;
void main(){q=position.xy*2.;k=how;t=fract(time*.052+how.x);vec3 p=at.xyz;p+=vec3(${WIND_ALONG.x},0.,${WIND_ALONG.z})*t*t*(5.+wind*46.);p.y+=how.w*t*(1.3-.3*t);p.x+=sin(how.x*91.)*(1.+t*3.);p.z+=cos(how.x*57.)*(1.+t*3.);
float s=at.w*(.8+t*3.4);far=1.-smoothstep(700.,1500.,distance(p,cameraPosition));vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*s;gl_Position=projectionMatrix*v;}`,
      fragmentShader:`uniform float day;varying vec2 q;varying vec4 k;varying float t;varying float far;
${NOISE}
void main(){float r=k.x*6.28+t*1.3;vec2 p=mat2(cos(r),-sin(r),sin(r),cos(r))*q*1.6+k.x*23.;float b=n2(p)*.6+n2(p*2.4+t*1.5)*.4,e=1.-smoothstep(.1,1.,length(q)+(b-.5)*.7);
float a=min(1.,e*(.55+b*.75))*smoothstep(0.,.05,t)*(1.-smoothstep(.45,1.,t))*k.y*far;if(a<.004)discard;
vec3 dark=mix(vec3(.055,.052,.05),vec3(.34,.335,.33),clamp(b*.5+q.y*.16+t*.55,0.,1.)),pale=mix(vec3(.50,.52,.54),vec3(.80,.82,.84),b),c=mix(dark,pale,k.z)*(.05+.95*day);c+=vec3(.75,.24,.05)*pow(1.-t,5.)*(1.-k.z)*k.y*(.22+.5*(1.-day));gl_FragColor=vec4(c,a*mix(.86,.6,k.z));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}),'Wildfire smoke');
    this.flames.renderOrder=3;this.smoke.renderOrder=2;scene.add(this.root);
  }
  /** Called when the fires took a step or the view moved far. */
  sync(m:WildfireMemory,now:number,rain:number,eye:THREE.Vector3):void{
    const fa=this.flames.geometry.getAttribute('at') as THREE.InstancedBufferAttribute,fh=this.flames.geometry.getAttribute('how') as THREE.InstancedBufferAttribute,sa=this.smoke.geometry.getAttribute('at') as THREE.InstancedBufferAttribute,sh=this.smoke.geometry.getAttribute('how') as THREE.InstancedBufferAttribute;let f=0,s=0;const box=new THREE.Box3(),steam=Math.min(1,rain*1.1);
    const column=(o:{x:number;y:number;z:number;top:number},strength:number,white:number,foot:number)=>{for(let i=0;i<PUFFS;i++){const own=(i+.5*((o.x*7.3%1+1)%1))/PUFFS;sa.setXYZW(s,o.x,o.y+foot,o.z,2.4+o.top*.20);sh.setXYZW(s++,own,strength,white,30+o.top*3);}box.expandByPoint(new THREE.Vector3(o.x-30,o.y-2,o.z-30)).expandByPoint(new THREE.Vector3(o.x+75,o.y+o.top*5+45,o.z+60));};
    const smoking=[...m.fires.map(o=>({o,strength:.25+.75*o.heat,white:Math.min(.92,steam*.8),foot:o.top*.45})),...m.scars.filter(c=>now-c.out<WILDFIRE.SMOULDER).map(o=>({o,strength:.5*(1-(now-o.out)/WILDFIRE.SMOULDER),white:.45+.5*steam,foot:.4}))].sort((a,b)=>Math.hypot(b.o.x-eye.x,b.o.z-eye.z)-Math.hypot(a.o.x-eye.x,a.o.z-eye.z)).slice(-SMOKING);
    for(const {o,strength,white,foot} of smoking)column(o,strength,white,foot);
    for(const o of m.fires){for(let i=0;i<FLAMES;i++){const up=i<3?0:(i-2)/(FLAMES-2),a=i*2.4+o.x,r=i<3?.45:i%3===0?.1:o.top*(.04+.12*up);fa.setXYZW(f,o.x+Math.cos(a)*r,o.y+up*o.top*.66*Math.min(1,o.heat*1.5),o.z+Math.sin(a)*r,i<3?2.6+o.top*.08:(1.9+o.top*.27)*(1-.2*up));fh.setXYZW(f++,(i*.137+o.z*.01)%1,o.heat,0,o.top);}for(let i=0;i<EMBERS;i++){fa.setXYZW(f,o.x,o.y+o.top*(i%3)*.25,o.z,1);fh.setXYZW(f++,(i*.223+o.x*.013+1e3)%1,o.heat*(1-Math.min(1,rain)),1,o.top);}}
    this.flames.geometry.instanceCount=f;this.smoke.geometry.instanceCount=s;this.flames.visible=f>0;this.smoke.visible=s>0;for(const a of [fa,fh,sa,sh])a.needsUpdate=true;if(!box.isEmpty()){box.getBoundingSphere(this.flames.geometry.boundingSphere!);this.smoke.geometry.boundingSphere!.copy(this.flames.geometry.boundingSphere!);}
    setScorch([...m.fires.map(o=>({x:o.x,y:o.y,z:o.z,size:Math.min(9,2.4+o.top*.22),burnt:Math.min(.98,(1-o.fuel)*1.6),fire:o.heat})),...m.scars.map(o=>({x:o.x,y:o.y,z:o.z,size:Math.min(9,2.4+o.top*.22),burnt:Math.min(.98,scarLeft(o,now)),fire:Math.max(0,.4*(1-(now-o.out)/WILDFIRE.SMOULDER))}))].filter(o=>Math.hypot(o.x-eye.x,o.z-eye.z)<260).sort((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)-Math.hypot(b.x-eye.x,b.z-eye.z)));
  }
  update(time:number,wind:number,daylight:number):void{this.time.value=time%3600;this.wind.value=wind;this.day.value=daylight;}
  get drawn():{flames:number;smoke:number}{return{flames:this.flames.visible?this.flames.geometry.instanceCount:0,smoke:this.smoke.visible?this.smoke.geometry.instanceCount:0};}
  dispose():void{setScorch([]);this.root.removeFromParent();for(const m of [this.flames,this.smoke]){m.geometry.index=null;m.geometry.dispose();m.material.dispose();}this.quad.dispose();}
}
