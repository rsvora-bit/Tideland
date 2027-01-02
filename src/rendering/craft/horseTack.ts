import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export interface TackPart{geometry:THREE.BufferGeometry;material:THREE.Material}
/** Where the fists of the bicycle rider close, in the frame of that model; the reins use the same hands. */
const GRIP=new THREE.Vector3(.296,1.0165,-.176),STEPS=10,/** How far a rein hangs, and how far it bends round the neck, in metres. */SAG=.10,BOW=.13;
/** The rings of the bit, in the frame of the head bone: +y runs to the nose, +z to the forehead. */
export const BIT=[-.060,.325,-.018] as const;
/** The part of a pair of hands on one side of the middle, moved so that the grip lies at the origin. */
export function oneHand(source:THREE.BufferGeometry,side:-1|1):THREE.BufferGeometry{
  const g=source.index?source.toNonIndexed():source.clone(),p=g.getAttribute('position'),keep:number[]=[];for(let i=0;i<p.count;i+=3)if((p.getX(i)+p.getX(i+1)+p.getX(i+2))*side>0)keep.push(i,i+1,i+2);
  const out=new THREE.BufferGeometry();for(const [name,a] of Object.entries(g.attributes)){const n=a.itemSize,array=new Float32Array(keep.length*n);keep.forEach((from,to)=>{for(let k=0;k<n;k++)array[to*n+k]=a.getComponent(from,k);});out.setAttribute(name,new THREE.BufferAttribute(array,n));}
  g.dispose();out.translate(-GRIP.x*side,-GRIP.y,-GRIP.z);
  // The sleeve ends at the elbow; whoever looks down from a saddle would see into it, so it goes on past the eye.
  const at=out.getAttribute('position');for(let i=0;i<at.count;i++){const more=Math.max(0,at.getZ(i)-.22)/.116*.34;if(more)at.setXYZ(i,at.getX(i)+side*more*.10,at.getY(i)+more*.22,at.getZ(i)+more);}return out;
}
/** Middle line of a rein from the bit to the hand; it hangs a little between them. */
export function reinPoint(from:THREE.Vector3,to:THREE.Vector3,t:number,out:THREE.Vector3,sag=SAG):THREE.Vector3{return out.lerpVectors(from,to,t).setY(from.y+(to.y-from.y)*t-sag*4*t*(1-t));}
/** Bridle of an own horse, the reins, and the hands of the rider that hold them. */
export class HorseTack{
  readonly hands=new THREE.Group();private readonly reins:THREE.Mesh<THREE.BufferGeometry,THREE.Material>;private readonly leather=new THREE.MeshStandardMaterial({name:'Bridle',color:0x4a2c18,roughness:.72});private readonly iron=new THREE.MeshStandardMaterial({name:'Bit',color:0x8d9095,roughness:.42,metalness:.8});
  private readonly straps:THREE.BufferGeometry;private readonly rings:THREE.BufferGeometry;private readonly own:THREE.BufferGeometry[]=[];private readonly a=new THREE.Vector3();private readonly b=new THREE.Vector3();private readonly p=new THREE.Vector3();private readonly q=new THREE.Vector3();private readonly side=new THREE.Vector3();private readonly fists:THREE.Group[]=[];
  constructor(hands:readonly TackPart[]){
    const loop=(points:readonly (readonly [number,number,number])[],closed:boolean,r=.0042)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),closed),closed?28:16,r,5,closed);
    // Sizes of the face measured on the model: the nose band, the band over the brow, and the cheek pieces between them down to the bit.
    this.straps=mergeGeometries([loop([[-.058,.27,.01],[-.042,.268,.088],[0,.266,.103],[.042,.268,.088],[.058,.27,.01],[.044,.272,-.052],[0,.272,-.070],[-.044,.272,-.052]],true),loop([[-.078,.075,.045],[-.056,.072,.115],[0,.070,.148],[.056,.072,.115],[.078,.075,.045]],false),...[-1,1].flatMap(s=>[loop([[s*.074,.03,.06],[s*.081,.10,.04],[s*.069,.19,.02],[s*.060,.27,.005],[s*.060,.325,-.018]],false)])])!;
    this.rings=mergeGeometries([-1,1].map(s=>new THREE.TorusGeometry(.015,.0032,6,14).rotateY(Math.PI/2).translate(s*.062,BIT[1],BIT[2])))!;
    for(const s of [-1,1] as const){const fist=new THREE.Group();for(const h of hands){const geometry=oneHand(h.geometry,s);this.own.push(geometry);const mesh=new THREE.Mesh(geometry,h.material);mesh.receiveShadow=true;fist.add(mesh);}this.fists.push(fist);this.hands.add(fist);}
    this.hands.name='Hands with the reins';const g=new THREE.BufferGeometry(),n=(STEPS+1)*4*3;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));const index:number[]=[];for(let r=0;r<3;r++)for(let i=0;i<STEPS;i++)for(let k=0;k<4;k++){const o=r*(STEPS+1)*4+i*4,x=o+k,y=o+(k+1)%4;index.push(x,y,x+4,y,y+4,x+4);}g.setIndex(index);
    this.reins=new THREE.Mesh(g,this.leather);this.reins.name='Reins';this.reins.frustumCulled=false;this.reins.receiveShadow=true;this.hands.add(this.reins);this.hands.visible=false;
  }
  /** Straps of the head; they ride on its bone. */
  bridle():THREE.Group{const g=new THREE.Group();g.name='Bridle';for(const mesh of [new THREE.Mesh(this.straps,this.leather),new THREE.Mesh(this.rings,this.iron)]){mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);}return g;}
  /** Hands above the withers. They give way to the nod of the head and part a little when the horse turns. */
  hold(at:THREE.Vector3,turn:THREE.Quaternion,head:THREE.Object3D,steer:number,beat:number):void{
    this.hands.visible=true;this.hands.position.copy(at);this.hands.quaternion.copy(turn);this.hands.updateMatrixWorld(true);head.updateWorldMatrix(true,false);const pos=this.reins.geometry.getAttribute('position') as THREE.BufferAttribute;
    ([-1,1] as const).forEach((s,r)=>{const fist=this.fists[r]!;fist.position.set(s*.115+Math.max(0,steer*s)*.07*s,1.90+beat*.018,-.40+Math.max(0,steer*s)*.09);fist.rotation.set(.10,s*.16,-s*.35);this.a.set(BIT[0]*-s,BIT[1],BIT[2]).applyMatrix4(head.matrixWorld);this.hands.worldToLocal(this.a);this.b.copy(fist.position);this.strap(pos,r,this.a,this.b,SAG,s*BOW);});
    this.a.copy(this.fists[0]!.position);this.b.copy(this.fists[1]!.position);this.strap(pos,2,this.a,this.b,.16,0);pos.needsUpdate=true;this.reins.geometry.computeVertexNormals();
  }
  /** One strap: a flat band, higher than it is thick. */
  private strap(pos:THREE.BufferAttribute,r:number,from:THREE.Vector3,to:THREE.Vector3,sag:number,bow:number):void{
    this.side.set(to.z-from.z,0,from.x-to.x).normalize();for(let i=0;i<=STEPS;i++){reinPoint(from,to,i/STEPS,this.p,sag);this.p.x+=bow*Math.sin(Math.PI*i/STEPS);const o=(r*(STEPS+1)+i)*4;([[-1,-1],[1,-1],[1,1],[-1,1]] as const).forEach(([w,h],k)=>{this.q.copy(this.p).addScaledVector(this.side,w*.0025).setY(this.p.y+h*.009);pos.setXYZ(o+k,this.q.x,this.q.y,this.q.z);});}
  }
  hide():void{this.hands.visible=false;}
  dispose():void{this.hands.removeFromParent();for(const g of [this.straps,this.rings,this.reins.geometry,...this.own])g.dispose();this.leather.dispose();this.iron.dispose();}
}
