import * as THREE from 'three';
import type {Vec3} from '../../core/types';

/** Metres a second below which wheels only squeal, and sparks a second at the hardest braking. */
export const SPARKS={FROM:4,RATE:200,MOST:96,LIFE:.55,SEEN:70} as const;
interface Spark{x:number;y:number;z:number;vx:number;vy:number;vz:number;age:number;life:number;floor:number}
/** Sparks from wheels that brake hard: short bright streaks thrown back along the rail. One draw, none while nothing flies. */
export class BrakeSparks{
  readonly mesh:THREE.InstancedMesh;private readonly list:Spark[]=[];private due=0;
  private readonly m=new THREE.Matrix4();private readonly q=new THREE.Quaternion();private readonly way=new THREE.Vector3();private readonly at=new THREE.Vector3();private readonly size=new THREE.Vector3();private readonly tint=new THREE.Color();private static readonly Z=new THREE.Vector3(0,0,1);
  constructor(private readonly random:()=>number=Math.random){
    const material=new THREE.MeshBasicMaterial({name:'Brake sparks',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false});this.mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(.018,.018,1),material,SPARKS.MOST);this.mesh.setColorAt(0,this.tint);this.mesh.name='Brake sparks';this.mesh.count=0;this.mesh.visible=false;this.mesh.frustumCulled=false;this.mesh.raycast=()=>{};
  }
  get flying():number{return this.list.length;}
  /** `wheels` are places where a wheel meets the rail, `motion` the way of the train in metres a second and `hard` how firmly it brakes, 0 to 1. */
  update(dt:number,wheels:readonly Vec3[],motion:Vec3,hard:number):void{
    const speed=Math.hypot(motion.x,motion.z),r=this.random;if(wheels.length&&speed>SPARKS.FROM&&hard>0)this.due+=dt*SPARKS.RATE*Math.min(1,hard)*Math.min(1,(speed-SPARKS.FROM)/7);else if(!wheels.length)this.due=0;
    for(;this.due>=1;this.due--){if(this.list.length>=SPARKS.MOST)continue;const w=wheels[Math.floor(r()*wheels.length)%wheels.length]!,back=.25+.45*r();this.list.push({x:w.x,y:w.y+.03,z:w.z,vx:motion.x*back+(r()-.5)*1.5,vy:.5+1.7*r(),vz:motion.z*back+(r()-.5)*1.5,age:0,life:SPARKS.LIFE*(.4+.6*r()),floor:w.y-.12});}
    let n=0;for(let i=this.list.length-1;i>=0;i--){const s=this.list[i]!;s.age+=dt;if(s.age>=s.life){this.list.splice(i,1);continue;}s.vy-=9.8*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;if(s.y<s.floor){s.y=s.floor;s.vy=Math.abs(s.vy)*.35;s.vx*=.6;s.vz*=.6;}
      const v=Math.hypot(s.vx,s.vy,s.vz)||1,left=1-s.age/s.life;this.q.setFromUnitVectors(BrakeSparks.Z,this.way.set(s.vx/v,s.vy/v,s.vz/v));this.mesh.setMatrixAt(n,this.m.compose(this.at.set(s.x,s.y,s.z),this.q,this.size.set(1,1,Math.min(.22,.03+v*.02))));this.mesh.setColorAt(n++,this.tint.setRGB(2.6*left,(1.5*left+.1)*left,.55*left*left));}
    this.mesh.count=n;this.mesh.visible=n>0;if(n){this.mesh.instanceMatrix.needsUpdate=true;this.mesh.instanceColor!.needsUpdate=true;}
  }
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
