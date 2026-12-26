import * as THREE from 'three';
import {withoutSnow} from './snowCover';
import {BIRD_LIMIT,BirdLife,type BirdCall,type BirdFrame,type BirdKind,type BirdWorld} from '../world/birdLife';
export {placeFlocks,type BirdFlock} from '../world/birdLife';

/** Wing span in metres and the feathers of each kind: back, breast, head, wing, wing tip, tail, beak. */
const LOOK:Record<BirdKind,{span:number;stout:number;tail:number;colors:readonly [string,string,string,string,string,string,string]}>={
  gull:{span:1.45,stout:.82,tail:.8,colors:['#b9c2c8','#f1f2ee','#f4f4f0','#b4bec5','#23272b','#eceeea','#d99a2b']},
  tit:{span:.3,stout:1.25,tail:1,colors:['#6f8058','#e2c44d','#23303a','#5d7a94','#33424f','#4d667c','#2b2b2b']},
  robin:{span:.32,stout:1.3,tail:.95,colors:['#75674e','#ab6038','#8a5a35','#6b5d46','#4b4133','#5f523e','#33291f']},
  finch:{span:.34,stout:1.15,tail:1.15,colors:['#8a6446','#cf8f78','#7089a0','#3f3a37','#e4e0d3','#3c3836','#8f97a0']},
  raven:{span:1.2,stout:.95,tail:1.15,colors:['#1c1e25','#1a1b20','#17181d','#1d2028','#121317','#17191f','#15161a']},
  buzzard:{span:1.45,stout:.95,tail:1,colors:['#5b442f','#b99f7c','#6d5239','#5f4832','#2a2019','#8a6d4d','#3a3630']},
  owl:{span:1,stout:1.45,tail:.7,colors:['#7f6749','#c5ad86','#8b7354','#77603f','#4f4030','#6d5839','#c8a94f']},
};

const LEG=.055;
/** A bird one metre across the wings, built once per kind: about 90 triangles. `folded` is the same bird with its wings closed. */
function birdGeometry(kind:BirdKind):THREE.BufferGeometry{
  const look=LOOK[kind],[back,breast,head,wing,tip,tail,beak]=look.colors.map(c=>new THREE.Color(c)) as [THREE.Color,THREE.Color,THREE.Color,THREE.Color,THREE.Color,THREE.Color,THREE.Color];
  const position:number[]=[],folded:number[]=[],color:number[]=[],reach:number[]=[];
  type P=readonly [number,number,number];
  const tri=(a:P,b:P,c:P,ca:THREE.Color,cb=ca,cc=ca,fold?:readonly [P,P,P],wingAt:readonly [number,number,number]=[0,0,0])=>{for(const [p,f,shade,w] of [[a,fold?.[0]??a,ca,wingAt[0]],[b,fold?.[1]??b,cb,wingAt[1]],[c,fold?.[2]??c,cc,wingAt[2]]] as const){position.push(...p);folded.push(...f);color.push(shade.r,shade.g,shade.b);reach.push(w);}};
  // Body: rings from the beak side to the tail.
  const w=.062*look.stout,rings:readonly {z:number;r:number;y:number}[]=[{z:.255,r:0,y:.03},{z:.235,r:.024,y:.03},{z:.19,r:.036*Math.sqrt(look.stout),y:.034},{z:.145,r:.034*Math.sqrt(look.stout),y:.024},{z:.06,r:w,y:0},{z:-.05,r:w*.93,y:-.004},{z:-.16,r:w*.42,y:.006},{z:-.21,r:.008,y:.01}];
  // A robin is rusty on the breast only; its belly is pale.
  const belly=new THREE.Color('#a79c86');
  const SIDES=7,at=(ring:number,side:number):P=>{const {z,r,y}=rings[ring]!,a=side/SIDES*Math.PI*2;return[Math.sin(a)*r,y+Math.cos(a)*r*.95,z];},paint=(ring:number,side:number)=>{const up=Math.cos(side/SIDES*Math.PI*2);return ring<3?(kind==='gull'||up>-.35?head:breast):up>-.05?back:kind==='robin'&&ring>4?belly:breast;};
  for(let i=0;i<rings.length-1;i++)for(let s=0;s<SIDES;s++){const a=at(i,s),b=at(i,s+1),c=at(i+1,s),d=at(i+1,s+1);tri(a,c,b,paint(i,s),paint(i+1,s),paint(i,s+1));tri(b,c,d,paint(i,s+1),paint(i+1,s),paint(i+1,s+1));}
  const hook=kind==='gull'||kind==='raven'?.075:kind==='owl'?.028:.045;for(const [a,b] of [[[.013,.034,.243],[-.013,.034,.243]],[[-.013,.034,.243],[0,.014,.24]],[[0,.014,.24],[.013,.034,.243]]] as const)tri(a,b,[0,.018,.25+hook],beak);
  const t=look.tail;for(const side of [1,-1])tri([0,.012,-.15],[side*.055*t,.01,-.33*t-.02],[0,.014,-.35*t-.02],back,tail,tail,[[0,.012,-.15],[side*.026,.006,-.34*t-.02],[0,.01,-.36*t-.02]]);
  // Legs are drawn up in flight and stand under the bird when it sits.
  for(const side of [1,-1]){const hip:P=[side*.02,-.03,-.03],foot=-.062*look.stout-LEG;tri(hip,hip,hip,beak,beak,beak,[[side*.02,-.02,-.02],[side*.026,foot,.0],[side*.014,foot,.0]]);tri(hip,hip,hip,beak,beak,beak,[[side*.02,foot,-.015],[side*.034,foot,.035],[side*.006,foot,.035]]);}
  // Wings: shoulder, elbow, wrist and tip. Closed they lie along the back.
  for(const side of [1,-1]){
    const S=(x:number,y:number,z:number):P=>[side*x,y,z],pts={sf:S(.035,.03,.10),sb:S(.035,.025,-.07),ef:S(.2,.045,.13),eb:S(.2,.03,-.075),wf:S(.34,.04,.085),wb:S(.35,.028,-.09),t:S(.5,.03,-.075)},shut={sf:S(w*.75,.035,.095),sb:S(w*.55,.04,-.03),ef:S(w*1.08,.02,.075),eb:S(w*.7,.036,-.11),wf:S(w*1.02,.004,-.02),wb:S(w*.55,.022,-.17),t:S(.018,.02,-.29)},span={sf:0,sb:0,ef:.2,eb:.2,wf:.35,wb:.35,t:.5};
    type K=keyof typeof pts;const face=(a:K,b:K,c:K,ca:THREE.Color,cb:THREE.Color,cc:THREE.Color)=>{const flip=side<0,[p,q]=flip?[c,b]:[b,c],[cp,cq]=flip?[cc,cb]:[cb,cc];tri(pts[a],pts[p],pts[q],ca,cp,cq,[shut[a],shut[p],shut[q]],[span[a],span[p],span[q]]);};
    face('sf','sb','ef',back,wing,wing);face('sb','eb','ef',wing,wing,wing);face('ef','eb','wf',wing,wing,wing);face('eb','wb','wf',wing,kind==='finch'?tip:wing,wing);face('wf','wb','t',wing,tip,tip);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('folded',new THREE.Float32BufferAttribute(folded,3));g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));g.setAttribute('reach',new THREE.Float32BufferAttribute(reach,1));g.computeVertexNormals();
  // Folded legs have no area; a zero normal would turn into an invalid colour.
  const normal=g.getAttribute('normal');for(let i=0;i<normal.count;i++)if(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))<.5)normal.setXYZ(i,0,1,0);return g;
}
/** Far birds: two wings and a body, six triangles. */
function farGeometry():THREE.BufferGeometry{
  const g=new THREE.BufferGeometry(),p=[0,.03,.25,.055,0,-.05,-.055,0,-.05, 0,.01,-.32,-.055,0,-.05,.055,0,-.05, .03,.03,.1,.03,.02,-.08,.3,.04,.02, .3,.05,.1,.03,.02,-.08,.5,.03,-.08, -.03,.03,.1,-.3,.04,.02,-.03,.02,-.08, -.3,.05,.1,-.5,.03,-.08,-.03,.02,-.08];
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));const folded=[...p];for(let i=18;i<p.length;i+=3){folded[i]=Math.sign(p[i]!)*Math.min(.06,Math.abs(p[i]!)*.14);folded[i+2]=p[i+2]!-Math.abs(p[i]!)*.35;}g.setAttribute('folded',new THREE.Float32BufferAttribute(folded,3));
  g.setAttribute('reach',new THREE.Float32BufferAttribute(Array.from({length:p.length/3},(_,i)=>i<6?0:Math.abs(p[i*3]!)),1));g.computeVertexNormals();return g;
}
/** Metres to which a kind is drawn in full, per metre of its span. */
const DETAIL=52,SEEN=330;

function birdMaterial(vertexColors:boolean,glow:{value:number}):THREE.MeshLambertMaterial{
  const material=new THREE.MeshLambertMaterial({vertexColors,side:THREE.DoubleSide});withoutSnow(material);material.name='Bird feathers';
  material.onBeforeCompile=shader=>{
    // Light from the ground and the sky keeps pale birds pale when they are seen from below.
    shader.uniforms.birdGlow=glow;shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float birdGlow;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*birdGlow;');
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec3 folded;attribute float reach;attribute vec3 wing;
// wing.x beat, wing.y folded, wing.z how far the wings swing
vec3 birdBend(vec3 p,float side){float open=1.-wing.y,out1=min(reach,.2),out2=max(0.,reach-.2);float a=sin(wing.x)*wing.z*open+.10*open,b=sin(wing.x-.75)*wing.z*.8*open-.12*open;p.y+=sin(a)*out1+sin(a+b)*out2;p.x-=side*((1.-cos(a))*out1+(1.-cos(a+b))*out2);return p;}`)
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
if(reach>0.){float tilt=(sin(wing.x)*wing.z+.1)*(1.-wing.y),side=sign(position.x);objectNormal=normalize(vec3(objectNormal.x-side*sin(tilt)*objectNormal.y,objectNormal.y,objectNormal.z));}`)
      .replace('#include <begin_vertex>','vec3 transformed=mix(position,folded,wing.y);if(reach>0.)transformed=birdBend(transformed,sign(position.x));');
  };
  material.customProgramCacheKey=()=>'tideland-birds-v2';return material;
}

/** Draws the birds of the island: one instanced mesh per kind up close and one for everything far away. */
export class AmbientBirds {
  readonly root=new THREE.Group();readonly life:BirdLife;
  private readonly glow={value:.3};
  private readonly near=new Map<BirdKind,THREE.InstancedMesh>();private readonly far:THREE.InstancedMesh;
  private readonly dummy=new THREE.Object3D();private readonly tint=new THREE.Color();private readonly farTint=new Map<BirdKind,THREE.Color>();
  readonly shown={near:0,far:0,triangles:0,kinds:{} as Partial<Record<BirdKind,number>>,nearest:Infinity};
  constructor(scene:THREE.Scene,seed:number,halfSize:number,world:BirdWorld,flocks?:BirdLife['flocks']){
    this.life=new BirdLife(seed,halfSize,world,flocks);this.root.name='Ambient birds';this.dummy.rotation.order='YXZ';
    const close=birdMaterial(true,this.glow),distant=birdMaterial(false,this.glow);
    const make=(geometry:THREE.BufferGeometry,material:THREE.Material,count:number)=>{geometry.setAttribute('wing',new THREE.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));const mesh=new THREE.InstancedMesh(geometry,material,count);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.count=0;mesh.visible=false;mesh.raycast=()=>{};this.root.add(mesh);return mesh;};
    for(const kind of Object.keys(LOOK) as BirdKind[]){const mesh=make(birdGeometry(kind),close,kind==='gull'?48:kind==='finch'?40:24);mesh.name=`Birds ${kind}`;this.near.set(kind,mesh);const c=LOOK[kind].colors;this.farTint.set(kind,new THREE.Color(c[0]).lerp(new THREE.Color(c[1]),kind==='gull'?.5:.25));}
    this.far=make(farGeometry(),distant,BIRD_LIMIT);this.far.name='Birds far away';this.far.setColorAt(0,this.tint);scene.add(this.root);
  }
  get flocks():BirdLife['flocks']{return this.life.flocks;}
  reset():void{this.life.reset();}
  update(dt:number,view:BirdFrame,onCall?:(call:BirdCall)=>void):void{
    this.life.update(dt,view,onCall);this.glow.value=.42*view.daylight*(1-view.storm*.4);const counts=new Map<BirdKind,number>(),s=this.shown;s.near=s.far=s.triangles=0;s.kinds={};s.nearest=Infinity;let far=0;
    for(const b of this.life.birds){
      if(!b.alive)continue;const span=LOOK[b.kind].span,d=Math.hypot(b.x-view.x,b.y-view.y,b.z-view.z);if(d>SEEN||d>span*420)continue;
      const mesh=this.near.get(b.kind)!,index=counts.get(b.kind)??0,close=d<DETAIL*Math.max(.7,span)&&index<mesh.instanceMatrix.count,target=close?mesh:this.far,i=close?index:far++;
      this.dummy.position.set(b.x,b.y+b.fold*(.062*LOOK[b.kind].stout+LEG*.8)*span,b.z);this.dummy.rotation.set(-b.pitch-b.fold*.42,b.yaw,-b.bank);this.dummy.scale.setScalar(span);this.dummy.updateMatrix();target.setMatrixAt(i,this.dummy.matrix);
      (target.geometry.getAttribute('wing') as THREE.InstancedBufferAttribute).setXYZ(i,b.beat,b.fold,.74*(1-b.glide*.88));
      if(close)counts.set(b.kind,index+1);else this.far.setColorAt(i,this.farTint.get(b.kind)!);
      s.kinds[b.kind]=(s.kinds[b.kind]??0)+1;s.nearest=Math.min(s.nearest,d);
    }
    for(const [kind,mesh] of this.near)this.flush(mesh,counts.get(kind)??0);this.flush(this.far,far);if(far&&this.far.instanceColor)this.far.instanceColor.needsUpdate=true;
    s.near=[...counts.values()].reduce((a,b)=>a+b,0);s.far=far;
  }
  private flush(mesh:THREE.InstancedMesh,count:number):void{mesh.count=count;mesh.visible=count>0;if(!count)return;mesh.instanceMatrix.needsUpdate=true;(mesh.geometry.getAttribute('wing') as THREE.InstancedBufferAttribute).needsUpdate=true;this.shown.triangles+=mesh.geometry.getAttribute('position').count/3*count;}
  dispose():void{this.root.removeFromParent();for(const mesh of [...this.near.values(),this.far]){mesh.geometry.dispose();(mesh.material as THREE.Material).dispose();mesh.dispose();}}
}
