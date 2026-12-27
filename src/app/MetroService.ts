import * as THREE from 'three';
import type {Vec3} from '../core/types';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {InteractionSystem} from '../entities/InteractionSystem';
import type {MetroDoor,MetroSwitch} from '../rendering/transport/metroRooms';
import {underZones} from '../rendering/transport/underMaterial';

export interface MetroHost{
  /** Doors and switches hang in the group of everything below the ground and hide with it. */root:THREE.Object3D;
  doors:readonly MetroDoor[];switches:readonly MetroSwitch[];/** Name of the switched station by its number, from 1. */stations:readonly string[];
  physics:PhysicsWorld;interactions:InteractionSystem;feet():Vec3;cs():boolean;key():string;
  /** Stations whose light somebody turned off; kept in the save. */dark():string[];keep(dark:string[]):void;sound(cueId:'foley.door'|'device.breaker',at:Vec3):void;
}
const OPEN=1.60,TURN=3.4,NEAR=26;
const NAMES={technical:['Technická místnost','Technical room'],store:['Sklad stanice','Station store'],niche:['Servisní výklenek','Service niche'],stairs:['Komora pod schody','Store under the stairs']} as const;
/** What a hand can do in the metro: the doors of its rooms and the levers of its light. */
export class MetroService{
  private readonly leaves:{door:MetroDoor;open:boolean;turn:number;anchor:THREE.Object3D}[]=[];private readonly levers:{of:MetroSwitch;arm:THREE.Mesh;turn:number}[]=[];private readonly ids:string[]=[];
  private readonly own:{dispose():unknown}[]=[];private readonly anchors=new THREE.Group();private readonly hidden=new THREE.MeshBasicMaterial({visible:false});
  constructor(private readonly host:MetroHost){
    this.anchors.name='Places of the metro';host.root.add(this.anchors);this.own.push(this.hidden);const pane=new THREE.BoxGeometry(1.0,2.0,.16),plate=new THREE.BoxGeometry(.34,.44,.24);this.own.push(pane,plate);
    for(const door of host.doors){const anchor=new THREE.Mesh(pane,this.hidden);anchor.position.set(.52,1.04,0);door.root.add(anchor);const leaf={door,open:false,turn:0,anchor};this.leaves.push(leaf);this.shut(leaf);const at=new THREE.Vector3();
      this.add(`metro-door-${door.id}`,anchor,()=>anchor.getWorldPosition(at),()=>this.near(door),()=>({title:NAMES[door.kind][host.cs()?0:1],action:leaf.open?host.cs()?'ZAVŘÍT':'CLOSE':host.cs()?'OTEVŘÍT':'OPEN'}),()=>this.toggle(leaf));}
    const arm=new THREE.BoxGeometry(.036,.13,.036),paint=new THREE.MeshBasicMaterial({color:0x7a1c12,fog:false,name:'Lever of a switch'});arm.translate(0,.055,0);this.own.push(arm,paint);
    for(const of of host.switches){const g=new THREE.Group();of.m.decompose(g.position,g.quaternion,g.scale);const anchor=new THREE.Mesh(plate,this.hidden),lever=new THREE.Mesh(arm,paint);anchor.position.z=.08;lever.position.set(0,-.02,.125);g.add(anchor,lever);this.anchors.add(g);const row={of,arm:lever,turn:this.lit(of.zone)?1:-1};this.levers.push(row);this.pose(row);
      this.add(`metro-light-${of.id}`,anchor,()=>g.position,()=>this.near(g.position),()=>({title:host.cs()?'Vypínač světel stanice':'Station light switch',action:this.lit(of.zone)?host.cs()?'ZHASNOUT':'TURN OFF':host.cs()?'ROZSVÍTIT':'TURN ON'}),()=>this.flip(of));}
    [0,1,2,3].forEach(k=>underZones.value.setComponent(k,this.lit(k+1)?1:0));
  }
  private add(id:string,object:THREE.Object3D,position:()=>Vec3,enabled:()=>boolean,info:()=>{title:string;action:string},interact:()=>void):void{this.ids.push(id);this.host.interactions.register({id,kind:'access',object,position,enabled,info:()=>({...info(),key:this.host.key()}),interact});}
  private near(p:Vec3):boolean{const f=this.host.feet();return Math.abs(f.x-p.x)<5&&Math.abs(f.z-p.z)<5&&Math.abs(f.y-p.y)<4;}
  private station(zone:number):string{return this.host.stations[zone-1]??'';}
  lit(zone:number):boolean{return !this.host.dark().includes(this.station(zone));}
  private flip(of:MetroSwitch):void{const name=this.station(of.zone),dark=this.host.dark();this.host.keep(dark.includes(name)?dark.filter(n=>n!==name):[...dark,name]);const e=of.m.elements;this.host.sound('device.breaker',{x:e[12]!,y:e[13]!,z:e[14]!});}
  private shut(leaf:{door:MetroDoor}):void{const v=leaf.door.solid,xs=[0,1,2].map(k=>Array.from({length:v.length/3},(_,i)=>v[i*3+k]!)),mid=xs.map(a=>(Math.min(...a)+Math.max(...a))/2),half=xs.map(a=>(Math.max(...a)-Math.min(...a))/2);this.host.physics.setStructure(`metro-door:${leaf.door.id}`,[{position:{x:mid[0]!,y:mid[1]!,z:mid[2]!},halfExtents:{x:half[0]!,y:half[1]!,z:half[2]!},hulls:[v]}]);}
  private toggle(leaf:MetroService['leaves'][number]):void{
    const {door}=leaf,f=this.host.feet();/* nobody is caught in a closing door */if(leaf.open&&Math.hypot(f.x-door.x,f.z-door.z)<.62&&Math.abs(f.y+1-door.y)<1.6)return;
    leaf.open=!leaf.open;this.host.sound('foley.door',{x:door.x,y:door.y,z:door.z});if(leaf.open)this.host.physics.removeStructure(`metro-door:${door.id}`);else this.shut(leaf);
  }
  private pose(row:MetroService['levers'][number]):void{/* up burns, down is dark */row.arm.rotation.x=Math.PI/2-row.turn*.95;}
  update(dt:number,eye:Vec3):void{
    for(const leaf of this.leaves){const {door}=leaf,near=Math.hypot(door.x-eye.x,door.z-eye.z)<NEAR*2.2;door.root.visible=near;const to=leaf.open?OPEN:0;if(leaf.turn===to)continue;const d=to-leaf.turn,step=Math.min(Math.abs(d),TURN*dt*Math.max(.25,Math.min(1,Math.abs(d)*2.2)));leaf.turn+=Math.sign(d)*step;if(Math.abs(to-leaf.turn)<.002)leaf.turn=to;door.root.rotation.setFromRotationMatrix(door.hinge);door.root.rotateY(leaf.turn);}
    for(const row of this.levers){const to=this.lit(row.of.zone)?1:-1;if(row.turn===to)continue;row.turn+=Math.sign(to-row.turn)*Math.min(Math.abs(to-row.turn),dt*14);this.pose(row);}
    // The tubes glow a moment after the breaker falls.
    for(let k=0;k<4;k++){const to=this.lit(k+1)?1:0,v=underZones.value.getComponent(k);if(v!==to)underZones.value.setComponent(k,Math.abs(to-v)<.01?to:v+(to-v)*Math.min(1,dt*(to?7:16)));}
  }
  /** For tests: opens or shuts a door without a hand. */
  set(id:string,open:boolean):boolean{const leaf=this.leaves.find(l=>l.door.id===id);if(!leaf)return false;if(leaf.open!==open)this.toggle(leaf);return leaf.open===open;}
  dispose():void{for(const id of this.ids)this.host.interactions.remove(id);for(const l of this.leaves){l.anchor.removeFromParent();this.host.physics.removeStructure(`metro-door:${l.door.id}`);}this.anchors.removeFromParent();for(const o of this.own)o.dispose();underZones.value.set(1,1,1,1);}
}
