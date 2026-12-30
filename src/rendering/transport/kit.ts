import {batched} from '../batched';
import * as THREE from 'three';
import type {CollisionBox} from '../../physics/PhysicsWorld';
import type {Vec3} from '../../core/types';

/** Surfaces of `V4SurfaceLibrary` used by roads and railways. */
export type KitSlot='concrete'|'wood'|'planks'|'steel'|'rust'|'enamel'|'sheet'|'glass'|'glow'|'plastic'|'stone'|'gravel'|'canvas'|/** Open steel floor: seen through between its bars. Only the oil rigs have a material for it. */'grating';
type Tint=readonly [number,number,number];
interface Part{/** Corners of narrow tops (1: kerbs, steps, copings, water does not stand there) and twice the pattern of a station. */dry:number[];pos:number[];nor:number[];uv:number[];col:number[];index:number[]}
/** Metres to which small pieces are drawn: something of 0.8 m is seven points high there on a full HD screen. */
const NEAR=[[.8,110],[1.5,190]] as const;
const CELL=96,SMALL=32,WHITE:Tint=[1,1,1],a=new THREE.Vector3(),b=new THREE.Vector3(),n=new THREE.Vector3();
const BOX=new THREE.Box3();
const CORNERS=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]] as const,FACES=[[1,0,3,2],[4,5,6,7],[0,4,7,3],[5,1,2,6],[3,7,6,2],[0,1,5,4]] as const;

/** Steady light as red, green and blue, then what changes: light of a faltering tube, its phase, share of daylight. */
export type UnderLight=readonly [number,number,number,number,number,number,/** Station whose switch this light obeys, and as the fraction how much of it. */number?];
/** Collects simple shapes into few meshes: one for every surface in every square of the island. Texture coordinates are metres.
 * With `wide` the squares of one surface become one draw and small pieces are left out in the distance; `showKit` chooses them. */
export class Kit{
  constructor(private readonly wide=false){}/** Distance to which the piece being made is drawn; 0 always. */private reach=0;private held=false;
  readonly solids:CollisionBox[]=[];/** Light that reaches a point under the ground; kept in the shape because no sun and sky get there. */light:((p:THREE.Vector3,normal:THREE.Vector3,slot:KitSlot)=>UnderLight)|null=null;/** Colours that carry a pattern of a station, by the very object that is passed: 1 to 4. Goes into the mark below. */looks=new Map<Tint,number>();/** Narrow tops get a mark in that light. Only the material of the metro reads it; for any other it would be bright green light. */marks=false;/** Which pattern `tint` has. */private pattern(tint:unknown):number{return this.looks.get(tint as Tint)??0;}private readonly parts=new Map<string,Part>();
  private part(slot:KitSlot,x:number,z:number):Part{const c=this.reach?SMALL:CELL,key=`${slot}|${this.reach}|${Math.floor(x/c)},${Math.floor(z/c)}`;let part=this.parts.get(key);if(!part)this.parts.set(key,part={dry:[],pos:[],nor:[],uv:[],col:[],index:[]});return part;}
  private size(metres:number):void{if(this.wide&&!this.held)this.reach=NEAR.find(n=>metres<n[0])?.[1]??0;}
  /** Everything made by `make` is drawn only to this distance. */
  within(metres:number,make:()=>void):void{if(!this.wide)return make();this.held=true;this.reach=metres;try{make();}finally{this.held=false;this.reach=0;}}
  /** Four corners in turn, seen from the front. */
  quad(slot:KitSlot,p:readonly THREE.Vector3[],tint:Tint=WHITE,uv?:readonly (readonly [number,number])[]):void{
    a.subVectors(p[1]!,p[0]!);b.subVectors(p[3]!,p[0]!);const w=a.length(),h=b.length();n.crossVectors(a,b);if(n.lengthSq()<1e-10){a.subVectors(p[2]!,p[1]!);n.crossVectors(b,a).negate();}n.normalize();
    const part=this.part(slot,p[0]!.x,p[0]!.z),at=part.pos.length/3,off=(p[0]!.x*.37+p[0]!.z*.73+p[0]!.y)%7;const narrow=(n.y>.85&&Math.min(w,h)<.9?1:0)+2*this.pattern(tint);p.forEach((v,i)=>{part.dry[part.pos.length/3]=narrow;part.pos.push(v.x,v.y,v.z);part.nor.push(n.x,n.y,n.z);part.col.push(...tint);const t=uv?.[i];part.uv.push(t?t[0]:(i===1||i===2?w:0)+off,t?t[1]:(i>1?h:0)+off*.5);});part.index.push(at,at+1,at+2,at,at+2,at+3);
  }
  /** A box in the frame of `m`, centred; `skip` leaves out faces: 0 back, 1 front, 2 left, 3 right, 4 top, 5 bottom. */
  box(slot:KitSlot,m:THREE.Matrix4,size:readonly [number,number,number],tint:Tint=WHITE,skip:readonly number[]=[]):void{
    this.size(Math.hypot(...size));const p=CORNERS.map(c=>new THREE.Vector3(c[0]*size[0]/2,c[1]*size[1]/2,c[2]*size[2]/2).applyMatrix4(m));FACES.forEach((f,i)=>{if(!skip.includes(i))this.quad(slot,f.map(k=>p[k]!),tint);});this.size(Infinity);
  }
  /** A round post or pipe along the Y axis of `m`, from 0 to `length`. */
  tube(slot:KitSlot,m:THREE.Matrix4,r0:number,r1:number,length:number,sides=8,tint:Tint=WHITE,caps=true):void{
    this.size(Math.max(length,r0*2,r1*2));const part=this.part(slot,m.elements[12]!,m.elements[14]!),at=part.pos.length/3,normal=new THREE.Matrix3().getNormalMatrix(m);
    for(let i=0;i<=sides;i++){const t=i/sides*Math.PI*2,c=Math.cos(t),s=Math.sin(t);for(const end of [0,1]){a.set(c*(end?r1:r0),end*length,s*(end?r1:r0)).applyMatrix4(m);n.set(c,(r0-r1)/length,s).applyMatrix3(normal).normalize();part.pos.push(a.x,a.y,a.z);part.nor.push(n.x,n.y,n.z);part.col.push(...tint);part.uv.push(i/sides*Math.PI*2*Math.max(r0,r1),end*length);}
      if(i){const q=at+i*2;part.index.push(q-2,q-1,q+1,q-2,q+1,q);}}
    if(caps)for(const end of [0,1]){const r=end?r1:r0,c0=part.pos.length/3;a.set(0,end*length,0).applyMatrix4(m);n.set(0,end?1:-1,0).applyMatrix3(normal).normalize();part.pos.push(a.x,a.y,a.z);part.nor.push(n.x,n.y,n.z);part.col.push(...tint);part.uv.push(0,0);for(let i=0;i<=sides;i++){const t=i/sides*Math.PI*2;a.set(Math.cos(t)*r,end*length,Math.sin(t)*r).applyMatrix4(m);part.pos.push(a.x,a.y,a.z);part.nor.push(n.x,n.y,n.z);part.col.push(...tint);part.uv.push(Math.cos(t)*r,Math.sin(t)*r);if(i)part.index.push(...(end?[c0,c0+i+1,c0+i]:[c0,c0+i,c0+i+1]));}}
    this.size(Infinity);
  }
  /** Joins rings of points into a skin. Each ring runs the same way round; `closed` joins its last point to the first. Faces keep hard edges across the ring and are smooth along it. */
  loft(slot:KitSlot,rings:readonly (readonly THREE.Vector3[])[],closed:boolean,tint:Tint|((ring:number,edge:number)=>Tint)=WHITE,step=1,/** Picture turned a quarter, so that rows of tiles run along the way. */turned=false,/** Metres of the whole way at the first and the last ring: pieces made one after another then share one picture. */way?:readonly [number,number]):void{
    if(this.wide)this.size(BOX.setFromPoints(rings.flat()).getSize(a).length());const k=rings[0]!.length,edges=closed?k:k-1;for(let e=0;e<edges;e++){let along=way?way[0]:0;for(let r=1;r<rings.length;r++){const p=rings[r-1]!,q=rings[r]!,p0=p[e]!,p1=p[(e+1)%k]!,q0=q[e]!,q1=q[(e+1)%k]!,part=this.part(slot,p0.x,p0.z),at=part.pos.length/3,wide=p0.distanceTo(p1),length=(p0.distanceTo(q0)+p1.distanceTo(q1))/2,long=way?(way[1]-way[0])/(rings.length-1):length;
      if(length>1e-5&&wide>1e-5){const face=(r0:number)=>{const s=rings[Math.max(0,r0-1)]!,t=rings[Math.min(rings.length-1,r0+1)]!;a.subVectors(rings[r0]![(e+1)%k]!,rings[r0]![e]!);b.subVectors(t[e]!,s[e]!);return n.crossVectors(a,b).normalize();};const n0=face(r-1).clone(),n1=face(r).clone(),c=typeof tint==='function'?tint(r-1,e):tint,mark=2*this.pattern(c);
        for(const [v,m,s,t] of [[p0,n0,0,along],[p1,n0,wide,along],[q1,n1,wide,along+long],[q0,n1,0,along+long]] as const){if(mark)part.dry[part.pos.length/3]=mark;part.pos.push(v.x,v.y,v.z);part.nor.push(m.x,m.y,m.z);part.col.push(...c);turned?part.uv.push(t*step,s*step):part.uv.push(s*step,t*step);}part.index.push(at,at+1,at+2,at,at+2,at+3);}
      along+=long;}}
    this.size(Infinity);
  }
  /** Solid piece with the corners of a box. */
  solid(m:THREE.Matrix4,size:readonly [number,number,number],open=false):void{this.hull(CORNERS.map(c=>new THREE.Vector3(c[0]*size[0]/2,c[1]*size[1]/2,c[2]*size[2]/2).applyMatrix4(m)),open);}
  /** Solids added now are of timber: a shot throws splinters, not sparks. */
  timber=false;
  /** `open`: bars that shots fly through. */
  hull(points:readonly THREE.Vector3[],open=false):void{const box=new THREE.Box3().setFromPoints(points as THREE.Vector3[]),c=box.getCenter(a),s=box.getSize(b);this.solids.push({position:{x:c.x,y:c.y,z:c.z},halfExtents:{x:s.x/2,y:s.y/2,z:s.z/2},hulls:[new Float32Array(points.flatMap(p=>[p.x,p.y,p.z]))],...(open?{open}:{}),...(this.timber?{timber:true}:{})});}
  /** Meshes named for `V4SurfaceLibrary.apply`. */
  build(name:string):THREE.Group{const steps=this.steps(name);for(;;){const s=steps.next();if(s.done)return s.value;}}
  /** The same in small pieces, for things that are built while somebody plays. */
  *steps(name:string):Generator<undefined,THREE.Group>{
    const root=new THREE.Group(),pieces=new Map<KitSlot,{g:THREE.BufferGeometry;reach:number}[]>();root.name=name;
    const add=(mesh:THREE.Mesh,slot:string)=>{mesh.name=`${name}__lod0__${slot}`;mesh.castShadow=slot!=='glass'&&slot!=='glow';mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;root.add(mesh);};
    for(const [key,part] of this.parts){const [slot,reach]=key.split('|') as [KitSlot,string],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(part.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(part.nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(part.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(part.col,3));g.setIndex(part.index);
      if(this.light)yield*lightSteps(g,part.pos,part.nor,(p,m)=>this.light!(p,m,slot),this.marks?part.dry:[]);
      if(!this.wide){add(new THREE.Mesh(g,new THREE.MeshStandardMaterial()),slot);continue;}const list=pieces.get(slot),piece={g,reach:Number(reach)};if(list)list.push(piece);else pieces.set(slot,[piece]);}
    // One draw for a surface: the squares of the island are pieces of one batch and still leave the picture one by one.
    for(const [slot,list] of pieces){const sum=(f:(g:THREE.BufferGeometry)=>number)=>list.reduce((n,p)=>n+f(p.g),0),mesh=batched(list.length,sum(g=>g.getAttribute('position').count),sum(g=>g.index!.count),new THREE.MeshStandardMaterial()),cells:KitCell[]=[];
      for(const {g,reach} of list){const id=mesh.addInstance(mesh.addGeometry(g));if(reach){g.computeBoundingBox();const {min,max}=g.boundingBox!;cells.push({id,reach,x0:min.x,x1:max.x,z0:min.z,z1:max.z});}g.dispose();}
      mesh.computeBoundingSphere();mesh.computeBoundingBox();mesh.userData.cells=cells;add(mesh,slot);}
    this.parts.clear();return root;
  }
  get triangles():number{let t=0;for(const part of this.parts.values())t+=part.index.length/3;return t;}
}
interface KitCell{id:number;reach:number;x0:number;x1:number;z0:number;z1:number}
/** Leaves small pieces out where they would be a few points on the screen. `zoom` is 1 for the usual view and more through field glasses. */
export function showKit(root:THREE.Group,x:number,z:number,zoom=1):void{
  for(const mesh of root.children)if(mesh instanceof THREE.BatchedMesh)for(const c of mesh.userData.cells as KitCell[]){const near=Math.hypot(Math.max(c.x0-x,0,x-c.x1),Math.max(c.z0-z,0,z-c.z1))<c.reach*zoom;if(mesh.getVisibleAt(c.id)!==near)mesh.setVisibleAt(c.id,near);}
}
/** Writes the light below the ground into a shape. */
export function lightShape(g:THREE.BufferGeometry,pos:readonly number[],nor:readonly number[],light:(p:THREE.Vector3,normal:THREE.Vector3)=>UnderLight,dry:readonly number[]=[]):void{const steps=lightSteps(g,pos,nor,light,dry);while(!steps.next().done);}
function*lightSteps(g:THREE.BufferGeometry,pos:readonly number[],nor:readonly number[],light:(p:THREE.Vector3,normal:THREE.Vector3)=>UnderLight,dry:readonly number[]):Generator<undefined,void>{
  const bake=new Float32Array(pos.length),live=new Float32Array(pos.length),zone=new Float32Array(pos.length/3),p=new THREE.Vector3(),m=new THREE.Vector3();for(let i=0;i<pos.length;i+=3){if(i%1200===1197)yield;const l=light(p.fromArray(pos,i),m.fromArray(nor,i));for(let k=0;k<3;k++){bake[i+k]=l[k]!;live[i+k]=l[k+3] as number;}zone[i/3]=l[6]??0;/* phases stay below 1, so the whole number is free for this mark */if(dry[i/3])live[i+1]=live[i+1]!+2*dry[i/3]!;}
  g.setAttribute('bake',new THREE.BufferAttribute(bake,3));g.setAttribute('live',new THREE.BufferAttribute(live,3));g.setAttribute('zone',new THREE.BufferAttribute(zone,1));
}
/** Frame of a thing standing at a place: turned by `yaw`, its front along +Z. */
export function frame(x:number,y:number,z:number,yaw=0,pitch=0,roll=0):THREE.Matrix4{return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z);}
export const within=(m:THREE.Matrix4,x:number,y:number,z:number,yaw=0,pitch=0,roll=0):THREE.Matrix4=>m.clone().multiply(frame(x,y,z,yaw,pitch,roll));
export interface Station{p:Vec3;/** Level direction of the way. */dx:number;dz:number;/** To its right. */sx:number;sz:number;yaw:number}
/** Direction of a way at each of its points. */
export function stations(points:readonly Vec3[],closed=false):Station[]{const k=points.length;return points.map((p,i)=>{const q=closed?points[(i+k-1)%k]!:points[Math.max(0,i-1)]!,r=closed?points[(i+1)%k]!:points[Math.min(k-1,i+1)]!,l=Math.hypot(r.x-q.x,r.z-q.z)||1,dx=(r.x-q.x)/l,dz=(r.z-q.z)/l;return{p,dx,dz,sx:-dz,sz:dx,yaw:Math.atan2(dx,dz)};});}
export const beside=(s:Station,side:number,up:number):THREE.Vector3=>new THREE.Vector3(s.p.x+s.sx*side,s.p.y+up,s.p.z+s.sz*side);
