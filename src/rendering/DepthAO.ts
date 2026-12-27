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
      uniforms:{tDiffuse:{value:null},tDepth:{value:null},inverseProjection:{value:new THREE.Matrix4()},resolution:{value:new THREE.Vector2(1,1)},projectionScale:{value:1},strength:{value:.65},candidateProfile:{value:0},sampleRadius:{value:.65},maxRadiusPixels:{value:24},maxDarkening:{value:.18},murk:{value:0},air:{value:new THREE.Vector4(0,.05,0,0)},airColor:{value:new THREE.Color()},airSun:{value:new THREE.Color()},airSunDir:{value:new THREE.Vector3(0,1,0)},airEye:{value:new THREE.Vector3()},airClock:{value:0},viewToWorld:{value:new THREE.Matrix4()}},
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`
        uniform sampler2D tDiffuse,tDepth;
        uniform mat4 inverseProjection;
        uniform vec2 resolution;
        uniform float projectionScale,strength,candidateProfile,sampleRadius,maxRadiusPixels,maxDarkening,murk;
        uniform vec4 air;uniform vec3 airColor,airSun,airSunDir,airEye;uniform float airClock;uniform mat4 viewToWorld;
        varying vec2 vUv;
        float airHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float airNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(airHash(i),airHash(i+vec2(1.,0.)),f.x),mix(airHash(i+vec2(0.,1.)),airHash(i+1.),f.x),f.y);}
        // Height fog along the view ray, brighter towards the sun. The sky counts as far land, so the mist meets the horizon without an edge.
        vec3 withAir(vec3 color,vec3 p,float depth){
          if(air.x<=0.)return color;
          vec3 way=(viewToWorld*vec4(normalize(p),0.)).xyz;bool sky=depth>=.999999;float far=sky?900.:min(length(p),900.),rise=way.y*air.y,path=abs(rise)<.00002?far:(1.-exp(-rise*far))/rise;
          float amount=air.x*exp(-air.y*max(airEye.y,0.))*max(path,0.);
          if(air.w>0.){vec2 at=(airEye.xz+way.xz*min(far,220.))*.021+vec2(airClock*.021,-airClock*.013);amount*=1.+air.w*(airNoise(at)*1.3+airNoise(at*2.7+9.)*.7-1.);}
          float toSun=max(dot(way,airSunDir),0.);amount=1.-exp(-max(amount,0.));if(sky)amount*=.7*exp(-max(way.y,0.)*7.);
          return mix(color,airColor+airSun*(air.z*(sky?.15:1.)*(pow(toSun,6.)*.55+pow(toSun,40.)*.45)),min(amount,.92));
        }
        vec3 viewPosition(vec2 uv,float depth){vec4 p=inverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);return p.xyz/p.w;}
        void main(){
          vec4 color=texture2D(tDiffuse,vUv);float depth=texture2D(tDepth,vUv).x;
          vec3 p=viewPosition(vUv,depth);
          vec3 dx=dFdx(p),dy=dFdy(p);
          vec3 rawNormal=cross(dx,dy);
          vec3 normal=rawNormal/max(length(rawNormal),.000001);
          if(strength<=0.||depth>=.999999||-p.z>100.){gl_FragColor=vec4(withAir(color.rgb,p,depth),color.a);return;}
          float radius=clamp(sampleRadius*projectionScale*resolution.y/max(-p.z,.1),2.,maxRadiusPixels);
          // Large view-space derivatives at depth discontinuities are not surface normals.
          float edgeWeight=1.;
          if(candidateProfile>.5){
            float pixelWorld=max(-p.z/(max(projectionScale,.0001)*resolution.y),.0001);
            float slope=max(length(dx),length(dy))/pixelWorld;
            edgeWeight=1.-smoothstep(3.,9.,slope);
            if(length(rawNormal)<.000001){gl_FragColor=vec4(withAir(color.rgb,p,depth),color.a);return;}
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
          // Water hides a far thing and its contact shadows alike; else only a dark outline of it would be left.
          if(murk>0.){float haze=murk*length(p);amount*=exp(-haze*haze);}
          gl_FragColor=vec4(withAir(color.rgb*(1.-amount),p,depth),color.a);
        }`
    });
    this.material.depthTest=false;this.material.depthWrite=false;
  }
  private profile:DevelopmentLightingProfile='original';
  private quality:GraphicsQuality='high';
  private occlusion=true;
  /** The pass also draws the air of a shader style, so it can run with the contact shadows switched off. */
  setOcclusion(on:boolean):void{this.occlusion=on;this.setProfile(this.quality,this.profile);}
  setAir(density:number,falloff:number,sun:number,banks:number,color:THREE.Color,sunColor:THREE.Color,sunDirection:THREE.Vector3,clock:number):void{const u=this.uniforms;(u.air.value as THREE.Vector4).set(density,falloff,sun,banks);u.airColor.value.copy(color);u.airSun.value.copy(sunColor);u.airSunDir.value.copy(sunDirection);u.airClock.value=clock;}
  setProfile(quality:GraphicsQuality,profile:DevelopmentLightingProfile):void{
    this.quality=quality;this.profile=profile;const p=depthAOProfile(quality,profile);
    this.uniforms.candidateProfile.value=profile==='candidate'?1:0;
    this.uniforms.strength.value=this.occlusion?p.strength:0;this.uniforms.sampleRadius.value=p.sampleRadius;
    this.uniforms.maxRadiusPixels.value=p.maxRadiusPixels;this.uniforms.maxDarkening.value=p.maxDarkening;
  }
  diagnostics(){return {...depthAOProfile(this.quality,this.profile),resolution:this.uniforms.resolution.value.toArray()};}
  override setSize(width:number,height:number):void{this.uniforms.resolution.value.set(width,height);}
  override render(renderer:THREE.WebGLRenderer,writeBuffer:THREE.WebGLRenderTarget,readBuffer:THREE.WebGLRenderTarget,deltaTime:number,maskActive:boolean):void{
    this.uniforms.tDepth.value=readBuffer.depthTexture;
    this.uniforms.inverseProjection.value.copy(this.camera.projectionMatrixInverse);this.uniforms.viewToWorld.value.copy(this.camera.matrixWorld);this.uniforms.airEye.value.setFromMatrixPosition(this.camera.matrixWorld);
    this.uniforms.projectionScale.value=this.camera.projectionMatrix.elements[5]*.5;
    super.render(renderer,writeBuffer,readBuffer,deltaTime,maskActive);
  }
}
