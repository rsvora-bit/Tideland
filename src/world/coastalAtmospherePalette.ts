import * as THREE from 'three';
const clamp=(v:number)=>THREE.MathUtils.clamp(Number.isFinite(v)?v:0,0,1);
type RGB=readonly [number,number,number];
const mix=(a:RGB,b:RGB,t:number):RGB=>[THREE.MathUtils.lerp(a[0],b[0],t),THREE.MathUtils.lerp(a[1],b[1],t),THREE.MathUtils.lerp(a[2],b[2],t)];

/** R4 art-direction palette in linear working color space, not a physical scattering model. */
export function coastalAtmospherePalette(daylight:number,elevation:number,weather:number,storm:number){
  const day=clamp(daylight),cloud=Math.max(clamp(weather),clamp(storm)),heavy=clamp(storm),height=Number.isFinite(elevation)?THREE.MathUtils.clamp(elevation,-1,1):0;
  const dusk=(1-THREE.MathUtils.smoothstep(height,.08,.42))*THREE.MathUtils.smoothstep(height,-.18,.06)*(1-cloud*.85);
  let horizon=mix([.043,.061,.10],[.48,.65,.76],day),zenith=mix([.009,.017,.041],[.095,.28,.54],day);
  horizon=mix(horizon,[.52,.34,.23],dusk*.35);
  horizon=mix(horizon,mix([.040,.049,.069],[.28,.32,.37],day),cloud*.62+heavy*.23);
  zenith=mix(zenith,mix([.012,.020,.034],[.15,.20,.27],day),cloud*.55+heavy*.25);
  return {horizon,zenith,fogScale:1-.08*day*(1-cloud)+.14*heavy,cloudCover:cloud,sunVisibility:(1-cloud*.64)*(1-heavy*.65),dusk};
}
