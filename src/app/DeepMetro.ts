import * as THREE from 'three';
import type {Vec3} from '../core/types';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {DeepSection,IslandTransport} from '../rendering/transport/IslandTransport';
import {deepZone,type RailPart} from '../rendering/transport/railWorks';
import {RAIL_STEP,type RailLine} from '../world/transport';
import type {MetroService} from './MetroService';

export interface DeepHost{works:IslandTransport;/** Openings of the older line in the ground. */older:readonly {x:number;z:number}[];line:RailLine;physics:PhysicsWorld;/** Doors and levers of light. */metro:()=>MetroService|null;/** A section came into the world, or leaves it. */changed?(root:THREE.Object3D,there:boolean):void}
interface Part{id:string;of:RailPart;/** Middle of every fourth point. */spots:Vec3[];/** Door, or head of the stairs, of a station. */door:Vec3|null;stop:string;zone:number;steps:Generator<undefined,DeepSection>|null;done:DeepSection|null;/** Solids already in the world. */solid:number}
/** A section is ready this far ahead, and goes when it is further away than that. */
export const DEEP_LOAD=190,DEEP_DROP=260;
const HALL=10,LEG=14,DOOR=70,/** Under the feet nothing may be missing. */NOW=46,PACK=36,BUDGET=2.5;
/** Can an eye above the ground look down the stairs behind this door? From further away the ground hides all but the lining of the entrance, unless the eye stands high above it. */
export function seesDown(door:Vec3,eye:Vec3):boolean{const flat=Math.hypot(door.x-eye.x,door.z-eye.z);return flat<30||eye.y-door.y>flat*.35;}
/** Cuts the line into its stations and pieces of the tunnel between them. Every point belongs to exactly one part. */
export function deepParts(line:RailLine):{stop:number;of:RailPart}[]{
  const n=line.points.length,at=line.stops.map((s,k)=>({k,i:Math.round(s.at/RAIL_STEP)%n})).sort((a,b)=>a.i-b.i),out:{stop:number;of:RailPart}[]=[];
  at.forEach(({k,i},q)=>{const next=at[(q+1)%at.length]!.i,from=i+HALL,long=((next-HALL-from)%n+n)%n,pieces=Math.max(1,Math.round(long/LEG));out.push({stop:k,of:{from:((i-HALL)%n+n)%n,long:HALL*2}});for(let p=0;p<pieces;p++){const a=Math.round(long*p/pieces),b=Math.round(long*(p+1)/pieces);if(b>a)out.push({stop:-1,of:{from:(from+a)%n,long:b-a}});}});return out;
}
/** The deep metro exists only round the player: its tunnels, stations, solids and doors are built ahead and dropped behind. */
export class DeepMetro{
  readonly root=new THREE.Group();private readonly parts:Part[];private readonly names=['',''];private readonly links:Vec3[];
  /** Parts that had to be finished at once because they were already near: how many, and the longest of them. */
  private readonly rushed={count:0,ms:0};
  constructor(private readonly host:DeepHost){
    const {line}=host,n=line.points.length;this.root.name='Deep metro';host.works.under.add(this.root);
    this.links=line.stops.flatMap(s=>s.link&&s.entrance?[s.entrance]:[]);this.parts=deepParts(line).map(({stop,of},k)=>{const s=line.stops[stop],spots:Vec3[]=[];for(let i=0;i<=of.long;i+=4)spots.push(line.points[(of.from+Math.min(i,of.long))%n]!);return{id:`deep-metro-${k}`,of,spots,door:s?.entrance??null,stop:s?.id??'',zone:s?deepZone(stop):0,steps:null,done:null,solid:0};});
  }
  /** Names of the stations whose switches rule both groups of lamps now. */
  get stations():readonly string[]{return this.names;}
  private far(part:Part,p:Vec3):number{let d=Infinity;for(const s of part.spots)d=Math.min(d,Math.hypot(s.x-p.x,s.y-p.y,s.z-p.z));return d;}
  /** `inside`: the player is in the deep metro. `all`: somebody flies through the ground and looks at the line from outside. */
  update(player:Vec3,eye:Vec3,inside:boolean,all:boolean,/** The eye itself is below the ground. */below=inside,until=performance.now()+BUDGET):void{
    for(const zone of [3,4]){let best='',least=Infinity;for(const q of this.parts){if(q.zone!==zone)continue;const d=this.far(q,eye);if(d<least){least=d;best=q.stop;}}this.names[zone-3]=best;}
    // The older tunnels rest while somebody is far from both ways to them.
    // From the surface they are open only at their own stairs and mouths: the way down of the deep line does not show them.
    this.host.works.tunnels.visible=all||(!below?this.host.older.some(w=>Math.hypot(w.x-eye.x,w.z-eye.z)<130):!inside)||this.links.some(d=>Math.hypot(d.x-eye.x,d.y-eye.y,d.z-eye.z)<90);
    let next:Part|null=null,least=Infinity;for(const q of this.parts){const at=all?eye:player,way=inside||all?this.far(q,at):Infinity,door=q.door?Math.hypot(q.door.x-at.x,q.door.y-at.y,q.door.z-at.z):Infinity,need=Math.min(way,door<DOOR?NOW+door:Infinity);
      if(q.done||q.steps){if(need>DEEP_DROP&&door>DOOR*1.5){this.drop(q);continue;}}else if(need>DEEP_LOAD)continue;
      if(!q.done||q.solid<q.done.solids.length){if(need<=NOW&&(inside||door<14)){const began=performance.now();this.finish(q);this.rushed.count++;this.rushed.ms=Math.max(this.rushed.ms,performance.now()-began);}else if(need<least){least=need;next=q;}}}
    while(next&&performance.now()<until)if(!this.step(next))break;
    // From the surface only the way down of a near entrance is open to the eye; the rest is built, but not drawn.
    for(const q of this.parts)if(q.done)q.done.root.visible=all||below||!!q.door&&seesDown(q.door,eye);
  }
  /** One small piece of work; false when the part is whole. */
  private step(q:Part):boolean{
    if(!q.done){q.steps??=this.host.works.section(q.of);const s=q.steps.next();if(!s.done)return true;q.done=s.value;q.steps=null;this.root.add(s.value.root);const {doors,switches}=s.value.works;for(const d of doors)s.value.root.add(d.root);this.host.metro()?.open(s.value.root,doors,switches,()=>q.stop);this.host.changed?.(s.value.root,true);return true;}
    const {solids}=q.done;if(q.solid>=solids.length)return false;this.host.physics.setStructure(`${q.id}:${q.solid}`,solids.slice(q.solid,q.solid+PACK));q.solid=Math.min(solids.length,q.solid+PACK);return q.solid<solids.length;
  }
  private finish(q:Part):void{while(this.step(q));}
  private drop(q:Part):void{
    for(let k=0;k<q.solid;k+=PACK)this.host.physics.removeStructure(`${q.id}:${k}`);q.solid=0;q.steps=null;const d=q.done;q.done=null;if(!d)return;this.host.changed?.(d.root,false);this.host.metro()?.close(d.works.doors,d.works.switches);d.root.removeFromParent();
    d.root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});
  }
  /** Everything within reach of a place at once: after a load, a teleport, before a picture. */
  settle(player:Vec3,eye:Vec3,inside:boolean):void{this.update(player,eye,inside,false,inside,0);for(const q of this.parts)if(inside&&this.far(q,player)<DEEP_LOAD||q.door&&Math.hypot(q.door.x-player.x,q.door.y-player.y,q.door.z-player.z)<DOOR)this.finish(q);}
  /** Places where water drips, of the parts that are built. */
  get drips():{x:number;z:number;top:number;floor:number}[]{return this.parts.flatMap(q=>q.done?.works.drips??[]);}
  get report():{parts:number;built:number;solids:number;triangles:number;rushed:{count:number;ms:number}}{let triangles=0;for(const q of this.parts)q.done?.root.traverse(o=>{if(o instanceof THREE.Mesh)triangles+=(o.geometry.index?.count??0)/3;});return{parts:this.parts.length,built:this.parts.filter(q=>q.done).length,solids:this.parts.reduce((s,q)=>s+q.solid,0),triangles,rushed:{...this.rushed}};}
  dispose():void{for(const q of this.parts)this.drop(q);this.root.removeFromParent();}
}
