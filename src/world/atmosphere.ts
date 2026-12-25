import {seaUniforms} from '../rendering/sea/seaLight';
import {SHALLOWS} from './shallows';
import {drawnSeaAt,OCEAN_SQUARES,oceanSizeFor,SEA_LEVEL} from './oceanSurface';
import * as THREE from 'three';
import type {EffectQuality,GraphicsQuality,ShadowQuality} from '../core/types';
import {mountainLayer} from './horizon';
import {coastalAtmospherePalette} from './coastalAtmospherePalette';
import {coastalLighting,naturalCoastalLighting,contactShadowBias,snapShadowTarget} from './coastalLighting';
import {releaseSkyReflection} from '../rendering/skyReflection';
import type {HorizonHandle} from '../rendering/envArt/landscape/landscapeHorizon';
import {FARTHEST,SKY_ORDER} from '../rendering/skyOrder';
import {evaluateSkyTone} from './skyProfiles';
import {setStyleUniforms,styleAir,styleLight,styleSkyTone,styleUniforms,type StyleAir} from '../rendering/shaderStyle';
import cloudsUrl from './assets/sky/clouds-512.webp?url';
import moonUrl from './assets/sky/moon-256.webp?url';
import type {DevelopmentLightingProfile,ShaderStyle} from '../core/types';

/** Dampens distant atmospheric wash at night and avoids excessive scattering in storms. */
export function landscapeHorizonHaze(daylight:number,weather:number,storm:number,mist:number):number{
  return THREE.MathUtils.clamp((weather*.45+storm*.35+mist*.4)*(.35+THREE.MathUtils.clamp(daylight,0,1)*.65),0,1);
}

/** Part of the light of the sky that a closed room loses. */
const ROOM_DARKNESS=.5;
/** Height of the waves in a shader, as `seaHeightAt` in oceanSurface.ts: change both together. Needs the uniforms clock, weather, storm and revision6. */
export const SEA_WAVES=`float seaWaves(vec2 at){vec3 p=vec3(at.x,0.,at.y);p.y+=sin(p.x*.095+p.z*.043+clock*.55)*.10+sin(p.z*.077-p.x*.023+clock*.38)*.11+sin(p.x*.037-p.z*.12-clock*.46)*.07;p.y+=weather*sin(p.x*.06+p.z*.04+clock)*.18;p.y+=storm*sin(p.x*.014-p.z*.021+clock*.28)*.30;p.y+=revision6*(sin(p.x*.024+p.z*.017+clock*.21)*.13+sin(p.z*.018-p.x*.009-clock*.17)*.08+sin(p.x*.032+p.z*.009+clock*.18)*.55+sin(p.z*.019-p.x*.014-clock*.13)*.32);return p.y;}`;
/** `drawnSeaAt` for a vertex shader; needs `seaWaves` and the uniform oceanSize. */
export const DRAWN_SEA=`float drawnSea(vec2 p){float cell=oceanSize/${OCEAN_SQUARES}.;vec2 u=(p+oceanSize*.5)/cell,i=floor(u),f=u-i,o=i*cell-oceanSize*.5;float b=seaWaves(o+vec2(cell,0.)),c=seaWaves(o+vec2(0.,cell));if(f.x+f.y<=1.){float a=seaWaves(o);return ${SEA_LEVEL}+a+(b-a)*f.x+(c-a)*f.y;}float d=seaWaves(o+cell);return ${SEA_LEVEL}+d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`;
export class Atmosphere {
  readonly sky:THREE.Mesh<THREE.SphereGeometry,THREE.ShaderMaterial>;
  readonly ocean:THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;
  readonly sun=new THREE.DirectionalLight(0xfff0ce,3.1);
  readonly fill=new THREE.HemisphereLight(0xbacfe0,0x525944,2.1);
  readonly fog=new THREE.FogExp2(0xb1c6cf,.00145);
  readonly horizon=new THREE.Group();private horizonGeometries:THREE.BufferGeometry[]=[];private horizonMaterials:THREE.Material[]=[];
  readonly sunDirection=new THREE.Vector3(-.5,.72,.4).normalize();
  private readonly illuminationDirection=new THREE.Vector3();
  private readonly shadowRight=new THREE.Vector3();private readonly shadowUp=new THREE.Vector3();
  private elapsed=0;private daylight=1;private underwaterTarget=0;private underwater=0;private readonly underwaterTint=new THREE.Color(0x18424d);private readonly waterFog=new THREE.Color();private readonly waterLight=new THREE.Color(.42,.86,.92);
  private readonly mist={value:0};private readonly waterView={value:0};
  private readonly stormTint=new THREE.Color(.29,.27,.38);private readonly mountainTint=new THREE.Color();
  private readonly skyHorizon={value:new THREE.Color(.50,.64,.70)};
  private readonly skyMid={value:new THREE.Color(.18,.37,.57)};
  private readonly skyZenith={value:new THREE.Color(.055,.175,.40)};
  private readonly skyGlow={value:new THREE.Color(.30,.30,.26)};
  private readonly skySun={value:new THREE.Color(1.,.95,.85)};
  private readonly skyCloudLit={value:new THREE.Color(1.,.99,.95)};
  private readonly skyCloudShade={value:new THREE.Color(.42,.49,.57)};
  private readonly skyFogTarget=new THREE.Color();
  private readonly skyTexturesReady={value:0};
  private skyCloudTex:THREE.Texture;
  private skyMoonTex:THREE.Texture;
  private disposed=false;
  private landscapeHorizon?:HorizonHandle;private readonly landscapeHorizonSun=new THREE.Color();private readonly landscapeHorizonSky=new THREE.Color();
  private style:ShaderStyle='original';private air:StyleAir=styleAir('original',1,0,0,0);
  /** Look chosen by the player. Worlds before revision 6 keep the sky and light they were made with. */
  setShaderStyle(style:ShaderStyle):void{this.style=this.worldRevision>=6?style:'original';setStyleUniforms(this.style);this.applyShadowPreview();}
  get shaderStyle():ShaderStyle{return this.style;}
  /** Mist and lit dust of the style for this moment; none in the Original look and under water. */
  get styleAir():StyleAir|null{return this.style==='original'||this.underwater>.4?null:this.air;}
  get clock():number{return this.elapsed;}
  /** Moves the waves to a moment, so pictures can be repeated. */
  set clock(seconds:number){this.elapsed=seconds;this.ocean.material.uniforms.clock.value=seconds;}
  private readonly horizonShowcase={value:0};
  /** QA/DEV coast showcase: detailed distant massifs. */
  setHorizonShowcase(enabled:boolean):void{this.horizonShowcase.value=enabled?1:0;}
  setLandscapeHorizon(handle:HorizonHandle):void{this.landscapeHorizon?.dispose();this.landscapeHorizon=handle;for(const child of this.horizon.children)if(child!==handle.group)child.visible=false;this.horizon.add(handle.group);}
  private lightingSelection:DevelopmentLightingProfile='original';
  private renderedLighting:DevelopmentLightingProfile='original';
  private lightingWeather=0;private lightingStorm=0;
  get appliedLightingInputs(){return {weather:this.lightingWeather,storm:this.lightingStorm};}
  get lightingPreview(){return this.lightingSelection;}
  get appliedLightingPreview(){return this.renderedLighting;}
  setLightingPreview(profile:DevelopmentLightingProfile):boolean{
    if(!this.allowLightingPreview||this.worldRevision<6||(profile!=='original'&&profile!=='candidate'))return false;
    this.lightingSelection=profile;return true;
  }
  private shadowSelection:DevelopmentLightingProfile='original';
  get shadowPreview(){return this.shadowSelection;}
  setShadowPreview(profile:DevelopmentLightingProfile):boolean{
    if(!this.allowLightingPreview||this.worldRevision<6||(profile!=='original'&&profile!=='candidate'))return false;
    this.shadowSelection=profile;this.applyShadowPreview();return true;
  }
  private applyShadowPreview():void{
    if(this.worldRevision<6)return;
    const shadow=this.sun.shadow,c=shadow.camera;
    const profile=this.style!=='original'||(this.allowLightingPreview&&this.shadowSelection==='candidate')?contactShadowBias(c.right-c.left,shadow.mapSize.x,c.far-c.near):{bias:-.00016,normalBias:.055};
    shadow.bias=profile.bias;shadow.normalBias=profile.normalBias;
  }
  private atmosphereSelection:DevelopmentLightingProfile='original';
  private waterSelection:DevelopmentLightingProfile='original';
  private appliedAtmosphere:DevelopmentLightingProfile='original';
  private appliedWater:DevelopmentLightingProfile='original';
  private readonly atmosphereHorizon={value:new THREE.Color()};
  private readonly atmosphereZenith={value:new THREE.Color()};
  private readonly atmosphereCandidate={value:0};
  private readonly waterCandidate={value:0};
  private readonly sunVisibility={value:1};
  private readonly developmentIslandPreviewAllowed:boolean;
  private allowLightingPreview:boolean;
  setAtmospherePreview(profile:DevelopmentLightingProfile):boolean{
    if(!this.allowLightingPreview||this.worldRevision<6||(profile!=='original'&&profile!=='candidate'))return false;
    this.atmosphereSelection=profile;return true;
  }
  setWaterPreview(profile:DevelopmentLightingProfile):boolean{
    if(!this.allowLightingPreview||this.worldRevision<6||(profile!=='original'&&profile!=='candidate'))return false;
    this.waterSelection=profile;return true;
  }
  setTemporaryWorldPreviewAllowed(allowed:boolean):void{this.allowLightingPreview=this.developmentIslandPreviewAllowed||(allowed&&this.worldRevision>=6);if(!this.allowLightingPreview){this.atmosphereSelection='original';this.waterSelection='original';}}
  setDevelopmentWaterFoam(primary:THREE.Texture|null,primaryMask:THREE.Texture|null,secondary:THREE.Texture|null,secondaryMask:THREE.Texture|null):boolean{
    if(!this.allowLightingPreview||this.worldRevision<6)return false;
    const uniforms=this.ocean.material.uniforms;uniforms.waterFoamPrimary.value=primary;uniforms.waterFoamPrimaryMask.value=primaryMask;uniforms.waterFoamSecondary.value=secondary;uniforms.waterFoamSecondaryMask.value=secondaryMask;uniforms.waterFoamEnabled.value=primary&&primaryMask&&secondary&&secondaryMask?1:0;return true;
  }
  previewDiagnostics(){return {
    atmosphere:{profile:this.atmosphereSelection,appliedProfile:this.appliedAtmosphere,shaderEnabled:this.atmosphereCandidate.value===1,horizon:this.atmosphereHorizon.value.toArray(),zenith:this.atmosphereZenith.value.toArray(),sunVisibility:this.sunVisibility.value,mist:this.mist.value},
    water:{profile:this.waterSelection,appliedProfile:this.appliedWater,shaderEnabled:this.waterCandidate.value===1,foamMasksEnabled:this.ocean.material.uniforms.waterFoamEnabled.value===1,detail:this.ocean.material.uniforms.waterDetail.value,level:this.ocean.position.y,underwater:this.underwater,reflectionModel:this.appliedWater==='candidate'?'schlick-sky-approximation':'original-sky-approximation'}
  };}
  get daylightAmount(){return this.daylight;}
  /** Revision 6 already applies weather attenuation in its coastal light profile. */
  get usesCoastalLighting(){return this.worldRevision>=6;}

  constructor(readonly scene:THREE.Scene,heightTexture:THREE.DataTexture,readonly terrainSize=720,private readonly seed=731942,private readonly worldRevision=5,allowLightingPreview=false){
    this.developmentIslandPreviewAllowed=allowLightingPreview;this.allowLightingPreview=allowLightingPreview;
    this.skyCloudTex=new THREE.DataTexture(new Uint8Array([128,128,64,255]),1,1,THREE.RGBAFormat);
    this.skyCloudTex.wrapS=this.skyCloudTex.wrapT=THREE.RepeatWrapping;this.skyCloudTex.colorSpace=THREE.NoColorSpace;this.skyCloudTex.needsUpdate=true;
    this.skyMoonTex=new THREE.DataTexture(new Uint8Array([215,215,210,255]),1,1,THREE.RGBAFormat);
    this.skyMoonTex.colorSpace=THREE.NoColorSpace;this.skyMoonTex.needsUpdate=true;
    if(worldRevision>=6&&typeof document!=='undefined'&&typeof Image!=='undefined'){
      const loader=new THREE.TextureLoader();
      void Promise.all([loader.loadAsync(cloudsUrl),loader.loadAsync(moonUrl)]).then(([clouds,moon])=>{
        if(this.disposed){clouds.dispose();moon.dispose();return;}
        clouds.colorSpace=THREE.NoColorSpace;clouds.wrapS=clouds.wrapT=THREE.RepeatWrapping;clouds.minFilter=THREE.LinearMipmapLinearFilter;clouds.magFilter=THREE.LinearFilter;clouds.anisotropy=8;clouds.needsUpdate=true;
        moon.colorSpace=THREE.NoColorSpace;moon.wrapS=moon.wrapT=THREE.ClampToEdgeWrapping;moon.minFilter=THREE.LinearMipmapLinearFilter;moon.magFilter=THREE.LinearFilter;moon.anisotropy=4;moon.needsUpdate=true;
        const oldClouds=this.skyCloudTex,oldMoon=this.skyMoonTex;
        this.skyCloudTex=clouds;this.skyMoonTex=moon;
        this.sky.material.uniforms.cloudTex!.value=clouds;
        this.sky.material.uniforms.moonTex!.value=moon;
        this.skyTexturesReady.value=1;
        oldClouds.dispose();oldMoon.dispose();
      }).catch(()=>{/* procedural fallback stays active in offline/headless contexts */});
    }
    this.sky=new THREE.Mesh(new THREE.SphereGeometry(1600,40,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{sunDir:{value:this.sunDirection},daylight:{value:1},clock:{value:0},weather:{value:0},storm:{value:0},lightning:{value:0},boltDir:{value:new THREE.Vector3(0,.4,-1).normalize()},mist:this.mist,mistTint:{value:this.fog.color},underwater:this.waterView,revision6:{value:worldRevision>=6?1:0},shaderStyle:styleUniforms.shaderStyle,atmosphereCandidate:this.atmosphereCandidate,atmosphereHorizon:this.atmosphereHorizon,atmosphereZenith:this.atmosphereZenith,sunVisibility:this.sunVisibility,skyHorizon:this.skyHorizon,skyMid:this.skyMid,skyZenith:this.skyZenith,skyGlow:this.skyGlow,skySun:this.skySun,skyCloudLit:this.skyCloudLit,skyCloudShade:this.skyCloudShade,cloudTex:{value:this.skyCloudTex},moonTex:{value:this.skyMoonTex},skyTexturesReady:this.skyTexturesReady},vertexShader:`varying vec3 vDirection;void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);${FARTHEST}}`,fragmentShader:`
      varying vec3 vDirection;uniform vec3 sunDir;uniform float daylight;uniform float clock;uniform float weather;uniform float storm;uniform float lightning;uniform vec3 boltDir;uniform float underwater;uniform float mist;uniform vec3 mistTint;uniform float revision6,shaderStyle,atmosphereCandidate,sunVisibility,skyTexturesReady;uniform vec3 atmosphereHorizon,atmosphereZenith,skyHorizon,skyMid,skyZenith,skyGlow,skySun,skyCloudLit,skyCloudShade;uniform sampler2D cloudTex,moonTex;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}float fbm(vec2 p){float f=0.;f+=.5*noise(p);p=p*2.03+17.2;f+=.25*noise(p);p=p*2.01-12.7;f+=.125*noise(p);p=p*2.04+8.2;f+=.0625*noise(p);return f;}
      float cloudBody(vec2 p,vec2 p2,float cov){float a=texture2D(cloudTex,p).r,b=texture2D(cloudTex,p*2.7+.31+p2).r,d=texture2D(cloudTex,p*7.3-.17).g;float f=a*.62+b*.38;return smoothstep(1.-cov,1.-cov+.30,f-d*.13+.05);}
      void main(){vec3 d=normalize(vDirection);/* a flash lights the cloud around its bolt; the rest of the sky only shimmers */float boltNear=max(dot(d,boltDir),0.),flash=lightning*(.022+.085*pow(boltNear,5.)+.40*pow(boltNear,34.));float altitude=max(d.y,0.);float horizonHaze=pow(1.-altitude,5.);vec3 horizon=mix(vec3(.045,.065,.115),vec3(.49,.70,.84),daylight);vec3 zenith=mix(vec3(.008,.015,.048),vec3(.075,.31,.69),daylight);horizon=mix(horizon,vec3(.35,.29,.46),weather*.62);zenith=mix(zenith,vec3(.12,.16,.29),weather*.50);vec3 col=mix(horizon,zenith,pow(altitude,.46));col=mix(col,vec3(.43,.42,.53),horizonHaze*weather*.42);vec3 stormSky=mix(vec3(.018,.026,.045),vec3(.12,.15,.19),daylight);col=mix(col,stormSky,storm*.70);
        float alignment=max(0.,dot(d,sunDir)),sunset=(1.-smoothstep(.04,.45,sunDir.y))*smoothstep(-.2,.1,sunDir.y);float visibleSun=atmosphereCandidate>.5?sunVisibility:1.;
        vec2 az=normalize(d.xz+1e-5),saz=normalize(sunDir.xz+1e-5);float side=clamp(dot(az,saz)*.5+.5,0.,1.),low=1.-smoothstep(.02,.42,abs(sunDir.y-.02)),clearSky=1.-max(weather*.8,storm),above=smoothstep(-.07,.02,sunDir.y),vis=mix(1.,.05,max(weather*.86,storm))*visibleSun;
        if(atmosphereCandidate>.5){col=mix(atmosphereHorizon,atmosphereZenith,pow(altitude,.58));vec3 scatterTint=mix(vec3(.95,.66,.38),vec3(.76,.86,.98),clamp(sunDir.y*2.4,0.,1.));col+=scatterTint*pow(alignment,7.)*.16*daylight*(1.-weather*.68)*visibleSun;}
        else if(revision6>.5){col=mix(skyHorizon,skyMid,smoothstep(0.,.24,altitude));col=mix(col,skyZenith,smoothstep(.12,.86,altitude));col+=skyGlow*pow(side,3.5)*exp(-altitude*6.5)*low*.62*clearSky;col=mix(col,mix(skyMid,vec3(.30,.20,.26)*dot(skyMid,vec3(1.4)),.5),pow(1.-side,2.)*smoothstep(.03,.12,altitude)*(1.-smoothstep(.12,.34,altitude))*low*.5*clearSky);col+=skyGlow*pow(alignment,9.)*.30*vis*above;col+=skySun*(pow(alignment,90.)*.20+pow(alignment,900.)*.55+pow(alignment,9000.)*2.2)*vis*above;}
        if(revision6<.5||atmosphereCandidate>.5){col+=vec3(.42,.12,.025)*pow(alignment,5.)*sunset*visibleSun;col+=vec3(1.,.84,.57)*pow(alignment,110.)*.38*daylight*visibleSun;col+=vec3(1.,.95,.80)*smoothstep(.99935,.99982,alignment)*daylight*5.*visibleSun;}
        else{float sunDisc=smoothstep(.99962,.99985,alignment);col=mix(col,skySun*mix(5.,8.5,smoothstep(0.,.3,sunDir.y))*(.72+.28*smoothstep(.9995,1.,alignment)),sunDisc*vis*above*(1.-smoothstep(.0,.35,weather)));}
        float night=1.-smoothstep(-.12,.10,sunDir.y);vec3 moonDir=-sunDir;float moon=max(0.,dot(d,moonDir));
        if(revision6>.5&&skyTexturesReady>.5){if(night>.01){vec3 s=d*210.,cCell=floor(s);float r=h1(cCell);if(r>(shaderStyle>.5?.9885:.9925)){vec3 o=fract(s)-.5;float m=smoothstep(.34,.0,length(o))*(.25+.75*fract(r*913.));if(shaderStyle>.5)m*=1.35*(.74+.26*sin(clock*(1.6+fract(r*41.)*3.2)+r*600.));col+=mix(vec3(.75,.85,1.),vec3(1.,.88,.70),step(.7,fract(r*371.)))*m*night*smoothstep(.02,.30,d.y)*clearSky*.85;}float band=exp(-pow(dot(d,normalize(vec3(.42,.55,-.72)))*4.2,2.));float dust=texture2D(cloudTex,d.xz/(abs(d.y)+.6)*.55).r;col+=vec3(.020,.026,.044)*band*smoothstep(.25,.8,dust)*night*clearSky*1.4;if(shaderStyle>.5){float lane=texture2D(cloudTex,d.xz/(abs(d.y)+.6)*1.7+.23).r;col+=mix(vec3(.030,.034,.060),vec3(.052,.040,.050),dust)*pow(band,1.6)*smoothstep(.30,.72,dust*.6+lane*.4)*night*clearSky;}}vec3 mr=normalize(cross(vec3(0.,1.,0.)+vec3(0.,0.,1e-5),moonDir)),mu=cross(moonDir,mr);vec2 mp=vec2(dot(d,mr),dot(d,mu))/.032;float mDisc=0.;if(moon>0.&&dot(mp,mp)<1.){mDisc=smoothstep(1.,.93,length(mp));vec3 mTex=texture2D(moonTex,mp*.5+.5).rgb;col=mix(col,mTex*vec3(1.12,1.15,1.18),mDisc*night*mix(.15,1.,clearSky));}col+=vec3(.10,.145,.225)*(pow(moon,26.)*.16+pow(moon,420.)*.55)*night*(1.-mDisc)*mix(.25,1.,clearSky)*(shaderStyle>.5?1.4:1.);}
        else{col+=vec3(.56,.67,.86)*smoothstep(.99945,.99982,moon)*(1.-daylight)*1.35*mix(.25,1.,clearSky);col+=vec3(.15,.20,.31)*pow(moon,55.)*(1.-daylight)*.22*mix(.25,1.,clearSky);}
        vec2 baseUv=d.xz/max(.10,d.y+.075)*2.55,drift=vec2(clock*.0018,clock*.00045),drift2=vec2(-clock*.00085,clock*.00115);float cloud=0.;
        if(revision6>.5&&skyTexturesReady>.5&&atmosphereCandidate<.5){float hf=smoothstep(.015,.15,d.y);vec2 pl=d.xz/(d.y+.16),sdr=vec2(clock*.00042,clock*.00012),sdr2=vec2(-clock*.00019,clock*.00027);float ci=texture2D(cloudTex,pl*.085+sdr*.7).b*smoothstep(.15,.75,texture2D(cloudTex,pl*.03-sdr2*.5+.4).r);col=mix(col,mix(skyCloudLit,skyMid,.25),smoothstep(.08,.70,ci)*.48*hf*(1.-max(weather,storm))*(.25+.75*smoothstep(-.2,.05,sunDir.y)));float cov=mix(.50,.78,weather);cov=mix(cov,.97,storm);if(shaderStyle>.5){cov=min(cov+(shaderStyle<1.5?.03:.0),.98)-.17*night*(1.-max(weather,storm));sdr*=2.4;sdr2*=2.4;float hc=cloudBody(pl*.031-sdr*.45+.37,sdr2*.3,cov-.13),hl=cloudBody(pl*.031-sdr*.45+.37+saz*.02,sdr2*.3,cov-.13);vec3 hv=mix(skyCloudLit,mix(skyCloudShade,skyMid,.4),clamp(hl*.8,0.,1.));hv+=skyGlow*pow(alignment,3.)*low*.9*clearSky;col=mix(col,hv,hc*hf*.55*(1.-max(weather,storm)*.8));}float sc=mix(.062,.050,storm);vec2 cp=pl*sc+sdr,cp2=sdr2*sc*8.;float c=cloudBody(cp,cp2,cov)*hf,ls=cloudBody(cp+saz*.014*(1.2-sunDir.y),cp2,cov),thick=texture2D(cloudTex,cp*.5+.2).r;float shade=clamp(ls*.62+(c-.35)*.45+storm*(.2+.65*smoothstep(.35,.72,thick)),0.,1.);if(shaderStyle>.5){float slice=cloudBody(cp*1.05+saz*.007,cp2*1.1,cov)*hf;c=clamp(c*.62+slice*.38,0.,1.);if(shaderStyle>2.5){float slice2=cloudBody(cp*1.11+saz*.014,cp2*1.2,cov)*hf;c=clamp(c*.68+slice2*.32,0.,1.);}float deep=cloudBody(cp+saz*.045,cp2,cov);shade=clamp(shade*.72+deep*.40*(1.-storm*.5),0.,1.);}vec3 cc=mix(skyCloudLit,skyCloudShade,shade);cc+=skyGlow*pow(alignment,5.)*(1.-shade)*low*(shaderStyle>2.5?1.55:1.05)*clearSky;cc+=skyCloudLit*pow(alignment,shaderStyle>2.5?20.:26.)*(1.-c)*(shaderStyle>2.5?1.65:1.1)*vis;if(shaderStyle>.5){float rim=(1.-smoothstep(.10,.85,c));cc+=mix(skyCloudLit,skySun,.5)*rim*(pow(alignment,14.)*(shaderStyle>2.5?1.15:.75)+pow(alignment,3.)*(shaderStyle>2.5?.26:.16)*low)*vis;cc+=skyGlow*pow(alignment,6.)*(1.-shade*.75)*low*(shaderStyle>2.5?.72:.45)*clearSky;if(storm>.01){float mass=texture2D(cloudTex,cp*.8+cp2*.6+.11).r*.6+texture2D(cloudTex,cp*2.3-cp2+.4).r*.4;cc*=mix(1.,.58+1.05*smoothstep(.22,.72,mass),storm*.85);}cc+=vec3(.55,.68,.95)*flash*.7*thick*(1.-shade*.5);}cc+=vec3(.62,.72,.90)*flash*(.25+.9*thick);cc=mix(cc,skyHorizon,exp(-altitude*9.)*.75);col=mix(col,cc,c*mix(.94,1.,storm));cloud=c;}
        else{float broad=fbm(baseUv*.58+drift),detail=fbm(baseUv*1.43+drift*1.7+drift2*.9+11.),high=fbm(baseUv*2.4-drift2*.8-23.);float cloudField=broad*.48+detail*.38+high*.14;cloud=smoothstep(.52-weather*.07-storm*.10,.72-weather*.12-storm*.20,cloudField);float stormMass=noise(baseUv*.24+drift*.22+drift2*.15+vec2(41.,-17.));float stormCover=smoothstep(.24,.76,stormMass)*smoothstep(.012,.16,d.y);cloud=max(cloud,stormCover*.88*storm);cloud*=smoothstep(.012,.16,d.y);float lining=pow(max(0.,dot(normalize(vec3(d.x,.16,d.z)),sunDir)),7.)*cloud;vec3 cloudDark=mix(vec3(.025,.035,.065),vec3(.58,.64,.67),daylight);vec3 cloudLight=mix(cloudDark,vec3(.98,.96,.86),daylight);vec3 cloudColor=mix(cloudDark,cloudLight,smoothstep(.44,.78,broad));cloudColor+=vec3(1.,.78,.48)*lining*sunset*.45;cloudColor=mix(cloudColor,vec3(.11,.13,.16),weather*.90);vec3 stormCloud=mix(vec3(.028,.038,.056),vec3(.052,.064,.082)+stormMass*vec3(.065,.07,.075),daylight);cloudColor=mix(cloudColor,stormCloud,storm*.94);if(atmosphereCandidate>.5)cloudColor=mix(cloudColor,atmosphereHorizon,(weather*.18+storm*.16)*(1.-lining*.35));col=mix(col,cloudColor,min(.97,cloud*(.77+weather*.20+storm*.12)));float wisps=smoothstep(.57,.73,fbm(baseUv*.25-drift*.35+vec2(73.,-41.)))*smoothstep(.06,.35,d.y)*(1.-smoothstep(.62,.92,d.y));col=mix(col,vec3(.93,.97,1.),wisps*.19*daylight*(1.-weather*.55));col+=vec3(.62,.72,.90)*flash*(.18+.82*cloud);if(revision6<.5||skyTexturesReady<.5){float stars=step(.9942,hash(floor(d.xz/max(.055,d.y)*620.)))*smoothstep(.045,.4,d.y)*(1.-daylight)*(1.-cloud*.78);col+=stars*vec3(.88,.94,1.);}}
        if(atmosphereCandidate>.5)col=mix(col,atmosphereHorizon,pow(1.-altitude,8.)*(.22+weather*.24+storm*.10));else if(revision6>.5)col=mix(col,mix(skyHorizon,mistTint,.6),pow(1.-altitude,14.)*(.30+.35*storm));col+=vec3(.62,.72,.90)*flash*.10;col=mix(col,mistTint,1.-exp(-mist*mist*48.*exp(-altitude*8.)));col=mix(col,mistTint,underwater);gl_FragColor=vec4(col,1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>}`.replace(';#include',';\n#include')}));
    this.sky.frustumCulled=false;this.sky.renderOrder=SKY_ORDER;scene.add(this.sky);this.buildHorizon();scene.add(this.horizon);

    const oceanSize=oceanSizeFor(terrainSize),oceanGeo=new THREE.PlaneGeometry(oceanSize,oceanSize,OCEAN_SQUARES,OCEAN_SQUARES);oceanGeo.rotateX(-Math.PI/2);
    this.ocean=new THREE.Mesh(oceanGeo,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{clock:{value:0},weather:{value:0},storm:{value:0},mist:this.mist,underwater:{value:0},waterDetail:{value:1},waterFoamEnabled:{value:0},waterFoamPrimary:{value:null},waterFoamPrimaryMask:{value:null},waterFoamSecondary:{value:null},waterFoamSecondaryMask:{value:null},revision6:{value:worldRevision>=6?1:0},shaderStyle:styleUniforms.shaderStyle,sunDir:{value:this.sunDirection},cameraPos:{value:new THREE.Vector3()},daylight:{value:1},heightMap:{value:heightTexture},islandSize:{value:terrainSize},fogColor:{value:this.fog.color},waterCandidate:this.waterCandidate,atmosphereCandidate:this.atmosphereCandidate,atmosphereHorizon:this.atmosphereHorizon,atmosphereZenith:this.atmosphereZenith,sunVisibility:this.sunVisibility,skyHorizon:this.skyHorizon,skyZenith:this.skyZenith,skySun:this.skySun,skyCloudLit:this.skyCloudLit,skyCloudShade:this.skyCloudShade},vertexShader:`uniform float clock;uniform float weather;uniform float storm;uniform float revision6;varying vec3 vWorld;${SEA_WAVES}void main(){vec3 p=position;p.y+=seaWaves(p.xz);vWorld=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:`
      uniform float clock;uniform float weather;uniform float storm;uniform float mist;uniform float underwater;uniform float waterDetail;uniform float waterFoamEnabled;uniform sampler2D waterFoamPrimary,waterFoamPrimaryMask,waterFoamSecondary,waterFoamSecondaryMask;uniform float revision6,shaderStyle;uniform vec3 sunDir;uniform vec3 cameraPos;uniform float daylight;uniform sampler2D heightMap;uniform float islandSize;uniform vec3 fogColor;uniform float waterCandidate,atmosphereCandidate,sunVisibility;uniform vec3 atmosphereHorizon,atmosphereZenith,skyHorizon,skyZenith,skySun,skyCloudLit,skyCloudShade;varying vec3 vWorld;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}float waves(vec2 p){vec2 d=vec2(clock*.13,-clock*.19);float s=n(p*.16+d*.4);float choppy=n(p*.72+d+s)*.78+n(mat2(.8,.6,-.6,.8)*p*1.7-d)*mix(.24,.36,waterDetail);if(waterDetail>.4)choppy+=n(p*4.3+d*1.3)*.11;if(shaderStyle>.5)choppy+=n(mat2(.54,-.84,.84,.54)*p*2.63+d*1.7)*.16+n(mat2(.36,.93,-.93,.36)*p*.31-d*.55)*.34-.25;float baseWaves=sin(p.x*.095+p.y*.043+clock*.55)*.10+sin(p.y*.077-p.x*.023+clock*.38)*.11+sin(p.x*.037-p.y*.12-clock*.46)*.07+weather*sin(p.x*.06+p.y*.04+clock)*.18+storm*sin(p.x*.014-p.y*.021+clock*.28)*.30;float revisionWaves=revision6*(sin(p.x*.024+p.y*.017+clock*.21)*.13+sin(p.y*.018-p.x*.009-clock*.17)*.08+sin(p.x*.032+p.y*.009+clock*.18)*.55+sin(p.y*.019-p.x*.014-clock*.13)*.32);return choppy+baseWaves+revisionWaves;}
      void main(){vec2 p=vWorld.xz;float near=1.-smoothstep(55.,270.,length(cameraPos.xz-p)),w=storm>.001?waves(p):0.;if(shaderStyle>.5)near=1.-smoothstep(55.,340.,length(cameraPos.xz-p));float eps=mix(.30,.14,waterDetail),normalScale=near*(.72+waterDetail*.28+storm*.75)*(shaderStyle>2.5?1.58:shaderStyle>.5?1.28:1.);vec2 rainGradient=vec2(0.);float rainRing=0.;if(near>.015&&weather>.001){vec2 rainCell=floor(p*.31),rainLocal=fract(p*.31)-.5;vec2 rainCenter=vec2(h(rainCell+vec2(13.1,4.7)),h(rainCell+vec2(7.2,19.6)))-.5;float rainAge=fract(clock*.28+h(rainCell+vec2(2.4,8.3))),rainRadius=rainAge*.42,rainDistance=length(rainLocal-rainCenter),rainDelta=rainDistance-rainRadius,rainFade=(1.-smoothstep(.72,1.,rainAge))*weather*waterDetail,rainBand=abs(rainDelta),rainT=clamp((rainBand-.012)/.043,0.,1.);float rainDerivative=rainBand>.012&&rainBand<.055?-6.*rainT*(1.-rainT)/.043*sign(rainDelta)*rainFade*.035*.31*(shaderStyle>.5?1.9:1.):0.;rainGradient=rainDistance>.001?(rainLocal-rainCenter)/rainDistance*rainDerivative:vec2(0.);rainRing=(1.-smoothstep(.012,.055,rainBand))*rainFade;}vec3 normal=vec3(0.,1.,0.);if(normalScale>.025)normal=normalize(vec3((waves(p-vec2(eps,0.))-waves(p+vec2(eps,0.))-rainGradient.x*(2.*eps))*normalScale,1.22,(waves(p-vec2(0.,eps))-waves(p+vec2(0.,eps))-rainGradient.y*(2.*eps))*normalScale));vec3 view=normalize(cameraPos-vWorld);float fres=pow(1.-max(.0,dot(normal,view)),3.25);float oceanAmbient=mix(.05,1.,daylight),stormAtten=1.-storm*.52-weather*.18;vec3 deep=mix(vec3(.004,.010,.015),vec3(.018,.056,.068),daylight);vec3 skyReflect=mix(skyHorizon*.62,mix(skyHorizon,skyZenith,.32),daylight);if(revision6<.5){deep=mix(vec3(.014,.055,.075),vec3(.032,.14,.16),daylight);skyReflect=mix(vec3(.025,.045,.095),vec3(.31,.48,.60),daylight);deep=mix(deep,vec3(.055,.055,.12),weather*.58);skyReflect=mix(skyReflect,vec3(.22,.18,.34),weather*.50);}else{deep=mix(deep,vec3(.009,.017,.023)*(.14+.86*daylight),min(1.,weather*.45+storm*.62));skyReflect=mix(skyReflect,skyHorizon*.55,weather*.45+storm*.35);}vec3 reflectedDirection=reflect(-view,normal);float reflectedAltitude=smoothstep(-.16,.52,reflectedDirection.y);vec3 reflectedSky=mix(skyReflect,mix(vec3(.008,.015,.048),vec3(.075,.31,.69),daylight),reflectedAltitude);if(revision6>.5)reflectedSky=mix(skyHorizon,skyZenith,pow(clamp(reflectedDirection.y,0.,1.),.58));if(waterCandidate>.5&&atmosphereCandidate>.5)reflectedSky=mix(atmosphereHorizon,atmosphereZenith,pow(clamp(reflectedDirection.y,0.,1.),.58));vec2 reflectedUv=reflectedDirection.xz/max(.14,abs(reflectedDirection.y))*1.15;float reflectedCloud=waterDetail>.4&&near>.015?n(reflectedUv+vec2(clock*.002,-clock*.001)):0.;float cloudReflection=smoothstep(.56,.76,reflectedCloud)*(.10+daylight*.24+storm*.20)*(1.-weather*.55);vec3 cloudTint=revision6>.5?mix(skyCloudShade,skyCloudLit,.58):mix(vec3(.035,.045,.065),vec3(.84,.86,.82),daylight);reflectedSky=mix(reflectedSky,cloudTint,cloudReflection);float reflectedSun=pow(max(0.,dot(reflectedDirection,sunDir)),72.);float glintVisibility=waterCandidate>.5?(atmosphereCandidate>.5?sunVisibility:(1.-weather*.64)*(1.-storm*.65)):mix(1.,(1.-weather*.74)*(1.-storm*.72)*(1.-mist*.85),revision6);float sunAbove=smoothstep(-.05,.15,sunDir.y);vec3 glintTint=mix(vec3(1.,.76,.49),skySun,.78*revision6);reflectedSky+=glintTint*reflectedSun*daylight*sunAbove*.52*glintVisibility;skyReflect=mix(skyReflect,reflectedSky,revision6);float reflectionWeight=.04+fres*.42*(1.-underwater*.92);if(revision6>.5||waterCandidate>.5){float schlick=.0204+.9796*pow(1.-clamp(dot(normal,view),0.,1.),5.);reflectionWeight=mix(reflectionWeight,clamp(schlick*.86*(1.-underwater*.92),0.,.88),waterCandidate>.5?1.:.80);deep=mix(deep,vec3(.014,.052,.064)*oceanAmbient*stormAtten,.28);}vec3 water=mix(deep,skyReflect,reflectionWeight);float spec=pow(max(0.,dot(reflect(-sunDir,normal),view)),95.);water+=mix(vec3(1.,.82,.53),skySun,.80*revision6)*spec*(1.10+fres)*daylight*sunAbove*(1.-underwater*.92)*glintVisibility;if(shaderStyle>.5){vec3 flatRay=vec3(-view.x,view.y,-view.z);vec2 toSun=normalize(sunDir.xz+1e-5),ray=normalize(flatRay.xz+1e-5);float along=max(dot(ray,toSun),0.),lowSunGlow=1.-smoothstep(.10,.62,sunDir.y),far=length(cameraPos.xz-p);vec2 gp=p*mix(1.6,.22,smoothstep(20.,320.,far));float glint=n(gp+vec2(clock*.9,-clock*.6))*n(gp*1.9-vec2(clock*.7,clock*.5));glint=smoothstep(.20,.52,glint);float path=pow(along,mix(26.,190.,smoothstep(8.,260.,far)))*exp(-abs(flatRay.y-max(sunDir.y,0.))*mix(4.5,1.7,lowSunGlow));water+=skySun*path*(.16+1.7*glint)*mix(.32,.95,lowSunGlow)*(shaderStyle>2.5?1.38:shaderStyle<1.5?1.:.7)*smoothstep(-.04,.05,sunDir.y)*glintVisibility*(1.-underwater);}if(revision6>.5){vec3 moonDir=normalize(-sunDir);float moonVis=smoothstep(-.02,.25,moonDir.y)*(1.-smoothstep(.15,.55,daylight))*(1.-weather*.74)*(1.-storm*.75);float moonSpec=pow(max(0.,dot(reflect(-moonDir,normal),view)),110.);water+=vec3(.56,.68,.84)*moonSpec*(.24+.36*fres)*moonVis*(1.-underwater*.92);}
        vec2 huv=p/islandSize+.5;vec2 land=texture2D(heightMap,huv).rg;float terrain=land.r*100.-20.;float bounds=step(0.,huv.x)*step(huv.x,1.)*step(0.,huv.y)*step(huv.y,1.);/* Lakes and rivers above their mouth have their own water. */if(bounds>.5&&land.g<.36+.22*(n(p*2.1)-.5))discard;vec3 shallows=mix(vec3(.055,.175,.170)*(.35+.65*daylight),vec3(.040,.112,.110)*oceanAmbient*stormAtten*mix(vec3(1.),skyHorizon*.70+skySun*.35,.42),revision6);float waterDepth=max(0.,-terrain),depthBlend=smoothstep(0.,24.,waterDepth),legacyShallow=1.-smoothstep(0.,4.8,waterDepth);float shore=abs(terrain-vWorld.y);vec3 depthWater=mix(shallows,deep,depthBlend);vec3 shorelineWater=mix(shallows,depthWater,revision6);if(revision6>.5||waterCandidate>.5){vec3 absorption=exp(-waterDepth*vec3(.42,.14,.11));if(shaderStyle>.5)absorption=exp(-waterDepth*vec3(.52,.13,.09));vec3 shelfTint=mix(vec3(.085,.215,.195)*(.38+.62*daylight),vec3(.052,.132,.124)*oceanAmbient*stormAtten*mix(vec3(1.),skyHorizon*.72+skySun*.28,.38),revision6);vec3 absorbed=mix(deep,shelfTint,clamp(absorption*(.45+.55*bounds),0.,1.));shorelineWater=mix(shorelineWater,absorbed,shaderStyle>.5?.78:(waterCandidate>.5?.62:.52));}if(shaderStyle>.5){float shelf=exp(-waterDepth*.22)*bounds*daylight*(1.-weather*.5)*(1.-storm*.8);shorelineWater=mix(shorelineWater,shorelineWater*(shaderStyle<1.5?vec3(.92,1.14,1.14):vec3(.72,1.42,1.40))+(shaderStyle<1.5?vec3(.0,.010,.012):vec3(.0,.040,.042)),shelf);}float shorelineBlend=mix(legacyShallow,1.,revision6);water=mix(water,shorelineWater,(1.-fres*.72)*.70*shorelineBlend*bounds);float ripple=sin(p.x*.17+p.y*.075+clock*1.25)*sin(p.y*.13-p.x*.045-clock*.87);if(shaderStyle>.5)ripple*=1.5*n(p*.019+vec2(clock*.011,-clock*.008))*n(mat2(.8,.6,-.6,.8)*p*.047+7.);water+=vec3(.008,.025,.027)*ripple*mix(.35+near*.65,.04+near*.96,revision6)*(.14+.86*daylight)*(1.-weather*.35)*mix(.18,1.,waterDetail);water+=vec3(.024,.042,.046)*(.14+.86*daylight)*rainRing*(.7+weather*.6);float foamNoise=n(p*3.2+vec2(clock*.19,-clock*.11));if(waterDetail>.4)foamNoise=foamNoise*.62+n(mat2(.8,-.6,.6,.8)*p*7.7-clock*.07)*(.12+.26*near);float foamEdge=shore+(foamNoise-.5)*.14+sin(p.x*.34+p.y*.27+clock*.55)*.04;float band=(1.-smoothstep(.04,.52,foamEdge))*bounds;float materialFoamBand=waterCandidate>.5?(1.-smoothstep(.03,1.05,foamEdge))*bounds:band;float foam=band*smoothstep(.54,.82,foamNoise+sin(shore*7.-clock*1.4)*.06);if(revision6>.5||waterCandidate>.5){float swash=sin(waterDepth*3.8-clock*1.65+p.x*.09+p.y*.07)*.5+.5;foam=max(foam,materialFoamBand*smoothstep(.45,.75,foamNoise+sin(shore*7.-clock*1.4)*.09)*(.55+.45*swash));}vec3 foamLight=mix(vec3(.35+.65*daylight),(.07+.93*daylight)*mix(vec3(.82,.87,.82),skyHorizon*.85+skySun*.28,.40)*(1.-storm*.22),revision6);if(waterFoamEnabled>.5&&materialFoamBand>0.){vec2 primaryUv=p/3.+vec2(clock*.012,-clock*.008),secondaryUv=p/5.+vec2(-clock*.006,clock*.009);float primaryMask=texture2D(waterFoamPrimaryMask,primaryUv).r,secondaryMask=texture2D(waterFoamSecondaryMask,secondaryUv).r;vec3 primaryTint=texture2D(waterFoamPrimary,primaryUv).rgb,secondaryTint=texture2D(waterFoamSecondary,secondaryUv).rgb;float shorelineFoam=materialFoamBand*smoothstep(.35,.68,foamNoise+sin(shore*7.-clock*1.4)*.06);foam=max(foam*(.32+.68*primaryMask),shorelineFoam*primaryMask);float swash=sin(waterDepth*3.8-clock*1.65+p.x*.09+p.y*.07)*.5+.5;foam=max(foam,materialFoamBand*swash*primaryMask*.42);foam=max(foam,materialFoamBand*secondaryMask*.22);vec3 foamTint=mix(vec3(.82,.87,.82),primaryTint,.28);foamTint=mix(foamTint,secondaryTint,.16*secondaryMask);water=mix(water,foamTint*foamLight,foam*(mix(.38,.56,waterCandidate)+.12*waterDetail)*(1.-underwater));}else water=mix(water,foamLight,foam*(.38+.12*waterDetail)*(1.-underwater));${SHALLOWS}float stormCrest=smoothstep(shaderStyle>.5?.74:.70,1.12,w+sin(p.x*.047+p.y*.061+clock*.34)*.08)*storm*(.065+near*.13)*(1.+waterCandidate*.35)*(shaderStyle>.5?1.35:1.);water=mix(water,vec3(.62,.70,.68)*(.12+.88*daylight),stormCrest);water=mix(water,vec3(.018,.095,.12),underwater*.78);float dist=length(cameraPos-vWorld);float haze=1.-exp(-dist*(.00165+underwater*.045));if(waterCandidate>.5)haze=1.-exp(-dist*(.00145+weather*.00028+storm*.00055+underwater*.045));vec3 horizonHazeTint=mix(fogColor,skyHorizon,revision6*.38*(1.-underwater));if(shaderStyle>.5){float lowLight=1.-smoothstep(.0,.42,abs(sunDir.y-.10)),spray=smoothstep(18.,240.,dist)*(.16*lowLight*(1.-weather)+.30*storm)*(.55+.45*n(p*.018+vec2(clock*.05,-clock*.04)));water=mix(water,horizonHazeTint,clamp(spray*(shaderStyle>2.5?1.25:1.),0.,shaderStyle>2.5?.46:.42)*(1.-underwater));}if(underwater>.01){vec3 up=normalize(vWorld-cameraPos);float open=smoothstep(.55,.86,up.y+normal.x*.22+normal.z*.18),lit=.5+.5*clamp(normal.x*1.6+normal.z*1.2,-1.,1.);water+=underwater*vec3(.20,.42,.42)*(.06+.94*daylight)*(.16*lit+open*(.45+.5*lit));}water=mix(water,horizonHazeTint,haze);gl_FragColor=vec4(water,1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>}`.replace(';#include',';\n#include')}));
    this.ocean.position.y=-.12;this.ocean.receiveShadow=true;scene.add(this.ocean);

    this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);this.sun.shadow.camera.left=this.sun.shadow.camera.bottom=-72;this.sun.shadow.camera.right=this.sun.shadow.camera.top=72;this.sun.shadow.camera.near=.5;this.sun.shadow.camera.far=225;this.sun.shadow.bias=-.00016;this.sun.shadow.normalBias=.055;this.sun.shadow.radius=3;scene.add(this.sun,this.sun.target,this.fill);scene.fog=this.fog;
  }

  private buildHorizon():void{
    for(let layer=2;layer>=0;layer--){
      const g=mountainLayer(this.seed,layer,this.terrainSize>720,this.worldRevision),material={color:0x8299a8,vertexColors:true,depthWrite:false,side:THREE.DoubleSide,fog:false},m=this.worldRevision>=6?new THREE.MeshLambertMaterial({...material,emissive:0x384755,emissiveIntensity:.22}):new THREE.MeshBasicMaterial(material);
      if(this.worldRevision>=6){
        // Blend opaque distant terrain into the same mist as the low sky;
        // scene fog alone leaves bright cutouts against an unaffected sky.
        m.onBeforeCompile=shader=>{
          shader.uniforms.mist=this.mist;shader.uniforms.mistTint={value:this.fog.color};shader.uniforms.horizonShowcase=this.horizonShowcase;
          shader.vertexShader='varying vec3 vHorizonPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHorizonPosition=position;').replace('#include <project_vertex>','#include <project_vertex>\n'+FARTHEST);
          // Altitude-zoned rock/vegetation tone, gullies and base haze so distant massifs read with layered depth instead of flat silhouettes.
          const showcase='float hzStr=horizonShowcase>.5?1.0:0.65;float hzH=clamp(vHorizonPosition.y/260.,0.,1.);float hzA=atan(vHorizonPosition.z,vHorizonPosition.x);float hzN=horizonNoise(vec2(hzA*90.,vHorizonPosition.y*.045))*.6+horizonNoise(vec2(hzA*260.,vHorizonPosition.y*.13))*.4;float hzGully=pow(abs(sin(hzA*140.+hzN*3.)),6.);float hzVeg=1.-smoothstep(.16,.52,hzH+(hzN-.5)*.28);vec3 hzTint=mix(vec3(1.04,1.01,.96),vec3(.68,.79,.65),hzVeg)*(.86+.22*hzN-hzGully*.13*(1.-hzVeg));gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(gl_FragColor.rgb*hzTint,mistTint,(1.-smoothstep(0.,.26,hzH))*.46),hzStr);\n';
          shader.fragmentShader='uniform float mist;uniform vec3 mistTint;uniform float horizonShowcase;varying vec3 vHorizonPosition;float horizonHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float horizonNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(horizonHash(i),horizonHash(i+vec2(1.,0.)),f.x),mix(horizonHash(i+vec2(0.,1.)),horizonHash(i+1.),f.x),f.y);}\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',showcase+'gl_FragColor.rgb=mix(gl_FragColor.rgb,mistTint,1.-exp(-mist*mist*48.));\n#include <tonemapping_fragment>');
        };
        m.customProgramCacheKey=()=> 'rev6-horizon-mist-v3';
      }
      const mesh=new THREE.Mesh(g,m);mesh.name=`Distant massif layer ${layer}`;mesh.userData.layer=layer;mesh.renderOrder=SKY_ORDER+1;mesh.frustumCulled=false;this.horizon.add(mesh);this.horizonGeometries.push(g);this.horizonMaterials.push(m);
    }
  }

  /** How much of the open sky the room around the player keeps out, 0 to 1. The eye needs a moment to follow. */
  private shadeWanted=0;private shade=0;
  get roomShade():number{return this.shade;}
  setRoomShade(value:number,atOnce=false):void{this.shadeWanted=THREE.MathUtils.clamp(value,0,1);if(atOnce)this.shade=this.shadeWanted;}
  update(dt:number,time:number,camera:THREE.Vector3):void{
    this.shade+=(this.shadeWanted-this.shade)*(1-Math.exp(-dt*2.2));this.elapsed+=dt;const a=(time-6)/24*Math.PI*2;this.sunDirection.set(-Math.cos(a)*.75,Math.sin(a),.42).normalize();this.daylight=THREE.MathUtils.smoothstep(this.sunDirection.y,-.16,.26);
    this.sun.intensity=.28+this.daylight*2.50;this.sun.color.setRGB(.52+this.daylight*.48,.62+this.daylight*.31,.88+this.daylight*.19);this.fill.intensity=1.42+this.daylight*.58;this.fill.color.setRGB(.60+this.daylight*.10,.67+this.daylight*.09,.86+this.daylight*.06);this.fill.groundColor.setRGB(.42+this.daylight*.05,.45+this.daylight*.05,.52);
    this.underwater=THREE.MathUtils.damp(this.underwater,this.underwaterTarget,14,dt);const weather=this.sky.material.uniforms.weather.value as number,storm=this.sky.material.uniforms.storm.value as number;
    const setting=THREE.MathUtils.smoothstep(this.sunDirection.x,-.25,.25);
    const skyTone=styleSkyTone(this.style,evaluateSkyTone(this.sunDirection.y,setting,weather,storm),this.sunDirection.y,setting,weather,storm);
    const fogTone=styleSkyTone(this.style,evaluateSkyTone(this.sunDirection.y,setting,0,storm),this.sunDirection.y,setting,weather,storm);this.air=styleAir(this.style,this.sunDirection.y,setting,weather,storm);
    this.skyHorizon.value.setRGB(...skyTone.horizon);this.skyMid.value.setRGB(...skyTone.mid);this.skyZenith.value.setRGB(...skyTone.zenith);this.skyGlow.value.setRGB(...skyTone.glow);this.skySun.value.setRGB(...skyTone.sun);this.skyCloudLit.value.setRGB(...skyTone.cloudLit);this.skyCloudShade.value.setRGB(...skyTone.cloudShade);
    this.fog.color.setRGB(.05+.48*this.daylight,.078+.55*this.daylight,.14+.61*this.daylight).lerp(this.stormTint,storm*.45);
    const fogBlend=THREE.MathUtils.clamp(.72+storm*.23+(1-this.daylight)*.22,0,.96);if(this.worldRevision>=6)this.fog.color.lerp(this.skyFogTarget.setRGB(...fogTone.fog),fogBlend);
    this.fog.color.lerp(this.underwaterTint,this.underwater*.78);
    this.fog.density=.00105+(1-this.daylight)*.00162+storm*.00048+weather*.00012+this.underwater*.015;this.fog.density*=this.haze;
    this.lightingWeather=weather;this.lightingStorm=storm;
    if(this.worldRevision>=6&&!(this.allowLightingPreview&&this.lightingSelection==='candidate'&&!this.developmentIslandPreviewAllowed)){const candidate=this.allowLightingPreview&&this.lightingSelection==='candidate',profile=(candidate?naturalCoastalLighting:coastalLighting)(this.daylight,this.sunDirection.y,weather,storm);this.renderedLighting=candidate?'candidate':'original';this.sun.intensity=profile.sunIntensity;this.fill.intensity=profile.fillIntensity;this.sun.color.setRGB(...profile.sunColor);this.fill.color.setRGB(...profile.fillColor);this.fill.groundColor.setRGB(...profile.groundColor);this.fog.density=profile.fogDensity+this.underwater*.015;}
    if(this.worldRevision>=6&&this.allowLightingPreview&&this.lightingSelection==='candidate'&&!this.developmentIslandPreviewAllowed){const candidate=true,profile=(candidate?naturalCoastalLighting:coastalLighting)(this.daylight,this.sunDirection.y,weather,storm);this.renderedLighting=candidate?'candidate':'original';const sunset=THREE.MathUtils.clamp((1-THREE.MathUtils.smoothstep(this.sunDirection.y,.04,.45))*THREE.MathUtils.smoothstep(this.sunDirection.y,-.2,.1),0,1);this.sun.intensity=profile.sunIntensity*(1+.10*this.daylight*(1-storm*.6));this.fill.intensity=profile.fillIntensity*(1-.08*sunset);this.sun.color.setRGB(profile.sunColor[0]+sunset*.12*(1-storm*.7),profile.sunColor[1]-sunset*.04*(1-storm*.7),profile.sunColor[2]-sunset*.16*(1-storm*.7));this.fill.color.setRGB(profile.fillColor[0]-sunset*.06,profile.fillColor[1]-sunset*.02,profile.fillColor[2]+sunset*.10);this.fill.groundColor.setRGB(profile.groundColor[0]*.92,profile.groundColor[1]*.94,profile.groundColor[2]*.96);this.fog.density=profile.fogDensity+this.underwater*.015;}
    if(this.style!=='original'){const light=styleLight(this.style,this.sunDirection.y,setting,weather,storm);this.sun.intensity*=light.sun;this.fill.intensity*=light.fill;const by=(c:THREE.Color,t:readonly [number,number,number])=>{c.r*=t[0];c.g*=t[1];c.b*=t[2];};by(this.sun.color,light.sunTint);by(this.fill.color,light.fillTint);by(this.fill.groundColor,light.groundTint);}
    this.fill.intensity*=1-ROOM_DARKNESS*this.shade;
    this.appliedAtmosphere=this.allowLightingPreview&&this.worldRevision>=6?this.atmosphereSelection:'original';this.appliedWater=this.allowLightingPreview&&this.worldRevision>=6?this.waterSelection:'original';this.atmosphereCandidate.value=this.appliedAtmosphere==='candidate'?1:0;this.waterCandidate.value=this.appliedWater==='candidate'||this.style!=='original'?1:0;
    if(this.atmosphereCandidate.value===1){const palette=coastalAtmospherePalette(this.daylight,this.sunDirection.y,weather,storm);this.atmosphereHorizon.value.setRGB(...palette.horizon);this.atmosphereZenith.value.setRGB(...palette.zenith);this.sunVisibility.value=palette.sunVisibility;this.fog.color.copy(this.atmosphereHorizon.value).lerp(this.underwaterTint,this.underwater*.78);this.fog.density=(this.fog.density-this.underwater*.015)*palette.fogScale+this.underwater*.015;}else{this.sunVisibility.value=1;this.atmosphereHorizon.value.copy(this.fog.color);this.atmosphereZenith.value.setRGB(.008+.067*this.daylight,.015+.295*this.daylight,.048+.642*this.daylight);}
    this.shadeWater();
    this.waterView.value=seaUniforms.seaView.value=this.underwater;seaUniforms.seaTime.value=this.elapsed%8192;seaUniforms.seaSun.value=this.daylight*(1-storm*.92)*(1-weather*.55)*THREE.MathUtils.smoothstep(this.sunDirection.y,.02,.35);this.horizon.visible=this.underwater<.5;
    const sx=Math.round(camera.x/2)*2,sz=Math.round(camera.z/2)*2;this.sun.target.position.set(sx,camera.y-5,sz);this.illuminationDirection.copy(this.sunDirection).multiplyScalar(this.daylight).addScaledVector(this.sunDirection,-(1-this.daylight)).normalize();if(this.worldRevision>=6){const shadow=this.sun.shadow,c=shadow.camera;this.sun.target.position.set(camera.x,camera.y-5,camera.z);snapShadowTarget(this.sun.target.position,this.illuminationDirection,c.right-c.left,c.top-c.bottom,shadow.mapSize.x,shadow.mapSize.y,this.shadowRight,this.shadowUp);}this.sun.position.copy(this.sun.target.position).addScaledVector(this.illuminationDirection,105);this.sky.position.copy(camera);this.horizon.position.set(camera.x,camera.y-28,camera.z);
    if(this.belowGround>0){const left=1-this.belowGround;this.sun.intensity*=left;this.fill.intensity*=.05+.95*left;this.fog.color.multiplyScalar(.02+.98*left);}
    this.sky.material.uniforms.daylight.value=this.daylight;this.sky.material.uniforms.clock.value=this.elapsed;this.ocean.material.uniforms.clock.value=this.elapsed;this.ocean.material.uniforms.daylight.value=this.daylight;this.ocean.material.uniforms.cameraPos.value.copy(camera);this.ocean.material.uniforms.storm.value=storm;this.ocean.material.uniforms.underwater.value=this.underwater;this.horizonMaterials.forEach((m,i)=>{const layer=2-i,basic=m as THREE.MeshBasicMaterial|THREE.MeshLambertMaterial;basic.color.setRGB(.055+this.daylight*(.22+layer*.065),.075+this.daylight*(.30+layer*.06),.12+this.daylight*(.35+layer*.055)).multiplyScalar(.68+layer*.12);if(this.worldRevision>=6){const distanceMist=.28+layer*.16;basic.color.lerp(this.fog.color,distanceMist);}this.mountainTint.setRGB(.07+this.daylight*.10,.08+this.daylight*.12,.12+this.daylight*.16);basic.color.lerp(this.mountainTint,storm*.78);const sunset=(1-this.daylight)*Math.max(0,this.sunDirection.y+.16);basic.color.r+=sunset*.18;if(this.worldRevision>=6)basic.color.lerp(this.skyFogTarget,.16*(1-this.daylight)*.5);if(basic instanceof THREE.MeshLambertMaterial)basic.emissiveIntensity=.08+(1-this.daylight)*.22*(1-storm*.45);if(this.atmosphereCandidate.value===1)basic.color.lerp(this.fog.color,(.18+layer*.13)*(.55+.45*this.daylight));});if(this.landscapeHorizon){this.landscapeHorizonSun.copy(this.sun.color).multiplyScalar(this.sun.intensity*.85);this.landscapeHorizonSky.copy(this.fill.color).multiplyScalar(this.fill.intensity*.42);this.landscapeHorizon.update(this.fog.color,this.sunDirection,this.landscapeHorizonSun,this.landscapeHorizonSky,this.daylight,landscapeHorizonHaze(this.daylight,weather,storm,this.mist.value));}
  }

  /** Strength of the glare around the sun: gone below the horizon, behind clouds and under water. */
  sunGlare():number{const u=this.sky.material.uniforms,cover=Math.max(u.weather.value as number,u.storm.value as number);return this.worldRevision>=6?THREE.MathUtils.smoothstep(this.sunDirection.y,-.03,.05)*(1-THREE.MathUtils.smoothstep(cover,0,.45))*(1-this.underwater):0;}
  get sunTint():THREE.Color{return this.skySun.value;}
  /** Colours of the sky drawn this frame, for surfaces that mirror it. */
  get reflectedSky(){return{horizon:this.skyHorizon.value,zenith:this.skyZenith.value,sun:this.skySun.value,cloudLit:this.skyCloudLit.value,cloudShade:this.skyCloudShade.value};}
  private submergedDepth=0;
  /** Two limits a few centimetres apart: the picture changes once when the eyes pass the surface. */
  /** 0 in the open, 1 deep in a tunnel: neither sun nor sky gets there. */
  /** Sky, sea and mountains on the horizon, not their lights. */
  get backdrop():THREE.Object3D[]{return [this.sky,this.ocean,this.horizon];}
  setBelowGround(v:number,inside=false):void{this.belowGround=v;this.ocean.visible=!inside;}
  private belowGround=0;/** Share of the haze that is left; less only for a flight round the metro. */haze=1;
  setSubmerged(cameraHeight:number,surface=SEA_LEVEL):void{const over=cameraHeight-surface;this.underwaterTarget=this.underwaterTarget>.5?(over>.03?0:1):(over<-.05?1:0);this.submergedDepth=Math.max(0,-over);}
  get submerged(){return{amount:this.underwater,depth:this.submergedDepth};}
  seaHeightAt(x:number,z:number):number{const u=this.ocean.material.uniforms;return drawnSeaAt(x,z,oceanSizeFor(this.terrainSize),{clock:u.clock.value as number,weather:u.weather.value as number,storm:u.storm.value as number,revision6:u.revision6.value as number});}
  /** Uniforms of the waves, for the mouths of rivers that rise and fall with the sea. */
  get seaUniforms(){const {clock,weather,storm,revision6}=this.ocean.material.uniforms;return{clock,weather,storm,revision6,oceanSize:{value:oceanSizeFor(this.terrainSize)}} as Record<'clock'|'weather'|'storm'|'revision6'|'oceanSize',{value:number}>;}
  /** Water takes the light away with depth, red first; the view gets shorter and darker, and at night it is nearly black. */
  private shadeWater():void{
    if(this.underwater<=.001)return;const u=this.underwater,deep=1-Math.exp(-this.submergedDepth/7),day=.10+.90*this.daylight,style=this.style==='vibrant'?1.18:1;
    this.waterFog.setRGB((.055-.043*deep)*style,(.235-.135*deep)*style,(.265-.115*deep)*style).multiplyScalar(day);this.fog.color.lerp(this.waterFog,u);
    this.fog.density=THREE.MathUtils.lerp(this.fog.density,this.worldRevision>=13?.026+.016*deep+.012*(1-this.daylight):.040+.034*deep+.02*(1-this.daylight),u);
    this.sun.intensity*=1-u*(.35+.5*deep);this.fill.intensity*=1-u*(.10+.45*deep);this.sun.color.lerp(this.waterLight,u*.7);this.fill.color.lerp(this.waterLight,u*.75);
  }

  setMist(amount:number):void{this.mist.value=this.worldRevision>=6?THREE.MathUtils.clamp(amount,0,1):0;}

  setWaterQuality(q:EffectQuality):void{this.ocean.material.uniforms.waterDetail.value=q==='low'?.35:q==='medium'?.68:1;}
  setQuality(q:GraphicsQuality):void{
    this.sun.castShadow=q!=='low';const size=q==='ultra'?3072:q==='high'?2048:q==='medium'?1024:768;this.sun.shadow.radius=q==='ultra'?4:q==='high'?3:2;
    if(this.sun.shadow.mapSize.x!==size){this.sun.shadow.mapSize.set(size,size);this.sun.shadow.map?.dispose();this.sun.shadow.map=null;}
    this.applyShadowPreview();
  }
  setShadowSettings(enabled:boolean,quality:ShadowQuality,distance:number):void{
    this.sun.castShadow=enabled;const size=quality==='high'?4096:quality==='medium'?2048:1024,d=Math.max(35,Math.min(120,distance));this.sun.shadow.radius=quality==='high'?4:quality==='medium'?3:2;
    this.sun.shadow.camera.left=this.sun.shadow.camera.bottom=-d;this.sun.shadow.camera.right=this.sun.shadow.camera.top=d;this.sun.shadow.camera.far=Math.max(150,d*3.1);this.sun.shadow.camera.updateProjectionMatrix();
    if(this.sun.shadow.mapSize.x!==size){this.sun.shadow.mapSize.set(size,size);this.sun.shadow.map?.dispose();this.sun.shadow.map=null;}
    this.applyShadowPreview();
  }
  dispose():void{this.disposed=true;this.landscapeHorizon?.dispose();this.landscapeHorizon=undefined;this.sky.geometry.dispose();this.sky.material.dispose();releaseSkyReflection(this.sky.material.uniforms.cloudTex!.value as THREE.Texture);this.skyCloudTex.dispose();this.skyMoonTex.dispose();this.ocean.geometry.dispose();this.ocean.material.dispose();for(const g of this.horizonGeometries)g.dispose();for(const m of this.horizonMaterials)m.dispose();this.scene.remove(this.sky,this.horizon,this.ocean,this.sun,this.sun.target,this.fill);this.sun.shadow.map?.dispose();}
}
