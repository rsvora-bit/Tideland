import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import type {ItemId} from '../../core/types';
import {disposeMaterialTextures,metalMaterial,woodMaterial} from '../materials';
import {flameMaterial} from '../Flame';
import {ViewmodelAnimator,type ViewmodelAnyClip,type ViewmodelClip,type ViewmodelClipDurations} from './ViewmodelAnimator';
import type {ViewmodelOverlay,ViewmodelProceduralPose,WeaponLook} from './types';
import type {HeldItemsV4} from '../envArt/heldItemsV4';
import manifest from './assets/viewmodel-proto-manifest.json';
import {faceOutwards} from './outwardFaces';
import {SwimArms} from './SwimArms';
import type {SwimStroke} from './swimStroke';

/**
 * CP03 prototype rig: original authored arms (GLB, skinned) + socket-space tools
 * (stone hatchet, stone pickaxe, held rock, hand torch, builder's hammer, hunting bow, field
 * spear, salvage revolver), each with its own authored clip set. The torch flame is the game's
 * procedural flame shader at the authored `fxFlame` socket point, kept upright in view space.
 * The bow sits in the left fist (GripL); its string is runtime geometry bent to the string hand
 * and its arrow is aimed from that nock to the authored rest. The revolver's cylinder node spins
 * on reload and advances one chamber per shot; its muzzle flash is an additive cone at fxMuzzle.
 *
 * Isolation: this module is only reached through a dynamic import from the
 * DEV/QA bridge, so ordinary production builds neither load nor bundle it.
 * Rendering: the root is added to the `HeldItem` scene, so it inherits the
 * isolated viewmodel camera/FOV, lights and the depth-cleared overlay pass.
 */
const CLIPS:ViewmodelClip[]=['equip','idle','swing','impact','recovery'];
const clipInfo=manifest.clips as Record<string,{duration:number;loop:boolean;contactTime:number|null}>;
export type ViewmodelTool='hatchet'|'pickaxe'|'rock'|'torch'|'hammer'|'bow'|'spear'|'salvageRevolver';
/** Clip name prefix per tool (`<prefix>_<clip>` in the arms GLB). */
export const CLIP_PREFIX:Record<ViewmodelTool,string>={hatchet:'hatchet',pickaxe:'pickaxe',rock:'rock',torch:'torch',hammer:'hammer',bow:'bow',spear:'spear',salvageRevolver:'revolver'};
/** Authored clip durations of one tool; `hold` only for tools with a scrubbed hold clip. */
export function toolDurations(tool:ViewmodelTool):ViewmodelClipDurations{
  const prefix=CLIP_PREFIX[tool];
  const duration=(clip:ViewmodelClip)=>{const info=clipInfo[`${prefix}_${clip}`];if(!info)throw new Error(`Viewmodel manifest is missing clip ${prefix}_${clip}`);return info.duration;};
  const hold=clipInfo[`${prefix}_hold`]?.duration;
  return {equip:duration('equip'),idle:duration('idle'),swing:duration('swing'),impact:duration('impact'),recovery:duration('recovery'),...(hold?{hold}:{})};
}
export const PROTOTYPE_DURATIONS:ViewmodelClipDurations=toolDurations('hatchet');
const TOOL_NAMES:Record<ViewmodelTool,string>={hatchet:'CP03 stone hatchet prototype',pickaxe:'CP03 stone pickaxe prototype',rock:'CP03 held rock prototype',torch:'CP03 hand torch prototype',hammer:"CP03 builder's hammer prototype",
  bow:'CP03 hunting bow prototype',spear:'CP03 field spear prototype',salvageRevolver:'CP03 salvage revolver prototype'};
const TOOL_SOCKET:Partial<Record<ViewmodelTool,'GripL'>>={bow:'GripL'};
const TORCH_FLAME=new THREE.Vector3(...(manifest.assets.handTorch.fxFlame as [number,number,number]));
const vec=(value:number[])=>new THREE.Vector3(value[0],value[1],value[2]);
const BOW=manifest.assets.huntingBow,REVOLVER=manifest.assets.salvageRevolver;
const BOW_TOP=vec(BOW.string.top),BOW_BOTTOM=vec(BOW.string.bottom),BOW_SIDE=vec(BOW.string.side).normalize(),BOW_REST=vec(BOW.arrow.rest);
/** Normal of the string plane (the plane of the limbs and the string). */
const BOW_NORMAL=new THREE.Vector3(0,1,0).cross(BOW_SIDE).normalize();
const MUZZLE=vec(REVOLVER.fxMuzzle),BORE=vec(REVOLVER.bore).normalize(),CYLINDER_AXIS=vec(REVOLVER.cylinder.axis).normalize();
const UP=new THREE.Vector3(0,1,0);
/** Muzzle flash on screen (seconds); one chamber step per shot (radians); reload spin (two turns). */
const FLASH_SECONDS=.07,CHAMBER_STEP=Math.PI/3,RELOAD_SPIN=Math.PI*4;
/** Metres from the eye to the rear sight of a raised weapon. */
const EYE=.30;
const smoothstep=(edge0:number,edge1:number,value:number)=>{const t=Math.min(1,Math.max(0,(value-edge0)/(edge1-edge0)));return t*t*(3-2*t);};

interface BowRig {node:THREE.Object3D;arrow:THREE.Object3D;strings:[THREE.Mesh,THREE.Mesh];geometry:THREE.BufferGeometry;nock:THREE.Vector3;pull:number;arrowVisible:boolean}
interface RevolverRig {cylinder:THREE.Object3D;base:THREE.Quaternion;flash:THREE.Mesh;angle:number;target:number;spin:number;flashTime:number}

/** Authored material slots -> runtime materials (shared Tideland surface families where they exist). */
function createMaterials():Map<string,THREE.MeshStandardMaterial>{
  // Knapped flint: plain flat-shaded facets toned per knapping scar (COLOR_0) with a lighter ground
  // edge. The shared boulder albedo/normal detail reads as woven fabric or noise at hand-tool scale.
  return new Map<string,THREE.MeshStandardMaterial>([
    ['TL_glove',new THREE.MeshStandardMaterial({color:'#4a3d2f',roughness:.92})],
    ['TL_glove_wear',new THREE.MeshStandardMaterial({color:'#77654d',roughness:.95})],
    ['TL_sleeve',new THREE.MeshStandardMaterial({color:'#4f5a45',roughness:1})],
    ['TL_wood',woodMaterial('#665238')], // same colour as the legacy hatchet: shares its grain/surface maps
    ['TL_stone',new THREE.MeshStandardMaterial({color:'#7d7a73',roughness:.6,vertexColors:true})],
    ['TL_lashing',new THREE.MeshStandardMaterial({color:'#6b5d47',roughness:1})],
    // Torch fibre bundle, charred towards the top through its per-face COLOR_0 tone.
    ['TL_fibre',new THREE.MeshStandardMaterial({color:'#6f5a3d',roughness:1,vertexColors:true})],
    // Builder's hammer head: the structures' forged-metal surface maps (seed 702), toned per face.
    ['TL_metal',(()=>{const metal=metalMaterial(0x7c817c,.62,.55,702);metal.vertexColors=true;return metal;})()],
  ]);
}

/** Every tool but the hatchet is optional so a rig can be validated with the hatchet alone. */
type ToolSource=Pick<GLTF,'scene'>;
export interface ViewmodelRigSources {arms:GLTF;hatchet:ToolSource;pickaxe?:ToolSource;rock?:ToolSource;torch?:ToolSource;hammer?:ToolSource;bow?:ToolSource;spear?:ToolSource;salvageRevolver?:ToolSource}

interface ToolSlot {object:THREE.Object3D;animator:ViewmodelAnimator;actions:Map<ViewmodelAnyClip,THREE.AnimationAction>;triangles:number}

export class ViewmodelRig implements ViewmodelOverlay {
  readonly root=new THREE.Group();
  private readonly mixer:THREE.AnimationMixer;
  private readonly tools=new Map<ItemId|'empty',ToolSlot>();
  private held:HeldItemsV4|null=null;
  private readonly materials=createMaterials();
  private readonly arms:THREE.Object3D;
  private item:ItemId|null=null;
  private frozen:{clip:ViewmodelAnyClip;time:number}|null=null;
  private disposed=false;
  private updateCount=0;
  private updateMs=0;
  private events={contact:0,impact:0,equipped:0};
  private readonly flame=new THREE.Group();
  private readonly flameMaterials:THREE.ShaderMaterial[]=[];
  private flameTime=0;
  private readonly scratch=new THREE.Quaternion();
  private gripR:THREE.Object3D|null=null;
  private bow:BowRig|null=null;
  private revolver:RevolverRig|null=null;
  private fired=0;
  private readonly v1=new THREE.Vector3();private readonly v2=new THREE.Vector3();private readonly v3=new THREE.Vector3();
  readonly triangles:{arms:number;tool:number;tools:Partial<Record<ViewmodelTool,number>>};

  static async load(loader=new GLTFLoader()):Promise<ViewmodelRig>{
    // Keep the historical opt-in used by the QA bridge.
    const v4=(globalThis as {__tidelandHands?:string}).__tidelandHands==='v4';
    return this.loadWithOptions(loader,v4,`${import.meta.env.BASE_URL}qa/env-art/`);
  }

  /** Production world-art route. Gameplay still falls back to HeldItem if any asset fails to load. */
  static async loadRuntimeV4(loader=new GLTFLoader()):Promise<ViewmodelRig>{
    return this.loadWithOptions(loader,true,`${import.meta.env.BASE_URL}assets/world-art/`);
  }

  private static async loadWithOptions(loader:GLTFLoader,v4:boolean,base:string):Promise<ViewmodelRig>{
    if(!v4)return this.loadPrototype(loader);
    loader.setMeshoptDecoder(MeshoptDecoder);
    const [m,o,{HeldItemsV4},{loadToolsV4}]=await Promise.all([import('../envArt/worldArtMaterials'),import('../envArt/environmentArtOverhaul'),import('../envArt/heldItemsV4'),import('../envArt/heldToolsV4')]);
    const cache=new o.TextureCache(8,base),art=`${import.meta.env.BASE_URL}assets/world-art/`;
    const [arms,hands,held,pack]=await Promise.all([loader.loadAsync(`${base}models-v4/fp_arms_v4.glb`),m.handMaterials(cache),HeldItemsV4.load(loader,cache,base),loadToolsV4(loader,base===art?cache:new o.TextureCache(8,art),art)]);
    const extra={held,materials:new Map([...hands,...pack.materials])},tool=(name:ViewmodelTool)=>({scene:pack.tools.get(name)!});
    try{return new ViewmodelRig({arms,hatchet:tool('hatchet'),pickaxe:tool('pickaxe'),rock:tool('rock'),torch:tool('torch'),hammer:tool('hammer'),bow:tool('bow'),spear:tool('spear'),salvageRevolver:tool('salvageRevolver')},extra.materials,held);}
    catch(error){held.dispose();for(const material of extra.materials.values())disposeMaterialTextures(material);throw error;}
  }

  private static async loadPrototype(loader:GLTFLoader):Promise<ViewmodelRig>{
    if(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1'){
      const {PROTOTYPE_URLS}=await import('./prototypeSources');
      const [arms,hatchet,pickaxe,rock,torch,hammer,bow,spear,salvageRevolver]=await Promise.all(PROTOTYPE_URLS.map(url=>loader.loadAsync(url)));
      return new ViewmodelRig({arms:arms!,hatchet:hatchet!,pickaxe,rock,torch,hammer,bow,spear,salvageRevolver});
    }
    throw new Error('The CP03 prototype models are not part of this build');
  }

  constructor(sources:ViewmodelRigSources,extraMaterials?:ReadonlyMap<string,THREE.MeshStandardMaterial>,held?:HeldItemsV4){
    for(const [name,material] of extraMaterials??[])this.materials.set(name,material);
    this.root.name='CP03 viewmodel prototype';
    this.arms=sources.arms.scene;
    const armsTriangles=this.prepare(this.arms);
    const grip=this.arms.getObjectByName('GripR');
    if(!grip)throw new Error('Viewmodel prototype arms are missing the GripR socket');
    this.gripR=grip;
    this.root.add(this.arms);this.root.visible=false;
    this.mixer=new THREE.AnimationMixer(this.arms);
    const tools:[ViewmodelTool,ToolSource|undefined][]=[['hatchet',sources.hatchet],['pickaxe',sources.pickaxe],['rock',sources.rock],['torch',sources.torch],['hammer',sources.hammer],
      ['bow',sources.bow],['spear',sources.spear],['salvageRevolver',sources.salvageRevolver]];
    for(const [tool,gltf] of tools){
      if(!gltf)continue;
      const object=gltf.scene;object.name=TOOL_NAMES[tool];object.visible=false;
      const triangles=this.prepare(object);
      // The rock was exported inside out; with single-sided stone its far inner wall and the fingers behind it showed.
      if(tool==='rock'&&!extraMaterials)object.traverse(part=>{if(part instanceof THREE.Mesh)faceOutwards(part.geometry);});
      // Tools are authored in socket space: identity transform under the socket node.
      const socketName=TOOL_SOCKET[tool]??'GripR',socket=socketName==='GripR'?grip:this.arms.getObjectByName(socketName);
      if(!socket)throw new Error(`Viewmodel prototype arms are missing the ${socketName} socket`);
      socket.add(object);
      const durations=toolDurations(tool),prefix=CLIP_PREFIX[tool];
      const actions=new Map<ViewmodelAnyClip,THREE.AnimationAction>();
      for(const clip of (durations.hold?[...CLIPS,'hold']:CLIPS) as ViewmodelAnyClip[]){
        const source=sources.arms.animations.find(animation=>animation.name===`${prefix}_${clip}`);
        if(!source)throw new Error(`Viewmodel prototype is missing clip ${prefix}_${clip}`);
        const action=this.mixer.clipAction(source);action.setLoop(clip==='idle'?THREE.LoopRepeat:THREE.LoopOnce,Infinity);action.clampWhenFinished=true;action.enabled=false;
        actions.set(clip,action);
      }
      this.tools.set(tool,{object,animator:new ViewmodelAnimator(durations),actions,triangles});
      if(tool==='torch')this.attachFlame(object);
      if(tool==='bow')this.attachBowString(object);
      if(tool==='salvageRevolver')this.attachRevolverParts(object);
    }
    // v4 QA package: bare gloves and every item CP03 had no clips for, on the same skeleton.
    if(held){
      this.held=held;
      for(const [item,entry] of held.entries()){
        grip.add(entry.object);entry.object.visible=false;
        const actions=new Map<ViewmodelAnyClip,THREE.AnimationAction>();
        const durations=entry.armSet?toolDurations(entry.armSet as ViewmodelTool):entry.durations,clips=entry.armSet?(durations.hold?[...CLIPS,'hold' as const]:CLIPS).map(clip=>{const source=sources.arms.animations.find(animation=>animation.name===`${CLIP_PREFIX[entry.armSet as ViewmodelTool]}_${clip}`);if(!source)throw new Error(`Viewmodel arms are missing clip ${entry.armSet}_${clip}`);return [clip,source] as const;}):entry.clips;
        for(const [clip,source] of clips){const action=this.mixer.clipAction(source);action.setLoop(clip==='idle'?THREE.LoopRepeat:THREE.LoopOnce,Infinity);action.clampWhenFinished=true;action.enabled=false;actions.set(clip,action);}
        this.tools.set(item,{object:entry.object,animator:new ViewmodelAnimator(durations),actions,triangles:entry.triangles});
      }
    }
    this.triangles={arms:armsTriangles,tool:0,tools:Object.fromEntries([...this.tools].map(([tool,slot])=>[tool,slot.triangles]))};
  }

  /** Animator of the active tool (QA/tests); null when the active item has no authored tool. */
  get animator():ViewmodelAnimator|null{return this.slot()?.animator??null;}

  supports(item:ItemId|null){return this.key(item)!==null;}

  /** Compile authored hand/item variants without changing the player's selected item. */
  warmup(renderer:THREE.WebGLRenderer,camera:THREE.Camera):void{
    if(this.disposed)return;const visible=new Map([...this.tools].map(([key,slot])=>[key,slot.object.visible] as const)),rootVisible=this.root.visible;
    try{this.held?.guns.prepare(true);this.root.visible=true;for(const slot of this.tools.values()){for(const other of this.tools.values())other.object.visible=false;slot.object.visible=true;renderer.compile(this.root,camera);}}
    finally{this.held?.guns.prepare(false);for(const [key,slot] of this.tools)slot.object.visible=visible.get(key)??false;this.root.visible=rootVisible;}
  }

  setModels(source:((item:ItemId)=>THREE.Object3D|null)|null){this.held?.setModels(source);this.waiting=true;}

  setItem(item:ItemId|null){
    this.item=item;this.waiting=true;const key=this.key(item);
    for(const [tool,slot] of this.tools){
      const active=tool===key;slot.object.visible=active&&!this.stroke;
      if(active)slot.animator.equip();else{slot.animator.hide();for(const action of slot.actions.values())action.enabled=false;}
    }
    this.triangles.tool=this.slot()?.triangles??0;
    this.root.visible=this.supports(item);
  }

  unequip(){this.slot()?.animator.unequip();}
  swing(){this.slot()?.animator.swing();}
  impact(){this.slot()?.animator.impact();}
  private look:WeaponLook={parts:[],loaded:0,aim:0};
  setWeapon(look:WeaponLook){this.look=look;this.held?.guns.set(look);}
  setHold(value:number){this.slot()?.animator.setHold(value);}
  fire(){
    this.held?.shot(this.item);
    if(this.item!=='salvageRevolver'||!this.revolver)return;
    this.fired++;this.revolver.flashTime=FLASH_SECONDS;this.revolver.target+=CHAMBER_STEP;
  }

  /** QA: hold a clip at a time (seconds) for deterministic screenshots; null resumes. */
  freeze(clip:ViewmodelAnyClip|null,time=0){this.frozen=clip?{clip,time}:null;}

  update(dt:number,pose:ViewmodelProceduralPose){
    if(this.disposed)return;
    const started=performance.now();
    if(this.waiting)this.waiting=this.held?!this.held.fill(this.item):false;
    const slot=this.slot();
    if(slot)for(const event of slot.animator.update(dt))if(event in this.events)this.events[event as keyof typeof this.events]++;
    const sample=!slot?null:this.frozen?{clip:this.frozen.clip,time:this.frozen.time,from:null,blend:1}:slot.animator.sample();
    this.root.visible=!!this.stroke||!!slot&&!!sample;
    this.root.position.set(pose.x,pose.y,pose.z);
    this.root.rotation.set(pose.pitch,pose.yaw,pose.roll);
    if(this.stroke){this.swimArms!.apply(this.stroke);this.updateMs+=performance.now()-started;this.updateCount++;return;}
    if(slot&&sample){
      for(const [clip,action] of slot.actions){
        const weight=clip===sample.clip?sample.blend:sample.from&&clip===sample.from.clip?1-sample.blend:0;
        if(weight<=0){action.enabled=false;continue;}
        action.enabled=true;action.paused=true;action.setEffectiveWeight(weight);
        action.time=clip===sample.clip?sample.time:sample.from!.time;
        if(!action.isRunning())action.play();
      }
      this.mixer.update(0);
    }
    if(slot&&sample&&this.item==='bow'&&this.bow)this.updateBow(dt,slot,sample);
    if(this.revolver&&this.item==='salvageRevolver')this.updateRevolver(dt,slot,sample);
    if(slot&&sample&&this.item==='fieldShotgun')this.held?.update(dt,sample.clip==='hold'?sample.time/Math.max(1e-6,slot.animator.durations.hold??1):0);
    if(slot&&sample&&this.held?.guns.has(this.item)){this.held.guns.update(dt,this.item!,sample.clip==='hold'?sample.time/Math.max(1e-6,slot.animator.durations.hold??1):0);this.raise(sample);}
    if(this.flameMaterials.length&&this.item==='torch'&&this.root.visible){
      // Flames rise in view space whatever the torch does: cancel the parent's world rotation.
      this.flameTime+=dt;
      this.flameMaterials[0]!.uniforms.time!.value=this.flameTime;this.flameMaterials[1]!.uniforms.time!.value=this.flameTime*1.23+19;
      this.flame.parent!.updateWorldMatrix(true,false);
      this.flame.parent!.getWorldQuaternion(this.scratch);this.flame.quaternion.copy(this.scratch.invert());
    }
    this.updateMs+=performance.now()-started;this.updateCount++;
  }

  private swimArms:SwimArms|null=null;private stroke:SwimStroke|null=null;
  setSwim(stroke:SwimStroke|null):boolean{
    if(this.disposed)return false;if(stroke===this.stroke)return true;
    if(stroke&&!this.swimArms){
      // Any calm clip will do as the pose the bones are measured in; bare gloves have the straightest fingers.
      const slot=this.tools.get('empty')??this.tools.get('hatchet')!,action=slot.actions.get('idle')!;this.mixer.stopAllAction();action.enabled=true;action.paused=false;action.setEffectiveWeight(1);action.time=0;action.play();this.mixer.update(0);
      try{this.swimArms=new SwimArms(this.arms,this.root);}catch(error){console.warn('These arms cannot swim.',error);return false;}finally{action.stop();}
    }
    if(this.stroke)this.swimArms!.release();this.stroke=stroke;this.mixer.stopAllAction();
    for(const [key,slot] of this.tools)slot.object.visible=!stroke&&key===this.key(this.item);if(!stroke)this.slot()?.animator.equip();return true;
  }
  private readonly rest=new Map<string,{q:THREE.Quaternion;p:THREE.Vector3}>();
  /** Turns the whole pair of arms so that the sight line of the weapon lies in the middle of the view. The calm pose is measured once, so recoil still shows. */
  private raise(sample:{clip:ViewmodelAnyClip;blend:number}){
    const aim=this.look.aim;if(aim<=.001||!this.gripR)return;const key=`${this.item}|${this.look.parts.includes('holosight')}`;let rest=this.rest.get(key);
    if(!rest){
      if(sample.clip!=='idle'||sample.blend<1)return;const line=this.held!.guns.sight(this.item,this.look.parts);if(!line)return;
      this.root.updateWorldMatrix(true,true);const grip=new THREE.Matrix4().copy(this.root.matrixWorld).invert().multiply(this.gripR.matrixWorld),point=line.point.clone().applyMatrix4(grip),bore=line.bore.clone().transformDirection(grip),up=line.up.clone().transformDirection(grip);
      const from=new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(bore,up).normalize(),up,bore.clone().negate()),q=new THREE.Quaternion().setFromRotationMatrix(from).invert();
      rest={q,p:new THREE.Vector3(0,0,-EYE).sub(point.applyQuaternion(q))};this.rest.set(key,rest);
    }
    const t=aim*aim*(3-2*aim);this.root.quaternion.slerp(rest.q,t);this.root.position.lerp(rest.p,t);
  }
  setFlame(level:number){this.flame.visible=level>.01;this.flame.scale.setScalar(Math.max(.01,level));}

  diagnostics(){
    const slot=this.slot();
    const sample=slot?this.frozen??slot.animator.sample():null;
    return {prototype:'cp03-arms-tools',tools:[...this.tools.keys()],item:this.item,visible:this.root.visible,swimming:!!this.stroke,frozen:!!this.frozen,
      animator:slot?.animator.snapshot()??null,clip:sample?.clip??null,time:sample?.time??null,events:{...this.events},
      triangles:{arms:this.triangles.arms,tool:this.triangles.tool,tools:{...this.triangles.tools},total:this.triangles.arms+this.triangles.tool},
      materials:this.materials.size,updateCount:this.updateCount,updateMsAverage:this.updateCount?this.updateMs/this.updateCount:0,
      weapon:this.item==='bow'&&this.bow?{hold:slot?.animator.hold??0,stringPull:this.bow.pull,arrowVisible:this.bow.arrowVisible,nock:this.bow.nock.toArray()}
        :this.item==='salvageRevolver'&&this.revolver?{hold:slot?.animator.hold??0,fired:this.fired,flashVisible:this.revolver.flash.visible,cylinderAngle:this.revolver.angle+this.revolver.spin}:null};
  }

  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.mixer.stopAllAction();this.mixer.uncacheRoot(this.arms);
    this.root.traverse(object=>{
      if(object instanceof THREE.SkinnedMesh)object.skeleton.dispose();
      if(object instanceof THREE.Mesh)object.geometry.dispose();
    });
    for(const material of this.materials.values())disposeMaterialTextures(material);
    this.materials.clear();this.held?.dispose();
    for(const material of this.flameMaterials)material.dispose();
    this.flameMaterials.length=0;
    if(this.revolver)(this.revolver.flash.material as THREE.Material).dispose();
    this.root.removeFromParent();this.root.clear();
  }

  /** The held item still waits for its ground model. */
  private waiting=false;
  private slot():ToolSlot|undefined{const key=this.key(this.item);return key===null?undefined:this.tools.get(key);}
  /** Items without a hand model of their own (raw materials, building kits, nothing) show the bare v4 gloves. */
  private key(item:ItemId|null):ItemId|'empty'|null{return item!==null&&this.tools.has(item)?item:this.tools.has('empty')?'empty':null;}

  /** Two billboards like the legacy torch (outer plume + hotter core); not counted as tool triangles. */
  private attachFlame(torch:THREE.Object3D){
    this.flame.name='CP03 torch flame';this.flame.position.copy(TORCH_FLAME);
    for(const [width,height,z,order] of [[.15,.25,0,102],[.085,.18,.006,103]] as const){
      const material=flameMaterial();this.flameMaterials.push(material);
      const geometry=new THREE.PlaneGeometry(width,height);geometry.translate(0,height*.42,z);
      const plane=new THREE.Mesh(geometry,material);plane.renderOrder=order;plane.frustumCulled=false;plane.castShadow=plane.receiveShadow=false;
      this.flame.add(plane);
    }
    torch.add(this.flame);
  }

  /**
   * Bow string: two thin segments from the limb tips to a nock point in the string plane.
   * At rest the nock sits on the braced string; while the hold (draw) clip plays it follows the
   * string hand (projected into the plane, never in front of the braced line) and snaps back on
   * release. Shares the lashing material; not counted as tool triangles.
   */
  private attachBowString(bow:THREE.Object3D){
    const node=bow.getObjectByName('HuntingBow'),arrow=bow.getObjectByName('BowArrow');
    if(!node||!arrow)throw new Error('Viewmodel bow is missing its HuntingBow / BowArrow nodes');
    const geometry=new THREE.CylinderGeometry(.0016,.0016,1,4,1,true);geometry.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count*3).fill(.62),3));
    const material=this.materials.get('V4_tool_canvas')??this.materials.get('TL_lashing')!;
    const segment=()=>{const mesh=new THREE.Mesh(geometry,material);mesh.name='CP03 bow string';mesh.renderOrder=100;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;node.add(mesh);return mesh;};
    arrow.visible=false;
    this.bow={node,arrow,strings:[segment(),segment()],geometry,nock:this.braced(BOW_REST.y,new THREE.Vector3()),pull:0,arrowVisible:false};
    this.placeString();
  }

  /** Point of the braced (straight) string at a height along the bow. */
  private braced(y:number,target:THREE.Vector3){
    const t=THREE.MathUtils.clamp((y-BOW_BOTTOM.y)/(BOW_TOP.y-BOW_BOTTOM.y),.2,.8);
    return target.lerpVectors(BOW_BOTTOM,BOW_TOP,t);
  }

  private updateBow(dt:number,slot:ToolSlot,sample:{clip:ViewmodelAnyClip;time:number}){
    const bow=this.bow!;
    const drawing=sample.clip==='hold';
    if(drawing&&this.gripR){
      // String hand (GripR fist centre) in bow space, projected into the string plane.
      this.root.updateWorldMatrix(true,true);
      const hand=this.gripR.getWorldPosition(this.v1);bow.node.worldToLocal(hand);
      hand.addScaledVector(BOW_NORMAL,-hand.dot(BOW_NORMAL));
      const brace=this.braced(hand.y,this.v2);
      bow.pull=Math.max(0,hand.clone().sub(brace).dot(BOW_SIDE));
      bow.nock.copy(brace).addScaledVector(BOW_SIDE,bow.pull);
    }else{
      // Release: the string snaps back to the braced line within a few frames.
      bow.pull*=Math.exp(-45*dt);
      this.braced(bow.nock.y,this.v2);bow.nock.copy(this.v2).addScaledVector(BOW_SIDE,bow.pull);
    }
    // An arrow is nocked only while drawing (scrubbed hold, or a QA freeze of the hold clip).
    const hold=this.frozen?sample.time/Math.max(1e-6,slot.animator.durations.hold??1):slot.animator.hold;
    bow.arrowVisible=drawing&&hold>.05;
    bow.arrow.visible=bow.arrowVisible;
    if(bow.arrowVisible){
      bow.arrow.position.copy(bow.nock);
      bow.arrow.quaternion.setFromUnitVectors(UP,this.v3.copy(BOW_REST).sub(bow.nock).normalize());
      bow.arrow.scale.setScalar(1);
    }
    this.placeString();
  }

  private placeString(){
    const bow=this.bow!;
    for(const [index,end] of [BOW_TOP,BOW_BOTTOM].entries()){
      const mesh=bow.strings[index as 0|1],direction=this.v3.copy(end).sub(bow.nock),length=direction.length();
      mesh.position.copy(bow.nock).addScaledVector(direction,.5);
      mesh.quaternion.setFromUnitVectors(UP,direction.divideScalar(length||1));
      mesh.scale.set(1,length,1);
    }
  }

  /** Revolver cylinder spin and the muzzle flash cone (additive, only visible for FLASH_SECONDS). */
  private attachRevolverParts(revolver:THREE.Object3D){
    const cylinder=revolver.getObjectByName('RevolverCylinder'),body=revolver.getObjectByName('SalvageRevolver');
    if(!cylinder||!body)throw new Error('Viewmodel revolver is missing its SalvageRevolver / RevolverCylinder nodes');
    const geometry=new THREE.ConeGeometry(.032,.13,7,1,true);geometry.rotateX(Math.PI);geometry.translate(0,.065,0);
    const flash=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0xffd17a,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
    flash.name='CP03 revolver muzzle flash';flash.position.copy(MUZZLE);flash.quaternion.setFromUnitVectors(UP,BORE);
    flash.renderOrder=104;flash.frustumCulled=false;flash.castShadow=flash.receiveShadow=false;flash.visible=false;
    body.add(flash);
    this.revolver={cylinder,base:cylinder.quaternion.clone(),flash,angle:0,target:0,spin:0,flashTime:0};
  }

  private updateRevolver(dt:number,slot:ToolSlot|undefined,sample:{clip:ViewmodelAnyClip;time:number}|null){
    const revolver=this.revolver!;
    revolver.flashTime=Math.max(0,revolver.flashTime-dt);
    revolver.flash.visible=revolver.flashTime>0&&this.root.visible;
    (revolver.flash.material as THREE.MeshBasicMaterial).opacity=Math.min(.9,revolver.flashTime/FLASH_SECONDS*1.4);
    revolver.flash.scale.set(1,.75+.5*revolver.flashTime/FLASH_SECONDS,1);
    revolver.angle+=(revolver.target-revolver.angle)*(1-Math.exp(-28*dt));
    // Reload: two full turns while the left hand works the cylinder (whole turns, so no snap on exit).
    const hold=sample?.clip==='hold'?sample.time/Math.max(1e-6,slot?.animator.durations.hold??1):0;
    revolver.spin=RELOAD_SPIN*smoothstep(.2,.75,hold);
    revolver.cylinder.quaternion.setFromAxisAngle(CYLINDER_AXIS,revolver.angle+revolver.spin).multiply(revolver.base);
  }

  /** Swap authored materials for runtime ones and mark meshes as viewmodel overlay geometry. */
  private prepare(scene:THREE.Object3D):number{
    let triangles=0;
    scene.traverse(object=>{
      if(!(object instanceof THREE.Mesh))return;
      object.frustumCulled=false;object.renderOrder=100;object.castShadow=false;object.receiveShadow=false;
      const index=object.geometry.index;triangles+=(index?index.count:object.geometry.getAttribute('position').count)/3;
      const swap=(source:THREE.Material)=>{
        const replacement=this.materials.get(source.name);
        if(!replacement)throw new Error(`Unmapped viewmodel material ${source.name}`);
        source.dispose();return replacement;
      };
      object.material=Array.isArray(object.material)?object.material.map(swap):swap(object.material);
    });
    return triangles;
  }
}
