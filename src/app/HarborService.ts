import * as THREE from 'three';
import type {GameState,Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {LoopEmitter} from '../audio/AudioMixer';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {V4SurfaceLibrary} from '../rendering/envArt/v4SurfaceLibrary';
import {loadModelsV6} from '../rendering/envArt/modelsV6';
import {LightPools,WallLight} from '../rendering/lightPools';
import {harborWalls} from '../world/harborWalls';
import {createRaider,type WildlifeActor} from '../combat/wildlife';
import {HARBOR} from '../world/harborPlan';
import {HARBOR_PLACE,siteAnchor,type LandmarkSite} from '../world/landmarkSites';
import {insertFuse,removeFuse} from '../survival/access';
import {CRANE,CRANE_PATH,cranePose,cranePower,harborGuardId,harborWatch,startCrane,updateCrane} from '../survival/harborCrane';

export interface HarborHost{
  /** 0 by day, 1 when the lamps burn. */night():number;scene:THREE.Scene;surfaces:V4SurfaceLibrary;wetness:{value:number};physics:PhysicsWorld;interactions:InteractionSystem;state():GameState;cs():boolean;key():string;count(item:'electricFuse'):number;/** Puts a used fuse back into the pack. */giveFuse(seconds:number):void;notify(cs:string,en:string):void;sound(cue:string,at:Vec3,volume?:number):void;changed():void;save():void;enter(actor:WildlifeActor):void;leave(actor:WildlifeActor):void;shown(root:THREE.Object3D):void;
}
/** Free ground where the guards walk, in metres of the site: x0, x1, z0, z1. */
const WATCH=[[-2.4,1.4,-17,12],[-20,-6,9.6,13],[8.2,17,8.4,10.6],[-5,7,64.6,69]] as const,ROLES=['guard','scavenger','guard','lookout'] as const,NEAR=150;
/** The Harbor while the game runs: its guards, the fuse box in the customs house and the crane that sets a box down on the quay. The freighter itself is ShipService. */
export class HarborService{
  readonly root=new THREE.Group();private readonly parts=new Map<string,THREE.Group>();private readonly own:(THREE.Material|THREE.BufferGeometry)[]=[];private readonly targets:THREE.Mesh[]=[];private crew:WildlifeActor[]=[];private manned=false;private dead=false;private solid='';private readonly pad:Vec3&{yaw:number};private beat=0;private moving=false;
  /** On the quay, in the warehouse, along the pier and at the ship. */
  private readonly pools=new LightPools([...[[-11.5,-5,11],[17.6,-9,11],[29,12,10],[-29,12,10],[0,-22,10],[0,8,9]].map(([x,z,r])=>({x:x!,y:.075,z:z!,r:r!,gain:7})),...[[-27,-15.5],[-17,-15.5]].map(([x,z])=>({x:x!,y:.075,z:z!,r:6.5,gain:5,warm:true})),{x:22.3,y:.175,z:-17.4,r:3,gain:5,warm:true},{x:28.4,y:.175,z:-17.4,r:3,gain:5,warm:true},...[[0,24,8],[0,40,9],[0,55,8],[-21,67,9],[-7,68,8],[8,68,8],[21,67,9]].map(([x,z,r])=>({x:x!,y:.08,z:z!,r:r!,gain:7}))]);
  private readonly walls=new WallLight(harborWalls(),[[-11.5,-7.2,9],[17.6,-11.4,9],[32,12,8],[-32,13.5,8],[0,-25.6,4]].map(([x,z,y])=>({x:x!,y:y!,z:z!,gain:8})));
  static at(sites:readonly LandmarkSite[]):LandmarkSite|null{return sites.find(s=>s.kind===HARBOR_PLACE)??null;}
  constructor(readonly site:LandmarkSite,private readonly host:HarborHost){
    this.root.name='Harbor crane';this.root.position.set(site.x,site.y,site.z);this.root.rotation.y=site.yaw;host.scene.add(this.root);this.root.add(this.pools.mesh,this.walls.mesh);this.pad={...this.world(CRANE_PATH.X,7.7,.06),yaw:site.yaw};
    const put=(name:'panel'|'bench',size:[number,number,number],lift:number,info:()=>{title:string;action:string;detail:string},interact:()=>void)=>{const at=siteAnchor(site,name);if(!at)return;const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial({visible:false}));mesh.position.set(at.x,site.y+lift,at.z);mesh.rotation.y=at.yaw;mesh.updateMatrixWorld();host.scene.add(mesh);this.targets.push(mesh);host.interactions.register({id:`harbor-${name}`,kind:'water',object:mesh,position:()=>mesh.position,enabled:()=>true,info:()=>({...info(),key:host.key()}),interact});};
    put('panel',[1,1.4,.7],1.55,()=>{const cs=host.cs(),left=cranePower(host.state());return{title:cs?'Pojistková skříň jeřábu':'Crane fuse box',action:left>0?cs?'VYJMOUT POJISTKU':'TAKE THE FUSE OUT':cs?'VLOŽIT POJISTKU':'PUT A FUSE IN',detail:left>0?`${Math.ceil(left)} s`:host.count('electricFuse')?cs?'Zdvih trvá 44 s':'A lift takes 44 s':cs?'Chybí elektrická pojistka':'Needs an electric fuse'};},()=>{
      const s=host.state(),at=this.targets[0]!.position;if(cranePower(s)>0){const left=removeFuse(s,CRANE.ROOM);if(left)host.giveFuse(left);host.sound('device.fuse',at,.6);host.save();return;}
      if(insertFuse(s,CRANE.ROOM)!=='ok'){host.notify('Potřebuješ elektrickou pojistku','You need an electric fuse');host.sound('device.reader.no',at,.3);return;}host.changed();host.sound('device.fuse',at);host.notify('Jeřáb má proud · páka je na nábřeží','The crane has power · its lever is on the quay');host.save();});
    put('bench',[.8,1.3,.8],.8,()=>{const cs=host.cs(),e=host.state().progression?.harbor,power=cranePower(host.state())>0;return{title:cs?'Páka jeřábu':'Crane lever',action:e?.stage==='lift'?cs?'JEŘÁB PRACUJE':'CRANE AT WORK':e?.stage==='down'?cs?'HOTOVO':'DONE':cs?'SPUSTIT KONTEJNER':'SET THE CONTAINER DOWN',detail:e?.stage==='down'?cs?'Další kontejner přivezou později':'Another container comes later':power?`${Math.ceil(cranePower(host.state()))} s`:cs?'Bez proudu · pojistka patří do celnice':'No power · the fuse goes into the customs house'};},()=>{
      const at=this.targets[1]!.position,now=startCrane(host.state());if(now==='ok'){host.sound('device.reader.ok',at);host.save();}else{host.sound('device.reader.no',at,.4);if(now==='power')host.notify('Jeřáb nemá proud · pojistka patří do celnice','The crane has no power · the fuse goes into the customs house');}});
    this.settle();
  }
  private world(x:number,z:number,y=0):Vec3{const s=Math.sin(this.site.yaw),c=Math.cos(this.site.yaw);return{x:this.site.x+x*c+z*s,y:this.site.y+y,z:this.site.z-x*s+z*c};}
  private local(p:{x:number;z:number}):{x:number;z:number}{const dx=p.x-this.site.x,dz=p.z-this.site.z,s=Math.sin(this.site.yaw),c=Math.cos(this.site.yaw);return{x:dx*c-dz*s,z:dx*s+dz*c};}
  async load():Promise<void>{
    let scene:THREE.Group;try{scene=await loadModelsV6('crane_v22');}catch(error){console.warn('Crane model unavailable.',error);return;}const made=await this.host.surfaces.apply([scene],'prop',this.host.wetness);for(const m of made.values())this.own.push(m);if(this.dead){this.free();return;}scene.updateMatrixWorld(true);
    scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const [name,lod,slot]=o.name.split('__') as [string,string,string];if(lod!=='lod0')return;const g=o.geometry as THREE.BufferGeometry;g.applyMatrix4(o.matrixWorld);this.own.push(g);let part=this.parts.get(name);if(!part){this.parts.set(name,part=new THREE.Group());part.position.x=CRANE_PATH.X;this.root.add(part);}const mesh=new THREE.Mesh(g,made.get(slot)??o.material as THREE.Material);mesh.castShadow=mesh.receiveShadow=true;part.add(mesh);});
    this.pose();this.host.shown(this.root);
  }
  /** Where the box of the crane is, for its doors, and whether it stands on the quay. */
  craneBox():{x:number;y:number;z:number;yaw:number}{const b=cranePose(this.host.state().progression?.harbor).box;return{...this.world(CRANE_PATH.X,b.z,b.y),yaw:this.site.yaw};}
  get boxDown():boolean{return this.host.state().progression?.harbor?.stage==='down';}
  /** A box that stands is solid; the one in the air is not, and it does not come down on anybody. */
  private settle():void{
    const e=this.host.state().progression?.harbor,now=e?.stage==='down'?'down':e?.stage==='lift'&&(e.t??0)>CRANE.LIFT*.18?'air':'ready';if(now===this.solid)return;this.solid=now;this.host.physics.removeStructure('harbor-box');if(now==='air')return;
    const to=now==='down'?CRANE_PATH.TO:CRANE_PATH.FROM,part=(x:number,y:number,z:number,hx:number,hy:number,hz:number)=>({position:this.world(CRANE_PATH.X+x,to.z+z,to.y+y),halfExtents:{x:hx,y:hy,z:hz},rotation:this.site.yaw});/* it is hollow like the others: sides, the far end, floor and roof; SiteFittings hangs its doors */
    this.host.physics.setStructure('harbor-box',[part(-1.03,1.15,0,.045,1.15,2.35),part(1.03,1.15,0,.045,1.15,2.35),part(0,1.15,2.3,1.07,1.15,.045),part(0,.06,0,1.07,.06,2.35),part(0,2.255,0,1.07,.045,2.35)]);
  }
  private man(near:boolean):void{
    if(!near){if(this.manned)for(const a of this.crew)this.host.leave(a);this.crew=[];this.manned=false;return;}if(this.manned)return;this.manned=true;const s=this.host.state(),watch=harborWatch(s.elapsed);
    for(const id of Object.keys(s.nodeChanges)){const m=/^scavenger-\d+-harbor(\d+)-\d+$/.exec(id);if(m&&Number(m[1])!==watch)delete s.nodeChanges[id];}
    WATCH.forEach(([x0,x1,z0,z1],i)=>{const id=harborGuardId(s.seed,watch,i),saved=s.nodeChanges[id];if(saved===0)return;const actor=createRaider(id,ROLES[i]!,this.world((x0+x1)/2,(z0+z1)/2,.06),this.site.yaw+i,(s.seed^Math.imul(watch*16+i+5,0x9e3779b1))>>>0);actor.angered=false;actor.alerted=false;actor.awareness=0;if(saved!==undefined)actor.health=Math.min(actor.maxHealth,saved);
      actor.floor=q=>{const l=this.local(q),x=Math.min(x1,Math.max(x0,l.x)),z=Math.min(z1,Math.max(z0,l.z));if(x!==l.x||z!==l.z){const w=this.world(x,z);q.x=w.x;q.z=w.z;}return this.site.y+.06;};this.host.enter(actor);this.crew.push(actor);});
  }
  /** Inside the yard, on the pier or close to it. */
  holds(p:{x:number;z:number},margin=0):boolean{const l=this.local(p);return Math.abs(l.x)<HARBOR.HALF_X+margin&&l.z>HARBOR.BACK-margin&&l.z<HARBOR.HEAD[1]+margin;}
  forbidsBuilding(p:{x:number;z:number}):boolean{return this.holds(p,HARBOR.NO_BUILD-HARBOR.HALF_X);}
  private pose():void{
    const p=cranePose(this.host.state().progression?.harbor),set=(name:string,y:number,z:number)=>this.parts.get(name)?.position.set(CRANE_PATH.X,y,z);set('trolley',0,p.z);set('spreader',p.hook,p.z);set('craneBox',p.box.y,p.box.z);const cable=this.parts.get('cable');if(cable){cable.position.set(CRANE_PATH.X,p.hook+3.1,p.z);cable.scale.y=12.4-p.hook-3.1;}
  }
  update(dt:number):void{
    const h=this.host,s=h.state(),p=s.player.position,l=this.local(p),away=Math.hypot(p.x-this.site.x,p.z-this.site.z),before=s.progression?.harbor?.t,news=updateCrane(s,this.pad,Math.abs(l.x-CRANE_PATH.X)<2.1&&Math.abs(l.z-CRANE_PATH.TO.z)<3.4&&p.y<this.site.y+4,away,dt);this.moving=before!==undefined&&s.progression?.harbor?.t!==before;
    if(news){h.changed();h.save();if(news==='down'){h.sound('device.gate',this.pad);h.notify('Kontejner stojí na nábřeží · zboží leží před vraty','The container stands on the quay · its goods lie before the doors');}}
    if(this.moving&&(this.beat-=dt)<=0){this.beat=3.4;h.sound('rig.chain',this.world(CRANE_PATH.X,0,9),.5);}
    this.pools.set(away<420?h.night():0);this.walls.set(away<420?h.night():0);this.settle();const near=away<NEAR*(this.manned?1.25:1);if(near!==this.manned)this.man(near);if(away<400)this.pose();
  }
  emitters():LoopEmitter[]{return this.moving?[{id:'harbor-crane',kind:'heavyIdle',position:this.world(CRANE_PATH.X,1,12),gain:.35,max:80,ref:9,rate:1.3}]:[];}
  static lamps(site:LandmarkSite):{id:string;position:Vec3;color:number;power:number;day?:number;on():boolean}[]{
    const s=Math.sin(site.yaw),c=Math.cos(site.yaw);return([[-27,-15.5,6.2,34,.5],[-17,-15.5,6.2,34,.5],[22.3,-17.4,2.9,10,.4],[28.4,-17.4,2.9,10,.4],[0,-22,4.2,30,0],[-11.5,-4,7,70,0],[17.6,-8,7,70,0],[-3.4,40,5.4,40,0],[-24,65.5,6,50,0],[24,65.5,6,50,0]] as const).map(([x,z,y,power,day],i)=>({id:`harbor-lamp-${i}`,position:{x:site.x+x*c+z*s,y:site.y+y,z:site.z-x*s+z*c},color:i<5?0xffdba8:0xe4f1ff,power,...(day?{day}:{}),on:()=>true}));
  }
  report(){return{site:this.site,crane:{...this.host.state().progression?.harbor},power:cranePower(this.host.state()),pose:cranePose(this.host.state().progression?.harbor),crew:this.crew.map(a=>({id:a.id,state:a.state,...a.position})),model:this.parts.size,pad:this.pad,at:(x:number,z:number,y=0)=>this.world(x,z,y)};}
  private free():void{for(const o of this.own)o.dispose();this.own.length=0;}
  dispose():void{this.dead=true;this.host.physics.removeStructure('harbor-box');for(const a of this.crew)this.host.leave(a);this.crew=[];for(const n of ['panel','bench'])this.host.interactions.remove(`harbor-${n}`);for(const m of this.targets){m.removeFromParent();m.geometry.dispose();(m.material as THREE.Material).dispose();}this.pools.dispose();this.walls.dispose();this.root.removeFromParent();this.free();}
}
