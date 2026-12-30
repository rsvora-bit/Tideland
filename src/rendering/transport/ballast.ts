import * as THREE from 'three';
import {railPoint,railWay} from '../../world/railCurve';
import {RAIL_STEP,RAIL_TOP,SIDING_GAP,sidingAt,type RailLine} from '../../world/transport';
import {TUNNEL} from '../../world/underground';
import type {Kit} from './kit';

type Tint=readonly [number,number,number];
/** One steady number from 0 to 1 for three whole ones. */
export function speck(a:number,b:number,c:number):number{let h=Math.imul(a|0,0x27d4eb2d)^Math.imul(b|0,0x165667b1)^Math.imul(c|0,0x9e3779b1);h=Math.imul(h^h>>>15,0x85ebca6b);h=Math.imul(h^h>>>13,0xc2b2ae35);return((h^h>>>16)>>>0)/4294967296;}
/** Pieces along one step of the line. */
export const BALLAST_CUTS=4;
const COLUMNS=[-2.35,-1.92,-1.5,-.62,.62,1.5,1.92,2.35] as const,DEEP=[-1.95,-1.72,-1.5,-.62,.62,1.5,1.72,1.95] as const;
/** Height of the bed at a column: flat between the rails, a shoulder, then the slope down. */
const level=(k:number,foot:number)=>k===0||k===7?foot:k===1||k===6?-.17+(foot+.17)*.52:-.17;
/** Points across the bed `metres` along the line. Edges wander, shoulders sink and rise by a few centimetres; nothing comes near the rails. */
export function ballastRing(cut:number,cuts:number,track:number,below:boolean):[number,number][]{
  const c=((cut%cuts)+cuts)%cuts,foot=below?TUNNEL.floor-.03:-RAIL_TOP-.14,wide=below?.13:.30;
  return(below?DEEP:COLUMNS).map((x,k)=>{const r=speck(c,k,track+11)-.5,s=speck(c>>2,k<4?1:2,track+29)-.5,outer=k===0||k===7,edge=k===1||k===6,sign=k<4?-1:1;return[x+sign*(outer?(r*.7+s)*wide:edge?r*.16+s*wide*.4:k===2||k===5?r*.10:r*.12),level(k,foot)+(outer?0:edge?r*.07:k===2||k===5?r*.045-.008:(r-.5)*.035)];});
}
/** Skin of one step. The picture of the stones follows the metres of the whole line, so that it never starts again. */
export function ballastSkin(kit:Kit,step:number,steps:number,track:number,below:boolean,at:(cut:number)=>(x:number,y:number)=>THREE.Vector3,tint:Tint):void{
  const cuts=steps*BALLAST_CUTS,rings=Array.from({length:BALLAST_CUTS+1},(_,k)=>{const u=step*BALLAST_CUTS+k,place=at(k/BALLAST_CUTS);return ballastRing(u,cuts,track,below).map(([x,y])=>({p:place(x,y),x}));}),metre=RAIL_STEP/BALLAST_CUTS,from=((step%steps)+steps)%steps*RAIL_STEP;
  for(let k=0;k<BALLAST_CUTS;k++)for(let e=0;e<7;e++){const a=rings[k]![e]!,b=rings[k]![e+1]!,c=rings[k+1]![e+1]!,d=rings[k+1]![e]!,v=(q:number):[number,number]=>[0,(from+q*metre)%512],uv=[[a.x,k],[b.x,k],[c.x,k+1],[d.x,k+1]].map(([x,q])=>[x!+track*7.3,v(q!)[1]+(q===k+1&&(from+q!*metre)%512===0?512:0)] as [number,number]);
    const up=b.p.clone().sub(a.p).cross(d.p.clone().sub(a.p)).y>0,pts=[a.p,b.p,c.p,d.p];kit.quad('gravel',up?pts:[pts[0]!,pts[3]!,pts[2]!,pts[1]!],tint,up?uv:[uv[0]!,uv[3]!,uv[2]!,uv[1]!]);}
}

/** Loose stones are drawn this far; beyond `CLOSE` only the larger ones. */
export const STONES_FAR=30,STONES_CLOSE=13;
const PER_STEP=120,ROOM=3600,FLOATS=20;
/** An angular broken stone: a sphere of few faces, pushed about and cut flat. */
function stone(seed:number,detail:number):THREE.BufferGeometry{
  const g=detail?new THREE.IcosahedronGeometry(1,0):new THREE.OctahedronGeometry(1,0),p=g.getAttribute('position'),moved=new Map<string,number>();
  for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*50)).join();let k=moved.get(key);if(k===undefined)moved.set(key,k=moved.size);const r=.72+speck(k,seed,3)*.5;p.setXYZ(i,p.getX(i)*r,p.getY(i)*r*.72,p.getZ(i)*r*(.75+speck(seed,9,1)*.2));}
  g.computeVertexNormals();return g;
}
export interface StoneWorld{lines:readonly {line:RailLine;/** Ground beside the bed. */heightAt:(x:number,z:number)=>number;/** Metres of the line where a road crosses, and how far on each side. */free:readonly {at:number;reach:number}[]}[]}
/**
 * Loose stones on and beside the ballast of both railways. Every stone has its fixed place, size, turn and shade by the number of its step; only those
 * round the eye are drawn, as instances of three small shapes. They have no solids: feet and wheels go over them as before.
 */
export class BallastStones{
  readonly root=new THREE.Group();private readonly meshes:THREE.InstancedMesh[];private readonly made=new Map<number,Float32Array>();private readonly last=new THREE.Vector3(1e9,0,0);private readonly dummy=new THREE.Object3D();private readonly tint=new THREE.Color();
  constructor(private readonly world:StoneWorld,material:THREE.Material){
    this.root.name='Loose stones of the ballast';this.meshes=[stone(1,1),stone(2,1),stone(3,0)].map((g,k)=>{const m=new THREE.InstancedMesh(g,material,ROOM);m.name=`Ballast stones ${k}`;m.count=0;m.castShadow=false;m.receiveShadow=true;m.frustumCulled=false;m.matrixAutoUpdate=false;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(ROOM*3),3);this.root.add(m);return m;});
  }
  get report(){return{stones:this.meshes.reduce((n,m)=>n+m.count,0),triangles:this.meshes.reduce((n,m)=>n+m.count*m.geometry.getAttribute('position').count/3,0)};}
  /** Stones of one step: shape, size, then a matrix and a colour each. */
  private step(which:number,i:number):Float32Array{
    const key=which*100_000+i,known=this.made.get(key);if(known)return known;const {line,heightAt,free}=this.world.lines[which]!,n=line.points.length,below=line.bed[i]==='tunnel',out:number[]=[],d=this.dummy;
    const hall=line.stops.some(s=>{const k=Math.abs(((Math.round(s.at/RAIL_STEP)-i)%n+n)%n);return Math.min(k,n-k)<=10;}),bridge=line.bed[i]==='bridge';
    const tracks=[0,...line.sidings.map((_,k)=>sidingAt(line,(i+.5)*RAIL_STEP,k)).filter(v=>Math.abs(v)>1)];
    tracks.forEach((_,q)=>{for(let k=0;k<PER_STEP;k++){
      const r=(c:number)=>speck(i,k+q*PER_STEP,c+which*50),t=r(1),at=(i+t)*RAIL_STEP;if(free.some(f=>{const a=Math.abs(at-f.at);return Math.min(a,line.length-a)<f.reach+1.2;}))continue;
      const shift=q?sidingAt(line,at,line.sidings.findIndex((_,s)=>Math.abs(sidingAt(line,at,s))>1)):0;if(q&&Math.abs(shift)<1)continue;
      // Most lie on the shoulders, some between the rails, a few have rolled away.
      const where=r(2),side=r(3)<.5?-1:1,size=.020+r(4)**2.4*.050,x=where<.30?(r(5)*2-1)*.58:where<.80?side*(.92+r(5)*(below?.95:1.15)):side*(1.9+r(5)**1.7*(below?.55:2.2)),off=Math.abs(x);
      if(off>.64&&off<.86||hall&&off>1.5||bridge&&off>2.1||below&&off>TUNNEL.half-.42&&!tracks.some((v,s)=>s!==q&&Math.sign(v-shift)===side))continue;
      const all=shift+x;if(tracks.some((v,s)=>s!==q&&Math.abs(Math.abs(all-v)-.735)<.12)||below&&tracks.length>1&&Math.abs(Math.abs(all)-SIDING_GAP/2)<.34)continue;
      const p=railPoint(line.points,i+t),w=railWay(line.points,i+t),l=Math.hypot(w.x,w.z)||1,wx=p.x-w.z/l*all,wz=p.z+w.x/l*all,foot=below?TUNNEL.floor:-RAIL_TOP-.12,bed=off<1.5?-.165:off<2.35?-.17+(foot+.17)*(off-1.5)/.85:foot,y=off<2.35||below||bridge?p.y+bed:Math.min(p.y+bed+.2,heightAt(wx,wz));
      d.position.set(wx,y+size*.22,wz);d.rotation.set(r(6)*6.283,r(7)*6.283,r(8)*6.283);d.scale.set(size*(.8+r(9)*.5),size*(.7+r(10)*.4),size*(.8+r(11)*.5));d.updateMatrix();
      const v=.20+r(12)*.30,warm=r(13),rust=off<1.2&&r(14)<.35?.08:0;out.push(r(15)<.5?0:1,size,...d.matrix.elements,v*(1.02+warm*.10)+rust,v*(.98+warm*.02)+rust*.35,v*(.95-warm*.08));}});
    const data=new Float32Array(out);if(this.made.size>160){for(const old of this.made.keys()){this.made.delete(old);if(this.made.size<=120)break;}}this.made.set(key,data);return data;
  }
  /** `below`: the eye is under the ground. Work is done only after a step of the eye. */
  update(eye:{x:number;y:number;z:number},below:boolean):void{
    if(this.last.distanceToSquared(eye as THREE.Vector3)<2.2)return;this.last.set(eye.x,eye.y,eye.z);const count=[0,0,0];
    this.world.lines.forEach(({line},which)=>{const n=line.points.length;for(let i=0;i<n;i++){const p=line.points[i]!;if(Math.abs(p.x-eye.x)>STONES_FAR+4||Math.abs(p.z-eye.z)>STONES_FAR+4)continue;if(line.bed[i]==='tunnel'?!below&&eye.y-p.y>8:below&&p.y-eye.y>8)continue;if(Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)>STONES_FAR+4)continue;
      const data=this.step(which,i);for(let k=0;k<data.length;k+=FLOATS+1){const size=data[k+1]!,far=Math.hypot(data[k+14]!-eye.x,data[k+15]!-eye.y,data[k+16]!-eye.z);if(far>STONES_FAR*(.45+size*9)||far>STONES_FAR)continue;const m=far>STONES_CLOSE?2:data[k]!,mesh=this.meshes[m]!,c=count[m]!;if(c>=ROOM)continue;(mesh.instanceMatrix.array as Float32Array).set(data.subarray(k+2,k+18),c*16);(mesh.instanceColor!.array as Float32Array).set(data.subarray(k+18,k+21),c*3);count[m]=c+1;}}});
    this.meshes.forEach((m,k)=>{m.count=count[k]!;m.visible=m.count>0;for(const a of [m.instanceMatrix,m.instanceColor!]){a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize);a.needsUpdate=true;}});
  }
  dispose():void{this.root.removeFromParent();for(const m of this.meshes){m.geometry.dispose();m.dispose();}}
}
