import * as THREE from 'three';

/** Places of hot air at once. */
export const HEATS=3;
export const HEAT_REACH=16;
/** Hot air above furnaces bends the finished picture a little. Part of the last pass, so it costs neither a pass nor a copy of the screen. */
export const heatUniforms=()=>({heatAt:{value:Array.from({length:HEATS},()=>new THREE.Vector4())},heatAspect:{value:1},heatTime:{value:0}});
export const HEAT_GLSL=`uniform vec4 heatAt[${HEATS}];uniform float heatAspect,heatTime;
vec2 heated(vec2 uv){vec2 o=uv;for(int i=0;i<${HEATS};i++){vec4 h=heatAt[i];if(h.w<.002)continue;vec2 d=(uv-h.xy)*vec2(heatAspect,1.)/h.z;float body=(1.-smoothstep(.25,1.,abs(d.x)/(.72+.22*max(0.,d.y))))*smoothstep(-.25,.25,d.y)*(1.-smoothstep(.7,2.3,d.y));if(body<=0.)continue;
o+=body*h.w*h.z*vec2(sin(d.y*9.-heatTime*6.1+sin(d.x*6.+heatTime*1.7)*1.3)*.024+sin(d.y*21.-heatTime*10.3+d.x*5.)*.010,sin(d.x*11.+d.y*7.-heatTime*7.7)*.010);}return o;}
`;
const eye=new THREE.Vector3(),mid=new THREE.Vector3(),toward=new THREE.Vector3();
/** Where hot air stands on the screen: x, y, size and strength; nothing behind the eye or far away. */
export function heatOnScreen(camera:THREE.PerspectiveCamera,at:{x:number;y:number;z:number},wide:number,out:THREE.Vector4):THREE.Vector4{
  camera.getWorldPosition(eye);mid.set(at.x,at.y,at.z);const far=mid.distanceTo(eye);camera.getWorldDirection(toward);if(far>HEAT_REACH||mid.clone().sub(eye).dot(toward)<.5)return out.set(0,0,1,0);
  mid.project(camera);return out.set(mid.x*.5+.5,mid.y*.5+.5,wide/(2*far*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)),1-THREE.MathUtils.smoothstep(far,HEAT_REACH*.45,HEAT_REACH));
}
