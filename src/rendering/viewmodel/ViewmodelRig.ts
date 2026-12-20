import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import type {ItemId} from '../../core/types';
import {disposeMaterialTextures,metalMaterial,woodMaterial} from '../materials';
import {flameMaterial} from '../Flame';
import {ViewmodelAnimator,type ViewmodelClip,type ViewmodelClipDurations} from './ViewmodelAnimator';
import type {ViewmodelOverlay,ViewmodelProceduralPose} from './types';
import manifest from './assets/viewmodel-proto-manifest.json';
import armsUrl from './assets/fp_arms_proto.glb?url';
import hatchetUrl from './assets/stone_hatchet_proto.glb?url';
import pickaxeUrl from './assets/stone_pickaxe_proto.glb?url';
import rockUrl from './assets/held_rock_proto.glb?url';
import torchUrl from './assets/hand_torch_proto.glb?url';
import hammerUrl from './assets/builders_hammer_proto.glb?url';

/**
 * CP03 prototype rig: original authored arms (GLB, skinned) + socket-space tools
 * (stone hatchet, stone pickaxe, held rock, hand torch, builder's hammer), each with its own
 * authored clip set. The torch flame is the game's procedural flame shader at the authored
 * `fxFlame` socket point, kept upright in view space.
 *
 * Isolation: this module is only reached through a dynamic import from the
 * DEV/QA bridge, so ordinary production builds neither load nor bundle it.
 * Rendering: the root is added to the `HeldItem` scene, so it inherits the
 * isolated viewmodel camera/FOV, lights and the depth-cleared overlay pass.
 */
const CLIPS:ViewmodelClip[]=['equip','idle','swing','impact','recovery'];
const clipInfo=manifest.clips as Record<string,{duration:number;loop:boolean;contactTime:number|null}>;
export type ViewmodelTool='hatchet'|'pickaxe'|'rock'|'torch'|'hammer';
/** Authored clip durations of one tool (clips are named `<tool>_<clip>` in the arms GLB). */
export function toolDurations(tool:ViewmodelTool):ViewmodelClipDurations{
  const duration=(clip:ViewmodelClip)=>{const info=clipInfo[`${tool}_${clip}`];if(!info)throw new Error(`Viewmodel manifest is missing clip ${tool}_${clip}`);return info.duration;};
  return {equip:duration('equip'),idle:duration('idle'),swing:duration('swing'),impact:duration('impact'),recovery:duration('recovery')};
}
export const PROTOTYPE_DURATIONS:ViewmodelClipDurations=toolDurations('hatchet');
const TOOL_NAMES:Record<ViewmodelTool,string>={hatchet:'CP03 stone hatchet prototype',pickaxe:'CP03 stone pickaxe prototype',rock:'CP03 held rock prototype',torch:'CP03 hand torch prototype',hammer:"CP03 builder's hammer prototype"};
const TORCH_FLAME=new THREE.Vector3(...(manifest.assets.handTorch.fxFlame as [number,number,number]));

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
export interface ViewmodelRigSources {arms:GLTF;hatchet:GLTF;pickaxe?:GLTF;rock?:GLTF;torch?:GLTF;hammer?:GLTF}

interface ToolSlot {object:THREE.Object3D;animator:ViewmodelAnimator;actions:Map<ViewmodelClip,THREE.AnimationAction>;triangles:number}

export class ViewmodelRig implements ViewmodelOverlay {
  readonly root=new THREE.Group();
  private readonly mixer:THREE.AnimationMixer;
  private readonly tools=new Map<ItemId,ToolSlot>();
  private readonly materials=createMaterials();
  private readonly arms:THREE.Object3D;
  private item:ItemId|null=null;
  private frozen:{clip:ViewmodelClip;time:number}|null=null;
  private disposed=false;
  private updateCount=0;
  private updateMs=0;
  private events={contact:0,impact:0,equipped:0};
  private readonly flame=new THREE.Group();
  private readonly flameMaterials:THREE.ShaderMaterial[]=[];
  private flameTime=0;
  private readonly scratch=new THREE.Quaternion();
  readonly triangles:{arms:number;tool:number;tools:Partial<Record<ViewmodelTool,number>>};

  static async load(loader=new GLTFLoader()):Promise<ViewmodelRig>{
    const [arms,hatchet,pickaxe,rock,torch,hammer]=await Promise.all([armsUrl,hatchetUrl,pickaxeUrl,rockUrl,torchUrl,hammerUrl].map(url=>loader.loadAsync(url)));
    return new ViewmodelRig({arms:arms!,hatchet:hatchet!,pickaxe,rock,torch,hammer});
  }

  constructor(sources:ViewmodelRigSources){
    this.root.name='CP03 viewmodel prototype';
    this.arms=sources.arms.scene;
    const armsTriangles=this.prepare(this.arms);
    const grip=this.arms.getObjectByName('GripR');
    if(!grip)throw new Error('Viewmodel prototype arms are missing the GripR socket');
    this.root.add(this.arms);this.root.visible=false;
    this.mixer=new THREE.AnimationMixer(this.arms);
    const tools:[ViewmodelTool,GLTF|undefined][]=[['hatchet',sources.hatchet],['pickaxe',sources.pickaxe],['rock',sources.rock],['torch',sources.torch],['hammer',sources.hammer]];
    for(const [tool,gltf] of tools){
      if(!gltf)continue;
      const object=gltf.scene;object.name=TOOL_NAMES[tool];object.visible=false;
      const triangles=this.prepare(object);
      // Tools are authored in socket space: identity transform under the socket node.
      grip.add(object);
      const actions=new Map<ViewmodelClip,THREE.AnimationAction>();
      for(const clip of CLIPS){
        const source=sources.arms.animations.find(animation=>animation.name===`${tool}_${clip}`);
        if(!source)throw new Error(`Viewmodel prototype is missing clip ${tool}_${clip}`);
        const action=this.mixer.clipAction(source);action.setLoop(clip==='idle'?THREE.LoopRepeat:THREE.LoopOnce,Infinity);action.clampWhenFinished=true;action.enabled=false;
        actions.set(clip,action);
      }
      this.tools.set(tool,{object,animator:new ViewmodelAnimator(toolDurations(tool)),actions,triangles});
      if(tool==='torch')this.attachFlame(object);
    }
    this.triangles={arms:armsTriangles,tool:0,tools:Object.fromEntries([...this.tools].map(([tool,slot])=>[tool,slot.triangles]))};
  }

  /** Animator of the active tool (QA/tests); null when the active item has no authored tool. */
  get animator():ViewmodelAnimator|null{return this.slot()?.animator??null;}

  supports(item:ItemId|null){return item!==null&&this.tools.has(item);}

  setItem(item:ItemId|null){
    this.item=item;
    for(const [tool,slot] of this.tools){
      const active=tool===item;slot.object.visible=active;
      if(active)slot.animator.equip();else{slot.animator.hide();for(const action of slot.actions.values())action.enabled=false;}
    }
    this.triangles.tool=this.slot()?.triangles??0;
    this.root.visible=this.supports(item);
  }

  unequip(){this.slot()?.animator.unequip();}
  swing(){this.slot()?.animator.swing();}
  impact(){this.slot()?.animator.impact();}

  /** QA: hold a clip at a time (seconds) for deterministic screenshots; null resumes. */
  freeze(clip:ViewmodelClip|null,time=0){this.frozen=clip?{clip,time}:null;}

  update(dt:number,pose:ViewmodelProceduralPose){
    if(this.disposed)return;
    const started=performance.now();
    const slot=this.slot();
    if(slot)for(const event of slot.animator.update(dt))if(event in this.events)this.events[event as keyof typeof this.events]++;
    const sample=!slot?null:this.frozen?{clip:this.frozen.clip,time:this.frozen.time,from:null,blend:1}:slot.animator.sample();
    this.root.visible=!!slot&&!!sample;
    this.root.position.set(pose.x,pose.y,pose.z);
    this.root.rotation.set(pose.pitch,pose.yaw,pose.roll);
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
    if(this.flameMaterials.length&&this.item==='torch'&&this.root.visible){
      // Flames rise in view space whatever the torch does: cancel the parent's world rotation.
      this.flameTime+=dt;
      this.flameMaterials[0]!.uniforms.time!.value=this.flameTime;this.flameMaterials[1]!.uniforms.time!.value=this.flameTime*1.23+19;
      this.flame.parent!.updateWorldMatrix(true,false);
      this.flame.parent!.getWorldQuaternion(this.scratch);this.flame.quaternion.copy(this.scratch.invert());
    }
    this.updateMs+=performance.now()-started;this.updateCount++;
  }

  diagnostics(){
    const slot=this.slot();
    const sample=slot?this.frozen??slot.animator.sample():null;
    return {prototype:'cp03-arms-tools',tools:[...this.tools.keys()],item:this.item,visible:this.root.visible,frozen:!!this.frozen,
      animator:slot?.animator.snapshot()??null,clip:sample?.clip??null,time:sample?.time??null,events:{...this.events},
      triangles:{arms:this.triangles.arms,tool:this.triangles.tool,tools:{...this.triangles.tools},total:this.triangles.arms+this.triangles.tool},
      materials:this.materials.size,updateCount:this.updateCount,updateMsAverage:this.updateCount?this.updateMs/this.updateCount:0};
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
    this.materials.clear();
    for(const material of this.flameMaterials)material.dispose();
    this.flameMaterials.length=0;
    this.root.removeFromParent();this.root.clear();
  }

  private slot():ToolSlot|undefined{return this.item===null?undefined:this.tools.get(this.item);}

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
