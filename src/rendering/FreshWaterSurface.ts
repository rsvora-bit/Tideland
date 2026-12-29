import * as THREE from 'three';
import {freshCells,freshLevelAt,freshSheetAt,mouthLevel,tideAt,type FreshWaterPlan} from '../world/freshWater';
import {reflectSky} from './skyReflection';
import {DRAWN_SEA,SEA_WAVES} from '../world/atmosphere';
import {styleUniforms} from './shaderStyle';
import {ICE_GLSL,iceUniforms,SNOW_LYING_GLSL,withoutSnow} from './snowCover';
import {icing} from '../world/ice';

/** Water drawn as one piece reaches this far, so a river behind the player costs nothing. */
const TILE=128;
/** Sheets over all lakes and streams: a fine grid that keeps only the squares with water in them. Depth, flow and fall are stored per corner. */
export function freshWaterGeometries(plan:FreshWaterPlan,heightAt:(x:number,z:number)=>number,step=.8):THREE.BufferGeometry[]{
  const tiles=new Map<string,{x:number;z:number;side:number}[]>();for(const cell of freshCells(plan)){const key=`${Math.floor(cell.x/TILE)}:${Math.floor(cell.z/TILE)}`,list=tiles.get(key);if(list)list.push(cell);else tiles.set(key,[cell]);}
  return [...tiles.values()].map(cells=>sheet(plan,heightAt,step,cells)).filter((g):g is THREE.BufferGeometry=>g!==null);
}
function sheet(plan:FreshWaterPlan,heightAt:(x:number,z:number)=>number,step:number,cells:readonly {x:number;z:number;side:number}[]):THREE.BufferGeometry|null{
  const position:number[]=[],water:number[]=[],flow:number[]=[],tide:number[]=[],ice:number[]=[],index:number[]=[],seen=new Map<number,number>();
  const corner=(i:number,k:number):number=>{
    const key=(i+8192)*16384+k+8192,old=seen.get(key);if(old!==undefined)return old;const x=i*step,z=k*step,at=freshSheetAt(plan,x,z);
    if(!at){seen.set(key,-1);return -1;}
    const id=position.length/3;position.push(x,at.level,z);water.push(at.level-heightAt(x,z),at.fall);flow.push(at.fx,at.fz);tide.push(tideAt(plan,x,z));ice.push(icing(plan,x,z));seen.set(key,id);return id;
  };
  for(const cell of cells){const count=Math.round(cell.side/step),i0=Math.round(cell.x/step),k0=Math.round(cell.z/step);
    for(let i=i0;i<i0+count;i++)for(let k=k0;k<k0+count;k++){
      const a=corner(i,k),b=corner(i+1,k),c=corner(i,k+1),d=corner(i+1,k+1);if(a<0||b<0||c<0||d<0)continue;
      // A square that lies under the ground with all corners is never seen.
      // The sea can rise to about 1.5 m at a mouth; beyond the mouth it is alone.
      if([a,b,c,d].every(v=>tide[v]!>=1||(tide[v]!>0?Math.max(position[v*3+1]!,1.5)-position[v*3+1]!:0)+water[v*2]!<-.12))continue;index.push(a,c,b,b,c,d);
    }}
  if(!index.length)return null;
  // Where the bank is lower than the water, the edge of the sheet dips into the ground: nothing hangs in the air. Seams of two tiles stay.
  const open=new Map<number,[number,number]>();for(let i=0;i<index.length;i+=3)for(let k=0;k<3;k++){const a=index[i+k]!,b=index[i+(k+1)%3]!,key=Math.min(a,b)*1e6+Math.max(a,b);if(!open.delete(key))open.set(key,[a,b]);}
  const seam=(v:number)=>{const m=Math.abs(v)%TILE;return m<.01||m>TILE-.01;};
  for(const v of new Set([...open.values()].flat())){const depth=water[v*2]!;if(depth<=-.12||tide[v]!>0||seam(position[v*3]!)||seam(position[v*3+2]!))continue;position[v*3+1]!-=depth+.12;water[v*2]=-.12;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(position.map((_,i)=>i%3===1?1:0),3));g.setAttribute('freshWater',new THREE.Float32BufferAttribute(water,2));g.setAttribute('freshFlow',new THREE.Float32BufferAttribute(flow,2));g.setAttribute('freshTide',new THREE.Float32BufferAttribute(tide,1));g.setAttribute('freshIce',new THREE.Float32BufferAttribute(ice,1));g.setIndex(index);g.computeBoundingSphere();return g;
}
/** Clear water over a dark bed: the bed shows at the edge and fades with depth; ripples run with the stream and break into foam where it falls. */
export type SeaUniforms=Record<'clock'|'weather'|'storm'|'revision6'|'oceanSize',{value:number}>;
function freshWaterMaterial(time:{value:number},sea:SeaUniforms,hole:{value:THREE.Vector4}):THREE.MeshStandardMaterial{
  const m=new THREE.MeshStandardMaterial({name:'Fresh water',color:0xffffff,roughness:.08,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  withoutSnow(m);m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,sea,iceUniforms);s.uniforms.fwHole=hole;s.uniforms.fwTime=time;s.uniforms.fwStyle=styleUniforms.shaderStyle;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 freshWater,freshFlow;attribute float freshTide,freshIce;varying float vIce,vLevel;varying vec2 vWater,vFlow,vAt;varying float vOwn,vTide;uniform float clock,weather,storm,revision6,oceanSize;'+SEA_WAVES+DRAWN_SEA).replace('#include <begin_vertex>','#include <begin_vertex>\nvWater=freshWater;vIce=freshIce;vLevel=position.y;vFlow=freshFlow;vAt=position.xz;vOwn=1.;vTide=1.-smoothstep(-.2,3.,position.y);\nif(freshTide>0.){float sea=drawnSea(position.xz),held=max(position.y,sea),y=mix(held,sea,smoothstep(.8,1.,freshTide));vOwn=mix(1.-smoothstep(.34,.95,freshTide),1.-smoothstep(.8,1.,freshTide),smoothstep(0.,.25,position.y-sea));vWater.x+=y-position.y;transformed.y=y+.012;}');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float fwTime,fwStyle,storm;varying vec2 vWater,vFlow,vAt;varying float vOwn,vTide,vIce,vLevel;uniform vec4 fwHole;
${SNOW_LYING_GLSL}
${ICE_GLSL}
float fwH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fwN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fwH(i),fwH(i+vec2(1.,0.)),f.x),mix(fwH(i+vec2(0.,1.)),fwH(i+1.),f.x),f.y);}
// Two copies of the pattern slide with the stream and take turns, so it never stretches.
float fwWave(vec2 p,float scale){float t=fwTime*.55,a=fract(t),b=fract(t+.5);vec2 f=vFlow*(1.4+vWater.y*9.);vec2 drift=vec2(fwTime*.07,-fwTime*.05);float wa=fwN((p-f*a*1.8)*scale+drift+floor(t)*3.7),wb=fwN((p-f*b*1.8)*scale+drift+floor(t+.5)*3.7+9.1);return mix(wa,wb,abs(a*2.-1.));}
float fwFoam=0.,fwIce=0.,fwThick=0.,fwSnow=0.;
// Distance to the nearest crack: straight pieces that meet, wandering a little.
float fwCrack(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=g+vec2(fwH(i+g),fwH(i+g+17.3))-f;float d=dot(o,o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}`).replace('#include <color_fragment>',`if(vWater.x<=0.)discard;
{float d=vWater.x,run=length(vFlow),rough=run*smoothstep(.035,.13,vWater.y)*(fwStyle>2.5?1.35:1.);float web=fwWave(vAt,3.1)*.6+fwWave(vAt+4.3,7.3)*.4;
float streak=fwWave(vAt+17.,1.3);fwFoam=max(rough*(1.-.45*vTide)*smoothstep(.44,.80,web*.45+streak*.55)*.8*smoothstep(0.,.10,d),smoothstep(.10,.035,d)*smoothstep(.0,.03,d)*smoothstep(.50,.66,web)*(.10+.45*run));
vec3 deep=fwStyle>2.5?vec3(.008,.038,.036):vec3(.010,.034,.030),shallow=fwStyle>2.5?vec3(.052,.092,.072):vec3(.045,.075,.052);/* Towards the mouth the water takes the colour of the sea. */shallow=mix(shallow,vec3(.040,.105,.100),vTide);deep=mix(deep,vec3(.012,.060,.066),vTide);float churned=storm*vTide*vTide;shallow=mix(shallow,vec3(.20,.27,.26),churned);deep=mix(deep,vec3(.13,.18,.18),churned);diffuseColor.rgb=mix(shallow,deep,1.-exp(-d*1.5));diffuseColor.rgb=mix(diffuseColor.rgb,fwStyle>2.5?vec3(.74,.79,.77):vec3(.72,.77,.75),fwFoam);
/* The sea ends under this sheet with a hard line: at the mouth the sheet hides it. */float body=mix(mix(.16,.93,1.-exp(-d*mix(1.25,2.1,vTide))),.98,smoothstep(.70,.84,vTide)*smoothstep(.02,.24,d));
diffuseColor.a=max(smoothstep(.0,.05,d)*body,fwFoam*.85)*vOwn;
float frost=vIce>.001?tideIced(vec3(vAt.x,vLevel,vAt.y))*vIce:0.;if(frost>.01){
/* it grows from the bank and in tongues; the middle closes last */float n=fwN(vAt*.42)*.6+fwN(vAt*1.9)*.3+fwN(vAt*7.)*.1,shore=1.-exp(-d*1.4),front=frost*1.95-shore*.72-n*.30;fwIce=smoothstep(.0,.05,front);fwThick=clamp((frost-.35)*1.5,0.,1.);
if(fwHole.w>0.){float r=length(vAt-fwHole.xz)+(fwN(vAt*3.1)-.5)*.7;fwIce*=smoothstep(fwHole.w-.05,fwHole.w+.05,r);}
if(fwIce>.002){float seen=1.-smoothstep(18.,60.,length(vViewPosition)),c1=fwCrack(vAt*.33+(fwN(vAt*1.3)-.5)*.5),c2=fwCrack(vAt*1.25+5.),crack=max((1.-smoothstep(.004,.022,c1)),(1.-smoothstep(.006,.03,c2))*.55*smoothstep(.45,.7,n))*(.35+.65*seen),milk=smoothstep(.30,.78,fwN(vAt*.9+3.)*.6+fwN(vAt*3.7)*.4),air=smoothstep(.80,.90,fwN(vAt*11.))*(1.-milk)*seen;
vec3 clear_=mix(diffuseColor.rgb*.8,vec3(.055,.105,.115),.5),white=vec3(.36,.45,.49);vec3 ice=mix(clear_,white,fwThick*(.30+.55*milk));ice=mix(ice,vec3(.50,.59,.62),crack*(.35+.45*fwThick));ice+=air*vec3(.07,.09,.09);ice=mix(ice,vec3(.42,.50,.53),(1.-smoothstep(.0,.16,front))*.55);
float lies=tideLying(vec3(vAt.x,vLevel,vAt.y))*smoothstep(.35,.75,frost);fwSnow=smoothstep(.62,.36,fwN(vAt*.23+11.)*.62+fwN(vAt*1.1)*.28+fwN(vAt*5.3)*.10+(1.-lies)*.55)*step(.01,lies);ice=mix(ice,vec3(.66,.705,.755),fwSnow*.95);
diffuseColor.rgb=mix(diffuseColor.rgb,ice,fwIce);fwFoam*=1.-fwIce;diffuseColor.a=mix(diffuseColor.a,mix(.80,.985,max(fwThick,fwSnow))*vOwn*smoothstep(0.,.02,d),fwIce);}}}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float e=.09,run=length(vFlow),amp=(.045+.16*run*(.4+vWater.y*6.))*(fwStyle>2.5?1.45:1.);vec2 slope=vec2(fwWave(vAt+vec2(e,0.),2.4)-fwWave(vAt-vec2(e,0.),2.4),fwWave(vAt+vec2(0.,e),2.4)-fwWave(vAt-vec2(0.,e),2.4))/(2.*e)*amp;slope+=vec2(fwWave(vAt+vec2(e,7.),6.1)-fwWave(vAt+vec2(-e,7.),6.1),fwWave(vAt+vec2(7.,e),6.1)-fwWave(vAt+vec2(7.,-e),6.1))/(2.*e)*amp*.22;if(fwStyle>2.5&&skRain>.02)slope+=rainRings(vAt)*(1.-fwFoam)*.42;
if(fwIce>.002){vec2 rough=(vec2(fwN(vAt*2.1+.2),fwN(vAt*2.1+8.2))-.5)*.05+(vec2(fwN(vAt*17.),fwN(vAt*17.+5.))-.5)*mix(.03,.16,fwSnow);slope=mix(slope,rough,fwIce);}
vec3 up=normalize(vec3(-slope.x,1.,-slope.y));normal=normalize((viewMatrix*vec4(up,0.)).xyz)*(gl_FrontFacing?1.:-1.);}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(fwStyle>2.5?.06:.08,.75,fwFoam);roughnessFactor=mix(roughnessFactor,mix(mix(.12,.28,fwThick),.85,fwSnow),fwIce);');
  };
  m.customProgramCacheKey=()=>'tideland-fresh-water-v4';reflectSky(m,'fresh','(1.-fwFoam)*(1.-fwIce*mix(.25,.96,fwSnow))');return m;
}
export class FreshWaterSurface {
  readonly root=new THREE.Group();private readonly time={value:0};private readonly hole={value:new THREE.Vector4(0,0,0,0)};private readonly material:THREE.MeshStandardMaterial;
  constructor(scene:THREE.Object3D,readonly plan:FreshWaterPlan,heightAt:(x:number,z:number)=>number,sea:SeaUniforms,step=.8){
    this.material=freshWaterMaterial(this.time,sea,this.hole);
    this.root.name='Fresh water';for(const geometry of freshWaterGeometries(plan,heightAt,step)){const mesh=new THREE.Mesh(geometry,this.material);mesh.name='Fresh water';mesh.receiveShadow=true;mesh.renderOrder=3;this.root.add(mesh);}scene.add(this.root);
  }
  get triangles():number{return this.root.children.reduce((sum,mesh)=>sum+((mesh as THREE.Mesh).geometry.index?.count??0)/3,0);}
  levelAt(x:number,z:number):number|null{return freshLevelAt(this.plan,x,z);}
  /** Level of the water at a place where the sea stands at `sea`: rivers rise with it at their mouth. */
  surfaceAt(x:number,z:number,sea:number):number{const level=this.levelAt(x,z);return level===null?sea:mouthLevel(level,sea,tideAt(this.plan,x,z));}
  /** Open water in the ice round somebody who broke in. */
  open(at:{x:number;y:number;z:number}|null):void{if(at)this.hole.value.set(at.x,at.y,at.z,1.25);else this.hole.value.w=0;}
  update(dt:number):void{this.time.value+=dt;}
  /** Where the water is heard: the nearest point of each stream, louder where it falls. */
  voices(x:number,z:number):{x:number;y:number;z:number;loud:number}[]{
    return this.plan.streams.map(s=>{let best=Infinity,at={x:0,y:0,z:0,loud:0};for(let i=0;i+1<s.length;i++){const a=s[i]!,b=s[i+1]!,dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz))),px=a.x+dx*t,pz=a.z+dz*t,d=Math.hypot(px-x,pz-z);if(d<best){best=d;at={x:px,y:a.level+(b.level-a.level)*t,z:pz,loud:Math.min(1,.45+(a.level-b.level)/Math.hypot(dx,dz)*4)};}}return at;});
  }
  dispose():void{this.root.removeFromParent();for(const mesh of this.root.children)(mesh as THREE.Mesh).geometry.dispose();this.material.dispose();}
}
