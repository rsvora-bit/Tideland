import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {DepthAO} from './DepthAO';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {SunVisibilityPass,sunGlareCode,sunGlareUniforms,sunOnScreen} from './SunGlare';
import type {DevelopmentLightingProfile,GraphicsQuality} from '../core/types';

export function postColorProfile(quality:GraphicsQuality,profile:DevelopmentLightingProfile){
  const candidate=profile==='candidate',ultra=quality==='ultra';
  return {profile,bloomStrength:candidate?(ultra?.065:.045):(ultra?.09:.055),bloomRadius:candidate?(ultra?.40:.32):(ultra?.46:.34),bloomThreshold:candidate?(ultra?1.02:1.08):(ultra?.91:.95)};
}

const gradingShader={
  uniforms:{tDiffuse:{value:null},night:{value:0},storm:{value:0},dusk:{value:0},candidateProfile:{value:0},shaderPack:{value:0},...sunGlareUniforms()},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D tDiffuse;uniform float night;uniform float storm;uniform float dusk;uniform float candidateProfile;uniform float shaderPack;varying vec2 vUv;
    ${sunGlareCode}
    vec3 godRays(vec2 uv){
      if(shaderPack<.5||glareColor.r+glareColor.g<=0.)return vec3(0.);
      float seen=texture2D(glareSeen,vec2(.5)).r;
      if(seen<.005)return vec3(0.);
      float dither=fract(sin(dot(uv*1024.,vec2(12.9898,78.233)))*43758.5453);
      int steps=shaderPack>3.5?16:10;
      float stepScale=shaderPack>3.5?0.056:0.085;
      vec2 delta=(glareUv-uv)*stepScale;
      vec2 sampleUv=uv+delta*dither;
      vec3 accum=vec3(0.);
      float decay=1.0;
      for(int i=0;i<16;i++){
        if(i>=steps)break;
        sampleUv+=delta;
        vec3 s=texture2D(tDiffuse,clamp(sampleUv,vec2(0.002),vec2(0.998))).rgb;
        float lum=dot(s,vec3(.2126,.7152,.0722));
        accum+=s*smoothstep(shaderPack>3.5?.50:.58,1.35,lum)*decay;
        decay*=shaderPack>3.5?0.89:0.86;
      }
      float strength=shaderPack>3.5?(shaderPack<4.5?0.068:(shaderPack<5.5?0.074:0.048)):(shaderPack<1.5?0.052:(shaderPack<2.5?0.042:0.058));
      return accum*strength*seen*mix(glareColor,vec3(1.,.84,.58),0.45);
    }
    void main(){vec4 src=texture2D(tDiffuse,vUv);vec3 c=src.rgb+sunGlare(vUv)+godRays(vUv);float l=dot(c,vec3(.2126,.7152,.0722));
    if(shaderPack>.5){
      float vig=shaderPack>3.5?(1.-smoothstep(.58,1.38,length(vUv-.5))*.14):1.;
      if(shaderPack<1.5){
        // 1: Cinematic Coast — filmic contrast, warm golden highlights, cool shadows
        vec3 graded=mix(vec3(l),c,1.16-storm*.18);
        graded=max(vec3(0.),(graded-.16)*1.12+.16);
        vec3 shadowTint=mix(vec3(.92,.97,1.06),vec3(.84,.92,1.08),night);
        vec3 highTint=vec3(1.08+dusk*.14,1.01+dusk*.03,.92-dusk*.10);
        graded*=mix(shadowTint,highTint,smoothstep(.08,.75,l));
        gl_FragColor=vec4(max(graded,0.),src.a);return;
      }else if(shaderPack<2.5){
        // 2: Vibrant Survival — rich saturation, bright foliage midtones, crisp sky
        vec3 graded=mix(vec3(l),c,1.28-storm*.15);
        graded*=1.06+0.06*(1.-smoothstep(.2,1.0,l))*(1.-night);
        graded*=vec3(1.03+dusk*.10,1.02,.97-dusk*.08);
        gl_FragColor=vec4(max(graded,0.),src.a);return;
      }else if(shaderPack<3.5){
        // 3: Atmospheric Storm & Forest — moody steel-blue depth, strong storm/fog contrast
        vec3 graded=mix(vec3(l),c,0.92-storm*.16);
        graded=max(vec3(0.),(graded-.14)*1.15+.14);
        graded*=mix(vec3(.86,.93,1.06),vec3(1.02,.99,.96),smoothstep(.15,.85,l));
        graded=mix(graded,vec3(l*.84,l*.92,l*1.04),0.22+storm*0.25);
        gl_FragColor=vec4(max(graded,0.),src.a);return;
      }else if(shaderPack<4.5){
        // 4: Next-Level Sunset Coast — rich filmic split-tone, golden sunset bloom, readable shadows
        vec3 graded=mix(vec3(l),c,1.20-storm*.16);
        graded=max(vec3(0.),(graded-.22)*1.08+.22);
        vec3 shadowTint=mix(vec3(.92,.97,1.06),vec3(.86,.93,1.08),night);
        vec3 highTint=vec3(1.12+dusk*.18,1.02+dusk*.04,.89-dusk*.14);
        graded*=mix(shadowTint,highTint,smoothstep(.06,.78,l));
        gl_FragColor=vec4(max(graded*vig,0.),src.a);return;
      }else if(shaderPack<5.5){
        // 5: Next-Level Sunlit Forest — lush emerald/gold midtones, lifted forest shadows, warm sun shafts
        vec3 graded=mix(vec3(l),c,1.26-storm*.14);
        graded*=1.05+0.10*(1.-smoothstep(.12,.85,l))*(1.-night);
        graded*=mix(vec3(.92,1.01,.96),vec3(1.10,1.04,.92),smoothstep(.15,.82,l));
        gl_FragColor=vec4(max(graded*vig,0.),src.a);return;
      }else{
        // 6: Next-Level Dramatic Storm — deep storm contrast, wet specular highlights, cool rain atmosphere
        vec3 graded=mix(vec3(l),c,0.88-storm*.14);
        graded=max(vec3(0.),(graded-.14)*1.18+.14);
        graded*=mix(vec3(.82,.91,1.08),vec3(1.04,1.02,.98),smoothstep(.12,.85,l));
        graded=mix(graded,vec3(l*.80,l*.90,l*1.06),0.24+storm*0.26);
        gl_FragColor=vec4(max(graded*vig,0.),src.a);return;
      }
    }
    if(candidateProfile>.5){
      // Keep HDR highlights, avoid an additive black-level lift or another tone map.
      float saturation=1.015-storm*.12;vec3 graded=mix(vec3(l),c,saturation);
      float midtoneWeight=1.-smoothstep(.15,1.2,l);
      graded*=1.+.035*midtoneWeight*(1.-night);
      graded*=vec3(1.+dusk*.025,1.+dusk*.008,1.-dusk*.012);
      graded=mix(graded,vec3(l*.94,l*.98,l*1.03),night*.035);
      gl_FragColor=vec4(max(graded,0.),src.a);return;
    }float saturation=1.025-storm*.16;c=mix(vec3(l),c,saturation);float contrast=1.04-storm*.035;c=max(vec3(0.),(c-.18)*contrast+.18);c*=vec3(1.005+dusk*.035,1.-night*.018,1.-night*.025);c+=vec3(.006,.002,-.003)*dusk;c=mix(c,vec3(l*.87,l*.94,l),night*.065);gl_FragColor=vec4(max(c,0.),src.a);}`
};

/** Optional world-only post processing. LOW/MEDIUM stay on the direct renderer path. */
export class WorldPostFX {
  private readonly composer:EffectComposer;
  private readonly renderPass:RenderPass;
  private readonly ssao:DepthAO;
  private readonly sunSeen=new SunVisibilityPass();
  private readonly sunGlow={direction:new THREE.Vector3(0,1,0),color:new THREE.Color(),amount:0};
  private readonly antialias:ShaderPass;
  private readonly bloom:UnrealBloomPass;
  private readonly grade:ShaderPass;
  private readonly output:OutputPass;
  private enabled=false;
  private quality:GraphicsQuality='high';
  private userEnabled=true;
  private userSsao=true;
  private userBloom=true;
  private aoPreview:DevelopmentLightingProfile='original';
  private colorPreview:DevelopmentLightingProfile='original';
  private shaderPack=0;
  private renderedProfiles:{ao:DevelopmentLightingProfile|null;color:DevelopmentLightingProfile|null}={ao:null,color:null};
  private renderedFrames=0;
  setShaderPack(pack:number):void{this.shaderPack=pack;this.grade.uniforms.shaderPack.value=pack;this.setQuality(this.quality);}
  setDevelopmentProfiles(ao:DevelopmentLightingProfile,color:DevelopmentLightingProfile):void{
    this.aoPreview=ao;this.colorPreview=color;this.setQuality(this.quality);
  }
  setAOProfile(profile:DevelopmentLightingProfile):void{this.setDevelopmentProfiles(profile,this.colorPreview);}
  setColorProfile(profile:DevelopmentLightingProfile):void{this.setDevelopmentProfiles(this.aoPreview,profile);}

  constructor(private readonly renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera){
    const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)});
    this.composer=new EffectComposer(renderer,target);
    this.renderPass=new RenderPass(scene,camera);this.composer.addPass(this.renderPass);this.composer.addPass(this.sunSeen);
    this.ssao=new DepthAO(camera);this.composer.addPass(this.ssao);
    this.bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.15,.38,.94);this.composer.addPass(this.bloom);
    this.grade=new ShaderPass(gradingShader);this.grade.uniforms.glareSeen.value=this.sunSeen.target.texture;this.composer.addPass(this.grade);
    this.output=new OutputPass();this.composer.addPass(this.output);
    this.antialias=new ShaderPass(FXAAShader);this.composer.addPass(this.antialias);
    this.setQuality('high');
  }

  private syncPasses():void{
    const qualityAllows=this.quality==='high'||this.quality==='ultra';this.enabled=this.userEnabled&&qualityAllows;this.ssao.enabled=this.enabled&&this.userSsao;this.bloom.enabled=this.enabled&&this.userBloom;this.grade.enabled=this.enabled;this.output.enabled=this.enabled;
  }
  setQuality(q:GraphicsQuality):void{
    this.quality=q;this.ssao.setProfile(q,this.aoPreview);const color=postColorProfile(q,this.colorPreview);
    this.grade.uniforms.candidateProfile.value=this.colorPreview==='candidate'?1:0;
    this.bloom.strength=color.bloomStrength;this.bloom.radius=color.bloomRadius;this.bloom.threshold=color.bloomThreshold;this.syncPasses();
  }
  setUserSettings(enabled:boolean,ssao:boolean,bloom:boolean):void{this.userEnabled=enabled;this.userSsao=ssao;this.userBloom=bloom;this.syncPasses();}

  update(timeOfDay:number,weatherBlend:number,storm:number):void{
    const night=1-THREE.MathUtils.smoothstep(Math.sin((timeOfDay-6)/24*Math.PI*2),-.16,.28);
    const dusk=Math.max(0,1-Math.abs((((timeOfDay+6)%24)-12)/3));
    this.grade.uniforms.night.value=THREE.MathUtils.clamp(night,0,1);this.grade.uniforms.storm.value=THREE.MathUtils.clamp(Math.max(weatherBlend*.45,storm),0,1);this.grade.uniforms.dusk.value=THREE.MathUtils.clamp(dusk,0,1);
  }

  /** Glare around the sun when the player looks towards it. `amount` already holds height, clouds and water. */
  setSun(direction:THREE.Vector3,color:THREE.Color,amount:number):void{this.sunGlow.direction.copy(direction);this.sunGlow.color.copy(color);this.sunGlow.amount=amount;}
  private syncSun():void{
    const camera=this.renderPass.camera as THREE.PerspectiveCamera,glare=this.grade.uniforms.glareColor.value as THREE.Color;let weight=0;
    if(this.bloom.enabled&&this.sunGlow.amount>.01){camera.updateMatrixWorld();const at=sunOnScreen(camera,this.sunGlow.direction);weight=at.weight*this.sunGlow.amount;this.sunSeen.sunUv.set(at.x,at.y);(this.grade.uniforms.glareUv.value as THREE.Vector2).set(at.x,at.y);this.sunSeen.aspect=camera.aspect;this.grade.uniforms.glareAspect.value=camera.aspect;}
    this.sunSeen.enabled=weight>0;glare.copy(this.sunGlow.color).multiplyScalar(weight);
  }
  render():void{
    this.syncSun();
    if(this.enabled){this.composer.render();this.renderedProfiles.ao=this.ssao.enabled?this.aoPreview:null;this.renderedProfiles.color=this.grade.enabled?this.colorPreview:null;}
    else{this.renderer.render(this.renderPass.scene,this.renderPass.camera);this.renderedProfiles.ao=null;this.renderedProfiles.color=null;}
    this.renderedFrames++;
  }
  resize(width:number,height:number,pixelRatio:number):void{this.composer.setPixelRatio(Math.max(.5,pixelRatio));this.composer.setSize(Math.max(1,width),Math.max(1,height));this.antialias.uniforms.resolution.value.set(1/Math.max(1,width*pixelRatio),1/Math.max(1,height*pixelRatio));}
  dispose():void{for(const pass of this.composer.passes)pass.dispose();this.composer.dispose();}
  diagnostics(){return {enabled:this.enabled,quality:this.quality,ssao:this.ssao.enabled,bloom:this.bloom.enabled,bloomStrength:this.bloom.strength,userEnabled:this.userEnabled,renderPath:this.enabled?'composer':'direct',grading:this.enabled&&this.grade.enabled,outputPass:this.enabled&&this.output.enabled,fxaa:this.enabled&&this.antialias.enabled,aoProfile:this.aoPreview,colorProfile:this.colorPreview,aoParameters:this.ssao.diagnostics(),colorParameters:postColorProfile(this.quality,this.colorPreview),renderedProfiles:{...this.renderedProfiles},renderedFrames:this.renderedFrames};}
}
