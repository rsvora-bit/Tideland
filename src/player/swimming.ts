/** Wading, swimming and diving. Depth is how far the feet are below the real, waving surface. */
export const WATER={WADE:.3,SWIM_IN:1.32,SWIM_OUT:1.12,FLOAT:1.5,EYE:1.65,SURFACE_SPEED:2.7,SPRINT_SPEED:3.9,DIVE_SPEED:2.5,TIRED_SPEED:1.5,RISE:2.3,SINK:2,HOIST:5.5,HOIST_STAMINA:9,STROKE:2.1,EDGE:46} as const;
export const BREATH={SECONDS:42,SPRINT_FACTOR:1.7,RECOVER_SECONDS:5,DROWN_PER_SECOND:7,LOW:30} as const;
export const SWIM_STAMINA={tread:7,surface:-1.6,dive:-2.4,sprint:-8.5} as const;
export type WaterMode='dry'|'wade'|'swim'|'dive';
export interface SwimInput {depth:number;grounded:boolean;forward:number;moving:boolean;pitch:number;up:boolean;down:boolean;sprint:boolean;stamina:number;/** The body wanted to move and hardly did: a bank, a rock or a wall. */stuck:boolean;/** Fins on the feet: factor of the speed. */push?:number}
export interface SwimStep {mode:WaterMode;swimming:boolean;speed:number;flat:number;vertical:number;hoist:boolean;sprinting:boolean}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));

/** Walking gets slower with depth, down to half speed where swimming starts. */
export const wadeFactor=(depth:number)=>1-.5*clamp((depth-WATER.WADE)/(WATER.SWIM_IN-WATER.WADE),0,1);

export class Swimming {
  mode:WaterMode='dry';private hoisting=0;private meant=false;
  get swimming(){return this.mode==='swim'||this.mode==='dive';}
  /** Head under water, from the last step. */
  get headUnder(){return this.mode==='dive';}
  reset(){this.mode='dry';this.hoisting=0;this.meant=false;}
  step(dt:number,vertical:number,i:SwimInput):SwimStep{
    this.hoisting=Math.max(0,this.hoisting-dt);const was=this.swimming;
    // Two limits: a wave at the beach must not switch between walking and swimming all the time.
    const swims=this.hoisting>0?false:was?!(i.depth<.85||i.grounded&&i.depth<WATER.SWIM_OUT):i.depth>WATER.SWIM_IN;
    if(!swims){this.mode=i.depth>WATER.WADE?'wade':'dry';return{mode:this.mode,swimming:false,speed:0,flat:1,vertical,hoist:false,sprinting:false};}
    const eyeDepth=i.depth-WATER.EYE,under=this.mode==='dive'?eyeDepth>-.04:eyeDepth>.1;this.mode=under?'dive':'swim';
    const sprinting=i.sprint&&i.forward>.2&&i.stamina>3,speed=(i.stamina<=3?WATER.TIRED_SPEED:sprinting?WATER.SPRINT_SPEED:under?WATER.DIVE_SPEED:WATER.SURFACE_SPEED)*(i.push??1);
    // The view steers under water. At the surface only a clear look down starts a dive, so looking at the horizon stays at the top.
    // The same holds for a body that slid in from a steep bank: until a dive is meant, it comes up whatever the view does.
    if(!under)this.meant=false;if(i.down||i.forward>.2&&i.pitch<-.42)this.meant=true;
    const steer=i.forward>.2&&this.meant?Math.sin(i.pitch)*speed*i.forward:0,flat=under&&i.forward>.2?Math.max(.12,Math.cos(i.pitch)):1;
    const above=i.depth-WATER.FLOAT;let want=steer+(i.up?WATER.RISE:0)-(i.down?WATER.SINK:0);
    // Someone who fell in comes up quickly. A little buoyancy lifts a resting diver; at the top a soft spring keeps the eyes just over the waves.
    if(Math.abs(want)<.01)want=under?this.meant?.28:1.3:clamp(above*3.4,-2.2,2.2);else if(!under&&want>0)want=clamp(above*3.4,-2.2,2.2);
    if(want>0)want=Math.min(want,Math.max(0,above)*4+.05);
    const next=vertical+(want-vertical)*(1-Math.exp(-(vertical<-4?3.2:5.5)*dt));
    if(i.up&&!under&&i.moving&&i.stuck&&i.stamina>=WATER.HOIST_STAMINA){this.hoisting=.7;return{mode:this.mode,swimming:true,speed,flat,vertical:WATER.HOIST,hoist:true,sprinting:false};}
    return{mode:this.mode,swimming:true,speed,flat,vertical:next,hoist:false,sprinting};
  }
}
/** Oxygen in percent after `dt` seconds, and the health lost by drowning. */
export function breathe(oxygen:number,dt:number,under:boolean,sprinting=false):{oxygen:number;damage:number}{
  if(!under)return{oxygen:Math.min(100,oxygen+100/BREATH.RECOVER_SECONDS*dt),damage:0};
  const next=oxygen-100/BREATH.SECONDS*(sprinting?BREATH.SPRINT_FACTOR:1)*dt;return{oxygen:Math.max(0,next),damage:next<=0?BREATH.DROWN_PER_SECOND*dt:0};
}
/** Stamina per second in water. `undefined` leaves the rules of dry land. */
export const swimStamina=(mode:WaterMode,moving:boolean,sprinting:boolean):number|undefined=>mode!=='swim'&&mode!=='dive'?undefined:!moving?SWIM_STAMINA.tread:sprinting?SWIM_STAMINA.sprint:mode==='dive'?SWIM_STAMINA.dive:SWIM_STAMINA.surface;
/** The sea pushes back at the end of the map, stronger than anyone swims. */
export const edgeCurrent=(at:number,half:number)=>{const over=Math.abs(at)-(half-WATER.EDGE);return over<=0?0:-Math.sign(at)*Math.min(1,over/(WATER.EDGE-8))*6;};
