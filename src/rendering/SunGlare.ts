import * as THREE from 'three';
import {FullScreenQuad,Pass} from 'three/addons/postprocessing/Pass.js';

/** Uniforms and code added to the grade pass. Glare is light scattered in the eye or lens, so it belongs over the whole picture. */
export const sunGlareUniforms=()=>({glareSeen:{value:null as THREE.Texture|null},glareUv:{value:new THREE.Vector2(.5,.5)},glareColor:{value:new THREE.Color(0,0,0)},glareAspect:{value:1}});
export const sunGlareCode=`uniform sampler2D glareSeen;uniform vec2 glareUv;uniform vec3 glareColor;uniform float glareAspect;
vec3 sunGlare(vec2 uv){if(glareColor.r+glareColor.g<=0.)return vec3(0.);float seen=texture2D(glareSeen,vec2(.5)).r;if(seen<.004)return vec3(0.);
  vec2 q=(uv-glareUv)*vec2(glareAspect,1.);float r=length(q),a=atan(q.y,q.x);
  float veil=exp(-r*11.)*.34+exp(-r*3.2)*.075,rays=(pow(abs(cos(a*3.+.35)),46.)*.6+pow(abs(cos(a*4.+1.1)),70.)*.4)*exp(-r*13.)*.20*smoothstep(.0,.03,r);
  vec2 g=(uv-(1.-glareUv))*vec2(glareAspect,1.);float ghost=smoothstep(.105,.085,length(g))*smoothstep(.0,.11,length(g))*.010;
  return seen*(glareColor*(veil+rays)+vec3(.55,.85,.72)*glareColor.g*ghost);}`;

/** Where the sun is in the picture (0 to 1), and how much its glare counts there. Zero behind the camera or well outside the frame. */
export function sunOnScreen(camera:THREE.PerspectiveCamera,direction:THREE.Vector3,target=new THREE.Vector3(),inside=.96,outer=1.12):{x:number;y:number;weight:number}{
  target.copy(direction).transformDirection(camera.matrixWorldInverse);if(target.z>-.05)return {x:.5,y:.5,weight:0};
  target.applyMatrix4(camera.projectionMatrix);const outside=Math.max(Math.abs(target.x),Math.abs(target.y));
  return {x:target.x*.5+.5,y:target.y*.5+.5,weight:1-THREE.MathUtils.smoothstep(outside,inside,outer)};
}

/** Measures how much of the sun is uncovered: 16 depth samples into one pixel, eased over a few frames so leaves do not make it flicker. */
export class SunVisibilityPass extends Pass {
  readonly target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
  readonly sunUv=new THREE.Vector2(.5,.5);aspect=1;
  private readonly material=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{tDepth:{value:null},sunUv:{value:this.sunUv},aspect:{value:1}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D tDepth;uniform vec2 sunUv;uniform float aspect;void main(){float open=0.;for(int i=0;i<16;i++){float f=float(i),r=sqrt((f+.5)/16.)*.024,a=f*2.39996;vec2 uv=clamp(sunUv+vec2(cos(a)/aspect,sin(a))*r,vec2(.002),vec2(.998));open+=step(.999999,texture2D(tDepth,uv).x);}gl_FragColor=vec4(vec3(open/16.),.3);}`});
  private readonly quad=new FullScreenQuad(this.material);
  constructor(){super();this.needsSwap=false;this.enabled=false;}
  override render(renderer:THREE.WebGLRenderer,_write:THREE.WebGLRenderTarget,read:THREE.WebGLRenderTarget):void{
    this.material.uniforms.tDepth!.value=read.depthTexture;this.material.uniforms.aspect!.value=this.aspect;const clear=renderer.autoClear;renderer.autoClear=false;renderer.setRenderTarget(this.target);this.quad.render(renderer);renderer.autoClear=clear;
  }
  override dispose():void{this.target.dispose();this.material.dispose();this.quad.dispose();}
}
