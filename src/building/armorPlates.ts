import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BUILD} from '../config/balance';
import type {PieceType} from '../core/types';
import {HATCH,isTriangle,opens,outline,pieceHeight,RAMP_FOOT,RISE,solidBoxes,STEPS,WINDOW} from './shapes';

/**
 * The armoured look of every building piece: a dark core in red primer, overlapping plates with cut corners, bolts and a heavy frame.
 * It is built from the same solid boxes as the collision, so the two can never part. Names and surfaces follow the packed models:
 * `<piece>_armored__lod0__<slot>`, texture coordinates in metres, colours in the vertices.
 */
type P2=readonly [number,number];type RGB=readonly [number,number,number];
const PRIMER:RGB=[.20,.060,.035],PLATE:RGB=[.110,.128,.140],FRAME:RGB=[.42,.44,.46],BOLT:RGB=[.95,.92,.84];
const DOOR=[BUILD.DOOR_WIDTH,BUILD.DOOR_HEIGHT] as const;
class Mesher {
  private readonly at:number[]=[];private readonly out:number[]=[];private readonly uv:number[]=[];private readonly tint:number[]=[];
  /** Flat convex face; its points go round against the clock when seen from outside. */
  face(points:readonly THREE.Vector3[],colour:RGB,shade=1):void{
    const n=new THREE.Vector3().subVectors(points[1]!,points[0]!).cross(new THREE.Vector3().subVectors(points[2]!,points[0]!)).normalize(),ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
    for(let i=1;i<points.length-1;i++)for(const p of [points[0]!,points[i]!,points[i+1]!]){this.at.push(p.x,p.y,p.z);this.out.push(n.x,n.y,n.z);this.uv.push(ax>ay&&ax>az?p.z:p.x,ay>=ax&&ay>=az?p.z:p.y);this.tint.push(...colour.map(c=>Math.round(Math.min(1,c*shade)*255)),255);}
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,colour:RGB,shade=1):void{
    const c=(i:number,j:number,k:number)=>new THREE.Vector3(x+i*w/2,y+j*h/2,z+k*d/2);
    for(const [a,b,e,f] of [[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]] as const)this.face([a,b,e,f].map(p=>c(p[0],p[1],p[2])),colour,shade);
  }
  geometry():THREE.BufferGeometry|null{
    if(!this.at.length)return null;const g=new THREE.BufferGeometry(),n=this.at.length/3;g.setAttribute('position',new THREE.Float32BufferAttribute(this.at,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.out,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(this.tint),4,true));g.setIndex(Array.from({length:n},(_,i)=>i));return g;
  }
}
/** Turns a place on a face (along u, along v, out of it) into the space of the piece. */
type Frame=(u:number,v:number,n:number)=>THREE.Vector3;
const inset=(points:readonly P2[],by:number):P2[]=>points.map((p,i)=>{const a=points[(i+points.length-1)%points.length]!,b=points[(i+1)%points.length]!,edge=(q:P2,r:P2)=>{const x=r[0]-q[0],y=r[1]-q[1],l=Math.hypot(x,y);return [-y/l,x/l] as const;},m=edge(a,p),n=edge(p,b),k=by/(1+m[0]*n[0]+m[1]*n[1]);return [p[0]+(m[0]+n[0])*k,p[1]+(m[1]+n[1])*k] as const;});
/** Cuts the corners off, so that a plate reads as armour and not as a tile. */
const cut=(points:readonly P2[],by:number):P2[]=>points.flatMap((p,i)=>{const toward=(q:P2):P2=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]);return [p[0]+(q[0]-p[0])/l*by,p[1]+(q[1]-p[1])/l*by];};return [toward(points[(i+points.length-1)%points.length]!),toward(points[(i+1)%points.length]!)];});
function plate(skin:Mesher,frame:Frame,points:readonly P2[],thick:number,shade:number):void{
  const edge=cut(points,.055),top=inset(edge,.016);skin.face(top.map(([u,v])=>frame(u,v,thick)),PLATE,shade);
  for(let i=0;i<edge.length;i++){const j=(i+1)%edge.length;skin.face([frame(...edge[i]!,0),frame(...edge[j]!,0),frame(...top[j]!,thick),frame(...top[i]!,thick)],PLATE,shade*1.35);}
}
function bolt(steel:Mesher,frame:Frame,u:number,v:number,from:number):void{
  const ring=(r:number,n:number)=>Array.from({length:6},(_,i)=>frame(u+Math.cos(i*Math.PI/3)*r,v+Math.sin(i*Math.PI/3)*r,n)),low=ring(.024,from),high=ring(.017,from+.012);
  steel.face(high,BOLT);for(let i=0;i<6;i++)steel.face([low[i]!,low[(i+1)%6]!,high[(i+1)%6]!,high[i]!],BOLT,.7);
}
/** A rectangle of plates, w along u and h along v from its middle. */
function plates(skin:Mesher,steel:Mesher,frame:Frame,w:number,h:number,thick:number,bolted:boolean,seed:number):void{
  const cols=Math.max(1,Math.round(w/1.02)),rows=Math.max(1,Math.round(h/1.18)),gap=.018,pw=w/cols,ph=h/rows;
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const u=-w/2+(i+.5)*pw,v=-h/2+(j+.5)*ph,a=pw/2-gap/2,b=ph/2-gap/2;if(a<.02||b<.02)continue;
    const cutBy=Math.min(a,b)<.12?0:1,points:P2[]=[[u-a,v-b],[u+a,v-b],[u+a,v+b],[u-a,v+b]],shade=1+.16*Math.sin(seed*7.3+i*2.1+j*4.7);
    if(cutBy)plate(skin,frame,points,thick,shade);else skin.face(points.map(([x,y])=>frame(x,y,thick)),PLATE,shade);
    if(bolted&&a>.2&&b>.2)for(const x of [-1,1])for(const y of [-1,1])bolt(steel,frame,u+x*(a-.085),v+y*(b-.085),thick);
  }
}
const face=(x:number,y:number,z:number,axis:'x'|'y'|'z',side:1|-1):Frame=>axis==='z'?(u,v,n)=>new THREE.Vector3(x+u*side,y+v,z+n*side):axis==='x'?(u,v,n)=>new THREE.Vector3(x+n*side,y+v,z-u*side):(u,v,n)=>new THREE.Vector3(x+u,y+n*side,z-v*side);
const RAISE=.026;
/** One upright slab with a frame round it and plates on both sides. */
function slab(skin:Mesher,steel:Mesher,x:number,y:number,z:number,w:number,h:number,d:number,seed:number,bar=.075):void{
  steel.box(x,y,z,w-.01,h-.01,d-.05,PRIMER);const b=Math.min(bar,w*.28,h*.28);
  for(const s of [-1,1]){steel.box(x+s*(w-b)/2,y,z,b,h,d+.012,FRAME,.55);steel.box(x,y+s*(h-b)/2,z,w-b*2,b,d+.006,FRAME,.5);}
  for(const s of [-1,1] as const)plates(skin,steel,face(x,y,z+s*(d/2-.025),'z',s),w-b*2-.012,h-b*2-.012,RAISE,true,seed+s);
}
/** A lying slab: walked on from above, seen from below. */
function deck(skin:Mesher,steel:Mesher,x:number,y:number,z:number,w:number,h:number,d:number,seed:number):void{
  steel.box(x,y-.004,z,w,h-.012,d,PRIMER,1.1);
  plates(skin,steel,face(x,y+h/2-.012,z,'y',1),w-.01,d-.01,.012,false,seed);if(w>.5&&d>.5)plates(skin,steel,face(x,y-h/2,z,'y',-1),w-.03,d-.03,.010,true,seed+3);
  if(h>.3)for(const s of [-1,1] as const){plates(skin,steel,face(x,y,z+s*(d/2-.012),'z',s),w-.02,h-.05,.014,true,seed+s);plates(skin,steel,face(x+s*(w/2-.012),y,z,'x',s),d-.02,h-.05,.014,true,seed+s*2);}
}
function wheel(parts:THREE.BufferGeometry[],x:number,y:number,z:number,side:number):void{
  const pieces=[new THREE.TorusGeometry(.115,.014,6,16).translate(0,0,.05),new THREE.CylinderGeometry(.022,.030,.07,8).rotateX(Math.PI/2).translate(0,0,.03),...[0,1,2].map(i=>new THREE.BoxGeometry(.21,.018,.012).translate(0,0,.05).rotateZ(i*Math.PI/3))];
  for(const g of pieces){if(side<0)g.rotateY(Math.PI);g.translate(x,y,z);const n=g.getAttribute('position').count,colour=new Uint8Array(n*4);for(let i=0;i<n;i++)colour.set([150,46,20,255],i*4);g.setAttribute('color',new THREE.BufferAttribute(colour,4,true));if(!g.index)g.setIndex(Array.from({length:n},(_,i)=>i));parts.push(g);}
}
/** Four corners [along z, up] of the side of a flight, drawn as a beam between two widths, with an armour plate on its outer face. */
function flank(skin:Mesher,steel:Mesher,side:readonly P2[],from:number,to:number,out:1|-1):void{
  const at=(x:number,p:P2)=>new THREE.Vector3(x,p[1],p[0]),ring=[...side],lo=Math.min(from,to),hi=Math.max(from,to);
  steel.face([...ring].map(p=>at(hi,p)),PRIMER);steel.face([...ring].reverse().map(p=>at(lo,p)),PRIMER);
  ring.forEach((p,i)=>{const q=ring[(i+1)%ring.length]!;steel.face([at(lo,p),at(lo,q),at(hi,q),at(hi,p)],FRAME,.55);});
  const place=face(out>0?hi:lo,0,0,'x',out),flat=ring.map(([z,y])=>[-z*out,y] as P2);plate(skin,place,inset(out>0?flat:flat.reverse(),.03),.018,1);
}
/** A flight between the floor and a deck: stairs with treads, or a ramp with grip bars. */
function flight(skin:Mesher,steel:Mesher,stairs:boolean):void{
  const S=BUILD.SIZE,w=(S-.24)/2,foot=stairs?0:RAMP_FOOT,head=stairs?RISE:BUILD.FOUNDATION_HEIGHT,deep=stairs?.42:.34,y=(z:number)=>foot+(S/2-z)/S*(head-foot),low=(z:number)=>Math.max(stairs?0:-9,y(z)-deep);
  const bend=stairs?S/2-deep/(head-foot)*S:0,side:P2[]=stairs?[[S/2,0],[S/2,y(S/2)+RISE/STEPS],[-S/2,head],[-S/2,head-deep],[bend,0]]:[[S/2,foot-deep],[S/2,foot],[-S/2,head],[-S/2,low(-S/2)]];
  const ring=[...side].reverse();
  for(const out of [-1,1] as const)flank(skin,steel,ring,out*w,out*(w-.10),out);
  if(stairs){const d=S/STEPS;for(let i=0;i<STEPS;i++){const top=(i+1)*RISE/STEPS,z=S/2-(i+.5)*d;steel.box(0,top-.03,z,w*2-.2,.05,d,FRAME,.6);steel.box(0,top-.03-RISE/STEPS/2,z+d/2-.012,w*2-.2,RISE/STEPS-.05,.02,PRIMER,1.1);plates(skin,steel,face(0,top-.006,z+.012,'y',1),w*2-.24,d-.05,.006,false,i);}}
  else{const a=new THREE.Vector3(0,y(S/2),S/2),b=new THREE.Vector3(0,y(-S/2),-S/2),along=b.clone().sub(a),L=along.length();along.normalize();const up=new THREE.Vector3(1,0,0).cross(along),on:Frame=(u,v,n)=>a.clone().lerp(b,.5).addScaledVector(along,v).addScaledVector(up,n-.012).add(new THREE.Vector3(u,0,0)),under:Frame=(u,v,n)=>on(-u,v,.012-.26-n);
    const k=w-.10;steel.face([on(-k,-L/2,0),on(k,-L/2,0),on(k,L/2,0),on(-k,L/2,0)],PRIMER);steel.face([under(-k,.06-L/2,0),under(k,.06-L/2,0),under(k,L/2-.06,0),under(-k,L/2-.06,0)],PRIMER);plates(skin,steel,on,k*2-.01,L-.02,.012,true,2);
    for(let i=1;i<9;i++){const v=-L/2+i*L/9,h=.012,o=.030;steel.face([on(-k+.12,v-.02,h),on(k-.12,v-.02,h),on(k-.12,v,o),on(-k+.12,v,o)],BOLT,.55);steel.face([on(-k+.12,v,o),on(k-.12,v,o),on(k-.12,v+.02,h),on(-k+.12,v+.02,h)],BOLT,.55);}}
}
/** Geometry of one piece by surface slot. */
export function armoredPiece(piece:PieceType):Record<'enamel'|'steel',THREE.BufferGeometry>{
  const skin=new Mesher(),steel=new Mesher(),more:THREE.BufferGeometry[]=[];
  if(opens(piece)){
    // Leaves are modelled from their hinge, as the packed ones are.
    if(piece==='hatch'){const s=HATCH-.03;deck(skin,steel,0,.005,HATCH/2,s,.06,s,5);}
    else{const door=piece==='door',w=(door?DOOR[0]:WINDOW.WIDTH)-.03,h=(door?DOOR[1]:WINDOW.HEIGHT)-.03,x=(door?DOOR[0]:WINDOW.WIDTH)/2,y=door?DOOR[1]/2:WINDOW.SILL+WINDOW.HEIGHT/2,d=door?.105:.07;slab(skin,steel,x,y,0,w,h,d,door?2:4,.085);if(door)for(const side of [-1,1])wheel(more,x,y,side*d/2,side);}
  }else if(isTriangle(piece)){
    const h=pieceHeight(piece),ring=outline(piece),up:Frame=(u,v,n)=>new THREE.Vector3(u,h-.012+n,-v),down:Frame=(u,v,n)=>new THREE.Vector3(u,-n,v),flip=ring.map(([x,z])=>[x,-z] as P2).reverse(),mid=(a:P2,b:P2):P2=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    steel.face(flip.map(([u,v])=>up(u,v,0)),PRIMER);steel.face(ring.map(([u,v])=>down(u,v,0)),PRIMER);
    const [a,b,c]=flip as [P2,P2,P2],ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);[[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]].forEach((t,i)=>plate(skin,up,inset(t as P2[],.009),.012,1+.1*Math.sin(i*3)));
    ring.forEach((p,i)=>{const q=ring[(i+1)%ring.length]!,l=Math.hypot(q[0]-p[0],q[1]-p[1]),along=[(p[0]-q[0])/l,(p[1]-q[1])/l] as const,m=mid(p,q),side:Frame=(u,v,n)=>new THREE.Vector3(m[0]+along[0]*u-along[1]*(n-.012),h/2+v,m[1]+along[1]*u+along[0]*(n-.012));
      const w=l/2,k=h/2;steel.face([side(-w,-k,.004),side(w,-k,.004),side(w,k,.004),side(-w,k,.004)],PRIMER);if(h>.3)plates(skin,steel,side,l-.14,h-.05,.016,true,i);else skin.face([side(-w,-k+.02,.012),side(w,-k+.02,.012),side(w,k-.02,.012),side(-w,k-.02,.012)],PLATE);});
  }else if(piece==='stairs'||piece==='ramp')flight(skin,steel,piece==='stairs');
  else solidBoxes(piece).forEach(([x,y,z,w,h,d],i)=>{if(d<=BUILD.THICKNESS+.001&&h>d)slab(skin,steel,x,y,z,w,h,d,i*3+1);else deck(skin,steel,x,y,z,w,h,d,i*3+1);});
  if(piece==='roof')for(const x of [-1,1])steel.box(x*BUILD.SIZE/4,BUILD.THICKNESS+.012,0,.09,.05,BUILD.SIZE-.1,FRAME,.55);
  const metal=steel.geometry()!;return {enamel:skin.geometry()!,steel:more.length?mergeGeometries([metal,...more])!:metal};
}
const PIECES_WITH_ARMOUR:readonly PieceType[]=['foundation','triFoundation','pileFoundation','wall','halfWall','lowWall','doorway','window','frame','floor','triFloor','hatchFloor','roof','door','shutter','hatch','stairs','ramp'];
/** All pieces as one scene, ready for the surface library and for StructureRenderer. */
export function armoredModels():THREE.Group{
  const group=new THREE.Group();group.name='Armoured building pieces';
  for(const piece of PIECES_WITH_ARMOUR)for(const [slot,geometry] of Object.entries(armoredPiece(piece))){const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial());mesh.name=`${piece}_armored__lod0__${slot}`;group.add(mesh);}
  return group;
}
