import * as THREE from 'three';
import type {Vec3} from '../core/types';

export const CHIPS=36,CHIP_LIFE=2.6;
interface Chip{life:number;size:number;at:THREE.Vector3;speed:THREE.Vector3;turn:THREE.Euler;spin:THREE.Vector3;rests:boolean;ground:number}
const COLORS={stone:[0x8d8a80,0x77746b,0xa09c90],metal:[0x7c6a55,0x93704a,0x6b665f]} as const;
/** Two or three bits of rock that break off under a tool, fall, roll a little, lie for a moment and are gone. One draw of small stones. */
export class StoneChips{
  readonly mesh:THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;private readonly chips:Chip[]=[];private next=0;private seed=7;private readonly dummy=new THREE.Object3D();private readonly color=new THREE.Color();
  constructor(scene:THREE.Scene,/** Height of what lies under a place, not above `top`. */private readonly groundAt:(x:number,z:number,top:number)=>number){
    const g=new THREE.DodecahedronGeometry(1,0),p=g.getAttribute('position') as THREE.BufferAttribute;for(let i=0;i<p.count;i++){const k=.78+.36*Math.abs(Math.sin(p.getX(i)*7.1+p.getY(i)*3.7+p.getZ(i)*5.3));p.setXYZ(i,p.getX(i)*k*1.15,p.getY(i)*k*.72,p.getZ(i)*k*.92);}g.computeVertexNormals();
    this.mesh=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({name:'Stone chips',roughness:.95,flatShading:true}),CHIPS);this.mesh.name='Stone chips';this.mesh.frustumCulled=false;this.mesh.castShadow=false;this.mesh.receiveShadow=true;this.mesh.visible=false;this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for(let i=0;i<CHIPS;i++){this.chips.push({life:0,size:0,at:new THREE.Vector3(),speed:new THREE.Vector3(),turn:new THREE.Euler(),spin:new THREE.Vector3(),rests:true,ground:0});this.mesh.setMatrixAt(i,this.dummy.matrix.makeScale(0,0,0));this.mesh.setColorAt(i,this.color.setHex(0xffffff));}
    scene.add(this.mesh);
  }
  private random():number{this.seed=(this.seed*1664525+1013904223)>>>0;return this.seed/4294967296;}
  /** `away` points from the rock to the player: chips fly out of the rock, not into it. */
  strike(at:Vec3,kind:'stone'|'metal',away:{x:number;z:number},strong=false):number{
    const l=Math.hypot(away.x,away.z)||1,n=strong||this.random()<.5?3:2,colors=COLORS[kind];
    for(let i=0;i<n;i++){const index=this.next++%CHIPS,c=this.chips[index]!,a=(this.random()-.5)*2.2,cos=Math.cos(a),sin=Math.sin(a),x=away.x/l,z=away.z/l,v=.8+this.random()*1.3;c.life=CHIP_LIFE*(.8+this.random()*.4);c.size=.016+this.random()*.022;c.rests=false;
      c.at.set(at.x+x*.05,at.y,at.z+z*.05);c.speed.set((x*cos-z*sin)*v,1+this.random()*1.6,(x*sin+z*cos)*v);c.turn.set(this.random()*6,this.random()*6,0);c.spin.set((this.random()-.5)*22,(this.random()-.5)*22,(this.random()-.5)*14);c.ground=this.groundAt(c.at.x+c.speed.x*.4,c.at.z+c.speed.z*.4,at.y);this.mesh.setColorAt(index,this.color.setHex(colors[Math.floor(this.random()*colors.length)]!));}
    this.mesh.instanceColor!.needsUpdate=true;this.mesh.visible=true;return n;
  }
  update(dt:number):void{
    if(!this.mesh.visible||dt<=0)return;let alive=false;const step=Math.min(dt,.05);
    this.chips.forEach((c,i)=>{if(c.life<=0)return;c.life-=dt;if(c.life>0){alive=true;if(!c.rests){c.speed.y-=9.8*step;c.at.addScaledVector(c.speed,step);c.turn.x+=c.spin.x*step;c.turn.y+=c.spin.y*step;c.turn.z+=c.spin.z*step;const floor=c.ground+c.size*.5;
      if(c.at.y<floor&&c.speed.y<0){c.at.y=floor;/* each bounce takes most of the speed */c.speed.y*=-.28;c.speed.x*=.55;c.speed.z*=.55;c.spin.multiplyScalar(.5);if(Math.abs(c.speed.y)<.35)c.rests=true;}}}
      this.dummy.position.copy(c.at);this.dummy.rotation.copy(c.turn);this.dummy.scale.setScalar(c.size*Math.max(0,Math.min(1,c.life/.35)));this.dummy.updateMatrix();this.mesh.setMatrixAt(i,this.dummy.matrix);});
    this.mesh.instanceMatrix.needsUpdate=true;if(!alive)this.mesh.visible=false;
  }
  get flying():number{return this.chips.filter(c=>c.life>0).length;}
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose();}
}
