import * as THREE from 'three';
import type {CollisionBox} from '../physics/PhysicsWorld';

/** Visible height in metres from which a drawn thing is solid. The character steps over up to 0.56 m, so low ones only lift the foot. */
export const SOLID_FROM=.17,OBSTACLE_FROM=.56;
const DIRECTIONS:THREE.Vector3[]=Array.from({length:44},(_,i)=>{const y=1-2*(i+.5)/44,r=Math.sqrt(1-y*y),a=i*2.399963;return new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);});

const FLAT=Float64Array.from(DIRECTIONS.flatMap(d=>[d.x,d.y,d.z]));
/** Corners of a model, each place once: a drawn rock repeats most of them for its normals, and the same rock lies on the island many times. */
const corners=new WeakMap<THREE.BufferAttribute|THREE.InterleavedBufferAttribute,{version:number;points:Float64Array}>();
function cornersOf(geometry:THREE.BufferGeometry):Float64Array{
  const position=geometry.getAttribute('position'),version=(position as THREE.BufferAttribute).version??0,known=corners.get(position);if(known?.version===version)return known.points;
  const seen=new Map<number,Map<number,Set<number>>>(),out:number[]=[];
  for(let i=0;i<position.count;i++){const x=position.getX(i),y=position.getY(i),z=position.getZ(i);let row=seen.get(x);if(!row)seen.set(x,row=new Map());let set=row.get(y);if(!set)row.set(y,set=new Set());if(!set.has(z)){set.add(z);out.push(x,y,z);}}
  const points=Float64Array.from(out);corners.set(position,{version,points});return points;
}
/** The outline of a drawn shape as one convex piece: its farthest corners in 44 directions, in world space. */
export function hullOf(geometry:THREE.BufferGeometry,matrix:THREE.Matrix4):Float32Array{
  const local=cornersOf(geometry),count=local.length/3,points=new Float32Array(count*3),p=new THREE.Vector3(),n=DIRECTIONS.length,best=new Float64Array(n).fill(-Infinity),at=new Int32Array(n);
  for(let i=0;i<count;i++){p.fromArray(local,i*3).applyMatrix4(matrix);p.toArray(points,i*3);}
  // Directions are taken around the shape's own size, or a flat rock would keep only its rim.
  const box=new THREE.Box3().setFromArray(points),size=box.getSize(new THREE.Vector3()).clampScalar(.02,1e6);
  for(let i=0;i<count;i++){const x=points[i*3]!/size.x,y=points[i*3+1]!/size.y,z=points[i*3+2]!/size.z;for(let k=0;k<n;k++){const value=FLAT[k*3]!*x+FLAT[k*3+1]!*y+FLAT[k*3+2]!*z;if(value>best[k]!){best[k]=value;at[k]=i;}}}
  const used=[...new Set(at)],out=new Float32Array(used.length*3);used.forEach((index,k)=>{out[k*3]=points[index*3]!;out[k*3+1]=points[index*3+1]!;out[k*3+2]=points[index*3+2]!;});return out;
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

/** Thinner wood than this gives way: twigs never stop anybody. Metres, at the scale of the model. */
export const TWIG=.05;
/**
 * Solid pieces of a trunk with its branches. Every separate part of the model (trunk, branch stub, root) is cut along its own length, so a
 * bent or tapered log keeps its shape instead of getting one box; a thin part is left out. Points are in the space of the model.
 */
export function woodPieces(geometry:THREE.BufferGeometry,length=.9,thin=TWIG):Float32Array[]{
  const position=geometry.getAttribute('position'),index=geometry.index,count=index?.count??position.count,parent:number[]=[],ids=new Map<string,number>(),points:THREE.Vector3[]=[],corner=new Array<number>(count);
  const root=(i:number):number=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]!]!;return i;};
  for(let k=0;k<count;k++){const i=index?index.getX(k):k,x=position.getX(i),y=position.getY(i),z=position.getZ(i),key=`${Math.round(x*2000)},${Math.round(y*2000)},${Math.round(z*2000)}`;let id=ids.get(key);if(id===undefined){id=points.length;ids.set(key,id);points.push(new THREE.Vector3(x,y,z));parent.push(id);}corner[k]=id;}
  for(let k=0;k+2<count;k+=3){const a=root(corner[k]!);parent[root(corner[k+1]!)]=a;parent[root(corner[k+2]!)]=a;}
  const parts=new Map<number,number[]>();for(let k=0;k+2<count;k+=3){const r=root(corner[k]!),list=parts.get(r);if(list)list.push(k);else parts.set(r,[k]);}
  const out:Float32Array[]=[],centre=new THREE.Vector3(),axis=new THREE.Vector3(),p=new THREE.Vector3();
  for(const triangles of parts.values()){
    const own=[...new Set(triangles.flatMap(k=>[corner[k]!,corner[k+1]!,corner[k+2]!]))];if(own.length<4)continue;
    // The long axis: farthest point from the middle, then farthest from that one.
    centre.set(0,0,0);for(const i of own)centre.add(points[i]!);centre.multiplyScalar(1/own.length);const far=(from:THREE.Vector3)=>points[own.reduce((best,i)=>points[i]!.distanceToSquared(from)>points[best]!.distanceToSquared(from)?i:best,own[0]!)]!,start=far(centre),end=far(start);axis.copy(end).sub(start);const full=axis.length();if(full<.12)continue;axis.multiplyScalar(1/full);
    const slices=Math.max(1,Math.round(full/length)),sets=Array.from({length:slices},()=>[] as THREE.Vector3[]),along=(v:THREE.Vector3)=>p.copy(v).sub(start).dot(axis),put=(v:THREE.Vector3,t:number)=>{const s=t/full*slices,i=Math.min(slices-1,Math.max(0,Math.floor(s)));sets[i]!.push(v);if(i>0&&s-i<1e-6)sets[i-1]!.push(v);};
    for(const i of own)put(points[i]!,along(points[i]!));
    for(const k of triangles)for(let e=0;e<3;e++){const a=points[corner[k+e]!]!,b=points[corner[k+(e+1)%3]!]!,ta=along(a),tb=along(b);for(let cut=1;cut<slices;cut++){const t=cut*full/slices;if((ta-t)*(tb-t)<0){const v=a.clone().lerp(b,(t-ta)/(tb-ta));sets[cut-1]!.push(v);sets[cut]!.push(v);}}}
    for(const set of sets){if(set.length<4)continue;const middle=set.reduce((sum,v)=>sum.add(v),new THREE.Vector3()).multiplyScalar(1/set.length);let width=0;for(const v of set){const d=v.clone().sub(middle);width+=d.addScaledVector(axis,-d.dot(axis)).length();}if(width/set.length*2<thin)continue;
      const flat=new Float32Array(set.length*3);set.forEach((v,i)=>v.toArray(flat,i*3));const cloud=new THREE.BufferGeometry();cloud.setAttribute('position',new THREE.BufferAttribute(flat,3));out.push(hullOf(cloud,new THREE.Matrix4()));cloud.dispose();}
  }
  return out;
}
/** Places local pieces in the world as one solid; null when nothing of it rises above `from`. */
export function placePieces(pieces:readonly Float32Array[],matrix:THREE.Matrix4,heightAt:(x:number,z:number)=>number,from=SOLID_FROM):CollisionBox|null{
  const box=new THREE.Box3(),p=new THREE.Vector3(),hulls:Float32Array[]=[];
  for(const piece of pieces){const hull=new Float32Array(piece.length);let up=-Infinity;for(let i=0;i<piece.length;i+=3){p.fromArray(piece,i).applyMatrix4(matrix).toArray(hull,i);up=Math.max(up,p.y-heightAt(p.x,p.z));}if(up<from)continue;hulls.push(hull);for(let i=0;i<hull.length;i+=3)box.expandByPoint(p.fromArray(hull,i));}
  if(!hulls.length)return null;const c=box.getCenter(new THREE.Vector3()),h=box.getSize(new THREE.Vector3()).multiplyScalar(.5);return{position:{x:c.x,y:c.y,z:c.z},halfExtents:{x:h.x,y:h.y,z:h.z},hulls};
}
