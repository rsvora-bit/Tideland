import * as THREE from 'three';

/**
 * Twigs and leaves right in front of the eye thin out instead of covering the picture as dark sheets and beams. `gone` metres away nothing
 * is left, from `whole` metres on everything is drawn. A solid trunk stops the player further away, so it is never touched.
 */
export function thinNearEye<T extends THREE.Material>(material: T, gone: number, whole: number): T {
  if (material.userData.thinNearEye) return material; const compile = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = function (s, r) {
    compile.call(this, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n{float eyeNear=length(vViewPosition);if(eyeNear<${whole.toFixed(3)}&&smoothstep(${gone.toFixed(3)},${whole.toFixed(3)},eyeNear)<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))+.004)discard;}`);
  };
  material.customProgramCacheKey = () => `${key.call(material)}|near-eye-${gone}-${whole}`; material.userData.thinNearEye = true; material.needsUpdate = true; return material;
}
