import * as THREE from 'three';
import type {LoopEmitter} from '../../audio/AudioMixer';
import type {Vec3} from '../../core/types';
import {below,flicker,zoneLit} from './underMaterial';

/** `flick` 0 burns steadily; other values are the phase of a tube that is about to give up. */
export interface UnderLamp{x:number;y:number;z:number;under:boolean;kind?:'tube'|'emergency'|'dead';flick?:number;/** Turn of the tube; along the track without it. */yaw?:number;/** Station whose switch puts it out, from 1; 0 or none burns always. */zone?:number;/** Name of the room it hangs in; its light stays there. */room?:string;/** Point of the line it was hung for. */at?:number;/** Station above the ground whose switch it obeys. */stop?:string}
export interface DripSpot{x:number;z:number;top:number;floor:number}
export interface AirHost{sound(cue:string,at:Vec3,volume:number):void;ring(at:Vec3,size:number):void}
const lit=(l:UnderLamp)=>zoneLit(l.zone??0);
const DROPS=6,FALL=9.8;
interface Drop{spot:DripSpot|null;wait:number;time:number;fell:number}
/** What moves in the air of the tunnels: water falling from the ceiling, tired tubes, their glints on wet floors and the hum far away. */
export class UndergroundAir{
  readonly mesh:THREE.InstancedMesh;private readonly drops:Drop[]=Array.from({length:DROPS},()=>({spot:null,wait:1,time:0,fell:-1}));private readonly m=new THREE.Matrix4();
  private near:UnderLamp[]=[];private sought=0;private time=0;private deep=-1;private readonly at=new THREE.Vector3();
  constructor(private readonly lamps:readonly UnderLamp[],private readonly spots:()=>readonly DripSpot[],private readonly host:AirHost){
    const shape=new THREE.CylinderGeometry(.004,.007,.16,5,1);this.mesh=new THREE.InstancedMesh(shape,new THREE.MeshBasicMaterial({color:0x8d9a98,transparent:true,opacity:.6,depthWrite:false,fog:false,name:'Falling drops'}),DROPS);this.mesh.name='Falling drops';this.mesh.frustumCulled=false;this.mesh.count=0;
  }
  /** `day` is the light of the sky at an entrance, 0 at night to 1. */
  update(dt:number,eye:Vec3,deep:number,day:number,cloud:number):void{
    this.time+=dt;this.deep=deep;this.at.set(eye.x,eye.y,eye.z);below.time.value=this.time%4096;const sky=.018+.98*day*(1-.55*cloud);below.day.value.setRGB(sky*(.95+.05*cloud),sky,sky*(1.06-.04*day));
    if((this.sought-=dt)<=0){this.sought=.5;const d=(l:{x:number;z:number})=>(l.x-eye.x)**2+(l.z-eye.z)**2;this.near=this.lamps.filter(l=>l.under&&l.kind!=='dead'&&lit(l)&&d(l)<40**2&&Math.abs(l.y-eye.y)<9).sort((a,b)=>d(a)-d(b)).slice(0,4);
      const close=this.spots().filter(s=>d(s)<17**2&&Math.abs(s.floor-eye.y)<8).sort((a,b)=>d(a)-d(b)).slice(0,DROPS);
      for(const drop of this.drops)if(drop.spot&&!close.includes(drop.spot)&&drop.fell<0)drop.spot=null;for(const s of close)if(!this.drops.some(q=>q.spot===s)){const free=this.drops.find(q=>!q.spot);if(free){free.spot=s;free.wait=Math.random()*4;free.fell=-1;}}}
    below.lamps.value.forEach((v,i)=>{const l=this.near[i];if(l)v.set(l.x,l.y,l.z,(lit(l)?1:0)*(l.kind==='emergency'?.25:1)*(l.flick?flicker(this.time,l.flick):1));else v.w=0;});
    let n=0;for(const drop of this.drops){const s=drop.spot;if(!s)continue;if(drop.fell<0){if((drop.wait-=dt)<=0)drop.fell=0;continue;}
      drop.fell+=dt;const y=s.top-FALL*drop.fell*drop.fell/2;if(y<=s.floor){drop.fell=-1;drop.wait=1.2+Math.random()*5.5;const at={x:s.x,y:s.floor+.03,z:s.z};this.host.ring(at,.16);this.host.sound('weather.drip',at,.9);continue;}
      this.m.makeTranslation(s.x,y,s.z);this.mesh.setMatrixAt(n++,this.m);}
    this.mesh.count=n;if(n)this.mesh.instanceMatrix.needsUpdate=true;
  }
  /** Every seventh lamp hangs beside a shaft of the ventilation; the nearest one is heard. */
  ventilation():LoopEmitter[]{
    if(this.deep<3)return[];const e=this.at;let at:Vec3|null=null,far=46;this.lamps.forEach((l,i)=>{if(!l.under||i%7)return;const d=Math.hypot(l.x-e.x,l.y-e.y,l.z-e.z);if(d<far){far=d;at={x:l.x,y:l.y+.8,z:l.z};}});
    return at?[{id:'under:vent',kind:'vent',position:at,gain:.30,max:46,ref:4}]:[];
  }
  emitters():LoopEmitter[]{
    if(this.deep<3)return[];const e=this.at,inside=Math.min(1,(this.deep-3)/18),out:LoopEmitter[]=[{id:'under:deep',kind:'deep',position:{x:e.x+19,y:e.y-1,z:e.z+11},gain:.34*inside,max:60,ref:12}];
    // The two nearest tubes buzz; a tired one falters with its light.
    this.near.filter(l=>l.kind!=='emergency'&&lit(l)).slice(0,2).forEach((l,i)=>out.push({id:`under:tube${i}`,kind:'buzz',position:{x:l.x,y:l.y,z:l.z},gain:.05*(l.flick?.4+.6*flicker(this.time,l.flick):1),max:11,ref:1.4}));return out;
  }
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
