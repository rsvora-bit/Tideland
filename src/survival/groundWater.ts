/** Slow water on the ground: soil soaks in half a minute, puddles collect after it, and both go away over minutes. */
export interface GroundWater {/** Damp of soil, rock and wood. */ soak:number;/** Standing water in hollows of flat ground. */ pool:number}
export interface DryingAir {/** 0 night to 1 noon. */ daylight:number;/** 0 clear to 1 overcast. */ cloud:number;/** Air temperature 0 cold to 1 hot. */ heat:number;wind:number}
/** Fraction of full damp lost each second. Sun counts most, then heat, then wind. A clear warm noon dries the ground in about three minutes, a night in about twelve. */
export function dryingRate(air:DryingAir):number{const sun=air.daylight*(1-air.cloud*.8);return (.0011+.0034*sun)*(.65+.7*air.heat)*(1+.18*Math.max(0,Math.min(1.5,air.wind)));}
export function stepGroundWater(water:GroundWater,dt:number,rain:number,air:DryingAir):void{
  const clamp=(v:number)=>Math.max(0,Math.min(1,v));if(!(dt>0))return;
  if(rain>.04){water.soak=water.soak>rain?water.soak:clamp(water.soak+(rain-water.soak)*(1-Math.exp(-dt*.075)));water.pool=clamp(water.pool+dt*rain*.0125*Math.max(0,water.soak-.35)/.65);}
  else{const rate=dryingRate(air);water.pool=clamp(water.pool-dt*rate*.95);/* Ground beside standing water stays damp. */water.soak=Math.max(clamp(water.soak-dt*rate*(water.pool>.25?.55:1.15)),water.pool*.6);}
}
