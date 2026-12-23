import * as THREE from 'three';
import {FullScreenQuad,Pass} from 'three/addons/postprocessing/Pass.js';

const QUAD='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
/** Shafts cost a fixed share of the picture: a third of its width and height. */
export const SHAFT_SCALE=1/3;

/**
 * Sunlight between trees and rocks. Every pixel looks towards the sun through the depth of the finished picture and counts how
 * much open sky it meets. Runs at a ninth of the pixels, then one blur removes the grain of the few samples.
 */
export class LightShaftPass extends Pass {
  private readonly raw=LightShaftPass.target();readonly target=LightShaftPass.target();readonly sunUv=new THREE.Vector2(.5,.5);aspect=1;
  private static target(){return new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,format:THREE.RedFormat,type:THREE.UnsignedByteType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});}
  private readonly gather=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{tDepth:{value:null},sunUv:{value:this.sunUv},aspect:{value:1}},vertexShader:`
    uniform sampler2D tDepth;uniform vec2 sunUv;uniform float aspect;varying vec2 vUv;varying float vCover;
    // Shafts exist only where something breaks the light: how much of the sky beside and above the sun is covered.
    void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);float hit=0.,all=0.;for(int i=0;i<40;i++){float f=(float(i)+.5)/40.,r=.03+.30*sqrt(f),a=float(i)*2.39996;vec2 at=sunUv+vec2(cos(a)/aspect,abs(sin(a)))*r;if(at.x<0.||at.x>1.||at.y<0.||at.y>1.)continue;all+=1.;hit+=1.-step(.999999,textureLod(tDepth,at,0.).x);}
      vCover=all<4.?.6:smoothstep(.04,.42,hit/all);}`,fragmentShader:`
    uniform sampler2D tDepth;uniform vec2 sunUv;uniform float aspect;varying vec2 vUv;varying float vCover;
    void main(){vec2 way=sunUv-vUv;float reach=length(way*vec2(aspect,1.)),jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),open=0.,all=0.;
      for(int i=0;i<24;i++){float t=(float(i)+jitter)/24.;vec2 uv=vUv+way*t;float w=exp(-(1.-t)*reach*2.1)*(.35+.65*t);all+=w;if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)open+=w*.45;else open+=w*step(.999999,texture2D(tDepth,uv).x);}
      float own=step(.999999,texture2D(tDepth,vUv).x);gl_FragColor=vec4(open/max(all,.0001)*exp(-reach*1.35)*mix(.10,1.,vCover)*mix(1.,.22,own));}`});
  private readonly blur=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{tRaw:{value:this.raw.texture},texel:{value:new THREE.Vector2(1,1)}},vertexShader:QUAD,fragmentShader:`
    uniform sampler2D tRaw;uniform vec2 texel;varying vec2 vUv;
    void main(){float s=texture2D(tRaw,vUv).r*.25;for(int i=0;i<8;i++){float a=float(i)*.785398;s+=texture2D(tRaw,vUv+vec2(cos(a),sin(a))*texel*(i-(i/2)*2==0?1.3:2.4)).r*.09375;}gl_FragColor=vec4(s);}`});
  private readonly gatherQuad=new FullScreenQuad(this.gather);private readonly blurQuad=new FullScreenQuad(this.blur);
  constructor(){super();this.needsSwap=false;this.enabled=false;}
  override setSize(width:number,height:number):void{const w=Math.max(1,Math.round(width*SHAFT_SCALE)),h=Math.max(1,Math.round(height*SHAFT_SCALE));this.raw.setSize(w,h);this.target.setSize(w,h);(this.blur.uniforms.texel!.value as THREE.Vector2).set(1/w,1/h);}
  override render(renderer:THREE.WebGLRenderer,_write:THREE.WebGLRenderTarget,read:THREE.WebGLRenderTarget):void{
    this.gather.uniforms.tDepth!.value=read.depthTexture;this.gather.uniforms.aspect!.value=this.aspect;renderer.setRenderTarget(this.raw);this.gatherQuad.render(renderer);renderer.setRenderTarget(this.target);this.blurQuad.render(renderer);
  }
  override dispose():void{this.raw.dispose();this.target.dispose();this.gather.dispose();this.blur.dispose();this.gatherQuad.dispose();this.blurQuad.dispose();}
}
