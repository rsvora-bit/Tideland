import * as THREE from 'three';
import type {ResourceNode,Vec3} from '../core/types';
import {EyeView} from './eyeView';
import {markSurface,projectToSurface,surfaceMarkGeometry,surfaceMarkMaterial} from './surfaceMark';

type WeakKind='tree'|'stone'|'metal'|'sulfur'|'hqmetal';
type Spot={nodeId:string;kind:WeakKind;position:THREE.Vector3;normal:THREE.Vector3;root:THREE.Mesh;sequence:number;age:number;hidden:number;seen:number;/** The player can see enough of it to strike; looked at a few times a second. */open:boolean;looked:number};
type HitMark={root:THREE.Mesh;material:THREE.ShaderMaterial;life:number;max:number};
export interface GatherStrike {point:THREE.Vector3;normal?:THREE.Vector3;weakSpot:boolean}

const eligible=(kind:ResourceNode['kind']):kind is WeakKind=>kind==='tree'||kind==='stone'||kind==='metal'||kind==='sulfur'||kind==='hqmetal';
/** Metres from the eye at which a tool still strikes, and how long an unattended mark stays. */
const REACH=3.6,FORGET_SECONDS=25;
const hash=(value:string):number=>{let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
const unit=(seed:number,offset:number)=>((Math.imul(seed^(offset*0x9e3779b9),1664525)+1013904223)>>>0)/4294967296;

/** Presentation-only weak spots and short-lived impact marks. Simulation stays authoritative. */
/** Drawn width of a cross in metres. */
export const markSize=(node:Pick<ResourceNode,'kind'|'scale'>)=>(node.kind==='tree'?.32:.4)*Math.max(.85,Math.min(1.25,node.scale));
/** A strike counts within this share of the drawn width: the cross itself and a finger's breadth around it. */
export const HIT_SHARE=.58;
export class GatheringFeedback {
  private readonly spots=new Map<string,Spot>();
  private readonly hitMarks:HitMark[]=[];
  /** Red paint of the island's surveyors: a plain cross on bark, stone and ore. */
  private readonly cross=surfaceMarkMaterial(0xff2a18,'cross');
  /** Materials of faded scuffs wait here for the next strike. Throwing the last one away would make the graphics card build its program again at every hit. */
  private readonly scuffs:THREE.ShaderMaterial[]=[surfaceMarkMaterial(0xffffff,'scuff')];
  private clock=0;private readonly eye=new THREE.Vector3();private hasEye=false;

  constructor(private readonly scene:THREE.Scene){}

  capture(node:ResourceNode,ray:THREE.Ray,point:THREE.Vector3):GatherStrike{
    const spot=this.spots.get(node.id);
    if(!spot)return {point:point.clone(),weakSpot:false};
    const radius=markSize(node)*HIT_SHARE;
    // Compare against the actual surface impact. Distance-to-ray alone accepts
    // hits anywhere along the ray, including a different face of the same node.
    const along=spot.position.clone().sub(ray.origin).dot(ray.direction);
    const closest=ray.at(Math.max(0,along),new THREE.Vector3());
    const visibleTarget=closest.distanceToSquared(spot.position)<=radius*radius;
    // The cross lies on the surface: what counts is the distance along it. A bump or a dent under the paint must not
    // spoil a strike the player sees land on red, while another face of the rock is still too deep or too high.
    const offset=point.clone().sub(spot.position),height=offset.dot(spot.normal),beside=offset.lengthSq()-height*height;
    return {point:point.clone(),weakSpot:visibleTarget&&Math.abs(height)<=radius&&beside<=radius*radius};
  }

  /**
   * The player points a gathering tool at a node: show where to strike. A mark the player cannot see from here (they walked round the
   * rock) moves to the side they face. Returns the new place when it moved.
   */
  offer(node:ResourceNode,surface:THREE.Object3D|null|undefined,eye:THREE.Vector3,dt:number):THREE.Vector3|null{
    if(!eligible(node.kind)||node.remaining<=0||!markSurface(surface))return null;this.eye.copy(eye);this.hasEye=true;const spot=this.spots.get(node.id);
    if(spot){spot.seen=this.clock;spot.root.visible=true;const facing=eye.clone().sub(spot.position),range=facing.length();
      if(this.clock-spot.looked>.12){spot.looked=this.clock;spot.open=this.room(node,this.view(surface!,eye),eye,spot.position,spot.normal)>=.4;}
      spot.hidden=facing.dot(spot.normal)/Math.max(range,1e-3)<.28||!spot.open||range>REACH+.4?spot.hidden+dt:0;if(spot.hidden<.35)return null;}
    const next=this.findReachable(node,surface!,eye,spot?.position,spot?spot.sequence+1:0);if(!next)return null;
    this.showSpot(node,next,surface);return next.point;
  }
  markForTest(id:string){const spot=this.spots.get(id);return spot?{position:spot.position.toArray(),normal:spot.normal.toArray(),visible:spot.root.visible,sequence:spot.sequence,triangles:spot.root.geometry.getAttribute('position').count/3}:null;}
  /** Hides the marks when the hand holds no gathering tool. */
  setTool(gathering:boolean):void{if(!gathering)for(const spot of this.spots.values())spot.root.visible=false;}

  /**
   * A place on the drawn surface that this eye really sees within arm's reach: rays from the eye towards points of the node decide it,
   * so the mark can be neither in the air, inside the rock nor on its far side.
   */
  private findReachable(node:ResourceNode,surface:THREE.Object3D,eye:THREE.Vector3,from:THREE.Vector3|undefined,sequence:number):{point:THREE.Vector3;normal:THREE.Vector3}|null{
    const mesh=markSurface(surface);if(!mesh)return null;mesh.updateWorldMatrix(true,false);const box=new THREE.Box3().setFromObject(mesh),size=box.getSize(new THREE.Vector3()),tree=node.kind==='tree',seed=hash(`${node.id}:${sequence}`),view=this.view(surface,eye);
    const towards=new THREE.Vector3(),floor=node.position.y+(tree?.55:.14);const found:{point:THREE.Vector3;normal:THREE.Vector3;value:number}[]=[];
    const wanted=(tree?.42:.4)*Math.max(.75,Math.min(1.3,node.scale));
    for(let i=0;i<30;i++){
      const a=unit(seed,i*3+1),b=unit(seed,i*3+2),c=unit(seed,i*3+3);
      if(tree)towards.set(node.position.x+(a-.5)*.3*node.scale,eye.y-.85+b*1.15,node.position.z+(c-.5)*.3*node.scale);
      else towards.set(box.min.x+size.x*(.12+a*.76),box.min.y+size.y*(.22+b*.68),box.min.z+size.z*(.12+c*.76));
      towards.sub(eye).normalize();const hit=view.cast(towards,REACH);if(!hit||hit.point.y<floor)continue;
      const normal=hit.normal,facing=-normal.dot(towards);if(facing<.42)continue;
      const moved=from?hit.point.distanceTo(from):wanted;if(from&&moved<wanted*.45)continue;
      found.push({point:hit.point,normal,value:facing-Math.abs(moved-wanted)*1.5-hit.distance*.12});
    }
    // Of the best places take the one where the whole cross can be seen and struck, not one that hangs over an edge.
    let best:{point:THREE.Vector3;normal:THREE.Vector3}|null=null,score=-Infinity;
    for(const place of found.sort((a,b)=>b.value-a.value).slice(0,14)){const value=place.value+this.room(node,view,eye,place.point,place.normal)*4;if(value>score){score=value;best=place;}}
    return best;
  }
  private seen:{view:EyeView;geometry:THREE.BufferGeometry;matrix:THREE.Matrix4;eye:THREE.Vector3}|null=null;
  /** The sorted view of a surface, kept while neither the eye nor the surface moves. */
  private view(surface:THREE.Object3D,eye:THREE.Vector3):EyeView{
    const mesh=markSurface(surface)!;mesh.updateWorldMatrix(true,false);const last=this.seen;if(last&&last.geometry===mesh.geometry&&last.eye.equals(eye)&&last.matrix.equals(mesh.matrixWorld))return last.view;
    const view=new EyeView(mesh,eye.clone(),REACH+.6);this.seen={view,geometry:mesh.geometry,matrix:mesh.matrixWorld.clone(),eye:eye.clone()};return view;
  }
  /** Share of the cross, its centre and the ends of its four strokes, that a look from the eye finds on this surface. */
  private room(node:ResourceNode,view:EyeView,eye:THREE.Vector3,point:THREE.Vector3,normal:THREE.Vector3):number{
    const reach=markSize(node)*.4,side=new THREE.Vector3(),up=new THREE.Vector3(),at=new THREE.Vector3();side.crossVectors(Math.abs(normal.y)>.96?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0),normal).normalize();up.crossVectors(normal,side);let seen=0;
    for(const [x,y] of [[0,0],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]] as const){
      at.copy(point).addScaledVector(side,x*reach).addScaledVector(up,y*reach);const hit=view.cast(at.sub(eye).normalize(),REACH+.6);if(!hit)continue;
      const offset=hit.point.sub(point),height=offset.dot(normal);if(Math.abs(height)<=reach&&offset.lengthSq()-height*height<=(reach*1.45)**2)seen++;
    }
    return seen/5;
  }
  private showSpot(node:ResourceNode,at:{point:THREE.Vector3;normal:THREE.Vector3},surface?:THREE.Object3D|null):void{
    let spot=this.spots.get(node.id);if(!spot)spot=this.createSpot(node);else spot.sequence++;this.show(spot,node,at.point,at.normal,surface);spot.age=0;spot.hidden=0;spot.open=true;spot.looked=spot.seen=this.clock;
  }
  private createSpot(node:ResourceNode):Spot{const root=new THREE.Mesh(new THREE.BufferGeometry(),this.cross);root.name=`${node.kind} weak spot`;root.renderOrder=7;this.scene.add(root);const spot:Spot={nodeId:node.id,kind:node.kind as WeakKind,position:new THREE.Vector3(),normal:new THREE.Vector3(0,1,0),root,sequence:0,age:0,hidden:0,seen:this.clock,open:true,looked:this.clock};this.spots.set(node.id,spot);return spot;}

  /** `surface` is the drawn (or aimed) object of the node. Marks are cut from its triangles. */
  onHit(node:ResourceNode,point:Vec3,weakSpot:boolean,depleted:boolean,normal?:THREE.Vector3,surface?:THREE.Object3D|null):Vec3|null{
    this.hitMark(point,node.kind,weakSpot,normal,depleted?null:surface);
    if(depleted){this.removeSpot(node.id);return null;}
    if(!eligible(node.kind))return null;
    if(weakSpot&&this.hasEye){const from=this.spots.get(node.id),next=surface&&this.findReachable(node,surface,this.eye,from?.position,(from?.sequence??0)+1);if(next){this.showSpot(node,next,surface);return next.point;}}
    // Use the real mesh intersection as the anchor, never a point guessed from the node centre.
    if(!this.spots.has(node.id)||weakSpot)this.placeSpot(node,point,normal,surface);else this.refresh(node,surface);return null;
  }

  /** The rock may have lost the piece the cross was on: put it back on the surface that is there now. */
  refresh(node:ResourceNode,surface?:THREE.Object3D|null):void{
    const spot=this.spots.get(node.id);if(!spot||node.kind==='tree')return;const next=projectToSurface(spot.position,spot.normal,surface);
    // What is left of the rock may hold the cross only on its edge: then it moves to a place the player can strike.
    const mesh=markSurface(surface);if(this.hasEye&&mesh&&(!next||this.room(node,this.view(surface!,this.eye),this.eye,next.point,next.normal)<.7)){const other=this.findReachable(node,surface!,this.eye,undefined,spot.sequence+1);if(other){this.showSpot(node,other,surface);return;}}
    if(!next){this.removeSpot(node.id);return;}this.show(spot,node,next.point,next.normal,surface);
  }

  spotPosition(nodeId:string):Vec3|null{
    const spot=this.spots.get(nodeId);return spot?{x:spot.position.x,y:spot.position.y,z:spot.position.z}:null;
  }

  update(dt:number,_camera:THREE.Camera):void{
    this.clock+=dt;for(const spot of [...this.spots.values()]){spot.age+=dt;if(this.hasEye&&this.clock-spot.seen>FORGET_SECONDS)this.removeSpot(spot.nodeId);}
    this.cross.uniforms.pulse!.value=.5+.5*Math.sin(this.clock*5);
    for(let i=this.hitMarks.length-1;i>=0;i--){
      const mark=this.hitMarks[i]!;mark.life-=dt;if(mark.life<=0){this.dropMark(mark);this.hitMarks.splice(i,1);continue;}
      mark.material.uniforms.opacity!.value=mark.life/mark.max*.9;
    }
  }

  clear():void{this.hasEye=false;for(const id of [...this.spots.keys()])this.removeSpot(id);for(const mark of this.hitMarks)this.dropMark(mark);this.hitMarks.length=0;}

  /** While the world is still loading, one mark of each kind is drawn too small to see, so that the first strike finds its programs ready. */
  warm(on:boolean):void{
    for(const mesh of this.warming){mesh.removeFromParent();mesh.geometry.dispose();}this.warming.length=0;if(!on)return;
    for(const material of [this.cross,this.scuffs[0]])if(material){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1e-4,1e-4),material);mesh.name='Strike mark warm-up';mesh.frustumCulled=false;this.scene.add(mesh);this.warming.push(mesh);}
  }
  private readonly warming:THREE.Mesh[]=[];
  dispose():void{this.warm(false);this.clear();this.seen=null;this.cross.dispose();for(const material of this.scuffs)material.dispose();this.scuffs.length=0;}

  private placeSpot(node:ResourceNode,point:Vec3,normal?:THREE.Vector3,surface?:THREE.Object3D|null):void{
    let spot=this.spots.get(node.id);
    if(!spot)spot=this.createSpot(node);else spot.sequence++;
    const seed=hash(`${node.id}:${spot.sequence}`),angle=unit(seed,1)*Math.PI*2,facing=normal?.clone().normalize()??new THREE.Vector3(0,1,0);
    // Later weak points stay close to the successful strike on the same visible side.
    const offset=spot.sequence===0?0:(.07+unit(seed,2)*.04)*Math.max(.72,node.scale),tangent=new THREE.Vector3(Math.cos(angle),0,Math.sin(angle));
    if(normal){tangent.addScaledVector(facing,-tangent.dot(facing));if(tangent.lengthSq()<1e-6)tangent.set(1,0,0).addScaledVector(facing,-facing.x);tangent.normalize();}
    const target=new THREE.Vector3(point.x,point.y,point.z).addScaledVector(tangent,offset),on=projectToSurface(target,facing,surface);
    this.show(spot,node,on?.point??target,on?.normal??facing,surface);spot.age=0;
  }

  private show(spot:Spot,node:ResourceNode,point:THREE.Vector3,normal:THREE.Vector3,surface?:THREE.Object3D|null):void{
    spot.root.geometry.dispose();spot.root.geometry=surfaceMarkGeometry(point,normal,markSize(node),surface);
    spot.normal.copy(normal);spot.position.copy(point).addScaledVector(normal,.012);
  }

  private hitMark(point:Vec3,kind:ResourceNode['kind'],strong:boolean,normal?:THREE.Vector3,surface?:THREE.Object3D|null):void{
    if(!normal)return;
    const color=kind==='tree'||kind==='wood'?(strong?0xffd6a1:0xe7bf88):(kind==='sulfur'?(strong?0xffef6b:0xd6c856):kind==='hqmetal'?(strong?0xd9f3f6:0x9db8bd):kind==='metal'?(strong?0xffc28f:0xbd8b68):0xe3e1d7);
    const material=this.scuffs.pop()??surfaceMarkMaterial(color,'scuff');(material.uniforms.tint!.value as THREE.Color).set(color);material.uniforms.opacity!.value=.9;const root=new THREE.Mesh(surfaceMarkGeometry(new THREE.Vector3(point.x,point.y,point.z),normal,strong?.42:.3,surface),material);root.name='Gathering hit mark';root.renderOrder=6;this.scene.add(root);
    this.hitMarks.push({root,material,life:strong?.42:.28,max:strong?.42:.28});
  }

  private dropMark(mark:HitMark):void{mark.root.removeFromParent();mark.root.geometry.dispose();this.scuffs.push(mark.material);}
  private removeSpot(id:string):void{const spot=this.spots.get(id);if(!spot)return;spot.root.removeFromParent();spot.root.geometry.dispose();this.spots.delete(id);}
}
