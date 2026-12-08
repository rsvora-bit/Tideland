import * as THREE from 'three';
const clamp=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
/** Coastal daylight: direct light responds to cloud cover, ambient remains readable. */
export function coastalLighting(daylight:number,elevation:number,weather:number,storm:number){
  const day=clamp(daylight),cloud=clamp(Math.max(weather,storm)),heavy=clamp(storm);
  const lowSun=(1-THREE.MathUtils.smoothstep(elevation,.05,.55))*THREE.MathUtils.smoothstep(elevation,-.12,.10)*(1-cloud*.85);
  return {
    sunIntensity:(.24+day*2.85)*(1-cloud*.42-heavy*.22),
    fillIntensity:(.95+day*.55)*(1-cloud*.10),
    sunColor:[.52+day*.48,.62+day*.32-lowSun*.13,.88+day*.12-lowSun*.30] as const,
    fillColor:[.60+day*.15,.67+day*.14,.86+day*.08] as const,
    groundColor:[.34+day*.09,.36+day*.10,.33+day*.09] as const,
    fogDensity:.00115+(1-day)*.00155+cloud*.00024+heavy*.00072
  };
}
/** R1 candidate: cooler neutral daylight, warmer low sun and separate sky/ground fill.
 * All values are linear-light art direction parameters, not measured photometric lux.
 * Keep fog and geometry on the original path for a controlled lighting-only A/B. */
export function naturalCoastalLighting(daylight:number,elevation:number,weather:number,storm:number){
  const day=clamp(daylight),height=Number.isFinite(elevation)?THREE.MathUtils.clamp(elevation,-1,1):0,cloud=Math.max(clamp(weather),clamp(storm)),heavy=clamp(storm);
  const warm=(1-THREE.MathUtils.smoothstep(height,.08,.56))*THREE.MathUtils.smoothstep(height,-.13,.08)*(1-cloud*.85);
  const lerp=THREE.MathUtils.lerp,night=1-THREE.MathUtils.smoothstep(height,-.45,-.12);
  return {
    sunIntensity:(.13+day*3.12)*(1-cloud*.57-heavy*.20),
    fillIntensity:(lerp(.72,1.18,day)+night*(1-day)*.18)*(1-cloud*.06),
    sunColor:[lerp(.46,1,day),lerp(.62,.97,day)-warm*.19,lerp(.90,.92,day)-warm*.39] as const,
    fillColor:[lerp(.48,.78,day)+night*(1-day)*.08,lerp(.61,.86,day)+night*(1-day)*.04,lerp(.84,.96,day)+night*(1-day)*.02] as const,
    groundColor:[lerp(.27,.44,day)+night*(1-day)*.06,lerp(.30,.43,day)+night*(1-day)*.05,lerp(.32,.37,day)+night*(1-day)*.03] as const,
    fogDensity:.00115+(1-day)*.00155+cloud*.00024+heavy*.00072
  };
}
/** R2 contact pilot: scale receiver offsets with world metres per shadow texel.
 * Keep the existing map, projection and filter. This does not add cascades
 * or change penumbra width. Bounds are art-direction candidates pending QA. */
export function contactShadowBias(width:number,mapSize:number,depthSpan:number){
  const valid=Number.isFinite(width)&&Number.isFinite(mapSize)&&Number.isFinite(depthSpan)&&width>0&&mapSize>0&&depthSpan>0;
  if(!valid)return {bias:-.00016,normalBias:.055};
  const texel=width/mapSize;
  return {bias:-THREE.MathUtils.clamp(texel*.30/depthSpan,.000035,.00016),normalBias:THREE.MathUtils.clamp(texel*.45,.020,.080)};
}
/** Quantize in the light camera's XY plane, rather than snapping world X/Z by meters.
 * Inputs and scratch vectors are caller-owned; no allocations in the update loop.
 */
export function snapShadowTarget(target:THREE.Vector3,direction:THREE.Vector3,width:number,height:number,mapWidth:number,mapHeight:number,right:THREE.Vector3,up:THREE.Vector3):void{
  if(width<=0||height<=0||mapWidth<=0||mapHeight<=0||direction.lengthSq()<.5)return;
  right.set(direction.z,0,-direction.x);
  if(right.lengthSq()<1e-8)right.set(1,0,0);else right.normalize();
  up.crossVectors(direction,right).normalize();
  const dx=width/mapWidth,dy=height/mapHeight,x=target.dot(right),y=target.dot(up);
  target.addScaledVector(right,Math.round(x/dx)*dx-x).addScaledVector(up,Math.round(y/dy)*dy-y);
}
