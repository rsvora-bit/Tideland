import type * as THREE from 'three';
import type {Environment} from '../rendering/environment';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import {SeaGarden} from '../rendering/sea/SeaGarden';

export interface SeaHost{scene:THREE.Scene;environment:Environment;physics():PhysicsWorld|null}
/** The deep sea of worlds of revision 13. */
export class SeaWorld{
  readonly garden:SeaGarden;
  constructor(private readonly host:SeaHost){
    const e=host.environment;this.garden=new SeaGarden({noise:e.terrain.noise,heightAt:(x,z)=>e.heightAt(x,z)},e.stoneOfSea,{set:(id,hulls)=>host.physics()?.setStructure(id,hulls.map(h=>({position:{x:0,y:0,z:0},halfExtents:{x:0,y:0,z:0},hulls:[h]}))),remove:id=>host.physics()?.removeStructure(id)});host.scene.add(this.garden.root);
  }
  update(dt:number,eye:THREE.Vector3,under:boolean):void{this.garden.update(dt,eye,under);}
  dispose():void{this.garden.dispose();}
}
