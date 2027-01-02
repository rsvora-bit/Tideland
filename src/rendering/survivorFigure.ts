import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type {PlayerEquipment} from '../core/types';
import {disposeObject3DResources} from './resourceOwnership';
import {outfitParts} from './survivorOutfit';

export interface FigureHost{renderer:THREE.WebGLRenderer;/** Gives the parts their materials. */dress(root:THREE.Object3D):Promise<unknown>}
/** Seconds between two pictures while the figure only breathes, and the pace while it turns. */
const CALM=1/24,QUICK=1/60;
/**
 * The survivor of the inventory. Nothing is loaded before the inventory opens for the first time and nothing is drawn while it is shut.
 * The picture is made by the renderer of the game in a small target of its own and copied to a canvas of the page, so no second context is needed.
 */
export class SurvivorFigure{
  readonly canvas=document.createElement('canvas');ready=false;frames=0;
  private readonly scene=new THREE.Scene();private readonly camera=new THREE.PerspectiveCamera(24,1,.5,12);private readonly turntable=new THREE.Group();
  private root:THREE.Object3D|null=null;private mixer:THREE.AnimationMixer|null=null;private target:THREE.WebGLRenderTarget|null=null;private loading:Promise<void>|null=null;private pixels:Uint8Array<ArrayBuffer>|null=null;private reading=false;private gone=false;
  private yaw=.35;private wanted=.35;private since=1;private outfit='';private drag:{x:number;yaw:number}|null=null;
  constructor(private readonly host:FigureHost){
    this.canvas.className='survivor-view';this.canvas.setAttribute('role','img');this.scene.add(this.turntable);
    const key=new THREE.DirectionalLight(0xfff0dc,4.2),rim=new THREE.DirectionalLight(0x9fd0dc,3),fill=new THREE.HemisphereLight(0xc9dfe2,0x5a4e42,2.3);key.position.set(-2,3,3.4);rim.position.set(2.4,2.2,-2.6);this.scene.add(key,rim,fill);
    this.canvas.addEventListener('pointerdown',event=>{if(event.button)return;this.drag={x:event.clientX,yaw:this.wanted};this.canvas.setPointerCapture(event.pointerId);this.canvas.classList.add('turning');});
    this.canvas.addEventListener('pointermove',event=>{if(this.drag)this.wanted=this.drag.yaw+(event.clientX-this.drag.x)*.0115;});
    const stop=()=>{this.drag=null;this.canvas.classList.remove('turning');};this.canvas.addEventListener('pointerup',stop);this.canvas.addEventListener('pointercancel',stop);
  }
  get turn():number{return this.yaw;}
  /** Which parts can be seen now. */
  get parts():string[]{const seen=new Set<string>();this.root?.traverse(o=>{if(o instanceof THREE.Mesh&&o.visible)seen.add(o.name.split('__')[3]!);});return[...seen];}
  private load():Promise<void>{
    return this.loading??=(async()=>{
      const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const gltf=await loader.loadAsync(new URL('assets/world-art/models-v21/survivor.glb',document.baseURI).toString());
      if(this.gone){disposeObject3DResources(gltf.scene);return;}
      await this.host.dress(gltf.scene);if(this.gone)return;gltf.scene.traverse(o=>{if(o instanceof THREE.Mesh){o.frustumCulled=false;o.castShadow=o.receiveShadow=false;}});
      this.mixer=new THREE.AnimationMixer(gltf.scene);const idle=gltf.animations.find(clip=>clip.name==='idle');if(idle)this.mixer.clipAction(idle).play();
      this.turntable.add(gltf.scene);this.size();this.target??=this.makeTarget();
      const before=this.host.renderer.getRenderTarget();this.host.renderer.setRenderTarget(this.target);const compiled=this.host.renderer.compileAsync(this.scene,this.camera);this.host.renderer.setRenderTarget(before);await compiled;this.root=gltf.scene;this.outfit='';
    })().catch(error=>{console.warn('The figure of the inventory is unavailable; its picture stays.',error);});
  }
  private makeTarget():THREE.WebGLRenderTarget{
    const target=new THREE.WebGLRenderTarget(this.canvas.width,this.canvas.height,{samples:4,type:THREE.UnsignedByteType});target.texture.colorSpace=THREE.SRGBColorSpace;target.texture.internalFormat='RGBA8';
    /* the shaders write the finished colours of the screen */(target as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;return target;
  }
  private size():boolean{
    const box=this.canvas.getBoundingClientRect(),k=Math.min(2,window.devicePixelRatio||1),w=Math.max(160,Math.min(900,Math.round((box.width||380)*k))),h=Math.max(240,Math.min(1300,Math.round((box.height||620)*k)));if(this.canvas.width===w&&this.canvas.height===h&&this.pixels)return false;
    this.canvas.width=w;this.canvas.height=h;this.pixels=new Uint8Array(w*h*4);this.target?.setSize(w,h);this.camera.aspect=w/h;
    /* the whole figure with a little air, in a narrow frame as well */const tall=2.12,wide=1.02,half=Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2)),far=Math.max(tall/2/half,wide/2/half/this.camera.aspect)+.25;this.camera.position.set(0,1.10,far);this.camera.lookAt(0,.93,0);this.camera.updateProjectionMatrix();return true;
  }
  /** Loads, compiles and draws the figure once behind the loading screen, so that the first look into the bag does not wait for any of it. */
  async prepare(equipment:PlayerEquipment|undefined):Promise<void>{
    await this.load();if(this.gone||!this.root||!this.target)return;
    // every piece of clothing is drawn once: what is put on later has its shader and textures as well
    this.root.traverse(o=>{if(o instanceof THREE.Mesh)o.visible=true;});this.draw();this.outfit='\0';this.update(true,0,equipment);this.since=1;
  }
  /** Called for every frame of the game; does nothing unless the inventory is open. */
  update(open:boolean,seconds:number,equipment:PlayerEquipment|undefined):void{
    if(!open){this.since=1;return;}
    if(!this.root||!this.target){void this.load();return;}
    const key=Object.values(equipment??{}).join();if(key!==this.outfit||!this.ready){this.outfit=key;const parts=outfitParts(equipment);this.root.traverse(o=>{if(o instanceof THREE.Mesh)o.visible=parts.has(o.name.split('__')[3]!);});this.since=1;}
    this.mixer?.update(Math.min(.1,seconds));this.yaw=THREE.MathUtils.damp(this.yaw,this.wanted,14,Math.min(.1,seconds));this.turntable.rotation.y=Math.PI+this.yaw;this.since+=seconds;
    if(this.reading||this.since<(Math.abs(this.wanted-this.yaw)>.002?QUICK:CALM))return;this.since=0;this.size();this.draw();
  }
  private draw():void{
    const {renderer}=this.host,target=this.target!,before=renderer.getRenderTarget(),clear=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha(),shadows=renderer.shadowMap.autoUpdate,auto=renderer.autoClear;
    renderer.shadowMap.autoUpdate=false;renderer.autoClear=true;renderer.setClearColor(0,0);renderer.setRenderTarget(target);
    try{renderer.render(this.scene,this.camera);}finally{renderer.setRenderTarget(before);renderer.setClearColor(clear,alpha);renderer.shadowMap.autoUpdate=shadows;renderer.autoClear=auto;}
    const w=this.canvas.width,h=this.canvas.height,pixels=this.pixels!;this.reading=true;
    renderer.readRenderTargetPixelsAsync(target,0,0,w,h,pixels).then(()=>{
      if(this.gone||w!==this.canvas.width||h!==this.canvas.height)return;const image=new ImageData(w,h),row=w*4;for(let y=0;y<h;y++)image.data.set(pixels.subarray((h-1-y)*row,(h-y)*row),y*row);
      this.canvas.getContext('2d')!.putImageData(image,0,0);this.frames++;if(!this.ready){this.ready=true;this.canvas.parentElement?.classList.add('live');}
    }).catch(()=>{/* the context was lost; the next one starts anew */}).finally(()=>{this.reading=false;});
  }
  dispose():void{this.gone=true;this.mixer?.stopAllAction();if(this.root){/* materials are shared with the people of the island only by their textures */this.root.traverse(o=>{if(o instanceof THREE.SkinnedMesh){o.geometry.dispose();o.skeleton.dispose();(o.material as THREE.Material).dispose();}});}this.target?.dispose();this.canvas.remove();}
}
