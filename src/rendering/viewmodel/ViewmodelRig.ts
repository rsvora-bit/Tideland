import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import type {ItemId} from '../../core/types';
import {disposeMaterialTextures,woodMaterial} from '../materials';
import {ViewmodelAnimator,type ViewmodelClip,type ViewmodelClipDurations} from './ViewmodelAnimator';
import type {ViewmodelOverlay,ViewmodelProceduralPose} from './types';
import manifest from './assets/viewmodel-proto-manifest.json';
import armsUrl from './assets/fp_arms_proto.glb?url';
import hatchetUrl from './assets/stone_hatchet_proto.glb?url';

/**
 * CP03 prototype rig: original authored arms (GLB, skinned) + stone hatchet.
 *
 * Isolation: this module is only reached through a dynamic import from the
 * DEV/QA bridge, so ordinary production builds neither load nor bundle it.
 * Rendering: the root is added to the `HeldItem` scene, so it inherits the
 * isolated viewmodel camera/FOV, lights and the depth-cleared overlay pass.
 */
const CLIP_PREFIX='hatchet_';
const CLIPS:ViewmodelClip[]=['equip','idle','swing','impact','recovery'];
const clipInfo=manifest.clips as Record<string,{duration:number;loop:boolean;contactTime:number|null}>;
export const PROTOTYPE_DURATIONS:ViewmodelClipDurations={
  equip:clipInfo[`${CLIP_PREFIX}equip`]!.duration,idle:clipInfo[`${CLIP_PREFIX}idle`]!.duration,swing:clipInfo[`${CLIP_PREFIX}swing`]!.duration,
  impact:clipInfo[`${CLIP_PREFIX}impact`]!.duration,recovery:clipInfo[`${CLIP_PREFIX}recovery`]!.duration,
};
const SUPPORTED:ReadonlySet<ItemId>=new Set<ItemId>(['hatchet']);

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
  ]);
}

export interface ViewmodelRigSources {arms:GLTF;hatchet:GLTF}

export class ViewmodelRig implements ViewmodelOverlay {
  readonly root=new THREE.Group();
  readonly animator=new ViewmodelAnimator(PROTOTYPE_DURATIONS);
  private readonly mixer:THREE.AnimationMixer;
  private readonly actions=new Map<ViewmodelClip,THREE.AnimationAction>();
  private readonly materials=createMaterials();
  private readonly arms:THREE.Object3D;
  private readonly tool:THREE.Object3D;
  private item:ItemId|null=null;
  private frozen:{clip:ViewmodelClip;time:number}|null=null;
  private disposed=false;
  private updateCount=0;
  private updateMs=0;
  private events={contact:0,impact:0,equipped:0};
  readonly triangles:{arms:number;tool:number};

  static async load(loader=new GLTFLoader()):Promise<ViewmodelRig>{
    const [arms,hatchet]=await Promise.all([loader.loadAsync(armsUrl),loader.loadAsync(hatchetUrl)]);
    return new ViewmodelRig({arms,hatchet});
  }

  constructor(sources:ViewmodelRigSources){
    this.root.name='CP03 viewmodel prototype';
    this.arms=sources.arms.scene;this.tool=sources.hatchet.scene;
    this.tool.name='CP03 stone hatchet prototype';
    this.triangles={arms:this.prepare(this.arms),tool:this.prepare(this.tool)};
    const grip=this.arms.getObjectByName('GripR');
    if(!grip)throw new Error('Viewmodel prototype arms are missing the GripR socket');
    // Tools are authored in socket space: identity transform under the socket node.
    grip.add(this.tool);
    this.root.add(this.arms);this.root.visible=false;
    this.mixer=new THREE.AnimationMixer(this.arms);
    for(const clip of CLIPS){
      const source=sources.arms.animations.find(animation=>animation.name===`${CLIP_PREFIX}${clip}`);
      if(!source)throw new Error(`Viewmodel prototype is missing clip ${CLIP_PREFIX}${clip}`);
      const action=this.mixer.clipAction(source);action.setLoop(clip==='idle'?THREE.LoopRepeat:THREE.LoopOnce,Infinity);action.clampWhenFinished=true;
      this.actions.set(clip,action);
    }
  }

  supports(item:ItemId|null){return item!==null&&SUPPORTED.has(item);}

  setItem(item:ItemId|null){
    this.item=item;
    if(this.supports(item))this.animator.equip();else this.animator.hide();
    this.root.visible=this.supports(item);
  }

  unequip(){this.animator.unequip();}
  swing(){this.animator.swing();}
  impact(){this.animator.impact();}

  /** QA: hold a clip at a time (seconds) for deterministic screenshots; null resumes. */
  freeze(clip:ViewmodelClip|null,time=0){this.frozen=clip?{clip,time}:null;}

  update(dt:number,pose:ViewmodelProceduralPose){
    if(this.disposed)return;
    const started=performance.now();
    for(const event of this.animator.update(dt))if(event in this.events)this.events[event as keyof typeof this.events]++;
    const sample=this.frozen?{clip:this.frozen.clip,time:this.frozen.time,from:null,blend:1}:this.animator.sample();
    this.root.visible=this.supports(this.item)&&!!sample;
    this.root.position.set(pose.x,pose.y,pose.z);
    this.root.rotation.set(pose.pitch,pose.yaw,pose.roll);
    if(sample){
      for(const [clip,action] of this.actions){
        const weight=clip===sample.clip?sample.blend:sample.from&&clip===sample.from.clip?1-sample.blend:0;
        if(weight<=0){action.enabled=false;continue;}
        action.enabled=true;action.paused=true;action.setEffectiveWeight(weight);
        action.time=clip===sample.clip?sample.time:sample.from!.time;
        if(!action.isRunning())action.play();
      }
      this.mixer.update(0);
    }
    this.updateMs+=performance.now()-started;this.updateCount++;
  }

  diagnostics(){
    const sample=this.frozen??this.animator.sample();
    return {prototype:'cp03-arms-hatchet',item:this.item,visible:this.root.visible,frozen:!!this.frozen,
      animator:this.animator.snapshot(),clip:sample?.clip??null,time:sample?.time??null,events:{...this.events},
      triangles:{...this.triangles,total:this.triangles.arms+this.triangles.tool},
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
    this.root.removeFromParent();this.root.clear();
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
