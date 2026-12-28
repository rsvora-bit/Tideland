import type * as THREE from 'three';
import type {ItemId} from '../../core/types';
import type {SwimStroke} from './swimStroke';

/**
 * Procedural layer computed by `HeldItem` (walk bob, look sway, sprint and
 * crouch offsets). An overlay applies it on top of its authored clips so the
 * existing camera feel is preserved. Values are in viewmodel-camera space.
 */
/** What the held weapon looks like besides its model: fitted parts, rounds in it and how far it is raised to the eye (0-1). */
export interface WeaponLook {parts:readonly ItemId[];loaded:number;aim:number}

export interface ViewmodelProceduralPose {x:number;y:number;z:number;pitch:number;yaw:number;roll:number}

/**
 * CP03 prototype contract: a purely visual first-person overlay rendered in the
 * `HeldItem` scene (same isolated camera, FOV and depth-cleared pass).
 *
 * It never decides hits, damage, durability or cooldowns: gameplay keeps calling
 * `HeldItem.hit()` / `HeldItem.impact()` exactly as before and the overlay only
 * reacts to those calls.
 */
export interface ViewmodelOverlay {
  readonly root:THREE.Object3D;
  /** True when this overlay has authored assets for the item. */
  supports(item:ItemId|null):boolean;
  /** Called after `HeldItem` switched items; plays the equip clip when supported. */
  setItem(item:ItemId|null):void;
  /** Called when `HeldItem` starts lowering the current item. */
  unequip():void;
  /** Visual primary action (gameplay already started its own action). */
  swing():void;
  /** Visual contact feedback; queued until the swing reaches its contact frame. */
  impact():void;
  /**
   * Optional scrubbed hold (0-1) for tools with an authored hold clip: the bow's draw
   * and the revolver's reload progress. Values come straight from gameplay.
   */
  setHold?(value:number):void;
  /** Optional firearm discharge cue (muzzle flash, cylinder advance); purely visual. */
  fire?():void;
  /** The muzzle flash while it is seen. */
  readonly lit?:THREE.Object3D|null;
  /** Fitted parts, load and aiming of a held weapon. */
  setWeapon?(look:WeaponLook):void;
  /** Optional size of the hand torch flame: 0 is out, 1 burns steadily. */
  setFlame?(level:number):void;
  /** Both hands swim without a tool; null gives them back to the held item. False when the arms cannot do it. */
  setSwim?(stroke:SwimStroke|null):boolean;
  /** Models of items on the ground, for everything that has no hand model of its own. */
  setModels?(source:((item:ItemId)=>THREE.Object3D|null)|null):void;
  update(dt:number,pose:ViewmodelProceduralPose):void;
  diagnostics():Record<string,unknown>;
  dispose():void;
}
