import * as THREE from 'three';
import type {Vec3} from '../core/types';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {MetroDoor,MetroSwitch} from '../rendering/transport/metroRooms';
import {follow,type LightSwitches} from './LightSwitches';
import {underZones} from '../rendering/transport/underMaterial';

export interface MetroHost{
  /** Doors and switches hang in the group of everything below the ground and hide with it. */root:THREE.Object3D;
  doors:readonly MetroDoor[];switches:readonly MetroSwitch[];/** Name of the switched station by its number, from 1. */stations:()=>readonly string[];
  physics:PhysicsWorld;interactions:InteractionSystem;feet():Vec3;cs():boolean;key():string;
  lights:LightSwitches;sound(cueId:'foley.door',at:Vec3):void;
}
const OPEN=1.60,TURN=3.4,NEAR=26;
const NAMES={technical:['Technická místnost','Technical room'],store:['Sklad stanice','Station store'],niche:['Servisní výklenek','Service niche'],stairs:['Komora pod schody','Store under the stairs']} as const;
/** What a hand can do in the metro: the doors of its rooms and the levers of its light. */
export class MetroService{
  private readonly leaves:{door:MetroDoor;open:boolean;turn:number;anchor:THREE.Object3D}[]=[];private readonly ids:string[]=[];
  private readonly own:{dispose():unknown}[]=[];private readonly hidden=new THREE.MeshBasicMaterial({visible:false});
  constructor(private readonly host:MetroHost){
    this.own.push(this.hidden,this.pane);this.open(host.root,host.doors,host.switches,this.station.bind(this));
    [0,1,2,3].forEach(k=>underZones.value.setComponent(k,this.lit(k+1)?1:0));
  }
  private readonly pane=new THREE.BoxGeometry(1.0,2.0,.16);
  /** Doors and levers of a part of the metro that was just built. */
  open(root:THREE.Object3D,doors:readonly MetroDoor[],switches:readonly MetroSwitch[],station:(zone:number)=>string):void{
    const {host,pane}=this;for(const door of doors){const anchor=new THREE.Mesh(pane,this.hidden);anchor.position.set(.52,1.04,0);door.root.add(anchor);const leaf={door,open:false,turn:0,anchor};this.leaves.push(leaf);this.shut(leaf);const at=new THREE.Vector3();
      this.add(`metro-door-${door.id}`,anchor,()=>anchor.getWorldPosition(at),()=>this.near(door),()=>({title:NAMES[door.kind][host.cs()?0:1],action:leaf.open?host.cs()?'ZAVŘÍT':'CLOSE':host.cs()?'OTEVŘÍT':'OPEN'}),()=>this.toggle(leaf));}
    host.lights.add(root,switches.map(of=>({id:`metro-${of.id}`,name:station(of.zone),m:of.m,title:['Vypínač světel stanice','Station light switch'] as const})));
  }
  /** They go with their part; a door is found shut again. */
  close(doors:readonly MetroDoor[],switches:readonly MetroSwitch[]):void{
    for(const door of doors){const i=this.leaves.findIndex(l=>l.door===door);if(i<0)continue;this.leaves[i]!.anchor.removeFromParent();this.leaves.splice(i,1);this.host.physics.removeStructure(`metro-door:${door.id}`);const id=`metro-door-${door.id}`;this.host.interactions.remove(id);this.ids.splice(this.ids.indexOf(id),1);}this.host.lights.remove(new Set(switches.map(s=>`metro-${s.id}`)));
  }
  private add(id:string,object:THREE.Object3D,position:()=>Vec3,enabled:()=>boolean,info:()=>{title:string;action:string},interact:()=>void):void{this.ids.push(id);this.host.interactions.register({id,kind:'access',object,position,enabled,info:()=>({...info(),key:this.host.key()}),interact});}
  private near(p:Vec3):boolean{const f=this.host.feet();return Math.abs(f.x-p.x)<5&&Math.abs(f.z-p.z)<5&&Math.abs(f.y-p.y)<4;}
  private station(zone:number):string{return this.host.stations()[zone-1]??'';}
  lit(zone:number):boolean{return this.host.lights.lit(this.station(zone));}
  private shut(leaf:{door:MetroDoor}):void{const v=leaf.door.solid,xs=[0,1,2].map(k=>Array.from({length:v.length/3},(_,i)=>v[i*3+k]!)),mid=xs.map(a=>(Math.min(...a)+Math.max(...a))/2),half=xs.map(a=>(Math.max(...a)-Math.min(...a))/2);this.host.physics.setStructure(`metro-door:${leaf.door.id}`,[{position:{x:mid[0]!,y:mid[1]!,z:mid[2]!},halfExtents:{x:half[0]!,y:half[1]!,z:half[2]!},hulls:[v]}]);}
  private toggle(leaf:MetroService['leaves'][number]):void{
    const {door}=leaf,f=this.host.feet();/* nobody is caught in a closing door */if(leaf.open&&Math.hypot(f.x-door.x,f.z-door.z)<.62&&Math.abs(f.y+1-door.y)<1.6)return;
    leaf.open=!leaf.open;this.host.sound('foley.door',{x:door.x,y:door.y,z:door.z});if(leaf.open)this.host.physics.removeStructure(`metro-door:${door.id}`);else this.shut(leaf);
  }
  update(dt:number,eye:Vec3):void{
    for(const leaf of this.leaves){const {door}=leaf,near=Math.hypot(door.x-eye.x,door.z-eye.z)<NEAR*2.2;door.root.visible=near;const to=leaf.open?OPEN:0;if(leaf.turn===to)continue;const d=to-leaf.turn,step=Math.min(Math.abs(d),TURN*dt*Math.max(.25,Math.min(1,Math.abs(d)*2.2)));leaf.turn+=Math.sign(d)*step;if(Math.abs(to-leaf.turn)<.002)leaf.turn=to;door.root.rotation.setFromRotationMatrix(door.hinge);door.root.rotateY(leaf.turn);}
    // The tubes glow a moment after the breaker falls.
    for(let k=0;k<4;k++){underZones.value.setComponent(k,follow(underZones.value.getComponent(k),this.lit(k+1),dt));}
  }
  /** For tests: every door that hangs now, with the frame it turns in: +X along the leaf, +Z towards whoever stands before it. */
  get report():{id:string;kind:string;at:Vec3;hinge:number[];open:boolean;turn:number}[]{return this.leaves.map(({door,open,turn})=>({id:door.id,kind:door.kind,at:{x:door.x,y:door.y,z:door.z},hinge:door.hinge.toArray(),open,turn}));}
  /** For tests: opens or shuts a door without a hand. */
  set(id:string,open:boolean):boolean{const leaf=this.leaves.find(l=>l.door.id===id);if(!leaf)return false;if(leaf.open!==open)this.toggle(leaf);return leaf.open===open;}
  dispose():void{for(const id of this.ids)this.host.interactions.remove(id);for(const l of this.leaves){l.anchor.removeFromParent();this.host.physics.removeStructure(`metro-door:${l.door.id}`);}for(const o of this.own)o.dispose();underZones.value.set(1,1,1,1);}
}
