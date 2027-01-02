import * as THREE from 'three';
import type {Vec3} from '../core/types';
import type {InteractionSystem} from '../entities/InteractionSystem';

export interface SwitchHost{
  interactions:InteractionSystem;feet():Vec3;cs():boolean;key():string;
  /** Names of the places whose light somebody turned off; kept in the save. */dark():readonly string[];keep(dark:string[]):void;sound(cueId:'device.breaker',at:Vec3):void;
}
/** `name` is the place in the save; several switches may share one. `m` is the middle of the plate and looks out along +Z. */
export interface LightSwitch{id:string;name:string;m:THREE.Matrix4;title:readonly [cs:string,en:string];/** Draws the plate too, where no model carries it. */plate?:boolean}
/** Breakers on the walls of stations, rigs and buildings: one lever for the light of one place. No lamp is added: every place already knows how to go dark. */
export class LightSwitches{
  private readonly levers:{of:LightSwitch;arm:THREE.Mesh;turn:number;root:THREE.Group}[]=[];private readonly own:{dispose():unknown}[]=[];
  private readonly hidden=new THREE.MeshBasicMaterial({visible:false});private readonly touch=new THREE.BoxGeometry(.34,.44,.24);private readonly arm=new THREE.BoxGeometry(.036,.13,.036).translate(0,.055,0);private readonly paint=new THREE.MeshBasicMaterial({color:0x7a1c12,fog:false,name:'Lever of a switch'});
  constructor(private readonly host:SwitchHost){this.own.push(this.hidden,this.touch,this.arm,this.paint);}
  add(parent:THREE.Object3D,list:readonly LightSwitch[]):void{
    for(const of of list){const g=new THREE.Group();g.name='Light switch';of.m.decompose(g.position,g.quaternion,g.scale);const anchor=new THREE.Mesh(this.touch,this.hidden),arm=new THREE.Mesh(this.arm,this.paint);anchor.position.z=.08;arm.position.set(0,-.02,.125);g.add(anchor,arm);
      if(of.plate){const box=new THREE.BoxGeometry(.24,.34,.10).translate(0,0,.05),steel=new THREE.MeshStandardMaterial({color:0x6d7472,roughness:.6,metalness:.35});g.add(new THREE.Mesh(box,steel));this.own.push(box,steel);}
      parent.add(g);const row={of,arm,turn:this.lit(of.name)?1:-1,root:g};this.levers.push(row);this.pose(row);
      this.host.interactions.register({id:`light-${of.id}`,kind:'access',object:anchor,position:()=>g.position,enabled:()=>{const f=this.host.feet(),p=g.position;return Math.abs(f.x-p.x)<5&&Math.abs(f.z-p.z)<5&&Math.abs(f.y-p.y)<4;},
        info:()=>({title:of.title[this.host.cs()?0:1],action:this.lit(of.name)?this.host.cs()?'ZHASNOUT':'TURN OFF':this.host.cs()?'ROZSVÍTIT':'TURN ON',key:this.host.key()}),interact:()=>this.flip(of)});}
  }
  /** Takes levers away again whose place is no longer built. */
  remove(ids:ReadonlySet<string>):void{for(let i=this.levers.length-1;i>=0;i--){const {of,root}=this.levers[i]!;if(!ids.has(of.id))continue;this.host.interactions.remove(`light-${of.id}`);root.removeFromParent();this.levers.splice(i,1);}}
  lit(name:string):boolean{return !this.host.dark().includes(name);}
  /** The lever falls and with it every other lever of the same place. */
  private flip(of:LightSwitch):void{const dark=this.host.dark();this.host.keep(dark.includes(of.name)?dark.filter(n=>n!==of.name):[...dark,of.name]);const e=of.m.elements;this.host.sound('device.breaker',{x:e[12]!,y:e[13]!,z:e[14]!});}
  private pose(row:{arm:THREE.Mesh;turn:number}):void{/* up burns, down is dark */row.arm.rotation.x=Math.PI/2-row.turn*.95;}
  update(dt:number):void{for(const row of this.levers){const to=this.lit(row.of.name)?1:-1;if(row.turn===to)continue;row.turn+=Math.sign(to-row.turn)*Math.min(Math.abs(to-row.turn),dt*14);this.pose(row);}}
  /** Names and places, for tests. */
  get list():{id:string;name:string;at:[number,number,number];out:[number,number,number]}[]{return this.levers.map(({of})=>{const e=of.m.elements;return{id:of.id,name:of.name,at:[e[12]!,e[13]!,e[14]!],out:[e[8]!,e[9]!,e[10]!]};});}
  use(id:string):boolean{const row=this.levers.find(l=>l.of.id===id);if(row)this.flip(row.of);return !!row;}
  dispose():void{for(const {of,root} of this.levers){this.host.interactions.remove(`light-${of.id}`);root.removeFromParent();}this.levers.length=0;for(const o of this.own)o.dispose();}
}
/** A light that comes on or goes out: it glows a moment after the breaker falls. */
export const follow=(now:number,on:boolean,dt:number):number=>{const to=on?1:0;return Math.abs(to-now)<.01?to:now+(to-now)*Math.min(1,dt*(to?7:16));};
