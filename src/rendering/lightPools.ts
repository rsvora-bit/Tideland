import * as THREE from 'three';

export interface LightPool{x:number;y:number;z:number;r:number;/** How many times brighter the floor gets in the middle. */gain:number;warm?:boolean}
/**
 * The light that lamps of a place throw on its flat floors at night. It multiplies what is already drawn, so the floor keeps its texture; all pools of a place are one draw call without a light source.
 * Only the two nearest lamps of a place are real lights (LampLights); these pools keep the rest of a yard from standing in the dark.
 */
export class LightPools{
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  constructor(pools:readonly LightPool[]){
    const at:number[]=[],uv:number[]=[],tint:number[]=[],index:number[]=[];pools.forEach((p,i)=>{for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){at.push(p.x+u*p.r,p.y,p.z+v*p.r);uv.push(u,v);const c=p.warm?[1,.82,.56]:[.86,.95,1];tint.push(...c.map(n=>n*p.gain));}const n=i*4;index.push(n,n+2,n+1,n,n+3,n+2);});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('tint',new THREE.Float32BufferAttribute(tint,3));g.setIndex(index);g.computeBoundingSphere();
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{lit:{value:0}},vertexShader:'attribute vec3 tint;varying vec3 vTint;varying vec2 vUv;void main(){vUv=uv;vTint=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float lit;varying vec3 vTint;varying vec2 vUv;void main(){float d=dot(vUv,vUv);if(d>=1.)discard;float f=1.-d;gl_FragColor=vec4(vTint*f*f*lit,1.);}',
      transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));this.mesh.name='Light pools';this.mesh.renderOrder=3;this.mesh.visible=false;
  }
  set(lit:number):void{this.mesh.visible=lit>.02;this.mesh.material.uniforms.lit!.value=lit;}
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
