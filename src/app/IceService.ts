import type {Vec3} from '../core/types';
import type {CollisionBox,PhysicsWorld} from '../physics/PhysicsWorld';
import {lakeEdge,type FreshWaterPlan,type LakePlan} from '../world/freshWater';
import {ICE,iceAt,lakeIcing} from '../world/ice';
import {coverAt,placeTemperature} from '../world/snow';

export interface IceHost{physics:PhysicsWorld;plan:FreshWaterPlan;size:number;ice():readonly number[]|undefined;player():Vec3;swimming():boolean;depth():number;crack(at:Vec3,strength:number,through?:boolean):void;say(cs:string,en:string):void;/** Opens the ice round somebody in the water; null closes it. */hole(at:Vec3|null):void}
const NEAR=70;
/** What a frozen lake means for the body: thick ice carries, melting ice warns and then gives way, thin ice breaks round somebody who wades in. */
export class IceService{
  private readonly solid=new Set<number>();private clock=0;private warned=0;private open=false;
  constructor(private readonly host:IceHost){}
  at(x:number,z:number,y:number):number{return iceAt(this.host.ice(),this.host.plan,x,y,z,this.host.size);}
  /** The lake whose ice carries at this place. */
  carries(x:number,z:number):LakePlan|null{for(const i of this.solid){const l=this.host.plan.lakes[i]!;if(lakeEdge(l,x,z)<.4)return l;}return null;}
  /** Does the player stand on ice? */
  get standing():boolean{const p=this.host.player(),l=this.carries(p.x,p.z);return !!l&&p.y>l.level-.15&&p.y<l.level+.4;}
  private thick(l:LakePlan):number{const ice=this.host.ice();return ice?Math.min(1,coverAt(ice,placeTemperature(l.x,l.level,l.z,this.host.size))*lakeIcing(l)):0;}
  update(dt:number,now=false):void{
    this.warned=Math.max(0,this.warned-dt);this.clock-=dt;if(this.clock>0&&!now)return;this.clock=.2;const {host}=this,p=host.player(),{lakes}=host.plan;
    lakes.forEach((l,i)=>{const away=lakeEdge(l,p.x,p.z),was=this.solid.has(i),k=away<NEAR?this.thick(l):0,inside=away<.6&&p.y<l.level+.5,/* somebody under the surface is never shut in */wet=away<.6&&p.y<l.level-.2,holds=k>=(was?ICE.breaks:ICE.holds)&&!wet;
      if(was&&holds&&inside&&k<ICE.breaks+.03&&!this.warned){this.warned=9;host.crack(p,.6);host.say('Led pod tebou praská','The ice under you is cracking');}
      if(holds===was)return;const id=`ice-${i}`;if(holds){host.physics.setStructure(id,[slab(l)]);this.solid.add(i);}else{host.physics.removeStructure(id);this.solid.delete(i);if(inside&&!wet){host.crack(p,1,true);host.say('Led se prolomil!','The ice gave way!');}}});
    const thin=(host.swimming()||host.depth()>.12)?this.at(p.x,p.z,p.y):0,broken=thin>.12;if(broken&&!this.open&&!this.warned){this.warned=2;host.crack(p,.35+.4*thin);}this.open=broken;host.hole(broken?p:null);
  }
  dispose():void{for(const i of this.solid)this.host.physics.removeStructure(`ice-${i}`);this.solid.clear();this.host.hole(null);}
}
/** One convex plate from bank to bank; its rim lies in the ground. */
function slab(l:LakePlan):CollisionBox{
  const N=28,hull=new Float32Array(N*6);for(let i=0;i<N;i++){const a=i/N*Math.PI*2,c=Math.cos(a),s=Math.sin(a);let lo=.5,hi=1.3;for(let k=0;k<18;k++){const m=(lo+hi)/2;if(lakeEdge(l,l.x+c*l.rx*m,l.z+s*l.rz*m)<.3)lo=m;else hi=m;}hull.set([l.x+c*l.rx*lo,l.level+.015,l.z+s*l.rz*lo,l.x+c*l.rx*lo,l.level-.25,l.z+s*l.rz*lo],i*6);}
  return{position:{x:l.x,y:l.level-.12,z:l.z},halfExtents:{x:l.rx,y:.13,z:l.rz},rainSurface:false,hulls:[hull]};
}
