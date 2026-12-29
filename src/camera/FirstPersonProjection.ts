import {MathUtils,PerspectiveCamera} from 'three';

/**
 * Player-facing FOV value. Three.js PerspectiveCamera.fov is vertical degrees,
 * so the menu value maps directly to the world camera. This restores the
 * original, immediately visible FOV behaviour while keeping one projection owner.
 */
export const FOV_MIN=60,FOV_MAX=100,FOV_DEFAULT=90;
export function normalizeFov(value:number):number{return Number.isFinite(value)?MathUtils.clamp(value,FOV_MIN,FOV_MAX):FOV_DEFAULT;}
export function horizontalFov(vertical:number,aspect:number):number{
  return MathUtils.radToDeg(2*Math.atan(Math.tan(MathUtils.degToRad(vertical)/2)*Math.max(.1,aspect)));
}
export function worldVerticalFov(value:number):number{return normalizeFov(value);}

/** Sole writer of the world camera projection. Movement supplies only sprint state. */
export class FirstPersonProjection {
  private base=FOV_DEFAULT;
  private sprintOffset=0;
  private impactRemaining=0;
  private impactStrength=0;
  private impactOffset=0;
  /** 0 is the plain view, 1 the full magnification of the field glasses. */
  private zoom=0;zooming=false;
  static readonly MAGNIFICATION=5;
  /** Magnification of what is looked through now: the field glasses, or the sight of a weapon. */
  private power=FirstPersonProjection.MAGNIFICATION;
  look(power=FirstPersonProjection.MAGNIFICATION){this.power=Math.max(1,power);this.zooming=true;}
  get zoomAmount(){return this.zoom;}
  /** How much slower the view turns while magnified. */
  get magnification(){return 1+(this.power-1)*this.zoom;}
  private view(){const fov=normalizeFov(this.base+this.sprintOffset+this.impactOffset);return this.zoom?MathUtils.radToDeg(2*Math.atan(Math.tan(MathUtils.degToRad(fov)/2)/this.magnification)):fov;}
  constructor(readonly camera:PerspectiveCamera){this.apply();}
  setBaseFov(value:number){this.base=normalizeFov(value);this.sprintOffset=0;this.impactRemaining=0;this.impactStrength=0;this.impactOffset=0;this.apply();}
  resize(aspect:number){this.camera.aspect=Math.max(.1,aspect);this.apply();}
  triggerImpact(strength=1){this.impactStrength=MathUtils.clamp(strength,0,1.25);this.impactRemaining=this.impactStrength>0 ? .16 : 0;}
  update(dt:number,sprinting:boolean,cameraShakeEnabled=true,reducedMotion=false){
    // Survival FPS feel: the sprint kick should register subconsciously rather
    // than looking like a zoom effect. 0.85° is enough to sell speed without
    // changing aiming feel or creating motion sickness on wide FOVs.
    const target=sprinting?.85:0;
    this.sprintOffset=MathUtils.damp(this.sprintOffset,target,8,dt);
    if(Math.abs(this.sprintOffset-target)<.001)this.sprintOffset=target;
    this.impactOffset=0;
    if(!cameraShakeEnabled||reducedMotion){this.impactRemaining=0;this.impactStrength=0;}
    else if(this.impactRemaining>0){this.impactRemaining=Math.max(0,this.impactRemaining-Math.max(0,dt));const phase=1-this.impactRemaining/.16;this.impactOffset=Math.sin(Math.PI*phase)*.5*this.impactStrength;if(this.impactRemaining===0)this.impactStrength=0;}
    this.zoom=reducedMotion?Number(this.zooming):MathUtils.damp(this.zoom,Number(this.zooming),11,dt);if(Math.abs(this.zoom-Number(this.zooming))<.004)this.zoom=Number(this.zooming);
    const fov=this.view();
    if(Math.abs(this.camera.fov-fov)>.00001)this.apply();
  }
  private apply(){this.camera.fov=this.view();this.camera.updateProjectionMatrix();}
}
