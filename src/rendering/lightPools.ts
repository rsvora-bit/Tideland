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
/** A flat piece of a wall from A to B, as one looks at it from outside with A on the left. */
export interface LitWall{ax:number;az:number;bx:number;bz:number;y0:number;y1:number}
export interface WallLamp{x:number;y:number;z:number;gain:number}
/** The four sides of an upright box, a little outside of it. */
export function boxWalls(x:number,z:number,w:number,l:number,y0:number,y1:number,out=.09):LitWall[]{
  const a=w/2+out,b=l/2+out;return[{ax:x-a,az:z+b,bx:x+a,bz:z+b,y0,y1},{ax:x+a,az:z+b,bx:x+a,bz:z-b,y0,y1},{ax:x+a,az:z-b,bx:x-a,bz:z-b,y0,y1},{ax:x-a,az:z-b,bx:x-a,bz:z+b,y0,y1}];
}
/** The light of the same lamps on walls: it falls off with distance and with the slant, and multiplies what is already drawn. One draw call, no light source. */
export class WallLight{
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  constructor(walls:readonly LitWall[],lamps:readonly WallLamp[]){
    const at:number[]=[],normal:number[]=[],index:number[]=[];walls.forEach((w,i)=>{const dx=w.bx-w.ax,dz=w.bz-w.az,d=Math.hypot(dx,dz)||1;at.push(w.ax,w.y0,w.az,w.bx,w.y0,w.bz,w.bx,w.y1,w.bz,w.ax,w.y1,w.az);for(let k=0;k<4;k++)normal.push(-dz/d,0,dx/d);const n=i*4;index.push(n,n+1,n+2,n,n+2,n+3);});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setIndex(index);g.computeBoundingSphere();
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{lit:{value:0},lamp:{value:lamps.map(l=>new THREE.Vector4(l.x,l.y,l.z,l.gain))}},vertexShader:'varying vec3 vAt;varying vec3 vN;void main(){vAt=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform float lit;uniform vec4 lamp[${lamps.length}];varying vec3 vAt;varying vec3 vN;void main(){float f=0.;for(int i=0;i<${lamps.length};i++){vec3 d=lamp[i].xyz-vAt;float far=length(d),slant=dot(d/max(far,.01),vN),reach=1.-smoothstep(9.,26.,far);f+=lamp[i].w*reach*(.3+.7*max(slant,0.))/(1.+far*far*.012);}gl_FragColor=vec4(vec3(.9,.97,1.)*f*lit,1.);}`,
      transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor}));this.mesh.name='Light on walls';this.mesh.renderOrder=3;this.mesh.visible=false;
  }
  set(lit:number):void{this.mesh.visible=lit>.02;this.mesh.material.uniforms.lit!.value=lit;}
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
