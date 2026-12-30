import * as THREE from 'three';
import {BALLOON,type StoredBalloon} from '../../world/balloon';
import {loadModelsV6} from '../envArt/modelsV6';
import {withoutSnow} from '../snowCover';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';

/** Height about which the envelope turns while it is filled (build_balloon_v22.py), and how far each model is drawn. */
const PIVOT=2.10,LOD=[26,110,1500] as const,FLAMES=[-.17,.17] as const;
interface View{root:THREE.Group;levels:{body:THREE.Group;env:THREE.Group}[];flames:THREE.Group;shown:number;sway:THREE.Vector2;fill:number}
const FLAME_VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const FLAME_FRAG='varying vec2 vUv;uniform float time,power;float h(float n){return fract(sin(n)*43758.5);}float n1(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}void main(){float y=vUv.y,x=(vUv.x-.5)*2.;x+=(n1(y*5.-time*14.)-.5)*.55*y;float w=mix(.34,.62,smoothstep(0.,.3,y))*(1.-pow(y,1.6))+.02;float a=smoothstep(w,w*.25,abs(x))*smoothstep(0.,.04,y)*(1.-smoothstep(.72,1.,y+(n1(time*19.)-.5)*.25));vec3 c=mix(vec3(.25,.55,1.6),vec3(2.6,1.15,.28),smoothstep(.02,.22,y));c=mix(c,vec3(2.2,.5,.08),smoothstep(.5,1.,y));gl_FragColor=vec4(c*a*power,a*power);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
/** Pictures of the balloons: basket, envelope that rises while it is filled, flames, and the cloth lit from within. */
export class BalloonView{
  readonly root=new THREE.Group();private readonly parts:{geometry:THREE.BufferGeometry;material:THREE.Material;env:boolean;slot:string}[][]=[[],[],[]];private readonly own:(THREE.Material|THREE.BufferGeometry)[]=[];private readonly views=new Map<string,View>();private ready=false;
  private readonly lit={value:0};private readonly flame=new THREE.ShaderMaterial({vertexShader:FLAME_VERT,fragmentShader:FLAME_FRAG,uniforms:{time:{value:0},power:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});private readonly card=new THREE.PlaneGeometry(.62,2.3).translate(0,1.15,0);
  private readonly e=new THREE.Euler(0,0,0,'YXZ');
  constructor(){this.root.name='Balloons';this.own.push(this.flame,this.card);}
  async load(surfaces:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{
    const scene=await loadModelsV6('balloon_v22'),made=await surfaces.apply([scene],'prop',wetness);for(const m of made.values()){withoutSnow(m);this.own.push(m);}const cloth=this.cloth(made.get('canvas')!);scene.updateMatrixWorld(true);
    scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const [,lod,slot,part='']=o.name.split('__') as [string,string,string,string?],geometry=o.geometry as THREE.BufferGeometry,env=part.startsWith('env');geometry.applyMatrix4(o.matrixWorld);if(env)geometry.translate(0,-PIVOT,0);geometry.computeBoundingSphere();this.own.push(geometry);this.parts[Number(lod.slice(3))]!.push({geometry,material:env&&slot==='canvas'?cloth:made.get(slot)!,env,slot});});this.ready=true;
    // One hidden piece of every material: its shaders are made with the loading, not when the first balloon is laid out.
    const sample=new THREE.Group(),seen=new Set<THREE.Material>();for(const p of this.parts[0]!)if(!seen.has(p.material)){seen.add(p.material);sample.add(new THREE.Mesh(p.geometry,p.material));}sample.add(new THREE.Mesh(this.card,this.flame));sample.visible=false;this.root.add(sample);
  }
  /** The cloth is seen from below as well, and day and flame shine through it. */
  private cloth(base:THREE.Material):THREE.Material{
    const m=base.clone(),before=base.onBeforeCompile,key=base.customProgramCacheKey,lit=this.lit;m.side=THREE.DoubleSide;m.onBeforeCompile=function(shader,renderer){Reflect.apply(before,base,[shader,renderer]);shader.uniforms.clothLit=lit;shader.vertexShader=shader.vertexShader.replace('void main() {','varying float vCloth;\nvoid main() {vCloth=position.y;');shader.fragmentShader=shader.fragmentShader.replace('void main() {','uniform float clothLit;varying float vCloth;\nvoid main() {').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float inside=gl_FrontFacing?.55:1.;totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.52,.20)*clothLit*exp(-max(0.,vCloth-1.)*.16)*inside*1.7);}');};
    m.customProgramCacheKey=function(){return `${key.call(base)}|balloon`;};this.own.push(m);return m;
  }
  sync(list:readonly StoredBalloon[]):void{if(!this.ready)return;const live=new Set(list.map(b=>b.id));for(const [id,v] of this.views)if(!live.has(id)){v.root.removeFromParent();this.views.delete(id);}for(const b of list)if(!this.views.has(b.id))this.views.set(b.id,this.make(b));}
  private make(b:StoredBalloon):View{
    const root=new THREE.Group(),flames=new THREE.Group();root.name='Balloon';const levels=this.parts.map((parts,lod)=>{const body=new THREE.Group(),env=new THREE.Group();env.position.y=PIVOT;for(const p of parts){const mesh=new THREE.Mesh(p.geometry,p.material);mesh.castShadow=lod<2||p.env;mesh.receiveShadow=true;(p.env?env:body).add(mesh);}body.add(env);body.visible=false;root.add(body);return{body,env};});
    for(const x of FLAMES)for(const turn of [0,Math.PI/2]){const card=new THREE.Mesh(this.card,this.flame);card.position.set(x,2.36,0);card.rotation.y=turn;card.renderOrder=6;flames.add(card);}flames.visible=false;root.add(flames);this.root.add(root);return{root,levels,flames,shown:-1,sway:new THREE.Vector2(),fill:b.heat>=BALLOON.FULL||!b.down?1:0};
  }
  /** How upright the envelope of one stands, 0 on the ground to 1. */
  fill(id:string):number{return this.views.get(id)?.fill??0;}
  place(b:StoredBalloon,at:THREE.Vector3,burn:number,eye:THREE.Vector3,time:number,dt:number,calm:boolean):void{
    const v=this.views.get(b.id);if(!v)return;v.root.position.copy(at);v.root.rotation.y=b.yaw;const d=v.root.position.distanceTo(eye),lod=d<LOD[0]?0:d<LOD[1]?1:d<LOD[2]?2:-1;if(lod!==v.shown){v.shown=lod;v.levels.forEach((l,i)=>{l.body.visible=i===lod;});v.root.visible=lod>=0;}
    const want=b.down?Math.min(1,b.heat/BALLOON.FULL):1;v.fill+=Math.max(-dt*.12,Math.min(dt*.22,want-v.fill));if(lod<0)return;const f=v.fill,rise=f*f*(3-2*f),k=1-Math.exp(-dt*.9);v.sway.x+=(b.vx-v.sway.x)*k;v.sway.y+=(b.vz-v.sway.y)*k;
    // Lying it is a flat heap of cloth behind the basket; warm air first makes it round, then lifts it.
    const env=v.levels[lod]!.env,c=Math.cos(b.yaw),s=Math.sin(b.yaw),lag=calm?0:.045,lx=(b.vx-v.sway.x)*lag*3,lz=(b.vz-v.sway.y)*lag*3,wave=calm||!b.down?0:Math.sin(time*.9)*.012*rise;env.rotation.copy(this.e.set(-(1-rise)*1.52-(lx*s+lz*c)+wave,0,lx*c-lz*s,'YXZ'));const round=Math.min(1,.10+f*1.35);env.scale.set(.55+.45*Math.min(1,f*1.6),1,f>=1?1:Math.max(.05,round));env.position.y=PIVOT-(1-rise)*1.75;env.position.z=-(1-rise)*.9;
    v.flames.visible=burn>.02;if(burn>.02)v.flames.scale.set(1,.7+burn*.45+Math.sin(time*31)*.05,1);
  }
  light(burn:number,time:number,daylight:number):void{this.flame.uniforms.time!.value=time;this.flame.uniforms.power!.value=burn;this.lit.value=.035+.05*daylight+burn*(1.1-.75*daylight)*(1+.10*Math.sin(time*23)+.06*Math.sin(time*37));}
  dispose():void{this.root.removeFromParent();for(const o of this.own)o.dispose();this.views.clear();}
}
