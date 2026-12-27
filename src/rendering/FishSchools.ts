import * as THREE from 'three';
import {FISH_LIMIT,FishLife,type FishKind,type FishSpace} from '../world/fishLife';
import type {FreshWaterPlan} from '../world/freshWater';

/** Colours of back, side and belly, and how deep and wide the body is for its length. */
const LOOK:Readonly<Record<FishKind,{back:string;side:string;belly:string;deep:number;wide:number;marks:number}>>={
  sprat:{back:'#3f5d63',side:'#b9c9cc',belly:'#eef2f0',deep:.95,wide:.9,marks:0},mackerel:{back:'#1f4f57',side:'#9fb8b6',belly:'#eceee6',deep:1,wide:1,marks:1},cod:{back:'#5d5a3c',side:'#8d8660',belly:'#d3ccb0',deep:1.22,wide:1.35,marks:.55},
  trout:{back:'#4c4f2c',side:'#a59a63',belly:'#e0d6b4',deep:1.02,wide:1.1,marks:.7},perch:{back:'#3f4a26',side:'#8f9250',belly:'#d9d3ac',deep:1.28,wide:1.05,marks:1},
  bream:{back:'#5c4a45',side:'#b7a49b',belly:'#dcd2c8',deep:1.75,wide:.95,marks:.35},pollock:{back:'#2f3b35',side:'#7d8c84',belly:'#cfd3cb',deep:1.08,wide:1.1,marks:0},basker:{back:'#33383a',side:'#565b5a',belly:'#8b8c86',deep:.92,wide:1.25,marks:.15},
};
/** A fish one metre long, head towards +z: ten rings, a forked tail, back, belly and side fins. `zone` is 0 on the belly, 1 on the back, 2 on fins, 3 on the eye. */
export function fishGeometry():THREE.BufferGeometry{
  const p:number[]=[],zone:number[]=[],rings:readonly (readonly [number,number,number,number])[]=[[.5,.006,.006,-.004],[.47,.03,.022,-.002],[.41,.062,.043,0],[.32,.092,.06,.002],[.18,.11,.066,.002],[.02,.104,.06,0],[-.14,.078,.043,0],[-.27,.046,.024,.002],[-.35,.027,.012,.003],[-.39,.024,.007,.003]],SIDES=10;
  type P=readonly [number,number,number];const tri=(a:P,b:P,c:P,za:number,zb=za,zc=za)=>{p.push(...a,...b,...c);zone.push(za,zb,zc);};
  const at=(i:number,k:number):P=>{const [z,h,w,y]=rings[i]!,a=k/SIDES*Math.PI*2;return [Math.sin(a)*w,y+Math.cos(a)*h,z];},tone=(k:number)=>.5+.5*Math.cos(k/SIDES*Math.PI*2);
  for(let i=0;i<rings.length-1;i++)for(let k=0;k<SIDES;k++){const a=at(i,k),b=at(i,k+1),c=at(i+1,k),d=at(i+1,k+1);tri(a,c,b,tone(k),tone(k),tone(k+1));tri(b,c,d,tone(k+1),tone(k),tone(k+1));}
  const fin=(...c:P[])=>{for(let i=1;i<c.length-1;i++)tri(c[0]!,c[i]!,c[i+1]!,2);};
  fin([0,.004,-.37],[0,.13,-.5],[0,.075,-.475],[0,.004,-.43]);fin([0,.002,-.37],[0,.002,-.43],[0,-.07,-.475],[0,-.125,-.5]);
  fin([0,.1,.15],[0,.165,.06],[0,.125,-.03],[0,.095,-.03]);fin([0,.07,-.13],[0,.105,-.2],[0,.06,-.24],[0,.05,-.24]);fin([0,-.068,-.12],[0,-.045,-.24],[0,-.058,-.24],[0,-.105,-.19]);
  for(const s of [1,-1]){fin([s*.055,-.03,.24],[s*.125,-.07,.13],[s*.09,-.075,.11],[s*.056,-.045,.19]);
    // The eye: a dark dot with a pale rim, slightly proud of the head.
    const E:P=[s*.047,.018,.395];for(let k=0;k<6;k++){const q=(j:number,r:number):P=>{const a=j/6*Math.PI*2;return [E[0]+s*.002,E[1]+Math.cos(a)*r,E[2]+Math.sin(a)*r];};tri([E[0]+s*.005,E[1],E[2]],q(s>0?k+1:k,.014),q(s>0?k:k+1,.014),3);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('zone',new THREE.Float32BufferAttribute(zone,1));
  // Round body: one normal for all corners that meet in a point; fins stay flat.
  g.computeVertexNormals();const n=g.getAttribute('normal'),sum=new Map<string,THREE.Vector3>(),key=(i:number)=>`${p[i*3]!.toFixed(4)},${p[i*3+1]!.toFixed(4)},${p[i*3+2]!.toFixed(4)}`;
  for(let i=0;i<n.count;i++)if(zone[i]!<=1){const v=sum.get(key(i))??new THREE.Vector3();v.add(new THREE.Vector3().fromBufferAttribute(n,i));sum.set(key(i),v);}
  for(let i=0;i<n.count;i++)if(zone[i]!<=1){const v=sum.get(key(i))!.clone().normalize();n.setXYZ(i,v.x,v.y,v.z);}return g;
}
function fishMaterial(glow:{value:number}):THREE.MeshStandardMaterial{
  const m=new THREE.MeshStandardMaterial({name:'Fish scales',roughness:.38,metalness:.0,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute float zone;attribute vec4 swim;attribute vec3 fishBack,fishSide,fishBelly;varying float vZone;varying vec3 vBack,vSide,vBelly;varying vec4 vFish;`).replace('#include <begin_vertex>',`#include <begin_vertex>
vZone=zone;vBack=fishBack;vSide=fishSide;vBelly=fishBelly;vFish=vec4(position,swim.y);
// swim.x beat, swim.y marks, swim.z depth and swim.w width of the body. The bend grows towards the tail.
transformed.y*=swim.z;transformed.x*=swim.w;float back=clamp(.32-position.z,0.,1.);transformed.x+=sin(swim.x+position.z*5.)*back*back*.16;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying float vZone;varying vec3 vBack,vSide,vBelly;varying vec4 vFish;`).replace('#include <color_fragment>',`#include <color_fragment>
{float up=clamp(vZone,0.,1.);vec3 c=mix(vBelly,vSide,smoothstep(.12,.42,up));float bars=smoothstep(.1,.5,sin(vFish.z*46.+sin(vFish.y*60.)*1.4))*vFish.w;c=mix(c,vBack*(1.-.55*bars),smoothstep(.55-.1*bars,.74,up));
// Scales catch the light in rows, the gill is a dark curve behind the head.
c*=.9+.2*smoothstep(.2,.9,sin(vFish.z*230.)*sin(vFish.y*260.));c*=1.-.35*smoothstep(.012,.0,abs(vFish.z-.27-vFish.y*vFish.y*6.))*step(vZone,1.);
if(vZone>1.5)c=vBack*(.75+.35*sin(vFish.z*170.+vFish.y*90.));if(vZone>2.5)c=mix(vec3(.01),vec3(.55,.5,.36),smoothstep(.0085,.011,length(vec2(vFish.y-.018,vFish.z-.395))));diffuseColor.rgb*=c;}`);
    // Light under water comes from every side: a silver fish is never a black shape.
    s.uniforms.fishGlow=glow;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float fishGlow;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.55,.9,.95)*fishGlow;');
  };
  m.customProgramCacheKey=()=>'tideland-fish-v2';return m;
}
/** The sea is drawn solid from above, so fish exist only while the camera is under water: one draw call then, nothing otherwise. */
export class FishSchools {
  readonly life:FishLife;readonly mesh:THREE.InstancedMesh;private readonly swim:THREE.InstancedBufferAttribute;private readonly paint:readonly THREE.InstancedBufferAttribute[];private readonly dummy=new THREE.Object3D();
  private readonly colors=Object.fromEntries((Object.keys(LOOK) as FishKind[]).map(k=>[k,[LOOK[k].back,LOOK[k].side,LOOK[k].belly].map(c=>new THREE.Color(c))])) as Record<FishKind,THREE.Color[]>;
  lastMs=0;private readonly glow={value:.3};
  constructor(scene:THREE.Scene,seed:number,heightAt:(x:number,z:number)=>number,plan:FreshWaterPlan|null=null,sea=true,deep=false,space?:FishSpace){
    this.life=new FishLife(seed,heightAt,plan,sea,deep,space);const geometry=fishGeometry();this.swim=new THREE.InstancedBufferAttribute(new Float32Array(FISH_LIMIT*4),4).setUsage(THREE.DynamicDrawUsage);this.paint=['fishBack','fishSide','fishBelly'].map(name=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(FISH_LIMIT*3),3).setUsage(THREE.DynamicDrawUsage);geometry.setAttribute(name,a);return a;});geometry.setAttribute('swim',this.swim);
    this.mesh=new THREE.InstancedMesh(geometry,fishMaterial(this.glow),FISH_LIMIT);this.mesh.name='Schools of fish';this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.count=0;this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.mesh.raycast=()=>{};scene.add(this.mesh);
  }
  update(dt:number,eye:THREE.Vector3Like,underWater:boolean,daylight=1,bubble=1.5):void{
    this.glow.value=.03+.34*daylight;
    const above=!underWater&&!!this.life.risingNear(eye.x,eye.z,46);this.mesh.visible=underWater||above;if(!this.mesh.visible){this.mesh.count=0;return;}
    const start=performance.now(),d=this.dummy;this.life.update(dt,eye,underWater,bubble);d.rotation.order='YXZ';
    for(let i=0;i<this.life.count;i++){const f=this.life.frames[i]!,look=LOOK[f.kind],c=this.colors[f.kind];d.position.set(f.x,f.y,f.z);d.rotation.set(f.pitch,f.yaw,0);d.scale.setScalar(f.size);d.updateMatrix();this.mesh.setMatrixAt(i,d.matrix);this.swim.setXYZW(i,f.beat%(Math.PI*2),look.marks,look.deep,look.wide);for(let k=0;k<3;k++){const q=c[k]!;this.paint[k]!.setXYZ(i,q.r*f.shade,q.g*f.shade,q.b*f.shade);}}
    this.mesh.count=this.life.count;this.mesh.instanceMatrix.needsUpdate=true;this.swim.needsUpdate=true;for(const a of this.paint)a.needsUpdate=true;this.lastMs=performance.now()-start;
  }
  /** Drawn once behind the loading screen, so that the first dive does not wait for the shader. */
  warm(at:THREE.Vector3Like):void{this.dummy.position.set(at.x,at.y,at.z);this.dummy.scale.setScalar(.001);this.dummy.updateMatrix();this.mesh.setMatrixAt(0,this.dummy.matrix);this.mesh.instanceMatrix.needsUpdate=true;this.mesh.count=1;this.mesh.visible=true;}
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
