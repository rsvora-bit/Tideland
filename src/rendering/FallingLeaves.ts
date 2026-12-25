import * as THREE from 'three';
import {randomSource} from '../world/noise';

export interface LeafSource {x:number;y:number;z:number;scale:number;/** 0 green summer leaf, 1 yellow birch leaf. */ tint:number}
export const LEAF_POOL={low:36,medium:80,high:150,ultra:190} as const;
/** Leaves let go each second by the trees around: a few in still air, a shower in a storm. `wind` is 0 calm to 1.5 storm. */
export function leafRate(wind:number,trees:number):number{return trees<=0?0:Math.min(1,trees/7)*(.35+Math.max(0,wind)*3.2+Math.max(0,wind-.5)*5.5);}
interface Leaf {live:boolean;age:number;rest:number;x:number;y:number;z:number;vx:number;vy:number;vz:number;spin:number;phase:number;size:number}
/** Single leaves torn off by the wind: one instanced draw, a fixed pool, no memory use while running. */
export class FallingLeaves {
  readonly mesh:THREE.InstancedMesh;private readonly leaves:Leaf[];private sources:LeafSource[]=[];private clock=0;private owed=0;private random=randomSource(0x1eaf);private readonly place=new THREE.Object3D();private readonly tone=new THREE.Color();stats={spawned:0,landed:0,live:0,nearest:Infinity};
  constructor(scene:THREE.Scene){
    // A pointed leaf folded along its middle rib, 7 cm long before scaling.
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.04, -.022,.006,-.012, 0,0,-.008, .022,.006,-.012, -.018,.006,.014, .018,.006,.014, 0,0,.012, 0,.004,.042],3));geometry.setIndex([0,1,2, 0,2,3, 1,4,2, 4,6,2, 3,2,5, 5,2,6, 4,7,6, 6,7,5]);geometry.computeVertexNormals();
    this.mesh=new THREE.InstancedMesh(geometry,new THREE.MeshLambertMaterial({name:'Falling leaf',color:0xffffff,side:THREE.DoubleSide}),LEAF_POOL.ultra);this.mesh.name='Falling leaves';this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.raycast=()=>{};this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.mesh.setColorAt(0,this.tone.set(0xffffff));scene.add(this.mesh);
    this.leaves=Array.from({length:LEAF_POOL.ultra},()=>({live:false,age:0,rest:-1,x:0,y:0,z:0,vx:0,vy:0,vz:0,spin:0,phase:0,size:1}));this.place.scale.setScalar(0);this.place.updateMatrix();for(let i=0;i<LEAF_POOL.ultra;i++)this.mesh.setMatrixAt(i,this.place.matrix);
  }
  /** The same leaves again, for a repeatable benchmark scene. */
  reset(seed=0x1eaf):void{this.random=randomSource(seed);this.owed=0;this.clock=0;for(const leaf of this.leaves)leaf.live=false;this.stats={spawned:0,landed:0,live:0,nearest:Infinity};}
  update(dt:number,camera:THREE.Vector3,wind:number,quality:keyof typeof LEAF_POOL,heightAt:(x:number,z:number)=>number,find:(x:number,z:number,reach:number)=>LeafSource[]):void{
    if(!(dt>0))return;const pool=LEAF_POOL[quality],rand=this.random;this.clock-=dt;if(this.clock<=0){this.clock=1.2;this.sources=find(camera.x,camera.z,38);}
    this.owed=Math.min(6,this.owed+dt*leafRate(wind,this.sources.length));
    while(this.owed>=1){this.owed--;const source=this.sources[Math.floor(rand()*this.sources.length)],slot=this.leaves.findIndex((leaf,i)=>i<pool&&!leaf.live);if(!source||slot<0)break;
      const a=rand()*Math.PI*2,r=(.8+rand()*2)*source.scale,x=source.x+Math.cos(a)*r,z=source.z+Math.sin(a)*r,y=source.y+(3.6+rand()*4)*source.scale;
      // Never right in front of the eyes.
      if(Math.hypot(x-camera.x,z-camera.z)<5.5)continue;const leaf=this.leaves[slot]!;Object.assign(leaf,{live:true,age:0,rest:-1,x,y,z,vx:0,vy:-.2,vz:0,spin:(rand()-.5)*7,phase:rand()*20,size:.8+rand()*.75});this.stats.spawned++;
      this.tone.setHSL(source.tint>.5?.125+rand()*.03:rand()<.3?.09+rand()*.04:.2+rand()*.07,.42+rand()*.2,.24+rand()*.14);this.mesh.setColorAt(slot,this.tone);if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;}
    let live=0,last=-1,nearest=Infinity;const p=this.place,push=.35+wind*2.6;
    this.leaves.forEach((leaf,i)=>{
      if(!leaf.live){if(p.scale.x!==0){p.scale.setScalar(0);}p.position.set(0,-999,0);p.updateMatrix();this.mesh.setMatrixAt(i,p.matrix);return;}
      leaf.age+=dt;const flutter=leaf.age*3.1+leaf.phase;
      if(leaf.rest<0){const gust=1+.45*Math.sin(leaf.age*.8+leaf.phase),k=1-Math.exp(-dt*1.9);leaf.vx+=(push*gust*.95+Math.sin(flutter)*.75-leaf.vx)*k;leaf.vz+=(push*gust*.33+Math.cos(flutter*.83)*.75-leaf.vz)*k;leaf.vy+=(-.95-.35*Math.sin(flutter*1.7)+wind*.22*Math.sin(leaf.age*1.3+leaf.phase)-leaf.vy)*k;leaf.x+=leaf.vx*dt;leaf.y+=leaf.vy*dt;leaf.z+=leaf.vz*dt;
        const ground=Math.max(.03,heightAt(leaf.x,leaf.z)+.02);if(leaf.y<=ground){leaf.y=ground;leaf.rest=0;this.stats.landed++;}}
      else{leaf.rest+=dt;/* A strong gust drags a fallen leaf along the ground. */if(wind>.8){leaf.x+=wind*.35*dt*Math.max(0,Math.sin(flutter*.5));leaf.y=Math.max(.03,heightAt(leaf.x,leaf.z)+.02);}}
      const away=Math.hypot(leaf.x-camera.x,leaf.y-camera.y,leaf.z-camera.z);if(leaf.rest>6||leaf.age>30||away>60){leaf.live=false;return;}
      live++;last=i;nearest=Math.min(nearest,away);const fade=leaf.rest>5?6-leaf.rest:1,close=THREE.MathUtils.smoothstep(away,.45,1.3);p.position.set(leaf.x,leaf.y,leaf.z);if(leaf.rest<0)p.rotation.set(Math.sin(flutter)*.95,leaf.phase+leaf.age*leaf.spin*.35,leaf.age*leaf.spin);else p.rotation.set(.08*Math.sin(leaf.phase),leaf.phase+leaf.age*0,.1);p.scale.setScalar(leaf.size*fade*close);p.updateMatrix();this.mesh.setMatrixAt(i,p.matrix);});
    this.stats.live=live;this.stats.nearest=nearest;this.mesh.count=last+1;this.mesh.visible=live>0;if(live)this.mesh.instanceMatrix.needsUpdate=true;
  }
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
