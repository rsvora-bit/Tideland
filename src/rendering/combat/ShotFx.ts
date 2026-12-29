import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Vec3} from '../../core/types';
import {flashes} from './muzzleFlash';

/** Places in each pool; the oldest is used again. Seconds that things last, and metres a second of what is seen of a bullet. */
export const SHOTS={STREAKS:40,HOLES:64,CASINGS:24,ARROWS:8,HOLE_LIFE:45,CASING_LIFE:4.5,FLASH_LIFE:.075,TRAIL:.34,BULLET:240,ARROW:62,ARROW_STAYS:7} as const;
export type HoleKind='stone'|'metal'|'wood';
const KIND:Readonly<Record<HoleKind,number>>={stone:0,metal:1,wood:2};
const four=(n:number)=>new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),NONE=new THREE.Matrix4().makeScale(0,0,0);
interface Casing{born:number;p:THREE.Vector3;v:THREE.Vector3;q:THREE.Quaternion;axis:THREE.Vector3;spin:number;floor:number;rang:boolean;size:number}
interface Arrow{born:number;from:THREE.Vector3;way:THREE.Vector3;length:number;stuck:boolean}

/**
 * What is seen of a shot: streaks and flashes in one additive draw, holes in another, cases and arrows in one each.
 * Fixed pools, no light, nothing saved; a pool without anything in it is not drawn.
 */
export class ShotFx{
  readonly streaks:THREE.InstancedMesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;readonly holes:THREE.InstancedMesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;
  readonly casings:THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;readonly arrows:THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  private readonly a=four(SHOTS.STREAKS);private readonly b=four(SHOTS.STREAKS);private readonly c=four(SHOTS.STREAKS);
  private readonly at=four(SHOTS.HOLES);private readonly face=four(SHOTS.HOLES);private readonly look=four(SHOTS.HOLES);private readonly keys:(string|undefined)[]=[];
  private readonly cases:(Casing|null)[]=Array.from({length:SHOTS.CASINGS},()=>null);private readonly flights:(Arrow|null)[]=Array.from({length:SHOTS.ARROWS},()=>null);
  private time=1;private streak=0;private hole=0;private casing=0;private arrow=0;private streakQuiet=0;private holeQuiet=0;private seed=7;
  private readonly m=new THREE.Matrix4();private readonly q=new THREE.Quaternion();private readonly s=new THREE.Vector3();private readonly v=new THREE.Vector3();
  constructor(scene:THREE.Scene,/** A case touched the floor for the first time. */private readonly rang:(at:Vec3)=>void=()=>{}){
    const g=new THREE.PlaneGeometry(2,2);g.setAttribute('shotA',this.a);g.setAttribute('shotB',this.b);g.setAttribute('shotC',this.c);
    /* A: start and birth; B: end and kind (0 streak, 1 flash); C: size, turn, pace, strength */
    this.streaks=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({name:'Shot streaks',transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{time:{value:0}},
      vertexShader:`attribute vec4 shotA,shotB,shotC;uniform float time;varying vec2 vUv2;varying vec4 vWay;varying vec2 vLook;
void main(){float age=time-shotA.w;vUv2=position.xy;vLook=vec2(shotB.w,shotC.w);float L=distance(shotA.xyz,shotB.xyz),life=shotB.w>.5?${SHOTS.FLASH_LIFE}:L/max(1.,shotC.z)+${SHOTS.TRAIL};
if(shotA.w<=0.||age<0.||age>=life){gl_Position=vec4(2.,2.,2.,1.);vWay=vec4(0.);return;}
if(shotB.w>.5){float t=age/life,c=cos(shotC.y),s=sin(shotC.y);vec4 v=viewMatrix*vec4(shotA.xyz,1.);v.xy+=mat2(c,s,-s,c)*position.xy*shotC.x*(.75+.5*t);v.z+=.12;vWay=vec4(t,0.,0.,0.);gl_Position=projectionMatrix*v;return;}
float head=min(L,age*shotC.z+2.),along=head*(position.y*.5+.5);vec3 dir=(shotB.xyz-shotA.xyz)/max(L,1e-3);vec4 v=viewMatrix*vec4(shotA.xyz+dir*along,1.);vec3 d=(viewMatrix*vec4(dir,0.)).xyz,side=cross(d,v.xyz);side/=max(length(side),1e-4);
v.xyz+=side*position.x*(shotC.x+.0016*length(v.xyz));vWay=vec4(along,head,L,age);gl_Position=projectionMatrix*v;}`,
      fragmentShader:`varying vec2 vUv2;varying vec4 vWay;varying vec2 vLook;
void main(){vec3 c;
if(vLook.x>.5){float r=length(vUv2),t=atan(vUv2.y,vUv2.x),e=max(0.,1.-r),ray=pow(abs(cos(t*2.5)),6.)*(.6+.4*sin(t*3.));float a=(exp(-r*r*13.)*1.5+ray*e*e)*(1.-vWay.x);c=mix(vec3(1.,.42,.10),vec3(1.,.86,.58),clamp(a,0.,1.))*a*4.*vLook.y;}
else{float across=exp(-vUv2.x*vUv2.x*5.)*(1.-abs(vUv2.x)),behind=vWay.y-vWay.x,past=max(0.,vWay.w-vWay.z/240.),glow=exp(-behind*.42)*exp(-past*22.),trail=.085*pow(max(0.,1.-vWay.w/(vWay.z/240.+${SHOTS.TRAIL})),1.6);c=(vec3(1.,.70,.34)*glow*5.+vec3(1.,.80,.60)*trail)*across*vLook.y;}
if(max(c.r,max(c.g,c.b))<.002)discard;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}),SHOTS.STREAKS);
    const h=new THREE.PlaneGeometry(2,2);h.setAttribute('holeAt',this.at);h.setAttribute('holeFace',this.face);h.setAttribute('holeLook',this.look);
    /* at: place and birth; face: the way the surface looks and a turn; look: kind and size */
    this.holes=new THREE.InstancedMesh(h,new THREE.ShaderMaterial({name:'Bullet holes',transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,uniforms:{time:{value:0},day:{value:1}},
      vertexShader:`attribute vec4 holeAt,holeFace,holeLook;uniform float time;varying vec2 vUv2;varying vec3 vLook;varying float vFar;
void main(){float age=(time-holeAt.w)/${SHOTS.HOLE_LIFE.toFixed(1)};vUv2=position.xy;vLook=vec3(holeLook.x,holeFace.w,age);if(holeAt.w<=0.||age<0.||age>=1.){vFar=99.;gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 n=normalize(holeFace.xyz),t=normalize(cross(n,abs(n.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),b=cross(n,t);float c=cos(holeFace.w),s=sin(holeFace.w);vec2 p=mat2(c,s,-s,c)*position.xy*holeLook.y;
vec4 v=viewMatrix*vec4(holeAt.xyz+n*.006+t*p.x+b*p.y,1.);v.xyz*=1.-min(.03,.0025*length(v.xyz))/max(length(v.xyz),1e-3);vFar=-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader:`uniform float day;varying vec2 vUv2;varying vec3 vLook;varying float vFar;
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float hn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}
void main(){float r=length(vUv2),t=atan(vUv2.y,vUv2.x),rough=hn(vec2(cos(t),sin(t))*2.6+vLook.y*9.),fade=(1.-smoothstep(.75,1.,vLook.z))*(1.-smoothstep(26.,40.,vFar)),light=mix(.07,1.,day);vec3 c;float a;
if(vLook.x<.5){float core=1.-smoothstep(.10,.20,r),chip=1.-smoothstep(.36+.40*rough,.50+.44*rough,r);a=max(core*.97,chip*.62);c=mix(vec3(.235,.225,.205)*light*(.7+.6*hn(vUv2*7.)),vec3(.012),core);}
else if(vLook.x<1.5){float core=1.-smoothstep(.17,.23,r),lip=smoothstep(.17,.24,r)*(1.-smoothstep(.32,.44,r)),soot=(1.-smoothstep(.22,.9,r+rough*.2))*.5;a=max(max(core*.98,lip*.9),soot);c=mix(vec3(.03,.028,.026)*light,vec3(.42,.41,.39)*light*(.7+.6*step(0.,vUv2.y+vUv2.x*.4)),lip);c=mix(c,vec3(.006),core);}
else{vec2 g=vUv2*vec2(1.,.45);float q=length(g),core=1.-smoothstep(.10,.17,r),split=1.-smoothstep(.16+.26*hn(vec2(vUv2.x*13.,vLook.y*5.)),.26+.28*hn(vec2(vUv2.x*13.,vLook.y*5.)),q);a=max(core*.97,split*.82);c=mix(vec3(.36,.25,.14)*light*(.7+.5*hn(vec2(vUv2.x*18.,vUv2.y*3.))),vec3(.014,.009,.005),core);}
a*=fade;if(a<.01)discard;gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}),SHOTS.HOLES);
    this.casings=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0052,.0056,.026,8),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.36,metalness:.75}),SHOTS.CASINGS);this.casings.setColorAt(0,new THREE.Color(1,1,1));
    const paint=(shape:THREE.BufferGeometry,hex:number,x:number)=>{const bare=shape.index?shape.toNonIndexed():shape;if(bare!==shape)shape.dispose();bare.translate(x,0,0);const color=new THREE.Color(hex),n=bare.getAttribute('position').count;bare.setAttribute('color',new THREE.Float32BufferAttribute(Float32Array.from({length:n*3},(_,i)=>[color.r,color.g,color.b][i%3]!),3));return bare;};
    const parts=[paint(new THREE.CylinderGeometry(.007,.007,.72,6).rotateZ(Math.PI/2),0x8e7957,-.36),paint(new THREE.ConeGeometry(.018,.07,6).rotateZ(-Math.PI/2),0x74796f,.02),paint(new THREE.BoxGeometry(.12,.05,.003),0xb9b09a,-.64),paint(new THREE.BoxGeometry(.12,.003,.05),0x7c3b2c,-.64)],shaft=mergeGeometries(parts,false)!;for(const p of parts)p.dispose();
    this.arrows=new THREE.InstancedMesh(shaft,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),SHOTS.ARROWS);
    for(const [mesh,name,order] of [[this.streaks,'Shot streaks',6],[this.holes,'Bullet holes',3],[this.casings,'Shot cases',0],[this.arrows,'Flying arrows',0]] as const){mesh.name=name;mesh.renderOrder=order;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.visible=false;scene.add(mesh);}
    for(let i=0;i<SHOTS.CASINGS;i++)this.casings.setMatrixAt(i,NONE);for(let i=0;i<SHOTS.ARROWS;i++)this.arrows.setMatrixAt(i,NONE);
  }
  private random():number{this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
  private put(from:Vec3,to:Vec3,kind:0|1,size:number,pace:number,strength:number,life:number):void{
    const i=this.streak;this.streak=(i+1)%SHOTS.STREAKS;this.a.setXYZW(i,from.x,from.y,from.z,this.time);this.b.setXYZW(i,to.x,to.y,to.z,kind);this.c.setXYZW(i,size,this.random()*6.283,pace,strength);for(const x of [this.a,this.b,this.c])x.needsUpdate=true;this.streakQuiet=Math.max(this.streakQuiet,this.time+life);this.streaks.visible=true;
  }
  /** The way of a bullet from the muzzle to where it ended. */
  tracer(from:Vec3,to:Vec3,strength=1,width=.006):void{const l=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);if(l>.6)this.put(from,to,0,width,SHOTS.BULLET,strength,l/SHOTS.BULLET+SHOTS.TRAIL);}
  /** The flash of somebody else's weapon; the player's own is on the weapon in the hand. */
  flash(at:Vec3,size=.34):void{this.put(at,at,1,size*(.55+.45*flashes.gain),0,flashes.gain,SHOTS.FLASH_LIFE);}
  /** `key` names what was hit: the hole goes away with it. */
  mark(at:Vec3,normal:Vec3,kind:HoleKind,size=.04,key?:string):void{
    const i=this.hole;this.hole=(i+1)%SHOTS.HOLES;this.at.setXYZW(i,at.x,at.y,at.z,this.time);this.face.setXYZW(i,normal.x,normal.y,normal.z,kind==='wood'?0:this.random()*6.283);this.look.setXYZW(i,KIND[kind],size*(.85+.3*this.random()),0,0);this.keys[i]=key;for(const x of [this.at,this.face,this.look])x.needsUpdate=true;this.holeQuiet=this.time+SHOTS.HOLE_LIFE;this.holes.visible=true;
  }
  /** What was hit is gone or has moved. */
  forget(key:string):void{let any=false;for(let i=0;i<SHOTS.HOLES;i++)if(this.keys[i]===key){this.at.setW(i,0);this.keys[i]=undefined;any=true;}if(any)this.at.needsUpdate=true;}
  /** An empty case jumps out to the right of the weapon. */
  eject(at:Vec3,right:Vec3,walk:Vec3,kind:'pistol'|'rifle'|'shell',floor:number):void{
    const i=this.casing,r=()=>this.random()-.5;this.casing=(i+1)%SHOTS.CASINGS;this.cases[i]={born:this.time,p:new THREE.Vector3(at.x,at.y,at.z),v:new THREE.Vector3(right.x*1.9+walk.x+r()*.5,1.7+r()*.6,right.z*1.9+walk.z+r()*.5),q:new THREE.Quaternion().setFromAxisAngle(X,this.random()*6),axis:new THREE.Vector3(r(),r(),r()).normalize(),spin:14+this.random()*16,floor,rang:false,size:kind==='shell'?1.9:kind==='rifle'?1.35:1};
    this.casings.setColorAt(i,this.shade.setHex(kind==='shell'?0x8e2f22:0xd6a94e));this.casings.instanceColor!.needsUpdate=true;this.casings.visible=true;
  }
  private readonly shade=new THREE.Color();
  /** An arrow of somebody else; one that struck something solid stays in it for a while. Gives the seconds of its flight. */
  shoot(from:Vec3,to:Vec3,stuck:boolean):number{const way=new THREE.Vector3(to.x-from.x,to.y-from.y,to.z-from.z),length=Math.max(.01,way.length());this.flights[this.arrow]={born:this.time,from:new THREE.Vector3(from.x,from.y,from.z),way:way.divideScalar(length),length,stuck};this.arrow=(this.arrow+1)%SHOTS.ARROWS;this.arrows.visible=true;return length/SHOTS.ARROW;}
  update(dt:number,day:number):void{
    this.time+=dt;this.streaks.material.uniforms.time!.value=this.holes.material.uniforms.time!.value=this.time;this.holes.material.uniforms.day!.value=day;
    if(this.streaks.visible&&this.time>this.streakQuiet)this.streaks.visible=false;if(this.holes.visible&&this.time>this.holeQuiet)this.holes.visible=false;
    if(this.casings.visible){let live=0;for(let i=0;i<SHOTS.CASINGS;i++){const c=this.cases[i];if(!c)continue;const age=this.time-c.born;if(age>SHOTS.CASING_LIFE){this.cases[i]=null;this.casings.setMatrixAt(i,NONE);continue;}live++;
        if(c.spin>0){c.v.y-=9.8*dt;c.p.addScaledVector(c.v,dt);c.q.premultiply(this.q.setFromAxisAngle(c.axis,c.spin*dt));if(c.p.y<c.floor+.007&&c.v.y<0){c.p.y=c.floor+.007;if(!c.rang){c.rang=true;this.rang(c.p);}if(c.v.y>-.7){c.spin=0;c.v.set(0,0,0);/* it comes to rest on its side */c.q.setFromUnitVectors(Y,this.v.set(Math.cos(i*2.4),0,Math.sin(i*2.4)));}else{c.v.multiplyScalar(.42);c.v.y*=-.85;c.spin*=.5;}}}
        this.casings.setMatrixAt(i,this.m.compose(c.p,c.q,this.s.setScalar(c.size*Math.min(1,(SHOTS.CASING_LIFE-age)/.4))));}
      this.casings.instanceMatrix.needsUpdate=true;if(!live)this.casings.visible=false;}
    if(this.arrows.visible){let live=0;for(let i=0;i<SHOTS.ARROWS;i++){const f=this.flights[i];if(!f)continue;const gone=(this.time-f.born)*SHOTS.ARROW,ends=f.length/SHOTS.ARROW+(f.stuck?SHOTS.ARROW_STAYS:0);if(this.time-f.born>ends){this.flights[i]=null;this.arrows.setMatrixAt(i,NONE);continue;}live++;
        const d=Math.min(f.length,gone),left=1-d/f.length;/* a slight arch that ends where the shot does */this.v.copy(f.from).addScaledVector(f.way,d);this.v.y+=f.length*.02*4*left*(1-left);this.arrows.setMatrixAt(i,this.m.compose(this.v,this.q.setFromUnitVectors(X,f.way),this.s.setScalar(1)));}
      this.arrows.instanceMatrix.needsUpdate=true;if(!live)this.arrows.visible=false;}
  }
  /** For the loading screen: every shader is made before the first shot. */
  warm():void{for(const m of [this.streaks,this.holes,this.casings,this.arrows])m.visible=true;}
  reset():void{
    this.time=1;this.streakQuiet=this.holeQuiet=0;for(const x of [this.a,this.at]){x.array.fill(0);x.needsUpdate=true;}this.keys.length=0;this.cases.fill(null);this.flights.fill(null);
    for(let i=0;i<SHOTS.CASINGS;i++)this.casings.setMatrixAt(i,NONE);for(let i=0;i<SHOTS.ARROWS;i++)this.arrows.setMatrixAt(i,NONE);this.casings.instanceMatrix.needsUpdate=this.arrows.instanceMatrix.needsUpdate=true;for(const m of [this.streaks,this.holes,this.casings,this.arrows])m.visible=false;
  }
  private born(list:THREE.InstancedBufferAttribute,life:(i:number)=>number):number{let n=0;for(let i=0;i<list.count;i++){const t=list.getW(i);if(t>0&&this.time-t<life(i))n++;}return n;}
  get stats(){
    const holes=[];for(let i=0;i<SHOTS.HOLES;i++)if(this.at.getW(i)>0&&this.time-this.at.getW(i)<SHOTS.HOLE_LIFE)holes.push({x:this.at.getX(i),y:this.at.getY(i),z:this.at.getZ(i),n:[this.face.getX(i),this.face.getY(i),this.face.getZ(i)],kind:this.look.getX(i),key:this.keys[i]});
    return{streaks:this.born(this.a,i=>this.b.getW(i)>.5?SHOTS.FLASH_LIFE:SHOTS.TRAIL),holes,casings:this.cases.filter(Boolean).length,arrows:this.flights.filter(Boolean).length,draws:[this.streaks,this.holes,this.casings,this.arrows].filter(m=>m.visible).length};
  }
  dispose():void{for(const m of [this.streaks,this.holes,this.casings,this.arrows]){m.removeFromParent();m.geometry.dispose();m.material.dispose();m.dispose();}}
}
