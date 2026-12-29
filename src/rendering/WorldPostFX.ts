import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {DepthAO,depthAOProfile} from './DepthAO';
import {seaUniforms} from './sea/seaLight';
import {HEAT_GLSL,HEATS,heatOnScreen,heatUniforms} from './heatHaze';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {SunVisibilityPass,sunGlareCode,sunGlareUniforms,sunOnScreen} from './SunGlare';
import {LightShaftPass} from './LightShafts';
import {duskAmount,styleIndex,styleOcclusion,styleShafts,type StyleAir} from './shaderStyle';
import type {DevelopmentLightingProfile,GraphicsQuality,ShaderStyle} from '../core/types';

export function postColorProfile(quality:GraphicsQuality,profile:DevelopmentLightingProfile){
  const candidate=profile==='candidate',ultra=quality==='ultra';
  return {profile,bloomStrength:candidate?(ultra?.065:.045):(ultra?.09:.055),bloomRadius:candidate?(ultra?.40:.32):(ultra?.46:.34),bloomThreshold:candidate?(ultra?1.02:1.08):(ultra?.91:.95)};
}

/** Colours of the picture. Written into the output pass, so that grading, tone curve and screen colours cost one pass instead of two. */
const grading={
  uniforms:()=>({night:{value:0},storm:{value:0},dusk:{value:0},candidateProfile:{value:0},shaderStyle:{value:0},shafts:{value:null as THREE.Texture|null},shaftColor:{value:new THREE.Color(0,0,0)},...sunGlareUniforms(),...heatUniforms()}),
  code:`uniform float night;uniform float storm;uniform float dusk;uniform float candidateProfile,shaderStyle;uniform sampler2D shafts;uniform vec3 shaftColor;
    ${sunGlareCode}
    ${HEAT_GLSL}
    // Cinematic Coast: cool shadows, warm lights, a soft S-curve. Vibrant Survival: weak colours gain more than strong ones, so greens live and nothing glows.
    vec3 styled(vec3 c){
      float l=dot(c,vec3(.2126,.7152,.0722)),top=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b)),rich=(top-low)/max(top,.0001),calm=1.-storm*.55;
      if(shaderStyle<1.5){
        c=mix(vec3(l),c,1.+(.17-rich*.10)*calm);c*=mix(1.,pow(max(l,.0001)/.20,.15),1.-smoothstep(.20,.62,l));
        vec3 shade=mix(vec3(.93,.985,1.075),vec3(.86,.94,1.10),night),light=vec3(1.045+dusk*.05,1.005+dusk*.008,.945-dusk*.05);
        c*=mix(vec3(1.),mix(shade,light,smoothstep(.05,.62,l)),calm);
      }else if(shaderStyle<2.5){
        float green=smoothstep(.0,.35,(c.g-max(c.r*.86,c.b))/max(top,.0001));
        c=mix(vec3(l),c,1.+(.34-rich*.30)*calm*(1.-night*.6));c*=mix(vec3(1.),vec3(.985,1.055,.94),green*(1.-night));
        c*=mix(1.,pow(max(l,.0001)/.18,.09),1.-smoothstep(.18,.6,l))*(1.+.045*(1.-smoothstep(.25,1.,l))*(1.-night));c*=vec3(1.+dusk*.045,1.+dusk*.008,1.-dusk*.035);
      }else{
        // Tideland Ultra Atmosphere: crisp filmic contrast, lifted shadow detail, warm highlights, cool shadows & soft vignette
        c=mix(vec3(l),c,1.+(.24-rich*.12)*calm);c*=mix(1.,pow(max(l,.0001)/.22,.11),1.-smoothstep(.20,.64,l));
        vec3 shade=mix(vec3(.90,.97,1.09),vec3(.84,.93,1.12),night),light=vec3(1.08+dusk*.08,1.01+dusk*.012,.92-dusk*.07);
        c*=mix(vec3(1.),mix(shade,light,smoothstep(.05,.66,l)),calm);
        c*=1.-smoothstep(.62,1.42,length(vUv-.5))*.11;
      }
      return max(c,0.);
    }
    vec4 graded(){vec4 src=texture2D(tDiffuse,heated(vUv));vec3 c=src.rgb+sunGlare(vUv);if(shaderStyle>.5){if(shaftColor.r>0.)c+=shaftColor*texture2D(shafts,vUv).r;return vec4(styled(c),src.a);}float l=dot(c,vec3(.2126,.7152,.0722));if(candidateProfile>.5){
      // Keep HDR highlights, avoid an additive black-level lift or another tone map.
      float saturation=1.015-storm*.12;vec3 toned=mix(vec3(l),c,saturation);
      float midtoneWeight=1.-smoothstep(.15,1.2,l);
      toned*=1.+.035*midtoneWeight*(1.-night);
      toned*=vec3(1.+dusk*.025,1.+dusk*.008,1.-dusk*.012);
      toned=mix(toned,vec3(l*.94,l*.98,l*1.03),night*.035);
      return vec4(max(toned,0.),src.a);
    }float saturation=1.025-storm*.16;c=mix(vec3(l),c,saturation);float contrast=1.04-storm*.035;c=max(vec3(0.),(c-.18)*contrast+.18);c*=vec3(1.005+dusk*.035,1.-night*.018,1.-night*.025);c+=vec3(.006,.002,-.003)*dusk;c=mix(c,vec3(l*.87,l*.94,l),night*.065);return vec4(max(c,0.),src.a);}`
};
type GradingUniforms=ReturnType<typeof grading.uniforms>;
function gradedOutput():{pass:OutputPass;uniforms:GradingUniforms}{
  const pass=new OutputPass() as OutputPass&{uniforms:Record<string,THREE.IUniform>;material:THREE.RawShaderMaterial},uniforms=grading.uniforms(),shader=pass.material,source=shader.fragmentShader,read='gl_FragColor = texture2D( tDiffuse, vUv );';
  if(!source.includes(read)||!source.includes('void main()'))throw new Error('OutputPass of three.js has changed');
  Object.assign(pass.uniforms,uniforms);shader.fragmentShader=source.replace('void main()',()=>`${grading.code}\nvoid main()`).replace(read,'gl_FragColor=graded();');shader.name='Grading and output';return {pass,uniforms};
}

/** Optional world-only post processing. LOW/MEDIUM stay on the direct renderer path. */
export class WorldPostFX {
  private readonly composer:EffectComposer;
  private readonly renderPass:RenderPass;
  private readonly ssao:DepthAO;
  private readonly sunSeen=new SunVisibilityPass();
  private readonly shafts=new LightShaftPass();private style:ShaderStyle='original';private styleAirOn=false;private primed=true;private sunPrimed=false;
  private readonly sunGlow={direction:new THREE.Vector3(0,1,0),color:new THREE.Color(),amount:0};
  private readonly antialias:ShaderPass;
  private readonly bloom:UnrealBloomPass;
  private readonly grade:GradingUniforms;
  private readonly output:OutputPass;
  private enabled=false;
  private quality:GraphicsQuality='high';
  private userEnabled=true;
  private userSsao=true;
  private userBloom=true;
  private aoPreview:DevelopmentLightingProfile='original';
  private colorPreview:DevelopmentLightingProfile='original';
  private renderedProfiles:{ao:DevelopmentLightingProfile|null;color:DevelopmentLightingProfile|null}={ao:null,color:null};
  private renderedFrames=0;
  setDevelopmentProfiles(ao:DevelopmentLightingProfile,color:DevelopmentLightingProfile):void{
    this.aoPreview=ao;this.colorPreview=color;this.setQuality(this.quality);
  }
  setAOProfile(profile:DevelopmentLightingProfile):void{this.setDevelopmentProfiles(profile,this.colorPreview);}
  setColorProfile(profile:DevelopmentLightingProfile):void{this.setDevelopmentProfiles(this.aoPreview,profile);}

  constructor(private readonly renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera){
    const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)});
    this.composer=new EffectComposer(renderer,target);
    this.renderPass=new RenderPass(scene,camera);this.composer.addPass(this.renderPass);this.composer.addPass(this.sunSeen);this.composer.addPass(this.shafts);
    this.ssao=new DepthAO(camera);this.composer.addPass(this.ssao);
    this.bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.15,.38,.94);this.composer.addPass(this.bloom);
    const output=gradedOutput();this.output=output.pass;this.grade=output.uniforms;this.grade.glareSeen.value=this.sunSeen.target.texture;this.grade.shafts.value=this.shafts.target.texture;this.composer.addPass(this.output);
    this.antialias=new ShaderPass(FXAAShader);this.composer.addPass(this.antialias);
    this.setQuality('high');
  }

  private syncPasses():void{
    const qualityAllows=this.quality==='high'||this.quality==='ultra';this.enabled=this.userEnabled&&qualityAllows;this.ssao.setOcclusion(this.userSsao);this.ssao.enabled=this.enabled&&(this.userSsao||this.styleAirOn);this.bloom.enabled=this.enabled&&this.userBloom;this.output.enabled=this.enabled;
  }
  setQuality(q:GraphicsQuality):void{
    this.quality=q;this.ssao.setProfile(q,this.aoPreview);this.syncOcclusion();const color=postColorProfile(q,this.colorPreview);
    this.grade.candidateProfile.value=this.colorPreview==='candidate'?1:0;
    this.bloom.strength=color.bloomStrength;this.bloom.radius=color.bloomRadius;this.bloom.threshold=color.bloomThreshold;this.syncPasses();
  }
  setUserSettings(enabled:boolean,ssao:boolean,bloom:boolean):void{this.userEnabled=enabled;this.userSsao=ssao;this.userBloom=bloom;this.syncPasses();}

  update(timeOfDay:number,weatherBlend:number,storm:number):void{
    const night=1-THREE.MathUtils.smoothstep(Math.sin((timeOfDay-6)/24*Math.PI*2),-.16,.28);
    const dusk=duskAmount(timeOfDay);
    this.grade.night.value=THREE.MathUtils.clamp(night,0,1);this.grade.storm.value=THREE.MathUtils.clamp(Math.max(weatherBlend*.45,storm),0,1);this.grade.dusk.value=THREE.MathUtils.clamp(dusk,0,1);
  }

  /** The preset sets the contact shadow and the style scales it, whichever of the two changed last. */
  private syncOcclusion():void{const p=depthAOProfile(this.quality,this.aoPreview),by=styleOcclusion(this.style);this.ssao.uniforms.strength!.value=p.strength*by.strength;this.ssao.uniforms.maxDarkening!.value=p.maxDarkening*by.darkest;}

  /** Look chosen by the player. One frame draws the shafts even without a sun, so their programs are ready before it comes into view. */
  setStyle(style:ShaderStyle):void{if(style===this.style)return;this.style=style;this.grade.shaderStyle.value=styleIndex(style);this.primed=style==='original';this.syncOcclusion();if(style==='original')this.setAir(null);}
  setAir(air:StyleAir|null,color=this.sunGlow.color,sunColor=color,clock=0):void{const on=!!air&&air.density>0;this.ssao.setAir(on?air!.density:0,air?.falloff??.05,air?.sun??0,air?.banks??0,color,sunColor,this.sunGlow.direction,clock);if(on!==this.styleAirOn){this.styleAirOn=on;this.syncPasses();}}

  /** Hot air in sight, nearest first, with its width in metres. The place on the screen follows the eye of this frame. */
  private heats:readonly {x:number;y:number;z:number;wide:number}[]=[];
  setHeat(list:readonly {x:number;y:number;z:number;wide:number}[],clock:number):void{this.heats=list;this.grade.heatTime.value=clock%512;}
  private syncHeat():void{const camera=this.renderPass.camera as THREE.PerspectiveCamera;this.grade.heatAspect.value=camera.aspect;for(let i=0;i<HEATS;i++){const h=this.heats[i],at=this.grade.heatAt.value[i]!;if(h)heatOnScreen(camera,h,h.wide,at);else at.set(0,0,1,0);}}
  /** Glare around the sun when the player looks towards it. `amount` already holds height, clouds and water. */
  setSun(direction:THREE.Vector3,color:THREE.Color,amount:number):void{this.sunGlow.direction.copy(direction);this.sunGlow.color.copy(color);this.sunGlow.amount=amount;}
  private syncSun():void{
    this.syncShafts();const camera=this.renderPass.camera as THREE.PerspectiveCamera,glare=this.grade.glareColor.value as THREE.Color;let weight=0;
    if(this.bloom.enabled&&this.sunGlow.amount>.01){camera.updateMatrixWorld();const at=sunOnScreen(camera,this.sunGlow.direction);weight=at.weight*this.sunGlow.amount;this.sunSeen.sunUv.set(at.x,at.y);(this.grade.glareUv.value as THREE.Vector2).set(at.x,at.y);this.sunSeen.aspect=camera.aspect;this.grade.glareAspect.value=camera.aspect;}
    /* drawn once without a sun, so its program is ready before the first look at it */this.sunSeen.enabled=weight>0||!this.sunPrimed&&this.enabled;if(this.enabled)this.sunPrimed=true;glare.copy(this.sunGlow.color).multiplyScalar(weight);
  }
  private syncShafts():void{
    const color=this.grade.shaftColor.value as THREE.Color,camera=this.renderPass.camera as THREE.PerspectiveCamera;let weight=0;
    if(this.enabled&&this.style!=='original'){camera.updateMatrixWorld();if(this.sunGlow.amount>.01){const at=sunOnScreen(camera,this.sunGlow.direction,undefined,1.0,1.8);weight=at.weight*this.sunGlow.amount*styleShafts(this.style,this.sunGlow.direction.y);this.shafts.sunUv.set(at.x,at.y);this.shafts.aspect=camera.aspect;}}
    this.shafts.enabled=weight>.004||!this.primed&&this.enabled;if(this.enabled)this.primed=true;color.copy(this.sunGlow.color).multiplyScalar(weight*(this.style==='ultra'?.88:.62));
  }
  render():void{
    this.syncSun();this.syncHeat();
    {const fog=this.renderPass.scene.fog,view=seaUniforms.seaView.value;this.ssao.uniforms.murk!.value=view>.01&&fog instanceof THREE.FogExp2?fog.density*view:0;}
    if(this.enabled){/* The number of passes may be odd; the world is still always drawn into the same buffer. */this.composer.writeBuffer=this.composer.renderTarget1;this.composer.readBuffer=this.composer.renderTarget2;this.composer.render();this.renderedProfiles.ao=this.ssao.enabled?this.aoPreview:null;this.renderedProfiles.color=this.output.enabled?this.colorPreview:null;}
    else{this.renderer.render(this.renderPass.scene,this.renderPass.camera);this.renderedProfiles.ao=null;this.renderedProfiles.color=null;}
    this.renderedFrames++;
  }
  resize(width:number,height:number,pixelRatio:number):void{this.composer.setPixelRatio(Math.max(.5,pixelRatio));this.composer.setSize(Math.max(1,width),Math.max(1,height));this.antialias.uniforms.resolution.value.set(1/Math.max(1,width*pixelRatio),1/Math.max(1,height*pixelRatio));}
  dispose():void{for(const pass of this.composer.passes)pass.dispose();this.composer.dispose();}
  diagnostics(){return {enabled:this.enabled,quality:this.quality,ssao:this.ssao.enabled&&this.userSsao,shaderStyle:this.style,shafts:this.shafts.enabled,air:this.styleAirOn,bloom:this.bloom.enabled,bloomStrength:this.bloom.strength,userEnabled:this.userEnabled,renderPath:this.enabled?'composer':'direct',grading:this.enabled&&this.output.enabled,outputPass:this.enabled&&this.output.enabled,fxaa:this.enabled&&this.antialias.enabled,aoProfile:this.aoPreview,colorProfile:this.colorPreview,aoParameters:this.ssao.diagnostics(),colorParameters:postColorProfile(this.quality,this.colorPreview),renderedProfiles:{...this.renderedProfiles},renderedFrames:this.renderedFrames};}
}
