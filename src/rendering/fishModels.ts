import * as THREE from 'three';
import {CATCH,type FishName} from '../survival/fishing';

/** Shape and colours of one kind. Height and width are shares of the length; `peak` is where the body is highest, 0 at the nose. */
interface Look{high:number;wide:number;peak:number;nose:number;stalk:number;back:string;side:string;belly:string;fin:string;mark:'none'|'bars'|'waves'|'spots'|'pale'|'net';dorsal:readonly (readonly [number,number,number])[];anal:readonly (readonly [number,number,number])[];tail:number;fork:number;barbel?:number;flat?:boolean;ribbon?:boolean}
const LOOKS:Readonly<Record<FishName,Look>>={
  perch:{high:.29,wide:.15,peak:.34,nose:.30,stalk:.075,back:'#3f4a26',side:'#8f9250',belly:'#e2dcb8',fin:'#b2492a',mark:'bars',dorsal:[[.28,.56,.12],[.58,.76,.08]],anal:[[.62,.76,.08]],tail:.19,fork:.35},
  roach:{high:.29,wide:.13,peak:.40,nose:.20,stalk:.08,back:'#43525a',side:'#b9c3c2',belly:'#eef0ea',fin:'#b0482f',mark:'net',dorsal:[[.44,.60,.13]],anal:[[.66,.78,.08]],tail:.22,fork:.6},
  trout:{high:.23,wide:.14,peak:.38,nose:.26,stalk:.085,back:'#4c4f2c',side:'#b59d5e',belly:'#ead9a8',fin:'#8c7a45',mark:'spots',dorsal:[[.42,.56,.10],[.78,.82,.04]],anal:[[.68,.77,.08]],tail:.18,fork:.2},
  char:{high:.22,wide:.14,peak:.38,nose:.25,stalk:.08,back:'#2f4a48',side:'#6f8276',belly:'#c9562c',fin:'#b4502f',mark:'pale',dorsal:[[.42,.56,.10],[.78,.82,.04]],anal:[[.68,.77,.08]],tail:.19,fork:.35},
  eel:{high:.075,wide:.07,peak:.25,nose:.30,stalk:.03,back:'#2c2f1f',side:'#5a5a34',belly:'#c9bf86',fin:'#3c3b24',mark:'none',dorsal:[[.34,1,.035]],anal:[[.45,1,.03]],tail:.04,fork:0,ribbon:true},
  pike:{high:.15,wide:.105,peak:.50,nose:.36,stalk:.06,back:'#3b4524',side:'#7c8648',belly:'#ddd8b0',fin:'#8d5a34',mark:'pale',dorsal:[[.76,.88,.10]],anal:[[.78,.88,.09]],tail:.17,fork:.45},
  zander:{high:.19,wide:.12,peak:.38,nose:.26,stalk:.07,back:'#4a4f38',side:'#97987a',belly:'#e4e2d2',fin:'#7f7c5a',mark:'bars',dorsal:[[.30,.54,.11],[.57,.78,.09]],anal:[[.64,.74,.08]],tail:.18,fork:.4},
  flounder:{high:.52,wide:.055,peak:.48,nose:.34,stalk:.09,back:'#574a31',side:'#6b5b3c',belly:'#6b5b3c',fin:'#5f5138',mark:'spots',dorsal:[[.12,.90,.11]],anal:[[.26,.90,.11]],tail:.16,fork:-.2,flat:true},
  mackerel:{high:.19,wide:.135,peak:.38,nose:.16,stalk:.03,back:'#17555c',side:'#a9c2c0',belly:'#f0f1ea',fin:'#5d6f70',mark:'waves',dorsal:[[.32,.46,.09],[.62,.70,.05],[.75,.77,.02],[.80,.82,.02],[.85,.87,.02]],anal:[[.64,.71,.05],[.76,.78,.02],[.82,.84,.02]],tail:.20,fork:.85},
  herring:{high:.21,wide:.10,peak:.42,nose:.17,stalk:.06,back:'#2f5a78',side:'#c2ced2',belly:'#f4f5f0',fin:'#8c9aa0',mark:'net',dorsal:[[.46,.58,.09]],anal:[[.72,.84,.04]],tail:.20,fork:.75},
  bass:{high:.24,wide:.14,peak:.36,nose:.24,stalk:.09,back:'#4a565a',side:'#a9b2b0',belly:'#eeeeea',fin:'#6e7678',mark:'none',dorsal:[[.30,.50,.12],[.54,.72,.09]],anal:[[.62,.74,.08]],tail:.20,fork:.45},
  cod:{high:.23,wide:.17,peak:.30,nose:.34,stalk:.05,back:'#5d5a3c',side:'#8d8660',belly:'#dcd6bd',fin:'#6f6a48',mark:'spots',dorsal:[[.26,.40,.10],[.43,.62,.09],[.66,.80,.06]],anal:[[.46,.62,.08],[.66,.79,.06]],tail:.15,fork:.05,barbel:.05},
  redfish:{high:.33,wide:.17,peak:.34,nose:.32,stalk:.08,back:'#a5321f',side:'#cf5a38',belly:'#eab7a0',fin:'#b5402a',mark:'bars',dorsal:[[.26,.58,.12],[.60,.76,.10]],anal:[[.62,.74,.10]],tail:.18,fork:.15},
};
const rand=(a:number,b:number)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
/** A fish of its real length with the nose towards +z. Colours lie in the points, so all kinds share one material. `sway` is 0 at the head and 1 at the end of the tail. */
export function fishFigure(name:FishName):THREE.BufferGeometry{
  const L=LOOKS[name],size=CATCH[name].size,RINGS=52,SIDES=28,pos:number[]=[],col:number[]=[],sway:number[]=[],index:number[]=[],back=new THREE.Color(L.back),side=new THREE.Color(L.side),belly=new THREE.Color(L.belly),fin=new THREE.Color(L.fin),c=new THREE.Color();
  const body=(t:number)=>{const front=Math.pow(Math.sin(Math.min(1,(t+.004)/L.peak)*Math.PI/2),.55+L.nose),u=Math.max(0,(t-L.peak)/(1-L.peak)),rear=L.stalk/L.high+(1-L.stalk/L.high)*Math.pow(Math.cos(u*Math.PI/2),L.ribbon?.6:1.15);return t<L.peak?front:rear;};
  const put=(x:number,y:number,z:number,t:number)=>{pos.push(x*size,y*size,z*size);col.push(c.r,c.g,c.b);sway.push(t);return pos.length/3-1;},at=(t:number)=>.5-t;
  for(let i=0;i<=RINGS;i++){const t=i/RINGS,k=body(t),h=L.high/2*k,w=L.wide/2*Math.pow(k,.85)*(1-.35*t*t);
    for(let j=0;j<=SIDES;j++){const a=j/SIDES*Math.PI*2,s=Math.sin(a),up=Math.cos(a);let y=up*h,x=s*w;y-=Math.max(0,.16-t)*h*.5;
      const v=.5+.5*up;c.copy(belly).lerp(side,THREE.MathUtils.smoothstep(v,.10,.42)).lerp(back,THREE.MathUtils.smoothstep(v,.58,.86));
      const dim=(k:number)=>c.multiplyScalar(k);
      if(L.mark==='bars'&&v>.22)dim(1-.52*THREE.MathUtils.smoothstep(Math.sin(t*46+.6*up),.25,.75)*(t>.22?1:.3));
      if(L.mark==='waves'&&v>.60)dim(1-.72*THREE.MathUtils.smoothstep(Math.sin(t*88+Math.sin(v*22)*1.6),.1,.6));
      if(L.mark==='spots'&&(L.flat||v>.34)&&rand(Math.floor(t*30),Math.floor(a*5.5))>.74)dim(.42);
      if(L.mark==='pale'&&v>.26&&rand(Math.floor(t*34),Math.floor(a*5))>.70)c.lerp(belly,.62);
      if(L.mark==='net')dim(.90+.16*((i+j)%2));
      // The line along the side, the edge of the gill, the mouth and the dark ring of the eye.
      if(Math.abs(v-.56)<.03&&t>.22)dim(.78);const gill=Math.abs(t-.215-.03*(1-Math.abs(up)));if(gill<.012&&v>.12&&v<.88){dim(.5);x*=1.04;}if(t<.075&&Math.abs(up+.28)<.13)dim(.35);
      put(x,y,at(t),L.ribbon?.3+.7*t:Math.max(0,(t-.3)/.95));
      if(i<RINGS&&j<SIDES){const n=SIDES+1,p=i*n+j;index.push(p,p+n,p+1,p+1,p+n,p+n+1);}}}
  const fan=(points:readonly (readonly [number,number,number,number])[],rows:number)=>{/* pairs root, edge */const from=pos.length/3;points.forEach(([x,y,z,t],i)=>{const edge=i%2;c.copy(fin).multiplyScalar((edge?1.12:.72)*(i%4<2?1:.80));put(x,y,z,t);});for(let i=0;i<rows-1;i++){const p=from+i*2;index.push(p,p+1,p+2,p+2,p+1,p+3,p,p+2,p+1,p+2,p+3,p+1);}};
  const crest=(from:number,to:number,high:number,sign:1|-1)=>{const n=Math.max(4,Math.round((to-from)*44)),out:[number,number,number,number][]=[];for(let i=0;i<n;i++){const u=i/(n-1),t=from+(to-from)*u,k=body(Math.min(1,t))*L.high/2,tall=high*Math.pow(Math.sin(Math.min(1,u*2.2+.25)*Math.PI/2),.8)*(1-.62*u)*(i%2?1:.9),s=L.ribbon?.3+.7*t:Math.max(0,(t-.3)/.95);out.push([0,sign*k*.94,at(t),s],[0,sign*(k*.94+tall),at(t+.035+.02*u),s]);}fan(out,n);};
  for(const d of L.dorsal)crest(...d,1);for(const d of L.anal)crest(...d,-1);
  {const n=11,out:[number,number,number,number][]=[];for(let i=0;i<n;i++){const u=i/(n-1)*2-1,reach=L.tail*(1-Math.max(-.2,L.fork)*.62*(1-Math.abs(u)));out.push([0,u*L.stalk*.46,at(.985),.72],[0,u*(L.stalk*.5+L.tail*.62),at(1)-reach,1]);}fan(out,n);}
  if(!L.flat)for(const s of [1,-1]){const w=L.wide/2,out:[number,number,number,number][]=[],low:[number,number,number,number][]=[];for(let i=0;i<5;i++){const u=i/4;out.push([s*w*.86,-.015-.035*u,at(.25+.01*u),0],[s*(w+.055-.02*u),-.03-.075*u,at(.36-.03*u),0]);low.push([s*w*.35,-L.high*.42,at(.40+.02*u),.1],[s*(w*.35+.03),-L.high*.42-.05*(1-.4*u),at(.47-.02*u),.1]);}fan(out,5);if(!L.ribbon)fan(low,5);}
  if(L.barbel){c.copy(belly);const p=[put(.004,-L.high*.20,at(.06),0),put(-.004,-L.high*.20,at(.06),0),put(0,-L.high*.20-L.barbel,at(.075),0)];index.push(p[0]!,p[1]!,p[2]!,p[2]!,p[1]!,p[0]!);}
  const eye=(s:number,y:number)=>{const r=Math.min(.021,L.high*.10),t=.105,k=body(t),x=s*L.wide/2*Math.pow(k,.85)*Math.sqrt(Math.max(.1,1-Math.pow(y/(L.high/2*k),2))),N=14,from=pos.length/3;c.set('#050505');put(x+s*r*.55,y,at(t),0);for(const [q,out,tone] of [[.55,.45,'#050505'],[.60,.42,'#b89a45'],[1,.02,'#6e5a2c']] as const){c.set(tone);for(let i=0;i<N;i++){const a=i/N*Math.PI*2;put(x+s*r*out,y+Math.cos(a)*r*q,at(t)+Math.sin(a)*r*q,0);}}
    for(let i=0;i<N;i++){const j=(i+1)%N,tri=(a:number,b:number,d:number)=>s>0?index.push(a,b,d):index.push(a,d,b);tri(from,from+1+i,from+1+j);for(let q=0;q<2;q++){const a=from+1+q*N+i,b=from+1+q*N+j;tri(a,a+N,b);tri(b,a+N,b+N);}}};
  if(L.flat){eye(1,L.high*.10);eye(1,-L.high*.02);}else{eye(1,L.high*.10);eye(-1,L.high*.10);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('sway',new THREE.Float32BufferAttribute(sway,1));g.setIndex(index);g.computeVertexNormals();
  // The seam of the body shares its light.
  const n=g.getAttribute('normal');for(let i=0;i<=RINGS;i++){const a=i*(SIDES+1),b=a+SIDES,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l);}
  g.computeBoundingSphere();return g;
}
/** One fish on the line: it leaps during the fight and hangs from the rod when it is caught. */
export class HookedFish{
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;private readonly bend={value:new THREE.Vector2()};private readonly ready=new Map<FishName,THREE.BufferGeometry>();name:FishName|null=null;
  constructor(scene:THREE.Scene){
    const m=new THREE.MeshStandardMaterial({name:'Hooked fish',vertexColors:true,roughness:.30,metalness:.08});
    m.onBeforeCompile=s=>{s.uniforms.fishBend=this.bend;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float sway;uniform vec2 fishBend;').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=sin(fishBend.x-sway*3.2)*fishBend.y*sway*sway;');};/* The side turned from the sun is still a wet, bright fish. */const own=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{own.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.10;');};m.customProgramCacheKey=()=>'tideland-hooked-fish';
    this.mesh=new THREE.Mesh(new THREE.BufferGeometry(),m);this.mesh.name='Fish on the line';this.mesh.visible=false;this.mesh.castShadow=true;this.mesh.raycast=()=>{};scene.add(this.mesh);
  }
  show(name:FishName,time:number,force:number):void{
    if(name!==this.name){this.name=name;let g=this.ready.get(name);if(!g)this.ready.set(name,g=fishFigure(name));this.mesh.geometry=g;}
    this.bend.value.set(time*(9+force*9),CATCH[name].size*(.10+.16*force));this.mesh.visible=true;
  }
  hide():void{this.mesh.visible=false;}
  dispose():void{this.mesh.removeFromParent();for(const g of this.ready.values())g.dispose();this.mesh.material.dispose();}
}
