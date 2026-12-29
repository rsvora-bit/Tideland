import * as THREE from 'three';
import type {Vec3} from '../../core/types';

/** A position light: colour, reach of its glow in metres, and how it burns: 0 steady, else flashes with this phase. */
export interface Beacon{at:Vec3;color:readonly [number,number,number];size:number;flash:number}
/** Metres at which the last glow of a beacon is lost in the water. */
export const BEACON_SEEN=260;
/**
 * Position lights of a laboratory as glowing points in the water, all in one draw. A light carries further than the hull it stands on:
 * its glow never gets smaller than a few pixels and the sea takes it away slowly, so a diver finds the pool from far off.
 */
export function beaconMesh(list:readonly Beacon[],time:{value:number},seen:{value:number}):THREE.Mesh{
  const at:number[]=[],corner:number[]=[],tint:number[]=[],index:number[]=[];
  for(const b of list){const n=at.length/3;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){at.push(b.at.x,b.at.y,b.at.z);corner.push(x,y,b.size,b.flash);tint.push(...b.color);}index.push(n,n+1,n+2,n,n+2,n+3);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('corner',new THREE.Float32BufferAttribute(corner,4));g.setAttribute('tint',new THREE.Float32BufferAttribute(tint,3));g.setIndex(index);g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius+=6;
  const m=new THREE.ShaderMaterial({name:'Laboratory beacons',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{time,seen},
    vertexShader:`attribute vec4 corner;attribute vec3 tint;uniform float time,seen;varying vec2 vAt;varying vec3 vTint;void main(){vec4 v=modelViewMatrix*vec4(position,1.);float d=length(v.xyz),r=max(corner.z,d*.011);
/* the glow stands in front of its lamp, so the hull does not cut it in half */v.xyz*=max(.5,1.-.5/max(d,.6));v.xy+=corner.xy*r;vAt=corner.xy;float beat=corner.w<=0.?1.:.12+.88*smoothstep(.0,.05,fract(time*.55+corner.w))*(1.-smoothstep(.16,.34,fract(time*.55+corner.w)));
vTint=tint*beat*seen*exp(-d*vec3(.030,.0105,.0095))*(1.-smoothstep(${(BEACON_SEEN*.8).toFixed(1)},${BEACON_SEEN.toFixed(1)},d));gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 vAt;varying vec3 vTint;void main(){float d=length(vAt),glow=pow(max(0.,1.-d),2.6)*.62+smoothstep(.17,.05,d)*1.5;gl_FragColor=vec4(vTint*glow,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const mesh=new THREE.Mesh(g,m);mesh.name='Position lights';mesh.renderOrder=7;mesh.raycast=()=>{};return mesh;
}
