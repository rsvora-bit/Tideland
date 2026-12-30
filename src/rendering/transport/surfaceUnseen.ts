import * as THREE from 'three';
import {deepTurns} from '../../world/deepRail';
import {RAIL_STEP,type RailLine} from '../../world/transport';
import type {Vec3} from '../../core/types';

/** Metres round an entrance in which its stairs may let the eye out. */
const NEAR=70;
/** Is an eye inside the deep metro past the first turn of every stairway near it? Then no line of sight leads out to the surface. */
export function pastTheStairs(line:RailLine,eye:Vec3):boolean{
  const n=line.points.length;for(const stop of line.stops){const e=stop.entrance;if(!e||Math.hypot(e.x-eye.x,e.z-eye.z)>NEAR)continue;const low=line.points[Math.round(stop.at/RAIL_STEP)%n]!.y+1,{turns,rise}=deepTurns(e.y-low);
    /* a deep station below an older one begins behind the walls of that one */if(eye.y<e.y-(stop.link?2:turns>1?rise+1:Infinity))continue;return false;}
  return true;
}
/** Parts of the scene on the surface, by name; the island itself is taken apart below. */
const ABOVE=new Set(['Landmark sites','Fresh water','Harbor crane','Landscape horizon','Critters','Ambient birds','Doors and glass of the sites']);
/**
 * Leaves the surface out of the picture and out of its shadows while `unseen` says that nobody can see it. Only drawing is spared: solids, animals,
 * weather and sounds go on, and every object keeps the visibility its owner gave it.
 */
export function leaveOutTheSurface(scene:THREE.Scene,island:()=>{root:THREE.Object3D;transport:THREE.Object3D|undefined}|null,unseen:()=>boolean):void{
  const before=scene.onBeforeRender,after=scene.onAfterRender,hidden:THREE.Object3D[]=[],lit=new WeakMap<THREE.Object3D,boolean>();let list:THREE.Object3D[]=[],age=0;
  /* a light that goes would make every shader anew */
  const dark=(o:THREE.Object3D):boolean=>{let known=lit.get(o);if(known===undefined){known=false;o.traverse(q=>{if(q instanceof THREE.Light)known=true;});lit.set(o,known);}return!known;};
  const collect=():THREE.Object3D[]=>{const out:THREE.Object3D[]=[],at=island();for(const o of scene.children){if(ABOVE.has(o.name)||o.name.startsWith('Oil rig'))out.push(o);else if(o.name==='')for(const q of o.children)if(ABOVE.has(q.name))out.push(q);}
    if(at)for(const o of at.root.children)if(o!==at.transport)out.push(o);else for(const q of o.children)if(q.name.startsWith('roads__'))out.push(q);return out.filter(dark);};
  const giveBack=():void=>{for(const o of hidden)o.visible=true;hidden.length=0;};
  scene.onBeforeRender=(renderer,s,camera,geometry,material,group)=>{before.call(scene,renderer,s,camera,geometry,material,group);giveBack();if(!(camera as THREE.PerspectiveCamera).isPerspectiveCamera||!unseen()){age=0;return;}
    if(age++%90===0)list=collect();for(const o of list)if(o.visible){o.visible=false;hidden.push(o);}};
  scene.onAfterRender=(...all)=>{giveBack();after.apply(scene,all);};
}
