import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type {Vec3} from '../core/types';

export interface NearLamp{id:string;x:number;y:number;z:number;/** 0 to 1: how much stronger it is than the light around it. */strength:number}
export interface ShadowPose{feet:Vec3;yaw:number;speed:number;crouching:boolean;/** On his feet: not swimming, driving, flying or dead. */standing:boolean;sun:boolean;lamps:boolean}
export interface ShadowHost{renderer:THREE.WebGLRenderer;scene:THREE.Scene;/** Lamps that burn round a place. */lamps(at:Vec3):readonly NearLamp[];/** Height of what lies below a point, or null. */floor(at:Vec3,max:number):number|null}
/** Metres to which a lamp throws the shadow of the player, points along the shadow where the floor is measured, and the size of the picture. */
export const SHADOW_REACH=9;const STEPS=6,LONG=4.4,BEHIND=.55,SIZE=128;
const GAITS={idle:0,walk:.939,run:3.451,crouch:0,crouch_walk:.546} as const;type Gait=keyof typeof GAITS;
export const gaitOf=(speed:number,crouching:boolean):Gait=>speed<.25?crouching?'crouch':'idle':crouching?'crouch_walk':speed<2.2?'walk':'run';
/** The lamp that throws the shadow: strong and near ones win, and one that lies too low throws none. */
export function shadowLamp(feet:Vec3,lamps:readonly NearLamp[],held:string|null=null):NearLamp|null{
  let best:NearLamp|null=null,most=.012;for(const l of lamps){const dx=l.x-feet.x,dy=l.y-feet.y,dz=l.z-feet.z,d2=dx*dx+dy*dy+dz*dz;if(dy<.45||d2>SHADOW_REACH*SHADOW_REACH)continue;const score=l.strength/(1+d2)*(l.id===held?1.35:1);if(score>most){most=score;best=l;}}return best;
}
/** How dark the shadow of a lamp is, by its distance. */
export const shadowDepth=(distance:number,strength:number):number=>.72*Math.min(1,strength)*(1-THREE.MathUtils.smoothstep(distance,SHADOW_REACH*.45,SHADOW_REACH));

/**
 * The player's own shadow. The sun gets a body of 1,100 triangles that only the shadow map sees. Lamps have no shadow maps: a second one
 * would be paid by every surface of the world. Instead the outline of the body as the nearest lamp sees it goes into a picture of 128
 * points, and one soft patch on the floor behind the feet takes its darkness from there.
 */
export class PlayerShadow{
  private readonly body=new THREE.Group();private mixer:THREE.AnimationMixer|null=null;private readonly actions=new Map<Gait,THREE.AnimationAction>();private gait:Gait='idle';private caster:THREE.SkinnedMesh|null=null;private outline:THREE.SkinnedMesh|null=null;
  private readonly stage=new THREE.Scene();private readonly eye=new THREE.PerspectiveCamera(40,1,.1,20);private readonly target=new THREE.WebGLRenderTarget(SIZE,SIZE,{depthBuffer:false,generateMipmaps:false});
  readonly patch:THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;private lamp:NearLamp|null=null;private strength=0;private since=1;private readonly floors=new Float32Array(STEPS+1);private reach=LONG;private gone=false;private smoothYaw=0;
  constructor(private readonly host:ShadowHost){
    this.body.name='Player shadow body';this.body.visible=false;host.scene.add(this.body);
    this.patch=new THREE.Mesh(new THREE.PlaneGeometry(1,1,8,STEPS*2),new THREE.ShaderMaterial({name:'Player lamp shadow',transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,
      uniforms:{outline:{value:this.target.texture},view:{value:new THREE.Matrix4()},feet:{value:new THREE.Vector3()},dark:{value:0},reach:{value:LONG}},
      vertexShader:'uniform mat4 view;varying vec4 vShade;varying vec3 vAt;void main(){vec4 w=modelMatrix*vec4(position,1.);vAt=w.xyz;vShade=view*w;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`uniform sampler2D outline;uniform vec3 feet;uniform float dark,reach;varying vec4 vShade;varying vec3 vAt;
void main(){if(vShade.w<=0.)discard;vec2 u=vShade.xy/vShade.w*.5+.5;float d=distance(vAt.xz,feet.xz),r=(.35+d*1.05)/${SIZE}.,s=texture2D(outline,u).r*2.;
for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 o=vec2(cos(a),sin(a));s+=texture2D(outline,u+o*r).r+texture2D(outline,u+o.yx*r*1.9).r*.5;}
s=s/14.*step(0.,min(min(u.x,u.y),min(1.-u.x,1.-u.y)));float a=s*dark*(1.-smoothstep(reach*.35,reach,d));if(a<.004)discard;gl_FragColor=vec4(0.,0.,0.,a);}`}));
    this.patch.name='Player lamp shadow';this.patch.frustumCulled=false;this.patch.visible=false;this.patch.renderOrder=2;this.patch.raycast=()=>{};this.patch.matrixAutoUpdate=false;host.scene.add(this.patch);void this.load();
  }
  private async load():Promise<void>{
    try{
      const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const gltf=await loader.loadAsync(new URL('assets/world-art/models-v21/survivor_shadow.glb',document.baseURI).toString());if(this.gone)return;
      gltf.scene.traverse(o=>{if(o instanceof THREE.SkinnedMesh)this.caster??=o;});const mesh=this.caster as THREE.SkinnedMesh|null;if(!mesh)throw new Error('no body in the file');
      (mesh.material as THREE.Material).dispose();mesh.material=new THREE.MeshBasicMaterial({name:'Player shadow only',colorWrite:false,depthWrite:false});mesh.castShadow=true;mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.raycast=()=>{};
      /* the same bones move a white copy for the lamps; it lives in world space */const white=new THREE.SkinnedMesh(mesh.geometry,new THREE.MeshBasicMaterial({name:'Player outline',color:0xffffff,side:THREE.DoubleSide,fog:false,toneMapped:false}));white.bindMode=THREE.DetachedBindMode;white.bind(mesh.skeleton,mesh.bindMatrix);white.frustumCulled=false;this.stage.add(white);this.outline=white;
      this.mixer=new THREE.AnimationMixer(gltf.scene);for(const clip of gltf.animations)if(clip.name in GAITS){const action=this.mixer.clipAction(clip);action.play();action.setEffectiveWeight(clip.name==='idle'?1:0);this.actions.set(clip.name as Gait,action);}
      this.body.add(gltf.scene);
    }catch(error){console.warn('The shadow of the player is unavailable.',error);}
  }
  /** Tests compare the picture with and without the shadow. */hidden=false;
  /** What the tests see. */
  get state(){return{ready:!!this.caster,sun:this.body.visible&&!!this.caster?.castShadow,lamp:this.patch.visible?this.lamp?.id??null:null,dark:this.patch.material.uniforms.dark!.value as number,gait:this.gait,reach:this.reach,from:this.lamp?[this.lamp.x,this.lamp.y,this.lamp.z]:null};}
  update(seconds:number,pose:ShadowPose):void{
    const dt=Math.min(.1,seconds);if(!this.caster||!this.mixer||!pose.standing||this.hidden){this.body.visible=false;this.patch.visible=false;this.strength=0;return;}
    const f=pose.feet;this.body.position.set(f.x,f.y,f.z);this.smoothYaw+=Math.atan2(Math.sin(pose.yaw-this.smoothYaw),Math.cos(pose.yaw-this.smoothYaw))*Math.min(1,dt*18);this.body.rotation.y=this.smoothYaw;
    this.gait=gaitOf(pose.speed,pose.crouching);for(const [name,action] of this.actions){action.setEffectiveWeight(THREE.MathUtils.damp(action.getEffectiveWeight(),name===this.gait?1:0,10,dt));const own=GAITS[name];action.timeScale=own?Math.min(2.2,pose.speed/own):1;}
    if((this.since+=dt)>.15){this.since=0;this.look(f,pose.lamps);}
    const wanted=this.lamp&&pose.lamps?shadowDepth(Math.hypot(this.lamp.x-f.x,this.lamp.y-f.y,this.lamp.z-f.z),this.lamp.strength):0;this.strength=THREE.MathUtils.damp(this.strength,this.next?0:wanted,9,dt);if(this.next&&this.strength<.03){this.lamp=this.next==='none'?null:this.next;this.next=null;this.measure(f);}
    const lamps=!!this.lamp&&this.strength>.01;this.caster.castShadow=pose.sun;this.body.visible=pose.sun||lamps;this.patch.visible=lamps;if(!this.body.visible)return;
    this.mixer.update(dt);if(lamps)this.draw(f);
  }
  private next:NearLamp|'none'|null=null;
  private look(f:Vec3,on:boolean):void{
    const best=on?shadowLamp(f,this.host.lamps(f),this.lamp?.id??null):null;if(best?.id===this.lamp?.id){this.next=null;if(best)this.lamp=best;}else if(this.lamp&&this.strength>.03)this.next=best??'none';else this.lamp=best;if(this.lamp)this.measure(f);
  }
  /** The floor along the shadow. It ends where the floor ends or a wall begins. */
  private measure(f:Vec3):void{
    const l=this.lamp;if(!l)return;const dx=f.x-l.x,dz=f.z-l.z,flat=Math.hypot(dx,dz)||1,ux=dx/flat,uz=dz/flat;let y=f.y;this.reach=LONG;
    for(let i=0;i<=STEPS;i++){const s=-BEHIND+(LONG+BEHIND)*i/STEPS;if(s<=0){this.floors[i]=f.y;continue;}const h=this.host.floor({x:f.x+ux*s,y:y+.55,z:f.z+uz*s},1.4);if(h===null||Math.abs(h-y)>.42){this.reach=Math.min(this.reach,Math.max(.35,s-(LONG+BEHIND)/STEPS*.5));this.floors[i]=y;}else{this.floors[i]=h;y=h;}}
  }
  private draw(f:Vec3):void{
    const l=this.lamp!,{renderer}=this.host,dx=f.x-l.x,dz=f.z-l.z,flat=Math.hypot(dx,dz),ux=flat>.05?dx/flat:0,uz=flat>.05?dz/flat:1,position=this.patch.geometry.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<position.count;i++){const col=i%9/8-.5,row=Math.floor(i/9)/(STEPS*2),s=-BEHIND+(LONG+BEHIND)*row,w=(1.5+row*2.2)*col*(flat<.6?1.5:1),k=row*STEPS,a=Math.floor(k),y=THREE.MathUtils.lerp(this.floors[a]!,this.floors[Math.min(STEPS,a+1)]!,k-a);position.setXYZ(i,ux*s-uz*w,y-f.y+.018,uz*s+ux*w);}
    position.needsUpdate=true;this.patch.matrix.makeTranslation(f.x,f.y,f.z);this.patch.matrixWorldNeedsUpdate=true;
    const eye=this.eye,d=Math.hypot(dx,l.y-f.y-.9,dz);eye.position.set(l.x,l.y,l.z);eye.up.set(flat<.6?uz:0,flat<.6?0:1,flat<.6?ux:0);eye.lookAt(f.x,f.y+.85,f.z);eye.fov=Math.min(120,THREE.MathUtils.radToDeg(Math.atan(1.12/Math.max(.5,d)))*2);eye.updateProjectionMatrix();eye.updateMatrixWorld();
    const u=this.patch.material.uniforms;(u.view!.value as THREE.Matrix4).multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);(u.feet!.value as THREE.Vector3).set(f.x,f.y,f.z);u.dark!.value=this.strength;u.reach!.value=this.reach;
    this.body.updateMatrixWorld(true);
    const before=renderer.getRenderTarget(),clear=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha(),shadows=renderer.shadowMap.autoUpdate,auto=renderer.autoClear;renderer.shadowMap.autoUpdate=false;renderer.autoClear=true;renderer.setClearColor(0,1);renderer.setRenderTarget(this.target);
    try{renderer.render(this.stage,eye);}finally{renderer.setRenderTarget(before);renderer.setClearColor(clear,alpha);renderer.shadowMap.autoUpdate=shadows;renderer.autoClear=auto;}
  }
  dispose():void{this.gone=true;this.mixer?.stopAllAction();this.body.removeFromParent();this.patch.removeFromParent();this.patch.geometry.dispose();this.patch.material.dispose();this.target.dispose();this.caster?.geometry.dispose();(this.caster?.material as THREE.Material|undefined)?.dispose();(this.outline?.material as THREE.Material|undefined)?.dispose();this.caster?.skeleton.dispose();}
}
