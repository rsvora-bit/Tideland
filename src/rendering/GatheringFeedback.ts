import * as THREE from 'three';
import type {ResourceNode,Vec3} from '../core/types';
import {projectToSurface,surfaceMarkGeometry,surfaceMarkMaterial} from './surfaceMark';

type WeakKind='tree'|'stone'|'metal'|'sulfur'|'hqmetal';
type Spot={nodeId:string;kind:WeakKind;position:THREE.Vector3;normal:THREE.Vector3;root:THREE.Mesh;sequence:number;age:number};
type HitMark={root:THREE.Mesh;material:THREE.ShaderMaterial;life:number;max:number};
export interface GatherStrike {point:THREE.Vector3;normal?:THREE.Vector3;weakSpot:boolean}

const eligible=(kind:ResourceNode['kind']):kind is WeakKind=>kind==='tree'||kind==='stone'||kind==='metal'||kind==='sulfur'||kind==='hqmetal';
const hash=(value:string):number=>{let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
const unit=(seed:number,offset:number)=>((Math.imul(seed^(offset*0x9e3779b9),1664525)+1013904223)>>>0)/4294967296;

/** Presentation-only weak spots and short-lived impact marks. Simulation stays authoritative. */
export class GatheringFeedback {
  private readonly spots=new Map<string,Spot>();
  private readonly hitMarks:HitMark[]=[];
  /** One quiet marker for wood and stone: a copper cross chiselled into the surface. */
  private readonly cross=surfaceMarkMaterial(0xff8a3c,true);

  constructor(private readonly scene:THREE.Scene){}

  capture(node:ResourceNode,ray:THREE.Ray,point:THREE.Vector3):GatherStrike{
    const spot=this.spots.get(node.id);
    if(!spot)return {point:point.clone(),weakSpot:false};
    const radius=(node.kind==='tree'?.27:.32)*Math.max(.72,node.scale);
    // Compare against the actual surface impact. Distance-to-ray alone accepts
    // hits anywhere along the ray, including a different face of the same node.
    const along=spot.position.clone().sub(ray.origin).dot(ray.direction);
    const closest=ray.at(Math.max(0,along),new THREE.Vector3());
    const visibleTarget=closest.distanceToSquared(spot.position)<=radius*radius;
    return {point:point.clone(),weakSpot:visibleTarget&&point.distanceToSquared(spot.position)<=radius*radius};
  }

  /** `surface` is the drawn (or aimed) object of the node. Marks are cut from its triangles. */
  onHit(node:ResourceNode,point:Vec3,weakSpot:boolean,depleted:boolean,normal?:THREE.Vector3,surface?:THREE.Object3D|null):void{
    this.hitMark(point,node.kind,weakSpot,normal,depleted?null:surface);
    if(depleted){this.removeSpot(node.id);return;}
    if(!eligible(node.kind))return;
    // Use the real mesh intersection as the anchor, never a point guessed from the node centre.
    if(!this.spots.has(node.id)||weakSpot)this.placeSpot(node,point,normal,surface);else this.refresh(node,surface);
  }

  /** The rock may have lost the piece the cross was on: put it back on the surface that is there now. */
  refresh(node:ResourceNode,surface?:THREE.Object3D|null):void{
    const spot=this.spots.get(node.id);if(!spot||node.kind==='tree')return;const next=projectToSurface(spot.position,spot.normal,surface);
    if(!next){this.removeSpot(node.id);return;}this.show(spot,node,next.point,next.normal,surface);
  }

  spotPosition(nodeId:string):Vec3|null{
    const spot=this.spots.get(nodeId);return spot?{x:spot.position.x,y:spot.position.y,z:spot.position.z}:null;
  }

  update(dt:number,_camera:THREE.Camera):void{
    let pulse=0;for(const spot of this.spots.values()){spot.age+=dt;pulse=.5+.5*Math.sin(spot.age*5);}
    this.cross.uniforms.pulse!.value=pulse;
    for(let i=this.hitMarks.length-1;i>=0;i--){
      const mark=this.hitMarks[i]!;mark.life-=dt;if(mark.life<=0){this.dropMark(mark);this.hitMarks.splice(i,1);continue;}
      mark.material.uniforms.opacity!.value=mark.life/mark.max*.9;
    }
  }

  clear():void{for(const id of [...this.spots.keys()])this.removeSpot(id);for(const mark of this.hitMarks)this.dropMark(mark);this.hitMarks.length=0;}

  dispose():void{this.clear();this.cross.dispose();}

  private placeSpot(node:ResourceNode,point:Vec3,normal?:THREE.Vector3,surface?:THREE.Object3D|null):void{
    let spot=this.spots.get(node.id);
    if(!spot){const root=new THREE.Mesh(new THREE.BufferGeometry(),this.cross);root.name=`${node.kind} weak spot`;root.renderOrder=7;this.scene.add(root);spot={nodeId:node.id,kind:node.kind as WeakKind,position:new THREE.Vector3(),normal:new THREE.Vector3(0,1,0),root,sequence:0,age:0};this.spots.set(node.id,spot);}else spot.sequence++;
    const seed=hash(`${node.id}:${spot.sequence}`),angle=unit(seed,1)*Math.PI*2,facing=normal?.clone().normalize()??new THREE.Vector3(0,1,0);
    // Later weak points stay close to the successful strike on the same visible side.
    const offset=spot.sequence===0?0:(.07+unit(seed,2)*.04)*Math.max(.72,node.scale),tangent=new THREE.Vector3(Math.cos(angle),0,Math.sin(angle));
    if(normal){tangent.addScaledVector(facing,-tangent.dot(facing));if(tangent.lengthSq()<1e-6)tangent.set(1,0,0).addScaledVector(facing,-facing.x);tangent.normalize();}
    const target=new THREE.Vector3(point.x,point.y,point.z).addScaledVector(tangent,offset),on=projectToSurface(target,facing,surface);
    this.show(spot,node,on?.point??target,on?.normal??facing,surface);spot.age=0;
  }

  private show(spot:Spot,node:ResourceNode,point:THREE.Vector3,normal:THREE.Vector3,surface?:THREE.Object3D|null):void{
    spot.root.geometry.dispose();spot.root.geometry=surfaceMarkGeometry(point,normal,(node.kind==='tree'?.27:.32)*Math.max(.8,Math.min(1.25,node.scale)),surface);
    spot.normal.copy(normal);spot.position.copy(point).addScaledVector(normal,.012);
  }

  private hitMark(point:Vec3,kind:ResourceNode['kind'],strong:boolean,normal?:THREE.Vector3,surface?:THREE.Object3D|null):void{
    if(!normal)return;
    const color=kind==='tree'||kind==='wood'?(strong?0xffd6a1:0xe7bf88):(kind==='sulfur'?(strong?0xffef6b:0xd6c856):kind==='hqmetal'?(strong?0xd9f3f6:0x9db8bd):kind==='metal'?(strong?0xffc28f:0xbd8b68):0xe3e1d7);
    const material=surfaceMarkMaterial(color,false),root=new THREE.Mesh(surfaceMarkGeometry(new THREE.Vector3(point.x,point.y,point.z),normal,strong?.42:.3,surface),material);root.name='Gathering hit mark';root.renderOrder=6;this.scene.add(root);
    this.hitMarks.push({root,material,life:strong?.42:.28,max:strong?.42:.28});
  }

  private dropMark(mark:HitMark):void{mark.root.removeFromParent();mark.root.geometry.dispose();mark.material.dispose();}
  private removeSpot(id:string):void{const spot=this.spots.get(id);if(!spot)return;spot.root.removeFromParent();spot.root.geometry.dispose();this.spots.delete(id);}
}
