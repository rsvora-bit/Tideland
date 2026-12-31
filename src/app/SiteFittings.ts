import * as THREE from 'three';
import type {Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {loadModelsV6} from '../rendering/envArt/modelsV6';
import type {LandmarkSite} from '../world/landmarkSites';
import {BOX,SILL_STEPS,doorId,doorsOf,fittedKinds,inTheWay,leafMiddle,leavesAt,panesOf,rememberDoor} from '../world/siteFittings';

export interface FittingsHost{
  scene:THREE.Scene;surfaces:V4SurfaceLibrary;wetness:{value:number};physics:PhysicsWorld;interactions:InteractionSystem;cs():boolean;key():string;feet():Vec3;/** Where the save keeps which doors stand open. */memory():{openDoors?:string[]}|undefined;/** Others who could stand in a doorway. */bodies():readonly Vec3[];
  notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;/** Broken glass is heard. */noise(radius:number):void;shown(root:THREE.Object3D):void;
}
interface Frame{x:number;y:number;z:number;yaw:number}
interface Container{id:string;frame():Frame;may():boolean;swing:number;tint:THREE.Color;at:number;goal:number;solid:'shut'|'open'|'moving'|'';hits:THREE.Mesh[];last:string}
interface Window{id:string;m:THREE.Matrix4;w:number;h:number;p:Vec3;yaw:number;hard:boolean;state:0|1;since:number;cracks:number;rest:THREE.Mesh|null}
/** Seconds of a swing, how far fittings are drawn, falling pieces kept at once, and when a broken window has been mended while nobody was near. */
const SWING=.9,SEEN=260,PIECES=110,MEND={AFTER:1800,AWAY:150};
const UP=new THREE.Vector3(0,1,0);
/** Container doors and window glass of the Harbor and the Outpost. The models leave both out; what is drawn here is also what is solid. */
export class SiteFittings{
  readonly root=new THREE.Group();private readonly boxes:Container[]=[];private readonly windows:Window[]=[];private readonly drawn:{mesh:THREE.InstancedMesh;side:0|1}[]=[];private glass:THREE.InstancedMesh|null=null;private pieces:THREE.InstancedMesh|null=null;private glassLook:THREE.Material|null=null;
  private readonly crackLook=new THREE.MeshBasicMaterial({color:0xe9f2f2,transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide});private readonly own:{dispose():void}[]=[this.crackLook];private readonly flying:{p:THREE.Vector3;v:THREE.Vector3;q:THREE.Quaternion;spin:THREE.Vector3;floor:number;left:number;size:THREE.Vector3}[]=[];private dead=false;private time=0;private pending:{left:number;from:Vec3;to:Vec3}|null=null;
  constructor(sites:readonly LandmarkSite[],private readonly host:FittingsHost){
    this.root.name='Doors and glass of the sites';host.scene.add(this.root);
    for(const site of sites){if(!fittedKinds.includes(site.kind))continue;const s=Math.sin(site.yaw),c=Math.cos(site.yaw),place=(x:number,z:number,y:number,yaw:number):Frame=>({x:site.x+x*c+z*s,y:site.y+y,z:site.z-x*s+z*c,yaw:site.yaw+yaw});
      doorsOf(site.kind).forEach((d,i)=>{const frame=place(d.x,d.z,d.y,d.yaw);const id=doorId(site.kind,i);this.add(id,()=>frame,()=>true,d.swing,d.tint,host.memory()?.openDoors?.includes(id));});
      panesOf(site.kind).forEach((p,i)=>{const f=place(p.x,p.z,p.y,p.yaw),w:Window={id:`glass:${site.kind}-${i}`,m:new THREE.Matrix4().compose(new THREE.Vector3(f.x,f.y,f.z),new THREE.Quaternion().setFromAxisAngle(UP,f.yaw),new THREE.Vector3(1,1,1)),w:p.w,h:p.h,p:{x:f.x,y:f.y,z:f.z},yaw:f.yaw,hard:p.hard,state:0,since:0,cracks:0,rest:null};this.windows.push(w);this.hang(w);});}
  }
  /** A container the site itself does not hold, such as the one on the hook of the crane. */
  add(id:string,frame:()=>Frame,may:()=>boolean,swing:number,tint:readonly [number,number,number],open=false):void{
    const box:Container={id,frame,may,swing,tint:new THREE.Color(...tint),at:open?1:0,goal:open?1:0,solid:'',hits:[],last:''};
    for(const side of [0,1]){const hit=new THREE.Mesh(new THREE.BoxGeometry(BOX.LEAF+.04,BOX.LEAF_H,.14),new THREE.MeshBasicMaterial({visible:false}));this.host.scene.add(hit);box.hits.push(hit);
      this.host.interactions.register({id:`${id}-${side}`,kind:'containerDoor',object:hit,position:()=>hit.position,enabled:()=>box.may(),info:()=>{const cs=this.host.cs();return{title:cs?'Vrata kontejneru':'Container doors',action:box.goal?cs?'ZAVŘÍT':'CLOSE':cs?'OTEVŘÍT':'OPEN',detail:'',key:this.host.key()};},interact:()=>this.toggle(box)});}
    this.boxes.push(box);if(this.drawn.length)this.sow();this.settle(box);this.pose(box);
  }
  async load():Promise<void>{
    let scene:THREE.Group;try{scene=await loadModelsV6('fittings_v22');}catch(error){console.warn('Container doors unavailable.',error);return;}
    const pane=new THREE.Mesh(new THREE.BoxGeometry(1,1,.012),new THREE.MeshBasicMaterial());pane.name='pane__lod0__glass';scene.add(pane);const made=await this.host.surfaces.apply([scene],'prop',this.host.wetness);for(const m of made.values())this.own.push(m);if(this.dead){this.free();return;}
    scene.updateMatrixWorld(true);this.glassLook=made.get('glass')??null;
    for(const o of scene.children.slice())o.traverse(m=>{if(!(m instanceof THREE.Mesh)||m===pane)return;const [name,lod]=m.name.split('__');if(lod!=='lod0')return;const g=m.geometry as THREE.BufferGeometry;g.applyMatrix4(m.matrixWorld);this.own.push(g);this.leaves.push({g,m:m.material as THREE.Material,side:name==='doorL'?0:1,tinted:/__enamel/.test(m.name)});});
    const n=Math.max(1,this.windows.length);this.glass=new THREE.InstancedMesh(pane.geometry,this.glassLook!,n);this.glass.name='Window glass';this.glass.renderOrder=4;this.own.push(pane.geometry);this.root.add(this.glass);
    const chip=new THREE.BufferGeometry();chip.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.4,0,.5,-.25,0,.05,.55,0],3));chip.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));this.own.push(chip);const look=new THREE.MeshStandardMaterial({name:'broken glass',color:0xcfe0dc,roughness:.1,transparent:true,opacity:.6,side:THREE.DoubleSide});this.own.push(look);this.pieces=new THREE.InstancedMesh(chip,look,PIECES);this.pieces.name='Falling glass';this.pieces.count=0;this.pieces.visible=false;this.pieces.frustumCulled=false;this.root.add(this.pieces);
    this.sow();this.show();this.host.shown(this.root);
  }
  private readonly leaves:{g:THREE.BufferGeometry;m:THREE.Material;side:0|1;tinted:boolean}[]=[];
  /** One draw for each surface and side holds all leaves. */
  private sow():void{for(const d of this.drawn){d.mesh.removeFromParent();d.mesh.dispose();}this.drawn.length=0;for(const l of this.leaves){const mesh=new THREE.InstancedMesh(l.g,l.m,this.boxes.length);mesh.name=`Container doors ${l.side}`;/* the panel casts the shadow of the whole leaf */mesh.castShadow=l.tinted;mesh.receiveShadow=true;if(l.tinted)this.boxes.forEach((b,i)=>mesh.setColorAt(i,b.tint));this.drawn.push({mesh,side:l.side});this.root.add(mesh);}for(const b of this.boxes){b.last='';this.pose(b);}}
  private toggle(box:Container):void{
    if(box.at!==box.goal)return;const f=box.frame(),s=Math.sin(f.yaw),c=Math.cos(f.yaw),mid={x:f.x-s*BOX.HALF_L,y:f.y+1.2,z:f.z-c*BOX.HALF_L};
    if(box.goal===1){const near=(p:Vec3)=>{const dx=p.x-f.x,dz=p.z-f.z;return Math.abs(p.y-f.y)<2.2&&inTheWay({x:dx*c-dz*s,z:dx*s+dz*c});};if(near(this.host.feet())||this.host.bodies().some(near)){this.host.notify('Vratům někdo stojí v cestě','Somebody stands in the way of the doors');return;}}
    box.goal=box.goal?0:1;const memory=this.host.memory();if(memory){const doors=rememberDoor(memory.openDoors,box.id,box.goal===1);if(doors)memory.openDoors=doors;else delete memory.openDoors;}this.host.sound('device.gate',mid,.55);this.settle(box);
  }
  /** Shut leaves stop everything; while they swing nobody is pushed; open ones stand beside the way in. */
  private settle(box:Container):void{
    const now=!box.may()?'':box.at!==box.goal?'moving':box.goal?'open':'shut';if(now===box.solid)return;const had=box.solid;box.solid=now;const id=`rig-${box.id}`;if((had==='')!==(now===''))this.step(box,now!=='');if(now===''||now==='moving'){this.host.physics.removeStructure(id);return;}
    const f=box.frame(),s=Math.sin(f.yaw),c=Math.cos(f.yaw);this.host.physics.setStructure(id,leavesAt(box.swing,box.at).map(l=>{const m=leafMiddle(l);return{position:{x:f.x+m.x*c+m.z*s,y:f.y+BOX.SILL+BOX.LEAF_H/2,z:f.z-m.x*s+m.z*c},halfExtents:{x:BOX.LEAF/2,y:BOX.LEAF_H/2,z:BOX.THICK/2+.02},rotation:f.yaw+l.turn};}));
  }
  /** The sill can be stepped over whether the doors are shut or not. */
  private step(box:Container,there:boolean):void{
    const id=`sill-${box.id}`;if(!there){this.host.physics.removeStructure(id);return;}const f=box.frame(),s=Math.sin(f.yaw),c=Math.cos(f.yaw);
    this.host.physics.setStructure(id,SILL_STEPS.map(b=>({position:{x:f.x+b.position.z*s,y:f.y+b.position.y,z:f.z+b.position.z*c},halfExtents:b.halfExtents,rotation:f.yaw})));
  }
  private pose(box:Container):void{
    const f=box.frame(),key=`${box.at.toFixed(3)} ${f.x.toFixed(3)} ${f.y.toFixed(3)} ${f.z.toFixed(3)}`;if(key===box.last)return;box.last=key;const s=Math.sin(f.yaw),c=Math.cos(f.yaw),i=this.boxes.indexOf(box),k=box.at*box.at*(3-2*box.at),m=new THREE.Matrix4();
    leavesAt(box.swing,k).forEach((l,side)=>{const q=new THREE.Quaternion().setFromAxisAngle(UP,f.yaw+l.turn),at=new THREE.Vector3(f.x+l.x*c+l.z*s,f.y+BOX.SILL,f.z-l.x*s+l.z*c),mid=leafMiddle(l);m.compose(at,q,new THREE.Vector3(1,1,1));for(const d of this.drawn)if(d.side===side){d.mesh.setMatrixAt(i,m);d.mesh.instanceMatrix.needsUpdate=true;d.mesh.boundingSphere=null;}
      const hit=box.hits[side]!;hit.position.set(f.x+mid.x*c+mid.z*s,f.y+BOX.SILL+BOX.LEAF_H/2,f.z-mid.x*s+mid.z*c);hit.quaternion.copy(q);hit.updateMatrixWorld();});
  }
  // ---- glass
  private hang(w:Window):void{this.host.physics.setStructure(w.id,[{position:w.p,halfExtents:{x:w.w/2,y:w.h/2,z:.03},rotation:w.yaw,...(w.hard?{}:{glass:true})}]);}
  private show():void{if(!this.glass)return;const m=new THREE.Matrix4();this.windows.forEach((w,i)=>this.glass!.setMatrixAt(i,m.copy(w.m).scale(w.state?new THREE.Vector3(0,0,0):new THREE.Vector3(w.w,w.h,1))));this.glass.instanceMatrix.needsUpdate=true;this.glass.boundingSphere=null;}
  /** A shot flew along this way: every pane on it breaks or cracks. */
  shot(from:Vec3,to:Vec3):void{for(const hit of this.host.physics.panesOn(from,to)){const w=this.windows.find(w=>w.id===hit.id);if(w)this.shatter(w,hit.point,{x:to.x-from.x,y:to.y-from.y,z:to.z-from.z},1);}}
  /** Something struck hard glass, which holds. */
  crack(id:string,at:Vec3):void{const w=this.windows.find(w=>w.id===id);if(!w||w.state)return;this.host.sound('glass.crack',at,.7);if(w.cracks>=8||!this.glassLook)return;w.cracks++;
    const l=new THREE.Vector3(at.x,at.y,at.z).applyMatrix4(w.m.clone().invert()),v:number[]=[];for(let i=0;i<9;i++){let a=i/9*Math.PI*2+Math.random()*.5,x=l.x,y=l.y;for(let k=0;k<3;k++){const step=.03+Math.random()*.07,nx=THREE.MathUtils.clamp(x+Math.cos(a)*step,-w.w/2,w.w/2),ny=THREE.MathUtils.clamp(y+Math.sin(a)*step,-w.h/2,w.h/2),b=.0018*(3-k)/2;v.push(x-Math.sin(a)*b,y+Math.cos(a)*b,0,x+Math.sin(a)*b,y-Math.cos(a)*b,0,nx,ny,0);x=nx;y=ny;a+=(Math.random()-.5)*.9;}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));if(!w.rest){w.rest=new THREE.Mesh(g,this.crackLook);w.rest.name='Cracks';w.rest.renderOrder=5;w.rest.matrixAutoUpdate=false;w.rest.matrix.copy(w.m).multiply(new THREE.Matrix4().makeTranslation(0,0,.009));this.root.add(w.rest);w.rest.updateMatrixWorld(true);}else{const old=w.rest.geometry as THREE.BufferGeometry,a=old.getAttribute('position').array,all=new Float32Array(a.length+v.length);all.set(a);all.set(v,a.length);g.setAttribute('position',new THREE.BufferAttribute(all,3));old.dispose();w.rest.geometry=g;}}
  private shatter(w:Window,at:Vec3,way:Vec3,force:number):void{
    if(w.state)return;if(w.hard){this.crack(w.id,at);return;}w.state=1;w.since=this.time;this.host.physics.removeStructure(w.id);this.show();this.host.sound('glass.break',at);this.host.noise(16);
    // Teeth stay in the frame, the rest falls the way of the blow.
    const v:number[]=[],edge=(x0:number,y0:number,x1:number,y1:number,ix:number,iy:number)=>{const n=Math.max(4,Math.round(Math.hypot(x1-x0,y1-y0)/.13));for(let i=0;i<n;i++){if(Math.random()<.25)continue;const a=i/n,b=(i+1)/n,t=(a+b)/2+(Math.random()-.5)*.6/n,d=.03+Math.random()**2*.24;v.push(x0+(x1-x0)*a,y0+(y1-y0)*a,0,x0+(x1-x0)*b,y0+(y1-y0)*b,0,x0+(x1-x0)*t+ix*d,y0+(y1-y0)*t+iy*d,0);}},X=w.w/2,Y=w.h/2;edge(-X,-Y,X,-Y,0,1);edge(X,-Y,X,Y,-1,0);edge(X,Y,-X,Y,0,-1);edge(-X,Y,-X,-Y,1,0);
    if(this.pieces){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();w.rest=new THREE.Mesh(g,this.pieces.material as THREE.Material);w.rest.name='Glass in the frame';w.rest.matrixAutoUpdate=false;w.rest.matrix.copy(w.m);this.root.add(w.rest);w.rest.updateMatrixWorld(true);}
    const l=Math.hypot(way.x,way.y,way.z)||1,n=Math.min(48,Math.round(18+w.w*w.h*16)),spot=new THREE.Vector3(),floor=this.host.physics.floorBelow({x:w.p.x+way.x/l*.4,y:w.p.y,z:w.p.z+way.z/l*.4},5)??w.p.y-w.h/2-1;
    for(let i=0;i<n;i++){if(this.flying.length>=PIECES)this.flying.shift();spot.set((Math.random()-.5)*w.w,(Math.random()-.5)*w.h,0).applyMatrix4(w.m);const push=(.5+Math.random()*1.8)*force*(Math.random()<.2?-.4:1);this.flying.push({p:spot.clone(),v:new THREE.Vector3(way.x/l*push+(Math.random()-.5)*.8,Math.random()*.7,way.z/l*push+(Math.random()-.5)*.8),q:new THREE.Quaternion().random(),spin:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(14),floor:floor+.006+Math.random()*.006,left:9+Math.random()*3,size:new THREE.Vector3(.04+Math.random()*.14,.04+Math.random()*.16,1)});}
  }
  /** A blow of whatever is in the hand. True when there is glass to hit; it breaks as the hand arrives. */
  blow(eye:Vec3,way:Vec3,reach=2.1):boolean{
    const to={x:eye.x+way.x*reach,y:eye.y+way.y*reach,z:eye.z+way.z*reach},soft=this.host.physics.panesOn(eye,to)[0],hard=this.host.physics.shotHit(eye,to),blocked=hard&&(!soft||hard.distance<Math.hypot(soft.point.x-eye.x,soft.point.y-eye.y,soft.point.z-eye.z));if(blocked&&!hard.id?.startsWith('glass:')||!blocked&&!soft)return false;this.pending={left:.13,from:{...eye},to};return true;
  }
  /** The benchmark opens the ground-level doors of a site by hand, 0 shut to 1 open; it ends with 0. */
  hold(kind:number,open:number):void{for(const b of this.boxes)if(b.id.startsWith(`container-${kind}-`))b.at=b.goal=open;}
  update(dt:number,viewer:Vec3):void{
    this.time+=dt;if(this.pending&&(this.pending.left-=dt)<=0){const {from,to}=this.pending;this.pending=null;const hard=this.host.physics.shotHit(from,to);if(hard?.id?.startsWith('glass:'))this.crack(hard.id,hard.point);else this.shot(from,to);}
    for(const b of this.boxes){if(!b.may()){b.goal=0;b.at=0;}else if(b.at!==b.goal)b.at=b.goal>b.at?Math.min(1,b.at+dt/SWING):Math.max(0,b.at-dt/SWING);this.settle(b);this.pose(b);}
    const far=(p:Vec3)=>Math.hypot(p.x-viewer.x,p.z-viewer.z);const seen=this.boxes.some(b=>far(b.frame())<SEEN)||this.windows.some(w=>far(w.p)<SEEN);this.root.visible=seen;
    for(const w of this.windows)if((w.state||w.cracks)&&this.time-w.since>MEND.AFTER&&far(w.p)>MEND.AWAY){w.state=0;w.cracks=0;w.since=this.time;w.rest?.removeFromParent();w.rest?.geometry.dispose();w.rest=null;this.hang(w);this.show();}
    if(!this.pieces||!this.flying.length&&!this.pieces.count)return;const m=new THREE.Matrix4(),turn=new THREE.Quaternion(),scale=new THREE.Vector3();
    for(let i=this.flying.length-1;i>=0;i--){const f=this.flying[i]!;f.left-=dt;if(f.left<=0){this.flying.splice(i,1);continue;}if(f.p.y>f.floor){f.v.y-=9.8*dt;f.p.addScaledVector(f.v,dt);f.q.multiply(turn.setFromEuler(new THREE.Euler(f.spin.x*dt,f.spin.y*dt,f.spin.z*dt)));if(f.p.y<=f.floor){f.p.y=f.floor;f.q.setFromEuler(new THREE.Euler(-Math.PI/2,0,f.spin.x));}}}
    this.flying.forEach((f,i)=>this.pieces!.setMatrixAt(i,m.compose(f.p,f.q,scale.copy(f.size).multiplyScalar(Math.min(1,f.left*1.4)))));this.pieces.count=this.flying.length;this.pieces.visible=this.flying.length>0;this.pieces.instanceMatrix.needsUpdate=true;
  }
  report(){return{doors:this.boxes.map(b=>({id:b.id,open:b.at,goal:b.goal,solid:b.solid,...b.frame()})),windows:this.windows.map(w=>({id:w.id,broken:w.state===1,cracks:w.cracks,hard:w.hard,yaw:w.yaw,...w.p})),toggle:(id:string)=>{const b=this.boxes.find(b=>b.id===id);if(b)this.toggle(b);}};}
  private free():void{for(const o of this.own)o.dispose();this.own.length=0;}
  dispose():void{this.dead=true;for(const b of this.boxes){this.host.physics.removeStructure(`rig-${b.id}`);this.host.physics.removeStructure(`sill-${b.id}`);b.hits.forEach((h,i)=>{this.host.interactions.remove(`${b.id}-${i}`);h.removeFromParent();h.geometry.dispose();(h.material as THREE.Material).dispose();});}for(const w of this.windows){this.host.physics.removeStructure(w.id);w.rest?.geometry.dispose();}for(const d of this.drawn)d.mesh.dispose();this.glass?.dispose();this.pieces?.dispose();this.root.removeFromParent();this.free();}
}
