import * as THREE from 'three';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {HORSE,type HorseMotion} from '../../world/horse';
import {shareSkeletons} from '../shareSkeletons';
import {HorseTack,type TackPart} from './horseTack';

export const HORSE_SCALE=1.4;
/** Speeds at which the hooves of each gait stand still on the ground, for the size used here. */
const GAIT={walk:.897*HORSE_SCALE,trot:4.464,run:10} as const;
const COATS=[0xffffff,0xb9b2ab,0x7d6a5c,0xffe2bd] as const;
interface View{root:THREE.Object3D;mixer:THREE.AnimationMixer;actions:Map<string,THREE.AnimationAction>;lods:THREE.Mesh[][];saddle:THREE.Object3D|null;bridle:THREE.Object3D|null;head:THREE.Object3D|null;clip:string;owed:number}
/** Pictures of the horses. One model; the coat is a tint and the saddle hangs on the spine. */
export class HorseView{
  readonly root=new THREE.Group();private source:{scene:THREE.Object3D;animations:readonly THREE.AnimationClip[]}|null=null;private saddle:THREE.Object3D|null=null;private readonly views=new Map<string,View>();private readonly coats=new Map<string,THREE.Material>();
  constructor(){this.root.name='Horses';}
  /** Bridle, reins and the hands of the rider; they come with the hands of the bicycle rider. */
  tack:HorseTack|null=null;
  dress(hands:readonly TackPart[]):void{if(this.tack||!hands.length)return;this.tack=new HorseTack(hands);this.root.add(this.tack.hands);for(const v of this.views.values())this.halter(v);}
  private halter(v:View):void{if(!this.tack||!v.head||v.bridle)return;v.bridle=this.tack.bridle();v.bridle.visible=false;v.head.add(v.bridle);}
  get ready():boolean{return !!this.source;}
  use(source:{scene:THREE.Object3D;animations:readonly THREE.AnimationClip[]},saddle:THREE.Object3D|null):void{this.source=source;this.saddle=saddle;}
  private coat(m:THREE.Material,coat:number):THREE.Material{if(!coat)return m;const key=`${m.uuid}:${coat}`;let own=this.coats.get(key);if(!own){own=m.clone();own.onBeforeCompile=m.onBeforeCompile;own.customProgramCacheKey=m.customProgramCacheKey;const tint=(own as THREE.MeshStandardMaterial).color;tint?.multiply(new THREE.Color(COATS[coat]));this.coats.set(key,own);}return own;}
  private make(id:string,coat:number):View|null{
    if(!this.source)return null;const root=cloneSkinned(this.source.scene);shareSkeletons(root);root.name=`Horse ${id}`;root.scale.setScalar(HORSE_SCALE);const lods:THREE.Mesh[][]=[[],[],[]];
    root.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const [,level,slot]=o.name.split('__'),lod=level?Number(level.slice(3)):0;o.material=slot==='eye'?o.material:this.coat(o.material as THREE.Material,coat);o.castShadow=lod<2;o.receiveShadow=true;o.visible=lod===0;/* the gallop reaches further than the resting pose */o.frustumCulled=false;lods[lod]?.push(o);});
    let saddle:THREE.Object3D|null=null;root.updateMatrixWorld(true);if(this.saddle){saddle=this.saddle.clone();saddle.visible=false;const bone=root.getObjectByName('spine');/* sizes of the saddle and the back measured on the models */saddle.scale.setScalar(1.24);saddle.rotation.y=Math.PI/2;saddle.position.set(0,.985,.05);root.updateMatrixWorld(true);this.root.add(saddle);saddle.updateMatrixWorld(true);bone?.attach(saddle);}
    const mixer=new THREE.AnimationMixer(root),actions=new Map<string,THREE.AnimationAction>();for(const c of this.source.animations)actions.set(c.name,mixer.clipAction(c));const v:View={root,mixer,actions,lods,saddle,bridle:null,head:root.getObjectByName('head')??null,clip:'',owed:0};this.halter(v);this.root.add(root);this.views.set(id,v);return v;
  }
  remove(id:string):void{const v=this.views.get(id);if(!v)return;v.mixer.stopAllAction();v.root.traverse(o=>{if(o instanceof THREE.SkinnedMesh)o.skeleton.dispose();});v.root.removeFromParent();this.views.delete(id);}
  place(id:string,coat:number,at:THREE.Vector3,turn:THREE.Quaternion,m:HorseMotion,mood:'graze'|'calm'|'rear',saddled:boolean,eye:THREE.Vector3,dt:number,/** Somebody sits on it: his hands hold the reins. */ride:{beat:number}|null=null):void{
    const v=this.views.get(id)??this.make(id,coat);if(!v)return;const d=at.distanceTo(eye);v.root.visible=d<190;if(!v.root.visible)return;v.root.position.copy(at);v.root.quaternion.copy(turn);if(v.saddle)v.saddle.visible=saddled&&d<70;if(v.bridle)v.bridle.visible=saddled&&d<40;
    const lod=d<16?0:d<48?1:2;v.lods.forEach((meshes,k)=>{for(const o of meshes)o.visible=k===lod;});
    const speed=Math.abs(m.speed),clip=mood==='rear'?'warn':m.air?'run':speed>HORSE.TROT+1.5?'run':speed>2.4?'trot':speed>.12||Math.abs(m.turn)>.25?'walk':mood==='graze'?'forage':'idle';
    if(clip!==v.clip){const next=v.actions.get(clip),old=v.actions.get(v.clip);old?.fadeOut(.28);next?.reset().setLoop(clip==='warn'?THREE.LoopOnce:THREE.LoopRepeat,clip==='warn'?1:Infinity).fadeIn(old?.28:0).play();if(next)next.clampWhenFinished=true;v.clip=clip;}
    const action=v.actions.get(v.clip);if(action)action.timeScale=clip==='walk'?Math.sign(m.speed||1)*Math.max(.55,speed/GAIT.walk):clip==='trot'?speed/GAIT.trot:clip==='run'?(m.air?.35:Math.max(.55,speed/GAIT.run)):1;
    v.owed+=dt;if(v.owed>=(d<30?0:d<70?1/20:1/8)){v.mixer.update(v.owed);v.owed=0;}
    if(ride&&v.head)this.tack?.hold(at,turn,v.head,Math.max(-1,Math.min(1,m.turn)),ride.beat);
  }
  dispose():void{this.tack?.dispose();this.tack=null;for(const id of [...this.views.keys()])this.remove(id);for(const m of this.coats.values())m.dispose();this.coats.clear();this.root.removeFromParent();this.source?.scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose();}});this.saddle?.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose();}});}
}
