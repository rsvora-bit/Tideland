import * as THREE from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import type {DevelopmentLightingProfile,GraphicsQuality} from '../core/types';

export function depthAOProfile(quality:GraphicsQuality,profile:DevelopmentLightingProfile){
  const candidate=profile==='candidate';
  return {profile,quality,strength:candidate?(quality==='ultra'?1.05:.90):(quality==='ultra'?.8:.65),sampleRadius:candidate?.85:.65,maxRadiusPixels:candidate?32:24,maxDarkening:candidate?.22:.18,samples:8};
}

/** Contact obscurance from the actual color-pass depth. Alpha cutouts, instancing
 * and invisible interaction proxies therefore agree with the visible scene.
 * Must run immediately after RenderPass, before any ping-pong color effects. */
export class DepthAO extends ShaderPass {
  constructor(private readonly camera:THREE.PerspectiveCamera){
    super({
      name:'TidelandDepthAO',
      uniforms:{tDiffuse:{value:null},tDepth:{value:null},inverseProjection:{value:new THREE.Matrix4()},resolution:{value:new THREE.Vector2(1,1)},projectionScale:{value:1},strength:{value:.65},candidateProfile:{value:0},sampleRadius:{value:.65},maxRadiusPixels:{value:24},maxDarkening:{value:.18}},
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`
        uniform sampler2D tDiffuse,tDepth;
        uniform mat4 inverseProjection;
        uniform vec2 resolution;
        uniform float projectionScale,strength,candidateProfile,sampleRadius,maxRadiusPixels,maxDarkening;
        varying vec2 vUv;
        vec3 viewPosition(vec2 uv,float depth){vec4 p=inverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);return p.xyz/p.w;}
        void main(){
          vec4 color=texture2D(tDiffuse,vUv);float depth=texture2D(tDepth,vUv).x;
          vec3 p=viewPosition(vUv,depth);
          vec3 dx=dFdx(p),dy=dFdy(p);
          vec3 rawNormal=cross(dx,dy);
          vec3 normal=rawNormal/max(length(rawNormal),.000001);
          if(depth>=.999999||-p.z>100.){gl_FragColor=color;return;}
          float radius=clamp(sampleRadius*projectionScale*resolution.y/max(-p.z,.1),2.,maxRadiusPixels);
          // Large view-space derivatives at depth discontinuities are not surface normals.
          float edgeWeight=1.;
          if(candidateProfile>.5){
            float pixelWorld=max(-p.z/(max(projectionScale,.0001)*resolution.y),.0001);
            float slope=max(length(dx),length(dy))/pixelWorld;
            edgeWeight=1.-smoothstep(3.,9.,slope);
            if(length(rawNormal)<.000001){gl_FragColor=color;return;}
          }
          float occlusion=0.;
          for(int i=0;i<8;i++){
            float angle=float(i)*2.399963;
            float radial=candidateProfile>.5 ? (i<4 ? .38 : .88) : (.35+.65*float(i)/7.);
            vec2 sampleUv=vUv+vec2(cos(angle),sin(angle))*radius*radial/resolution;
            if(candidateProfile>.5&&(any(lessThan(sampleUv,vec2(0.)))||any(greaterThan(sampleUv,vec2(1.)))))continue;
            vec2 uv=clamp(sampleUv,vec2(0.),vec2(1.));
            float sampleDepth=texture2D(tDepth,uv).x;
            if(candidateProfile>.5&&sampleDepth>=.999998)continue;
            vec3 delta=viewPosition(uv,sampleDepth)-p;
            float distanceToSample=length(delta);
            float horizon=max(0.,dot(normal,delta)/max(distanceToSample,.001)-(candidateProfile>.5 ? .08 : .12));
            float attenuation=candidateProfile>.5 ? (1.-smoothstep(.10,.95,distanceToSample)) : (1.-smoothstep(.15,1.4,distanceToSample));
            occlusion+=horizon*attenuation*step(sampleDepth,.999998);
          }
          float amount=min(maxDarkening,occlusion*strength/8.)*(1.-smoothstep(45.,100.,-p.z))*edgeWeight;
          gl_FragColor=vec4(color.rgb*(1.-amount),color.a);
        }`
    });
    this.material.depthTest=false;this.material.depthWrite=false;
  }
  private profile:DevelopmentLightingProfile='original';
  private quality:GraphicsQuality='high';
  setProfile(quality:GraphicsQuality,profile:DevelopmentLightingProfile):void{
    this.quality=quality;this.profile=profile;const p=depthAOProfile(quality,profile);
    this.uniforms.candidateProfile.value=profile==='candidate'?1:0;
    this.uniforms.strength.value=p.strength;this.uniforms.sampleRadius.value=p.sampleRadius;
    this.uniforms.maxRadiusPixels.value=p.maxRadiusPixels;this.uniforms.maxDarkening.value=p.maxDarkening;
  }
  diagnostics(){return {...depthAOProfile(this.quality,this.profile),resolution:this.uniforms.resolution.value.toArray()};}
  override setSize(width:number,height:number):void{this.uniforms.resolution.value.set(width,height);}
  override render(renderer:THREE.WebGLRenderer,writeBuffer:THREE.WebGLRenderTarget,readBuffer:THREE.WebGLRenderTarget,deltaTime:number,maskActive:boolean):void{
    this.uniforms.tDepth.value=readBuffer.depthTexture;
    this.uniforms.inverseProjection.value.copy(this.camera.projectionMatrixInverse);
    this.uniforms.projectionScale.value=this.camera.projectionMatrix.elements[5]*.5;
    super.render(renderer,writeBuffer,readBuffer,deltaTime,maskActive);
  }
}
