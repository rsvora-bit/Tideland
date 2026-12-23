import * as THREE from 'three';
import type {CollisionBox} from '../physics/PhysicsWorld';

/** Visible height in metres from which a drawn thing is solid. The character steps over up to 0.56 m, so low ones only lift the foot. */
export const SOLID_FROM=.17,OBSTACLE_FROM=.56;
const DIRECTIONS:THREE.Vector3[]=Array.from({length:44},(_,i)=>{const y=1-2*(i+.5)/44,r=Math.sqrt(1-y*y),a=i*2.399963;return new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);});

/** The outline of a drawn shape as one convex piece: its farthest corners in 44 directions, in world space. */
export function hullOf(geometry:THREE.BufferGeometry,matrix:THREE.Matrix4):Float32Array{
  const position=geometry.getAttribute('position'),count=position.count,points=new Float32Array(count*3),p=new THREE.Vector3(),best=DIRECTIONS.map(()=>({value:-Infinity,index:0}));
  for(let i=0;i<count;i++){p.fromBufferAttribute(position,i).applyMatrix4(matrix);p.toArray(points,i*3);}
  // Directions are taken around the shape's own size, or a flat rock would keep only its rim.
  const box=new THREE.Box3().setFromArray(points),size=box.getSize(new THREE.Vector3()).clampScalar(.02,1e6);
  for(let i=0;i<count;i++){const x=points[i*3]!/size.x,y=points[i*3+1]!/size.y,z=points[i*3+2]!/size.z;for(let k=0;k<DIRECTIONS.length;k++){const d=DIRECTIONS[k]!,value=d.x*x+d.y*y+d.z*z;if(value>best[k]!.value){best[k]!.value=value;best[k]!.index=i;}}}
  const used=[...new Set(best.map(entry=>entry.index))],out=new Float32Array(used.length*3);used.forEach((index,k)=>{out[k*3]=points[index*3]!;out[k*3+1]=points[index*3+1]!;out[k*3+2]=points[index*3+2]!;});return out;
}
/** Box around a convex piece, for quick overlap tests. */
export function hullBox(hull:Float32Array):Pick<CollisionBox,'position'|'halfExtents'>{const box=new THREE.Box3().setFromArray(hull),c=box.getCenter(new THREE.Vector3()),h=box.getSize(new THREE.Vector3()).multiplyScalar(.5);return{position:{x:c.x,y:c.y,z:c.z},halfExtents:{x:h.x,y:h.y,z:h.z}};}
/** Solid shape of a drawn mesh, or null when it hardly rises above the ground. */
export function solidOf(geometry:THREE.BufferGeometry,matrix:THREE.Matrix4,heightAt:(x:number,z:number)=>number,from=SOLID_FROM):CollisionBox|null{
  const hull=hullOf(geometry,matrix),box=hullBox(hull);if(hull.length<12||box.position.y+box.halfExtents.y-heightAt(box.position.x,box.position.z)<from)return null;return{...box,hulls:[hull]};
}

/** Discs on the ground that other things must keep clear of. */
export class Clearance {
  private readonly cells=new Map<string,{x:number;z:number;r:number}[]>();private static readonly SIZE=8;
  add(x:number,z:number,r:number):void{const s=Clearance.SIZE,reach=r+3;for(let i=Math.floor((x-reach)/s);i<=Math.floor((x+reach)/s);i++)for(let k=Math.floor((z-reach)/s);k<=Math.floor((z+reach)/s);k++){const key=`${i},${k}`,list=this.cells.get(key),disc={x,z,r};if(list)list.push(disc);else this.cells.set(key,[disc]);}}
  /** `margin` up to 3 m. */
  free(x:number,z:number,margin:number):boolean{return !(this.cells.get(`${Math.floor(x/Clearance.SIZE)},${Math.floor(z/Clearance.SIZE)}`)??[]).some(d=>Math.hypot(d.x-x,d.z-z)<d.r+margin);}
  /** The nearest free place around a point; null when there is none within `reach`. */
  nearest(x:number,z:number,margin:number,allowed:(x:number,z:number)=>boolean,reach=6):{x:number;z:number}|null{
    if(this.free(x,z,margin))return{x,z};for(let r=.4;r<=reach;r+=.4)for(let i=0;i<14;i++){const a=i/14*Math.PI*2+r*1.7,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(this.free(px,pz,margin)&&allowed(px,pz))return{x:px,z:pz};}return null;
  }
}
