import * as THREE from 'three';

/**
 * Shadows of clouds that drift over land and sea. No light and no shadow pass: every lit material weakens its sun by one procedural
 * picture of the sky above its place. All materials share the same four numbers, so nothing has to be told about it.
 */
const state=new THREE.Vector4(0,0,0,1);state.clone=()=>state;
export const cloudUniforms={/** Drift east and south, strength of the shadow, and how much sky is free. */tideCloud:{value:state}};
/** Metres of one cloud, about. */
export const CLOUD_METRES=135;
export const CLOUD_GLSL=`uniform vec4 tideCloud;
float tideCloudH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float tideCloudN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tideCloudH(i),tideCloudH(i+vec2(1,0)),f.x),mix(tideCloudH(i+vec2(0,1)),tideCloudH(i+1.),f.x),f.y);}
/* 1 in the sun, less below a cloud */float tideSun(vec2 p){if(tideCloud.z<.004)return 1.;vec2 q=p*${(1/CLOUD_METRES).toFixed(6)}-tideCloud.xy+512.;return 1.-tideCloud.z*smoothstep(tideCloud.w,tideCloud.w+.17,tideCloudN(q)*.66+tideCloudN(q*2.7+9.)*.34);}
`;
const CALL='getDirectionalLightInfo( directionalLight, directLight );';
let installed=false;
/** Before the first shader is built. */
export function installClouds():void{
  if(installed)return;installed=true;const chunk=THREE.ShaderChunk as Record<string,string>;if(!chunk.lights_fragment_begin!.includes(CALL))throw new Error('Sunlight of three.js has changed');
  chunk.lights_pars_begin+=`\n${CLOUD_GLSL}`;chunk.lights_fragment_begin=chunk.lights_fragment_begin!.replace(CALL,`${CALL}\n\t\tdirectLight.color*=tideSun((cameraPosition-vViewPosition*mat3(viewMatrix)).xz);`);
  for(const kind of ['standard','physical','lambert','phong','toon'] as const)Object.assign(THREE.ShaderLib[kind].uniforms,cloudUniforms);
}
/** Strength of the shadows and share of free sky. A few clouds on a clear day, many before the rain; under a closed sky the sun itself is weak and nothing moves on the ground. */
export function cloudState(blend:number,storm:number,sunHeight:number):{strength:number;free:number}{
  const b=THREE.MathUtils.clamp(blend,0,1),up=THREE.MathUtils.smoothstep(sunHeight,.03,.22);return{strength:up*(.58+.10*THREE.MathUtils.smoothstep(b,0,.35)-.52*THREE.MathUtils.smoothstep(b,.35,.95))*(1-.7*THREE.MathUtils.clamp(storm,0,1)),free:.56-.22*b};
}
const drift=new THREE.Vector2();
/** `wind` is the wind of the plants, .12 to .42. Clouds cross a field in half a minute, never faster in one step than the frame before. */
export function moveClouds(dt:number,wind:number,blend:number,storm:number,sunHeight:number):void{
  const metres=Math.max(0,dt)*(2.4+wind*11);drift.x=(drift.x+metres/CLOUD_METRES)%256;drift.y=(drift.y+metres*.42/CLOUD_METRES)%256;const s=cloudState(blend,storm,sunHeight);state.set(drift.x,drift.y,s.strength,s.free);
}
/** The hand in front of the eye has a stage of its own, where places mean nothing. */
export function pauseClouds<T>(draw:()=>T):T{const was=state.z;state.z=0;try{return draw();}finally{state.z=was;}}
