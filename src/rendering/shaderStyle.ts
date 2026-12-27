import * as THREE from 'three';
import type {ShaderStyle} from '../core/types';
import type {SkyTone,SkyRGB} from '../world/skyProfiles';

/** Player-facing looks. They change light, sky, water, air and colour, never geometry, textures or the performance preset. */
export const SHADER_STYLES:readonly ShaderStyle[]=['original','cinematic','vibrant','ultra'];
export const isShaderStyle=(value:unknown):value is ShaderStyle=>SHADER_STYLES.includes(value as ShaderStyle);
/** 0 Original, 1 Cinematic Coast, 2 Vibrant Survival, 3 Tideland Ultra Atmosphere. */
export const styleIndex=(style:ShaderStyle):0|1|2|3=>style==='ultra'?3:style==='cinematic'?1:style==='vibrant'?2:0;

/** Shared by every material that reacts to the style, so switching never recompiles the world. Zero leaves the Original picture untouched. */
export const styleUniforms={shaderStyle:{value:0},leafGlow:{value:0},leafGlowTint:{value:new THREE.Color(1,1,1)}};
export function setStyleUniforms(style:ShaderStyle):void{
  styleUniforms.shaderStyle.value=styleIndex(style);styleUniforms.leafGlow.value=style==='ultra'?1.35:style==='cinematic'?.95:style==='vibrant'?.8:0;
  if(style==='vibrant')styleUniforms.leafGlowTint.value.setRGB(.92,1.18,.42);else if(style==='ultra')styleUniforms.leafGlowTint.value.setRGB(1.18,1.08,.44);else styleUniforms.leafGlowTint.value.setRGB(1.12,1.02,.46);
}

/** Sunlight that comes through a leaf, seen from its dark side. `directLight` still holds the sun with its shadow at this point. */
const LEAF_GLOW=`#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
if(leafGlow>0.){float lgBack=max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),lgTurned=clamp(.45-.55*dot(normal,directionalLights[0].direction),0.,1.);
  vec3 lgLight=mix(directionalLights[0].color,directLight.color,.72);reflectedLight.directDiffuse+=diffuseColor.rgb*leafGlowTint*lgLight*(leafGlow*lgTurned*(.10+.62*lgBack*lgBack*lgBack));}
#endif`;
export function addLeafGlow(shader:{uniforms:Record<string,THREE.IUniform>;fragmentShader:string}):void{
  if(shader.fragmentShader.includes('uniform float leafGlow'))return;
  shader.uniforms.leafGlow=styleUniforms.leafGlow;shader.uniforms.leafGlowTint=styleUniforms.leafGlowTint;
  shader.fragmentShader=`uniform float leafGlow;uniform vec3 leafGlowTint;\n${shader.fragmentShader}`.replace('#include <lights_fragment_end>',LEAF_GLOW);
}

const {smoothstep,clamp,lerp}=THREE.MathUtils;
/** Sun within about two hours of the horizon: 0 at midday and at night, 1 around sunrise and sunset. Clouds take most of it away. */
export function lowSun(elevation:number,weather:number,storm:number):number{return (1-smoothstep(elevation,.10,.52))*smoothstep(elevation,-.20,.03)*(1-Math.max(clamp(weather,0,1)*.8,clamp(storm,0,1)*.95));}
/** 1 around sunrise or sunset, fading over three hours on both sides. */
export function duskAmount(timeOfDay:number):number{const hour=((timeOfDay%24)+24)%24;return Math.max(0,1-Math.min(Math.abs(hour-6),Math.abs(hour-18))/3);}

const tint=(c:SkyRGB,r:number,g:number,b:number,t:number):SkyRGB=>[c[0]*lerp(1,r,t),c[1]*lerp(1,g,t),c[2]*lerp(1,b,t)];
/** Sky colours of a style. Everything follows the sun and the weather continuously, so the look never jumps during a day. */
export function styleSkyTone(style:ShaderStyle,tone:SkyTone,elevation:number,setting:number,weather:number,storm:number):SkyTone{
  if(style==='original')return tone;
  const low=lowSun(elevation,weather,storm),day=smoothstep(elevation,.12,.5)*(1-clamp(weather,0,1)*.8)*(1-clamp(storm,0,1)),rise=low*(1-setting),set=low*setting;
  if(style==='cinematic'||style==='ultra'){
    // Sunrise leans to rose and gold, sunset to amber below and violet above; Ultra deepens horizon & glow.
    const u=style==='ultra'?1.15:1.0;
    let {zenith,mid,horizon,glow,cloudLit,cloudShade,fog,sun}=tone;
    zenith=tint(tint(tint(zenith,.70,.84,1.02,day),1.05,.90,1.22,rise),1.12,.86,1.10,set);mid=tint(tint(tint(mid,.84,.93,1.03,day),1.10,.92,1.10,rise),1.26,.88,.98,set);
    horizon=tint(tint(horizon,1.16*u,1.02,.90,rise),1.18*u,1.02,.82,set);glow=tint(tint(glow,1.40*u,1.28*u,1.02,rise),1.42*u,1.24*u,.95,set);
    cloudLit=tint(tint(cloudLit,1.16*u,.98,.92,rise),1.24*u,1.02,.80,set);cloudShade=tint(tint(cloudShade,1.12,.86,1.10,rise),1.30,.84,1.02,set);
    fog=tint(tint(fog,1.10,1.0,.94,rise),1.16,.98,.88,set);sun=tint(sun,1,1.05,.98,low);
    return {...tone,zenith,mid,horizon,glow,cloudLit,cloudShade,fog,sun};
  }
  return {...tone,zenith:tint(tint(tone.zenith,.62,.98,1.20,day),1.05,.94,1.16,low),mid:tint(tint(tone.mid,.76,1.02,1.16,day),1.08,.95,1.06,low),horizon:tint(tint(tone.horizon,.88,1.03,1.10,day),1.12,1.0,.90,low),
    glow:tint(tone.glow,1.22,1.12,.96,low),cloudLit:tint(tone.cloudLit,1.06,1.06,1.07,day),cloudShade:tint(tone.cloudShade,.96,1.04,1.12,day),fog:tint(tint(tone.fog,.90,1.02,1.08,day),1.06,1.0,.94,low)};
}

export interface StyleAir {/** Fog per metre at sea level. */density:number;/** How fast it thins with height, per metre. */falloff:number;/** Share of sunlight scattered towards the player when looking at the sun. */sun:number;/** Unevenness of the mist banks. */banks:number}
/** Air between the player and the land: thin in the day, a low bank in the morning, golden dust in the evening. Rain and storms already have their own fog. */
export function styleAir(style:ShaderStyle,elevation:number,setting:number,weather:number,storm:number):StyleAir{
  if(style==='original')return {density:0,falloff:.05,sun:0,banks:0};
  const clear=1-Math.max(clamp(weather,0,1)*.7,clamp(storm,0,1)),low=lowSun(elevation,weather,storm),morning=(1-smoothstep(elevation,.16,.60))*smoothstep(elevation,-.30,-.02)*(1-setting)*clear,cinematic=style==='cinematic'||style==='ultra',ultra=style==='ultra';
  return {density:(ultra?.00044:cinematic?.00034:.00012)*(.35+.65*clear)+morning*(ultra?.0072:cinematic?.0056:.0016)+low*setting*(ultra?.00056:cinematic?.00042:.00012),falloff:lerp(.030,.085,morning),sun:(ultra?.88:cinematic?.62:.35)*low+(ultra?.18:cinematic?.14:.08)*clear,banks:morning*(ultra?.92:cinematic?.75:.5)};
}
/** Strength of the light shafts. They need a low or filtered sun, so midday stays clear. */
export const styleShafts=(style:ShaderStyle,elevation:number):number=>style==='original'?0:(style==='ultra'?1.45:style==='cinematic'?1:.55)*lerp(1,.42,smoothstep(elevation,.25,.8))*smoothstep(elevation,-.05,.05);

/** Contact shadow under trees and undergrowth, as a multiple of what the performance preset uses. */
export const styleOcclusion=(style:ShaderStyle):{strength:number;darkest:number}=>style==='ultra'?{strength:1.18,darkest:1.15}:{strength:1,darkest:1};

/** Sun and sky light of a style, on top of the coastal light of the world. */
export function styleLight(style:ShaderStyle,elevation:number,setting:number,weather:number,storm:number):{sun:number;fill:number;sunTint:SkyRGB;fillTint:SkyRGB;groundTint:SkyRGB}{
  if(style==='original')return {sun:1,fill:1,sunTint:[1,1,1],fillTint:[1,1,1],groundTint:[1,1,1]};
  const low=lowSun(elevation,weather,storm),clear=1-Math.max(clamp(weather,0,1)*.6,clamp(storm,0,1));
  if(style==='ultra')return {sun:1+.12*clear+.44*low,fill:1-.12*clear*smoothstep(elevation,-.05,.25)-.02*low,sunTint:tint(tint([1,1,1],1.04,1,.92,clear),1.15,.98-.06*setting,.76-.14*setting,low),fillTint:tint([1,1,1],.91,.95,1.18,low),groundTint:tint([1,1,1],.98,.99,.97,clear)};
  if(style==='cinematic')return {sun:1+.07*clear+.34*low,fill:1-.15*clear*smoothstep(elevation,-.05,.25)-.04*low,sunTint:tint(tint([1,1,1],1.02,1,.94,clear),1.10,.98-.06*setting,.80-.12*setting,low),fillTint:tint([1,1,1],.93,.95,1.14,low),groundTint:tint([1,1,1],.96,.96,.98,clear)};
  return {sun:1+.06*clear+.18*low,fill:1+.05*clear,sunTint:tint([1,1,1],1.05,1,.90,low),fillTint:tint([1,1,1],.96,1.02,1.05,clear),groundTint:tint([1,1,1],1.0,1.10,.90,clear)};
}
