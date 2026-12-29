import * as THREE from 'three';
import {CRAFT,type Craft,type CraftKind} from '../../world/craft';
import {loadModelsV6} from '../envArt/modelsV6';
import type {V4SurfaceLibrary} from '../envArt/v4SurfaceLibrary';
import {hullLine} from './hullLine';
import {cabGlass,trainMaterial} from '../transport/underMaterial';

interface Part{geometry:THREE.BufferGeometry;material:THREE.Material;slot:string;part:string}
type V=readonly [number,number,number];
/** What the pilot reads; every value comes from the simulation of the same step. */
export interface CraftReading{speed:number;/** 0 to 1. */fuel:number;hull:number;/** Submarine: metres below the surface, water under the keel, way of the bow in degrees. */depth:number;under:number;heading:number;lights:boolean;language:'cs'|'en';/** Places round the submarine, right and ahead in metres. */contacts:readonly {right:number;ahead:number;kind:'lab'|'wreck'|'craft'}[];/** Ground that reaches up to the submarine, 24 sectors of 5 rings. */echo:readonly boolean[]}
const LOD=[16,64,280] as const,DASH=[512,224] as const;
/** Pivots of moving parts of build_craft_v15.py. `axis` for the wheels, which stand at a slant. */
const PIVOT:Readonly<Record<CraftKind,Readonly<Record<string,V>>>>={
  kayak:{paddle:[0,.56,-.20]},
  motorBoat:{wheel:[0,.74,.60],hands:[0,.74,.60],lever:[.235,.76,.47],motor:[0,.56,2.52],prop:[0,-.047,2.943]},
  speedBoat:{wheel:[.36,.735,-.17],hands:[.36,.735,-.17],lever:[.70,.74,-.14],motorL:[-.40,.60,3.12],motorR:[.40,.60,3.12],propL:[-.40,-.06,3.58],propR:[.40,-.06,3.58]},
  submarine:{wheel:[0,0,-.595],hands:[0,0,-.595],rudder:[0,.1,1.29],propL:[-.90,.12,.76],propR:[.90,.12,.76]},
};
const WHEEL:Readonly<Record<CraftKind,number>>={kayak:0,motorBoat:.42,speedBoat:.50,submarine:0};
/** Middle, tilt towards the pilot, width and height of the instruments. */
const FACE:Partial<Readonly<Record<CraftKind,{at:V;tilt:number;size:readonly [number,number]}>>>={motorBoat:{at:[0,.80,.2475],tilt:0,size:[.50,.145]},speedBoat:{at:[.36,.7272,-.3438],tilt:.62-Math.PI/2,size:[.48,.21]},submarine:{at:[0,.0408,-.8232],tilt:.70-Math.PI/2,size:[.56,.245]}};
const LENS:Partial<Readonly<Record<CraftKind,readonly V[]>>>={motorBoat:[[0,.60,-2.292]],speedBoat:[[-.34,.845,-2.312],[.34,.845,-2.312]],submarine:[[-.40,.92,-.872],[.40,.92,-.872]]};
export interface CraftPose{steer:number;power:number;paddle:number;stroke:number;manned:boolean;withPaddle:boolean}

interface View{kind:CraftKind;root:THREE.Group;levels:THREE.Group[];pivots:Map<string,THREE.Group>;lenses:THREE.Mesh[];manned:THREE.Object3D[];paddle:THREE.Object3D|null;beam:THREE.Mesh|null;/** What the pilot sees through the lower half of the bubble at the surface: water, not the hole the sea leaves for the hull. */deep:THREE.Mesh|null;shown:number;spin:number}
/** Pictures of the boats and the submarine. */
export class CraftView{
  readonly root=new THREE.Group();ready=false;private readonly library=new Map<string,Part[][]>();private readonly views=new Map<string,View>();private readonly own:(THREE.Material|THREE.BufferGeometry|THREE.Texture)[]=[];
  private readonly canvas=document.createElement('canvas');private readonly face:THREE.MeshBasicMaterial;private readonly texture:THREE.CanvasTexture;private readonly blank:THREE.MeshBasicMaterial;private text='';
  private readonly lens={disc:new THREE.CircleGeometry(1,20).rotateY(Math.PI),on:new THREE.MeshBasicMaterial({color:0xfff4d8,toneMapped:false}),off:new THREE.MeshBasicMaterial({color:0x4a4d49})};private readonly cone:THREE.BufferGeometry;private readonly glow:THREE.ShaderMaterial;private readonly bowl:THREE.BufferGeometry;private readonly water:THREE.MeshBasicMaterial;
  constructor(){
    this.root.name='Craft';[this.canvas.width,this.canvas.height]=DASH;this.texture=new THREE.CanvasTexture(this.canvas);this.texture.colorSpace=THREE.SRGBColorSpace;this.texture.anisotropy=8;this.face=new THREE.MeshBasicMaterial({map:this.texture,toneMapped:false,name:'Craft instruments'});this.blank=new THREE.MeshBasicMaterial({color:0x07100e,name:'Craft instruments off'});
    this.cone=new THREE.CylinderGeometry(.07,2.3,9,20,1,true).translate(0,-4.5,0).rotateX(Math.PI/2);/* a beam in the water, brightest at the lamp */this.glow=new THREE.ShaderMaterial({name:'Craft beam',transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{power:{value:0}},vertexShader:'varying float vFar;varying float vEdge;void main(){vFar=clamp(-position.z/9.,0.,1.);vec4 v=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*vec3(normal));vEdge=abs(dot(n,normalize(-v.xyz)));gl_Position=projectionMatrix*v;}',fragmentShader:'varying float vFar;varying float vEdge;uniform float power;void main(){float a=power*(1.-vFar)*(1.-vFar)*vEdge*.16;gl_FragColor=vec4(vec3(.80,.95,.90)*a,1.);}'});
    this.bowl=new THREE.SphereGeometry(.735,28,10,0,Math.PI*2,Math.PI/2+.14,Math.PI/2-.14);this.water=new THREE.MeshBasicMaterial({name:'Craft water',side:THREE.BackSide});this.own.push(this.bowl,this.water);
    this.own.push(this.texture,this.face,this.blank,this.lens.disc,this.lens.on,this.lens.off,this.cone,this.glow);
  }
  async load(surfaces:V4SurfaceLibrary,wetness:{value:number}):Promise<void>{
    const scene=await loadModelsV6('craft_v15'),made=await surfaces.apply([scene],'prop',wetness);for(const [slot,m] of made){this.own.push(m);if(slot==='glass'){const glass=cabGlass();this.own.push(glass);made.set(slot,glass);}else{trainMaterial(m,slot);hullLine(m);}}
    scene.updateMatrixWorld(true);scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const [name,lod,slot,part='']=o.name.split('__') as [string,string,string,string?],geometry=o.geometry as THREE.BufferGeometry;geometry.applyMatrix4(o.matrixWorld);this.own.push(geometry);const list=this.library.get(name)??[[],[],[]];list[Number(lod.slice(3))]!.push({geometry,material:made.get(slot)!,slot,part:part.replace(/\.\d+$/,'')});this.library.set(name,list);});this.ready=true;
  }
  sync(list:readonly Craft[]):void{if(!this.ready)return;const live=new Set(list.map(c=>c.id));for(const [id,v] of this.views)if(!live.has(id)){v.root.removeFromParent();this.views.delete(id);}for(const c of list)if(!this.views.has(c.id))this.views.set(c.id,this.make(c.kind));}
  private make(kind:CraftKind):View{
    const root=new THREE.Group(),v:View={kind,root,levels:[],pivots:new Map(),lenses:[],manned:[],paddle:null,beam:null,deep:null,shown:-1,spin:0},pivots=PIVOT[kind];root.name=`Craft ${kind}`;
    this.library.get(kind)?.forEach((parts,lod)=>{const g=new THREE.Group();for(const p of parts){
      if(p.part==='paddle'&&lod>0)continue;const mesh=new THREE.Mesh(p.geometry,p.material);mesh.castShadow=lod<2&&p.slot!=='glass'&&p.part!=='hands';mesh.receiveShadow=p.slot!=='glass';if(p.slot==='glass')mesh.renderOrder=12;const at=pivots[p.part];if(!at||lod>1){g.add(mesh);if(p.part==='skirt')v.manned.push(mesh);if(p.part==='hands')mesh.visible=false;continue;}
      const key=`${lod}:${p.part}`;let hub=v.pivots.get(key);if(!hub){hub=new THREE.Group();hub.position.set(...at);v.pivots.set(key,hub);const motor=p.part.replace('prop','motor'),host=p.part.startsWith('prop')?v.pivots.get(`${lod}:${motor}`):undefined;if(host){hub.position.sub(host.position);host.add(hub);}else g.add(hub);if(p.part==='hands')v.manned.push(hub);if(p.part==='paddle')v.paddle=hub;}
      mesh.position.set(-at[0],-at[1],-at[2]);hub.add(mesh);}
      g.visible=false;root.add(g);v.levels.push(g);});
    // A screw that was made before its motor hangs on the hull: put it on the motor.
    for(const [key,hub] of v.pivots){const m=key.replace('prop','motor'),motor=v.pivots.get(m);if(m!==key&&motor&&hub.parent!==motor){hub.position.sub(motor.position);motor.add(hub);}}
    const face=FACE[kind];if(face&&v.levels[0]){const plane=new THREE.PlaneGeometry(...face.size),m=new THREE.Mesh(plane,this.blank);this.own.push(plane);m.name='Instruments';m.position.set(...face.at);m.rotation.x=face.tilt;v.levels[0].add(m);}
    for(const at of LENS[kind]??[]){const m=new THREE.Mesh(this.lens.disc,this.lens.off);m.position.set(...at);m.scale.setScalar(kind==='submarine'?.068:kind==='motorBoat'?.056:.046);root.add(m);v.lenses.push(m);}
    if(kind==='submarine'){v.beam=new THREE.Mesh(this.cone,this.glow);v.beam.position.set(0,.90,-.90);v.beam.rotation.x=-.16;v.beam.visible=false;v.beam.renderOrder=11;root.add(v.beam);v.deep=new THREE.Mesh(this.bowl,this.water);v.deep.position.set(0,.10,-.72);v.deep.visible=false;root.add(v.deep);}
    v.manned.forEach(o=>{o.visible=false;});if(v.paddle)v.paddle.visible=false;this.root.add(root);return v;
  }
  place(c:Craft,position:THREE.Vector3,turn:THREE.Quaternion,eye:THREE.Vector3,pose:CraftPose,dt:number,under:number,day=1):void{
    const v=this.views.get(c.id);if(!v)return;v.root.position.copy(position);v.root.quaternion.copy(turn);/* a kayak is small: its simpler forms come sooner */const d=position.distanceTo(eye)*(c.kind==='kayak'?1.35:1),lod=d<LOD[0]?0:d<LOD[1]?1:d<LOD[2]?2:-1;if(lod!==v.shown){v.shown=lod;v.levels.forEach((g,i)=>{g.visible=i===lod;});v.root.visible=lod>=0;}if(lod<0)return;
    const slant=WHEEL[v.kind],turnBy=(name:string,set:(g:THREE.Group)=>void)=>{for(const k of [0,1]){const g=v.pivots.get(`${k}:${name}`);if(g)set(g);}};v.spin+=pose.power*dt*34;
    const wheel=(g:THREE.Group)=>{g.quaternion.setFromAxisAngle(this.axis.set(0,Math.sin(slant),Math.cos(slant)),-pose.steer*(v.kind==='submarine'?.30:.42));};turnBy('wheel',wheel);turnBy('hands',wheel);
    for(const m of ['motor','motorL','motorR','rudder'])turnBy(m,g=>{g.rotation.y=pose.steer*(m==='rudder'?.5:.40);});turnBy('lever',g=>{g.rotation.x=-pose.power*.5;});for(const [k,s] of [['prop',1],['propL',-1],['propR',1]] as const)turnBy(k,g=>{g.rotation.z=v.spin*s;});
    if(v.paddle){v.paddle.visible=pose.manned&&pose.withPaddle;const s=Math.sin(pose.paddle),f=Math.cos(pose.paddle),k=pose.stroke;/* one blade goes in ahead and is drawn aft, then the other */v.paddle.rotation.set(-.12*k*Math.abs(s),-f*.42*k,s*.46*k);v.paddle.position.set(PIVOT.kayak.paddle![0],PIVOT.kayak.paddle![1]-.03*Math.abs(s)*k,PIVOT.kayak.paddle![2]);}
    for(const o of v.manned)o.visible=pose.manned;if(v.deep&&(v.deep.visible=pose.manned&&!c.dock&&under<.5))this.water.color.setRGB(.012,.075,.095).multiplyScalar(.08+.92*day);const lit=!!c.lights&&(!CRAFT[c.kind].tank||c.fuel>0);for(const l of v.lenses)l.material=lit?this.lens.on:this.lens.off;if(v.beam){v.beam.visible=lit&&under>.2&&!c.dock&&position.y<-.7;this.glow.uniforms.power!.value=under*.55;}
    const face=v.levels[0]?.getObjectByName('Instruments') as THREE.Mesh|undefined;if(face)face.material=pose.manned?this.face:this.blank;
  }
  private readonly axis=new THREE.Vector3();
  /** Paints the instruments of the craft somebody drives, when something on them changed. */
  read(kind:CraftKind,r:CraftReading,sweep:number):void{
    if(kind==='kayak')return;const sub=kind==='submarine',text=[Math.round(r.speed),Math.round(r.fuel*40),Math.round(r.hull),sub?r.depth.toFixed(1):'',sub?Math.round(r.under):'',Math.round(r.heading/3),r.lights,r.language,sub?Math.round(sweep*30):''].join('|');if(text===this.text)return;this.text=text;
    const c=this.canvas.getContext('2d')!,[W,H]=DASH,cs=r.language==='cs',font=(px:number,w=600)=>{c.font=`${w} ${px}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;},say=(s:string,x:number,y:number,px:number,color:string,align:CanvasTextAlign='left',w=600)=>{font(px,w);c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y);};c.textBaseline='middle';c.fillStyle=sub?'#04110f':'#14181a';c.fillRect(0,0,W,H);
    const bar=(name:string,v:number,y:number,x:number,w:number)=>{const low=v<.2;say(name,x,y,24,'#aab3a8','left',500);c.fillStyle='#26302c';c.fillRect(x+92,y-9,w,18);c.fillStyle=low?'#e2482c':'#d9d3bd';c.fillRect(x+92,y-9,w*Math.max(0,Math.min(1,v)),18);};
    if(!sub){
      const x=128,y=122,R=96,top=kind==='speedBoat'?60:30;c.fillStyle='#e4dfcd';c.beginPath();c.arc(x,y,R,0,7);c.fill();for(let i=0;i<=30;i++){const a=(225-270*i/30)*Math.PI/180,big=i%5===0;c.strokeStyle='#23272a';c.lineWidth=big?5:2;c.beginPath();c.moveTo(x+Math.cos(a)*(R-5),y-Math.sin(a)*(R-5));c.lineTo(x+Math.cos(a)*(R-(big?21:13)),y-Math.sin(a)*(R-(big?21:13)));c.stroke();if(big)say(String(top/6*(i/5)),x+Math.cos(a)*(R-37),y-Math.sin(a)*(R-37)+1,24,'#23272a','center');}
      const a=(225-270*Math.min(1,Math.abs(r.speed)/top))*Math.PI/180;c.strokeStyle='#d0412a';c.lineWidth=6;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*(R-22),y-Math.sin(a)*(R-22));c.stroke();c.fillStyle='#23272a';c.beginPath();c.arc(x,y,10,0,7);c.fill();say('km/h',x,y+R-26,20,'#23272a','center',500);
      bar(cs?'PALIVO':'FUEL',r.fuel,52,250,140);bar(cs?'TRUP':'HULL',r.hull/100,96,250,140);say(compass(r.heading,cs),250,160,58,'#e4dfcd');say(`${Math.round(r.heading)}°`,340,164,34,'#aab3a8');if(r.lights)say(cs?'SVĚTLO':'LAMP',480,160,22,'#ffd98a','right');
    }else{
      // Sonar: the bow is up, one ring every 20 m.
      const x=112,y=112,R=104;c.fillStyle='#062620';c.beginPath();c.arc(x,y,R,0,7);c.fill();c.fillStyle='#1d7a5c';r.echo.forEach((on,i)=>{if(!on)return;const s=i%24,k=Math.floor(i/24),a0=(s-.5)/24*Math.PI*2-Math.PI/2,a1=a0+Math.PI/12;c.globalAlpha=.75-.09*k;c.beginPath();c.arc(x,y,(k+1)/5*R,a0,a1);c.arc(x,y,k/5*R,a1,a0,true);c.fill();});c.globalAlpha=1;c.strokeStyle='#2c8f70';c.lineWidth=1.5;for(const k of [.2,.4,.6,.8,1]){c.beginPath();c.arc(x,y,R*k,0,7);c.stroke();}
      const a=sweep*Math.PI*2-Math.PI/2;c.strokeStyle='#8dffcf';c.lineWidth=3;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*R,y+Math.sin(a)*R);c.stroke();for(const q of r.contacts){let px=q.right,py=-q.ahead;const d=Math.hypot(px,py),k=d>100?R*.97/d:R/100;px*=k;py*=k;c.fillStyle=q.kind==='lab'?'#ffd34d':q.kind==='craft'?'#ff8a5c':'#d9fff0';if(q.kind==='lab'){c.fillRect(x+px-8,y+py-8,16,16);c.fillStyle='#062620';c.fillRect(x+px-3,y+py-3,6,6);}else{c.beginPath();c.arc(x+px,y+py,6,0,7);c.fill();}}c.fillStyle='#e8fff6';c.beginPath();c.moveTo(x,y-10);c.lineTo(x+6,y+7);c.lineTo(x-6,y+7);c.fill();
      say(cs?'HLOUBKA':'DEPTH',238,24,22,'#6fbfa4','left',500);say(r.depth.toFixed(1),238,68,68,'#c9ffe9','left',700);say('m',238+c.measureText(r.depth.toFixed(1)).width+8,84,28,'#6fbfa4');say(`${cs?'pod kýlem':'below keel'} ${Math.round(r.under)} m`,238,116,25,r.under<3?'#ffb257':'#9fd9c4','left',500);bar(cs?'BATERIE':'POWER',r.fuel,152,238,128);bar(cs?'TRUP':'HULL',r.hull/100,186,238,128);say(`${compass(r.heading,cs)} ${Math.round(r.heading)}°`,500,32,30,'#c9ffe9','right');
    }
    this.texture.needsUpdate=true;
  }
  dispose():void{this.root.removeFromParent();this.views.clear();for(const o of this.own)o.dispose();}
}
/** Name of a direction; 0 is north (-z), 90 east. */
export const compass=(degrees:number,cs:boolean):string=>(cs?['S','SV','V','JV','J','JZ','Z','SZ']:['N','NE','E','SE','S','SW','W','NW'])[Math.round((((degrees%360)+360)%360)/45)%8]!;

const POINTS=56,COLS=6;
/** Foam a boat leaves behind: two arms that spread and the churned water of the screw between them. Lies on the drawn sea. */
export class CraftWake{
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;private readonly trail:{x:number;z:number;rx:number;rz:number;age:number;force:number}[]=[];private readonly pos=new Float32Array(POINTS*COLS*3);private readonly color=new Float32Array(POINTS*COLS*4);private step=0;
  constructor(){
    const g=new THREE.BufferGeometry(),index:number[]=[];g.setAttribute('position',new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('color',new THREE.BufferAttribute(this.color,4).setUsage(THREE.DynamicDrawUsage));for(let i=0;i<POINTS-1;i++)for(let k=0;k<COLS-1;k++){const a=i*COLS+k;index.push(a,a+COLS,a+1,a+1,a+COLS,a+COLS+1);}g.setIndex(index);
    const m=new THREE.MeshBasicMaterial({name:'Craft wake',transparent:true,vertexColors:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('void main() {','varying vec2 vFoam;\nvoid main() {vFoam=position.xz;');s.fragmentShader=s.fragmentShader.replace('void main() {','varying vec2 vFoam;float wh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}\nvoid main() {').replace('#include <opaque_fragment>','float foam=wn(vFoam*2.1)*.5+wn(vFoam*6.3)*.32+wn(vFoam*17.)*.18;diffuseColor.a=smoothstep(1.-vColor.a*1.05,1.35-vColor.a*.8,foam+.18)*min(1.,vColor.a*1.6);\n#include <opaque_fragment>');};m.customProgramCacheKey=()=>'craft-wake';
    this.mesh=new THREE.Mesh(g,m);this.mesh.name='Craft wake';this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=2;
  }
  /** `x`, `z`: stern of the boat; `rx`, `rz`: its right side; `force`: 0 to 1. */
  update(dt:number,at:{x:number;z:number;rx:number;rz:number;half:number;force:number}|null,life:number,seaAt:(x:number,z:number)=>number,day:number):void{
    for(const p of this.trail)p.age+=dt;while(this.trail.length&&(this.trail[this.trail.length-1]!.age>life||this.trail.length>=POINTS))this.trail.pop();
    if(at){const last=this.trail[1];this.step+=dt;if(!last||Math.hypot(last.x-at.x,last.z-at.z)>.55&&this.step>life/(POINTS+4)){this.trail.unshift({x:at.x,z:at.z,rx:at.rx,rz:at.rz,age:0,force:at.force});this.step=0;}else if(this.trail[0])Object.assign(this.trail[0],{x:at.x,z:at.z,rx:at.rx,rz:at.rz,age:0,force:at.force});}
    const n=this.trail.length;this.mesh.visible=n>2;if(n<3)return;const half=at?.half??this.half;this.half=half;this.mesh.material.color.setScalar(.12+.80*day);
    this.trail.forEach((p,i)=>{const t=p.age/life,fade=p.force*(1-t)*(1-t),wide=half*.75+p.age*(.35+1.1*p.force),arm=.25+p.age*.28,side=[-wide-arm,-wide,-half*.45-p.age*.12,half*.45+p.age*.12,wide,wide+arm],alpha=[0,.80*fade,.78*fade*Math.max(0,1-t*1.6),.78*fade*Math.max(0,1-t*1.6),.80*fade,0];
      for(let k=0;k<COLS;k++){const q=(i*COLS+k)*3,x=p.x+p.rx*side[k]!,z=p.z+p.rz*side[k]!;this.pos[q]=x;this.pos[q+1]=seaAt(x,z)+.03;this.pos[q+2]=z;const o=(i*COLS+k)*4;this.color[o]=this.color[o+1]=this.color[o+2]=1;this.color[o+3]=alpha[k]!;}});
    const g=this.mesh.geometry;g.setDrawRange(0,(n-1)*(COLS-1)*6);g.attributes.position!.needsUpdate=true;g.attributes.color!.needsUpdate=true;
  }
  private half=1;
  clear():void{this.trail.length=0;this.mesh.visible=false;}
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
