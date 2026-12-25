import * as THREE from 'three';
import type {DroppedItem,ItemId,Vec3} from '../../core/types';
import {DEFAULT_BODY,THROWABLE,washAshore,type ThrowMaterial} from '../../combat/throwing';
import type {PhysicsWorld} from '../../physics/PhysicsWorld';
import type {WorldItems} from '../../entities/WorldItems';

export interface ItemLanding {id:string;itemId:ItemId;position:Vec3;speed:number;material:ThrowMaterial}
interface Moving {drop:DroppedItem;last:THREE.Vector3;speed:number;still:number;age:number;thrown:boolean;sounds:number}
const MAX_SECONDS=14;

/**
 * Every item that leaves a hand gets a real body until it lies still; then only the saved drop stays. The drop is in the world
 * state from the first moment, so a save in mid-air loses and doubles nothing.
 */
export class WorldItemPhysics {
  private readonly moving=new Map<string,Moving>();private readonly known=new Set<string>();private readonly quaternion=new THREE.Quaternion();private readonly offset=new THREE.Vector3();
  constructor(private readonly physics:PhysicsWorld,private readonly items:WorldItems,private readonly heightAt:(x:number,z:number)=>number,private readonly landed:(landing:ItemLanding)=>void,private readonly ashore:(item:ItemId)=>void){}
  get count():number{return this.moving.size;}
  isMoving(id:string):boolean{return this.moving.has(id);}
  velocityOf(id:string):Vec3|null{return this.physics.itemVelocity(id);}
  /** Gives new drops a body and forgets the ones that were picked up. */
  sync(drops:readonly DroppedItem[]):void{
    const ids=new Set(drops.map(drop=>drop.id));for(const id of [...this.known])if(!ids.has(id)){this.known.delete(id);this.stop(id);}
    for(const drop of drops)if(!this.known.has(drop.id)){this.known.add(drop.id);this.start(drop,{x:0,y:0,z:0},false);}
  }
  throw(drop:DroppedItem,velocity:Vec3):void{this.known.add(drop.id);this.stop(drop.id);this.start(drop,velocity,true);}
  /** Something under the items changed (a wall was removed, a tree fell): let the ones nearby find their new place. */
  wake(position:Vec3,radius:number,drops:readonly DroppedItem[]):void{for(const drop of drops)if(!this.moving.has(drop.id)&&Math.hypot(drop.position.x-position.x,drop.position.z-position.z)<radius)this.start(drop,{x:0,y:0,z:0},false);}
  private start(drop:DroppedItem,velocity:Vec3,thrown:boolean):void{
    const rule=THROWABLE[drop.stack.itemId]??DEFAULT_BODY,yaw=this.items.yaw(drop.id),spin=thrown?{x:velocity.z*.7,y:1.5,z:-velocity.x*.7}:{x:0,y:0,z:0};
    // A saved position may lie a hair under the terrain mesh; a body that starts there would fall through it.
    const y=Math.max(drop.position.y,this.heightAt(drop.position.x,drop.position.z)-.0)+rule.half[1]+.015;
    this.physics.addItem(drop.id,rule.half,{x:drop.position.x,y,z:drop.position.z},velocity,spin,yaw);
    this.moving.set(drop.id,{drop,last:new THREE.Vector3(drop.position.x,y,drop.position.z),speed:Math.hypot(velocity.x,velocity.y,velocity.z),still:0,age:0,thrown,sounds:0});
  }
  private stop(id:string):void{this.moving.delete(id);this.physics.removeItem(id);}
  /** The path an item flew since the last call, for hits on animals. */
  update(dt:number,swept?:(moving:{drop:DroppedItem;from:THREE.Vector3;to:THREE.Vector3;speed:number})=>boolean):void{
    for(const [id,item] of this.moving){
      const state=this.physics.itemState(id);if(!state){this.moving.delete(id);continue;}
      const rule=THROWABLE[item.drop.stack.itemId]??DEFAULT_BODY,to=new THREE.Vector3(state.position.x,state.position.y,state.position.z),speed=Math.hypot(state.velocity.x,state.velocity.y,state.velocity.z);
      if(item.thrown&&speed>3&&swept?.({drop:item.drop,from:item.last,to,speed})){this.physics.setItemVelocity(id,{x:-state.velocity.x*.15,y:Math.max(0,state.velocity.y*.1),z:-state.velocity.z*.15});item.thrown=false;}
      // A sudden loss of speed is a hit against something solid.
      if(item.speed-speed>1.4&&item.sounds<4){item.sounds++;this.landed({id,itemId:item.drop.stack.itemId,position:{...state.position},speed:item.speed-speed,material:rule.material});}
      item.speed=speed;item.last.copy(to);item.age+=dt;item.still=speed<.12?item.still+dt:0;
      this.quaternion.set(state.rotation.x,state.rotation.y,state.rotation.z,state.rotation.w);this.offset.set(0,-rule.half[1],0).applyQuaternion(this.quaternion);
      item.drop.position.x=to.x;item.drop.position.y=to.y-rule.half[1];item.drop.position.z=to.z;this.items.place(id,to.add(this.offset),this.quaternion);
      const ground=this.heightAt(item.drop.position.x,item.drop.position.z);
      // Deep water keeps nothing for ever, and nothing may leave the island through its floor.
      if(ground<-.9&&item.drop.position.y<-.7||item.drop.position.y<ground-1.5){const shore=item.drop.position.y<ground-1.5&&ground>-.2?{x:item.drop.position.x,y:ground+.15,z:item.drop.position.z}:washAshore(item.drop.position,this.heightAt);if(shore){this.stop(id);Object.assign(item.drop.position,shore);this.start(item.drop,{x:0,y:0,z:0},false);if(ground<-.9)this.ashore(item.drop.stack.itemId);continue;}}
      if(item.still>.35||state.sleeping||item.age>MAX_SECONDS)this.stop(id);
    }
  }
  dispose():void{for(const id of [...this.moving.keys()])this.stop(id);this.known.clear();}
}
