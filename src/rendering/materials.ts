import {reflectSky} from './skyReflection';
import * as THREE from 'three';
import {rockSurfaceMaps} from '../world/materials';
import {acquireSharedTexture,retainSharedTexture} from './sharedTextureCache';
import {disposeOwnedMaterial} from './resourceOwnership';
export interface WeatherWetnessUniform{value:number}
/** Subtle vertex sway shared by instanced foliage and grass batches. */
export function addInstanceWindResponse(material:THREE.Material,time:{value:number},strength:{value:number},heightScale:number,amplitude:number):void{
  if(material.userData.tidelandWindResponse)return;
  const previousCompile=material.onBeforeCompile,previousCacheKey=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){
    previousCompile.call(this,shader,renderer);
    shader.uniforms.tidelandWindTime=time;shader.uniforms.tidelandWindStrength=strength;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float tidelandWindTime;uniform float tidelandWindStrength;');
    const sway=`#include <begin_vertex>
mat4 windPlace=modelMatrix;
#ifdef USE_INSTANCING
windPlace=modelMatrix*instanceMatrix;
#endif
vec3 windOrigin=windPlace[3].xyz;float windSize=max(.05,length(windPlace[1].xyz)),windWide=max(1e-4,length(windPlace[0].xyz)),windDeep=max(1e-4,length(windPlace[2].xyz));
// A hidden plant has no size at all: dividing by it gave corners that are no numbers and could be drawn as huge triangles.
// The wind blows one way over the island, whichever way a plant is turned. Small plants quiver, big ones sway slowly.
vec3 windAlong=vec3(dot(windPlace[0].xyz/windWide,vec3(.85,0.,.527)),0.,dot(windPlace[2].xyz/windDeep,vec3(.85,0.,.527))),windAside=vec3(dot(windPlace[0].xyz/windWide,vec3(-.527,0.,.85)),0.,dot(windPlace[2].xyz/windDeep,vec3(-.527,0.,.85)));float windTempo=clamp(inversesqrt(windSize),.7,1.4);
float windHash=fract(sin(dot(windOrigin.xz,vec2(127.1,311.7)))*43758.5453);float windPhase=dot(windOrigin.xz,vec2(.031,.027))+windHash*6.2831853;float windGust=.78+windHash*.44;float windHeight=clamp(transformed.y*${heightScale.toFixed(3)},0.,1.);float windWave=sin(tidelandWindTime*1.35*windTempo+windPhase+transformed.y*.17)*tidelandWindStrength*${amplitude.toFixed(3)}*windGust;float windTurn=cos(tidelandWindTime*1.07*windTempo+windPhase*1.31+transformed.y*.11)*.56;transformed+=(windAlong+windAside*windTurn)*windWave*windHeight;float windFront=.5+.5*sin(dot(windOrigin.xz,vec2(.052,.034))-tidelandWindTime*.95)*sin(dot(windOrigin.xz,vec2(-.019,.041))-tidelandWindTime*.31+1.7);float windPush=windFront*windFront*tidelandWindStrength*(.55+tidelandWindStrength*2.6)*${amplitude.toFixed(3)}*windGust*windHeight;transformed+=windAlong*windPush*1.177;transformed.y-=windPush*.22;`;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',sway);
  };
  material.customProgramCacheKey=()=>`${previousCacheKey.call(material)}|tideland-instance-wind-v4-${heightScale.toFixed(3)}-${amplitude.toFixed(3)}`;
  material.userData.tidelandWindResponse=true;material.needsUpdate=true;
}
/** Shadow-depth material with the same instanced wind deformation and cutout inputs as its visible foliage material. */
export function instanceWindDepthMaterial(source:THREE.Material,time:{value:number},strength:{value:number},heightScale:number,amplitude:number):THREE.MeshDepthMaterial {
  const cutout=source as THREE.Material&{map?:THREE.Texture|null;alphaMap?:THREE.Texture|null;alphaToCoverage?:boolean};
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:cutout.map??null,alphaMap:cutout.alphaMap??null,alphaTest:source.alphaTest,side:source.side,alphaToCoverage:cutout.alphaToCoverage??false});
  depth.userData.tidelandWindDepthFor=source.uuid;addInstanceWindResponse(depth,time,strength,heightScale,amplitude);return depth;
}
export interface WoodSurfaceMaps{roughness:THREE.DataTexture;normal:THREE.DataTexture}
/** Linear, tileable maps keep wood color separate from its PBR surface response. */
export function woodSurfaceMaps(seed=4108,size=128):WoodSurfaceMaps{
  const build=()=>{
    let state=seed>>>0;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
    const waves=Array.from({length:11},()=>({x:2+Math.floor(rand()*27),y:Math.floor(rand()*7),phase:rand()*Math.PI*2,amplitude:.018+rand()*.028}));
    const normalData=new Uint8Array(size*size*4),roughData=new Uint8Array(size*size*4),tau=Math.PI*2;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x/size,v=y/size;let dx=0,dy=0,rough=.76;
      for(let i=0;i<waves.length;i++){const wave=waves[i]!,phase=tau*(wave.x*u+wave.y*v)+wave.phase,s=Math.sin(phase),slope=Math.cos(phase)*wave.amplitude*tau;dx+=slope*wave.x;dy+=slope*wave.y;rough+=s*([.004,.006,.009,.012,.016][i%5]!);}
      // Narrow longitudinal grooves follow the vertical wood grain while a small
      // cross-wave bend avoids a perfectly manufactured stripe pattern.
      const nx=-dx*.12,ny=-dy*.12,nz=1,length=Math.hypot(nx,ny,nz),i=(y*size+x)*4;
      normalData[i]=Math.round((nx/length*.5+.5)*255);normalData[i+1]=Math.round((ny/length*.5+.5)*255);normalData[i+2]=Math.round((nz/length*.5+.5)*255);normalData[i+3]=255;
      const value=Math.round(Math.max(.56,Math.min(.94,rough))*255);roughData[i]=roughData[i+1]=roughData[i+2]=value;roughData[i+3]=255;
    }
    return{roughData,normalData};
  };
  let cached:ReturnType<typeof build>|null=null;
  const data=()=>cached??(cached=build());
  const make=(bytes:Uint8Array)=>{const map=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);map.colorSpace=THREE.NoColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(2,1);map.anisotropy=4;map.needsUpdate=true;return map;};
  return{
    roughness:acquireSharedTexture(`rendering:woodSurface:roughness:${seed}:${size}`,()=>make(data().roughData)),
    normal:acquireSharedTexture(`rendering:woodSurface:normal:${seed}:${size}`,()=>make(data().normalData)),
  };
}
export function treeBarkMaterial(map:THREE.Texture,maps:WoodSurfaceMaps,vertexColors=false):THREE.MeshStandardMaterial{
  const material=new THREE.MeshStandardMaterial({map,color:0xb6b4a4,roughness:.97,roughnessMap:maps.roughness,normalMap:maps.normal,normalScale:new THREE.Vector2(.12,.12),vertexColors});
  material.userData.textures=[map,maps.normal,maps.roughness];return material;
}
/** Retain one extra shared reference per map when another material reuses already-acquired wood surface maps. */
export function retainWoodSurfaceMaps(maps:WoodSurfaceMaps):WoodSurfaceMaps{retainSharedTexture(maps.roughness);retainSharedTexture(maps.normal);return maps;}
export interface FabricSurfaceMaps{color:THREE.DataTexture;roughness:THREE.DataTexture;normal:THREE.DataTexture}
export function fabricSurfaceMaps(seed=923,size=128):FabricSurfaceMaps{
  const build=()=>{
    let state=seed>>>0;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
    const patches=Array.from({length:18},()=>({x:rand()*size,y:rand()*size,radius:size*(.035+rand()*.12),amount:rand()*.13})),colorData=new Uint8Array(size*size*4),normalData=new Uint8Array(size*size*4),roughData=new Uint8Array(size*size*4),tau=Math.PI*2;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const offset=(y*size+x)*4,warpX=Math.sin(tau*x/4),warpY=Math.sin(tau*y/4),cross=(Math.pow(Math.abs(warpX),5)+Math.pow(Math.abs(warpY),5))*.5;
      let dirt=0;for(const patch of patches){const dx=Math.min(Math.abs(x-patch.x),size-Math.abs(x-patch.x)),dy=Math.min(Math.abs(y-patch.y),size-Math.abs(y-patch.y)),distance=Math.hypot(dx,dy)/patch.radius;dirt=Math.max(dirt,patch.amount*(1-THREE.MathUtils.smoothstep(distance,.58,1.25)));}
      const dye=THREE.MathUtils.clamp(.91+cross*.075-dirt, .68,1);for(let c=0;c<3;c++)colorData[offset+c]=Math.round(dye*255);colorData[offset+3]=255;
      const nx=-Math.cos(tau*x/4)*.035,ny=-Math.cos(tau*y/4)*.035,length=Math.hypot(nx,ny,1);normalData[offset]=Math.round((nx/length*.5+.5)*255);normalData[offset+1]=Math.round((ny/length*.5+.5)*255);normalData[offset+2]=Math.round((1/length*.5+.5)*255);normalData[offset+3]=255;
      const rough=Math.round(THREE.MathUtils.clamp(.88+cross*.035+dirt*.24,.84,.99)*255);roughData[offset]=roughData[offset+1]=roughData[offset+2]=rough;roughData[offset+3]=255;
    }
    return{colorData,roughData,normalData};
  };
  let cached:ReturnType<typeof build>|null=null;
  const data=()=>cached??(cached=build());
  const make=(bytes:Uint8Array,colorSpace:THREE.ColorSpace)=>{const texture=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);texture.colorSpace=colorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;texture.needsUpdate=true;return texture;};
  return{
    color:acquireSharedTexture(`rendering:fabricSurface:color:${seed}:${size}`,()=>make(data().colorData,THREE.SRGBColorSpace)),
    roughness:acquireSharedTexture(`rendering:fabricSurface:roughness:${seed}:${size}`,()=>make(data().roughData,THREE.NoColorSpace)),
    normal:acquireSharedTexture(`rendering:fabricSurface:normal:${seed}:${size}`,()=>make(data().normalData,THREE.NoColorSpace)),
  };
}
export function fabricMaterial(color:THREE.ColorRepresentation,seed:number,side:THREE.Side=THREE.FrontSide):THREE.MeshStandardMaterial{
  const maps=fabricSurfaceMaps(seed),material=new THREE.MeshStandardMaterial({color,map:maps.color,roughness:.96,roughnessMap:maps.roughness,normalMap:maps.normal,normalScale:new THREE.Vector2(.10,.10),side});
  material.userData.textures=[maps.color,maps.roughness,maps.normal];return material;
}
export interface MetalSurfaceMaps{color:THREE.DataTexture;roughness:THREE.DataTexture;normal:THREE.DataTexture}
/** Fine brushed grain, random tool scratches and roughness breakup for shared salvage metal. */
export function metalSurfaceMaps(seed=5823,size=128):MetalSurfaceMaps{
  const build=()=>{
    let state=seed>>>0;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
    const waves=Array.from({length:14},()=>({x:3+Math.floor(rand()*43),y:Math.floor(rand()*9),phase:rand()*Math.PI*2,amplitude:.006+rand()*.017})),scratches=Array.from({length:26},()=>{const angle=(rand()-.5)*.24;return{x:rand()*size,y:rand()*size,cos:Math.cos(angle),sin:Math.sin(angle),length:5+rand()*37,width:.35+rand()*1.25};}),oxidation=Array.from({length:11},()=>({x:rand()*size,y:rand()*size,rx:size*(.025+rand()*.075),ry:size*(.018+rand()*.052),strength:.18+rand()*.3})),colorData=new Uint8Array(size*size*4),normalData=new Uint8Array(size*size*4),roughData=new Uint8Array(size*size*4),tau=Math.PI*2;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x/size,v=y/size;let dx=0,dy=0,rough=.80,scratch=0,oxide=0;
      for(let i=0;i<waves.length;i++){const wave=waves[i]!,phase=tau*(wave.x*u+wave.y*v)+wave.phase,s=Math.sin(phase),slope=Math.cos(phase)*wave.amplitude*tau;dx+=slope*wave.x;dy+=slope*wave.y;rough+=s*([.005,.008,.012,.018][i%4]!);}
      for(const line of scratches){const ox=x-line.x,oy=y-line.y,along=ox*line.cos+oy*line.sin,across=Math.abs(-ox*line.sin+oy*line.cos);const mask=(1-THREE.MathUtils.smoothstep(across,line.width,line.width+1.8))*THREE.MathUtils.smoothstep(along,-2,1)*(1-THREE.MathUtils.smoothstep(along,line.length-2,line.length+3));scratch=Math.max(scratch,mask);}
      for(const spot of oxidation){const rawX=Math.abs(x-spot.x),rawY=Math.abs(y-spot.y),ox=Math.min(rawX,size-rawX)/spot.rx,oy=Math.min(rawY,size-rawY)/spot.ry,distance=Math.hypot(ox,oy),mask=(1-THREE.MathUtils.smoothstep(distance,.48,1.18))*spot.strength;oxide=Math.max(oxide,mask);}
      rough+=scratch*.11+oxide*.22;const nx=-dx*.11,ny=-dy*.11,nz=1,length=Math.hypot(nx,ny,nz),offset=(y*size+x)*4;normalData[offset]=Math.round((nx/length*.5+.5)*255);normalData[offset+1]=Math.round((ny/length*.5+.5)*255);normalData[offset+2]=Math.round((nz/length*.5+.5)*255);normalData[offset+3]=255;
      const grain=.94+Math.sin(tau*(u*17+v*11)+seed*.017)*.025+Math.sin(tau*(u*31-v*23)+seed*.7)*.025,oxideMix=oxide*.58,color=[grain*(1-oxideMix)+.56*oxideMix,grain*(1-oxideMix)+.29*oxideMix,grain*(1-oxideMix)+.16*oxideMix];for(let channel=0;channel<3;channel++)colorData[offset+channel]=Math.round(THREE.MathUtils.clamp(color[channel]!,0,1)*255);colorData[offset+3]=255;
      const value=Math.round(THREE.MathUtils.clamp(rough,.64,.97)*255);roughData[offset]=roughData[offset+1]=roughData[offset+2]=value;roughData[offset+3]=255;
    }
    return{colorData,roughData,normalData};
  };
  let cached:ReturnType<typeof build>|null=null;
  const data=()=>cached??(cached=build());
  const make=(bytes:Uint8Array,colorSpace:THREE.ColorSpace=THREE.NoColorSpace)=>{const map=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);map.colorSpace=colorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(2,2);map.anisotropy=4;map.needsUpdate=true;return map;};
  return{
    color:acquireSharedTexture(`rendering:metalSurface:color:${seed}:${size}`,()=>make(data().colorData,THREE.SRGBColorSpace)),
    roughness:acquireSharedTexture(`rendering:metalSurface:roughness:${seed}:${size}`,()=>make(data().roughData)),
    normal:acquireSharedTexture(`rendering:metalSurface:normal:${seed}:${size}`,()=>make(data().normalData)),
  };
}
export function metalMaterial(color:number,roughness:number,metalness:number,seed:number):THREE.MeshStandardMaterial{
  const maps=metalSurfaceMaps(seed),material=new THREE.MeshStandardMaterial({color,map:maps.color,roughness,metalness,roughnessMap:maps.roughness,normalMap:maps.normal,normalScale:new THREE.Vector2(.085,.085)});material.userData.textures=[maps.color,maps.roughness,maps.normal];reflectSky(material,'plain-metal','(1.-roughnessFactor)*.8');return material;
}
export type AuthoredSurfaceFamily='weathered-wood'|'oxidized-metal'|'painted-metal'|'salvage-metal';
export function authoredSurfaceFamilyForName(name:string):AuthoredSurfaceFamily|undefined{
  const normalized=name.toLowerCase();
  if(normalized.includes('wood')||normalized.includes('timber')||normalized.includes('grain'))return 'weathered-wood';
  if(normalized.includes('rust')||normalized.includes('corrod')||normalized.includes('corros')||normalized.includes('oxid'))return 'oxidized-metal';
  if(normalized.includes('enamel')||normalized.includes('paint'))return 'painted-metal';
  if(normalized.includes('steel')||normalized.includes('iron')||normalized.includes('metal'))return 'salvage-metal';
  return undefined;
}
/** Reuse a shared Tideland PBR texture family while retaining an authored GLB material's palette and metal response. */
export function materialWithSurfaceFamily(source:THREE.Material,family:THREE.MeshStandardMaterial,familyName:string):THREE.MeshStandardMaterial{
  const material=family.clone();
  // Three.Material.copy JSON-clones userData, which turns Texture entries into
  // plain metadata objects. Restore the live shared map references before the
  // environment's ownership/disposal bookkeeping sees this material, and retain
  // shared refcounts so disposing this cloned material never prematurely frees
  // textures still held by its source family.
  const uniqueTextures=new Set(['map','normalMap','roughnessMap','metalnessMap','bumpMap','alphaMap','aoMap','emissiveMap','lightMap','displacementMap']
    .map(key=>(material as unknown as Record<string,unknown>)[key])
    .filter((value):value is THREE.Texture=>value instanceof THREE.Texture));
  for(const texture of uniqueTextures)retainSharedTexture(texture);
  material.userData.textures=[...uniqueTextures];
  if(source instanceof THREE.MeshStandardMaterial){
    material.color.copy(source.color);material.roughness=Math.max(family.roughness,source.roughness);material.metalness=source.metalness;
    material.side=source.side;material.vertexColors=source.vertexColors;material.transparent=source.transparent;material.opacity=source.opacity;material.alphaTest=source.alphaTest;
  }
  material.name=`${source.name||'Authored surface'} · Tideland ${familyName}`;material.userData.tidelandSurfaceFamily=familyName;
  return material;
}
export function disposeMaterialTextures(material:THREE.Material):void{
  disposeOwnedMaterial(material);
}
/** From this strength on a surface soaks water up. */
const SOAKING_STRENGTH=.6;
export function addWeatherSurfaceResponse(material:THREE.Material,wetness:WeatherWetnessUniform,strength=.72,minRoughness=.46){
  if(material.userData.tidelandWeatherResponse)return;
  const previousCompile=material.onBeforeCompile,previousCacheKey=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){
    previousCompile.call(this,shader,renderer);
    if(shader.fragmentShader.includes('tidelandWeatherWetness'))return;
    shader.uniforms.tidelandWeatherWetness=wetness;
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float tidelandWeatherWetness;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\nfloat tidelandWet=clamp(tidelandWeatherWetness*${strength.toFixed(3)},0.0,1.0);diffuseColor.rgb*=1.0-tidelandWet*.105;`);
    if(shader.fragmentShader.includes('#include <roughnessmap_fragment>'))shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nfloat tidelandPores=roughnessFactor;roughnessFactor=mix(roughnessFactor,max(${minRoughness.toFixed(3)},roughnessFactor*.76),tidelandWet*.72);`);
    // Rough wood and stone soak water up and turn darker; bare metal only shines. Leaves and cloth (lower strength) keep their colour.
    if(strength>=SOAKING_STRENGTH&&shader.fragmentShader.includes('tidelandPores')&&shader.fragmentShader.includes('#include <metalnessmap_fragment>'))shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>\ndiffuseColor.rgb*=1.0-tidelandWet*.42*smoothstep(.35,.9,tidelandPores)*(1.0-metalnessFactor);`);
  };
  material.customProgramCacheKey=()=>`${previousCacheKey.call(material)}|tideland-weather-response-v1-${strength.toFixed(3)}-${minRoughness.toFixed(3)}`;
  material.userData.tidelandWeatherResponse=true;material.userData.tidelandWeatherWetness=wetness;material.needsUpdate=true;
}
export function woodMaterial(color:string){
  const texture=acquireSharedTexture('rendering:wood:grain:42:128x512',()=>{
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=512;const c=canvas.getContext('2d')!;
    c.fillStyle='#969183';c.fillRect(0,0,128,512);let n=42;const rand=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};
    for(let i=0;i<1500;i++){const x=rand()*128,y=rand()*512;c.strokeStyle=`rgba(${rand()>.5?'43,42,37':'220,216,199'},${rand()*.22})`;c.lineWidth=rand()*1.4;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+rand()*5,y+18,x-2,y+40,x+rand()*2,y+rand()*160);c.stroke();}
    for(let i=0;i<8;i++){c.strokeStyle='rgba(44,32,20,.27)';c.lineWidth=1;c.beginPath();c.ellipse(rand()*128,rand()*512,2+rand()*4,10+rand()*16,0,0,Math.PI*2);c.stroke();}
    const created=new THREE.CanvasTexture(canvas);created.colorSpace=THREE.SRGBColorSpace;created.wrapS=created.wrapT=THREE.RepeatWrapping;created.anisotropy=4;
    return created;
  });
  const seed=[...color].reduce((hash,character)=>(Math.imul(hash,31)+character.charCodeAt(0))>>>0,4108),surface=woodSurfaceMaps(seed);
  const material=new THREE.MeshStandardMaterial({color,map:texture,roughness:.84,roughnessMap:surface.roughness,normalMap:surface.normal,normalScale:new THREE.Vector2(.12,.12)});
  material.userData.textures=[texture,surface.roughness,surface.normal];return material;
}
export function stoneMaterial(){
  const t=acquireSharedTexture('rendering:stone:albedo:356:256',()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d')!;let n=356;const rand=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};
    c.fillStyle='#8a887e';c.fillRect(0,0,256,256);
    for(let i=0;i<15000;i++){const v=Math.floor(80+rand()*110);c.fillStyle=`rgba(${v},${v-2},${v-8},${.08+rand()*.18})`;c.fillRect(rand()*256,rand()*256,rand()*9+1,rand()*7+1);}
    const created=new THREE.CanvasTexture(canvas);created.colorSpace=THREE.SRGBColorSpace;created.wrapS=created.wrapT=THREE.RepeatWrapping;created.anisotropy=4;
    return created;
  });
  const detail=rockSurfaceMaps(356,128),material=new THREE.MeshStandardMaterial({color:'#b2ad98',map:t,roughness:.94,roughnessMap:detail.roughness,normalMap:detail.normal,normalScale:new THREE.Vector2(.11,.11)});
  material.userData.textures=[t,detail.roughness,detail.normal];return material;
}
