import * as THREE from 'three';
import type {DevelopmentMaterialId,TextureFiltering,TextureQuality} from '../core/types';
import {APPROVED_KTX2_MATERIAL_IDS,DEVELOPMENT_KTX2_VARIANTS,developmentKtx2Set,developmentKtx2Url,type Ktx2MaterialId,type Ktx2Variant} from './developmentKtx2Manifest';
import type {DevelopmentKtx2Loader} from './developmentKtx2Loader';

export type DevelopmentMaterialEncoding='webp'|'prefer-ktx2';

export type ApprovedDevelopmentMaterial=DevelopmentMaterialId;
export interface MaterialVariantProfile {id:ApprovedDevelopmentMaterial;label:string;directory:string;surface:'rock'|'terrain'|'bark'|'structure'|'equipment';testWorldRockTarget?:'outcrop'|'cliff'|'shore'|'resource';testWorldResourceVariant?:0|1|2;structureSlot?:'wood'|'stone'|'metal';equipmentSlot?:'bedroll'|'lost-pack';tileWidthMeters:number;tileHeightMeters?:number;sourceAspectRatio?:number;availableResolutions:readonly (512|1024|2048|4096)[];extraChannels?:readonly ('ao'|'metalness')[]}
export type DevelopmentTextureSet={id:ApprovedDevelopmentMaterial;quality:TextureQuality;anisotropy:number;albedo:THREE.Texture;normal:THREE.Texture;roughness:THREE.Texture;ao?:THREE.Texture;metalness?:THREE.Texture;memoryEstimateBytes:number;encoding?:'webp'|'ktx2';requestedEncoding?:DevelopmentMaterialEncoding;fallbackReason?:string|null;compressedPayloadBytes?:number;dispose:()=>void};
const channels=['albedo','normal','roughness'] as const;
type MaterialChannel=typeof channels[number]|'ao'|'metalness';
export type DevelopmentWaterFoamId='foam-001'|'foam-003';
export type DevelopmentWaterFoamSet={id:DevelopmentWaterFoamId;quality:512|1024;anisotropy:number;albedo:THREE.Texture;mask:THREE.Texture;tileMeters:3|5;memoryEstimateBytes:number;dispose:()=>void};
export type DevelopmentSurfaceDetailOverlaySet={id:'surface-imperfections-001';quality:512|1024;anisotropy:number;albedo:THREE.Texture;normal:THREE.Texture;mask:THREE.Texture;tileMeters:.5;memoryEstimateBytes:number;dispose:()=>void};
const materialAssetRoot=(baseUrl:string)=>`${baseUrl.endsWith('/')?baseUrl:`${baseUrl}/`}assets/development-island/materials`;
/** Estimate RGBA8 storage including the complete mip chain from decoded map dimensions. */
function estimateRgbaMipChainBytes(texture:THREE.Texture,fallbackResolution:number):number{
  const image=texture.image as {width?:number;height?:number;naturalWidth?:number;naturalHeight?:number;videoWidth?:number;videoHeight?:number}|undefined,rawWidth=Number(image?.naturalWidth||image?.videoWidth||image?.width),rawHeight=Number(image?.naturalHeight||image?.videoHeight||image?.height);
  let width=Number.isFinite(rawWidth)&&rawWidth>0?Math.max(1,Math.floor(rawWidth)):fallbackResolution,height=Number.isFinite(rawHeight)&&rawHeight>0?Math.max(1,Math.floor(rawHeight)):fallbackResolution,pixels=0;
  while(true){pixels+=width*height;if(width===1&&height===1)break;width=Math.max(1,Math.floor(width/2));height=Math.max(1,Math.floor(height/2));}
  return pixels*4;
}
function estimateRgbaTextureSetBytes(textures:readonly THREE.Texture[],fallbackResolution:number):number{return textures.reduce((sum,texture)=>sum+estimateRgbaMipChainBytes(texture,fallbackResolution),0);}
export const DEVELOPMENT_MATERIAL_VARIANTS:Record<ApprovedDevelopmentMaterial,MaterialVariantProfile>={
  'rock-01':{id:'rock-01',label:'Poly Haven · rock_01',directory:'rock-01',surface:'rock',tileWidthMeters:1.5,availableResolutions:[512,1024,2048]},
  'ground-085':{id:'ground-085',label:'ambientCG · Ground085',directory:'ground-085',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024,2048]},
  'grass-001':{id:'grass-001',label:'ambientCG · Grass001',directory:'grass-001',surface:'terrain',tileWidthMeters:1.4,availableResolutions:[512,1024]},
  'ground-056':{id:'ground-056',label:'ambientCG · Ground056 (wet beach sand)',directory:'ground-056',surface:'terrain',tileWidthMeters:1.6,availableResolutions:[512,1024]},
  'bark-014':{id:'bark-014',label:'ambientCG · Bark014',directory:'bark-014',surface:'bark',tileWidthMeters:1.2,tileHeightMeters:1.2,availableResolutions:[512,1024]},
  'rock-boulder-dry':{id:'rock-boulder-dry',label:'Poly Haven · rock_boulder_dry',directory:'rock-boulder-dry',surface:'rock',testWorldRockTarget:'outcrop',tileWidthMeters:1.8,availableResolutions:[512,1024]},
  'rock-face':{id:'rock-face',label:'Poly Haven · rock_face',directory:'rock-face',surface:'rock',testWorldRockTarget:'resource',testWorldResourceVariant:0,tileWidthMeters:2.38,availableResolutions:[512,1024]},
  'mossy-rock':{id:'mossy-rock',label:'Poly Haven · mossy_rock',directory:'mossy-rock',surface:'rock',testWorldRockTarget:'resource',testWorldResourceVariant:1,tileWidthMeters:3,availableResolutions:[512,1024]},
  'seaside-rock':{id:'seaside-rock',label:'Poly Haven · seaside_rock',directory:'seaside-rock',surface:'rock',testWorldRockTarget:'shore',tileWidthMeters:2,availableResolutions:[512,1024]},
  'rock-boulder-cracked':{id:'rock-boulder-cracked',label:'Poly Haven · rock_boulder_cracked',directory:'rock-boulder-cracked',surface:'rock',testWorldRockTarget:'resource',testWorldResourceVariant:2,tileWidthMeters:1.39,availableResolutions:[512,1024]},
  'rock-ground':{id:'rock-ground',label:'Poly Haven · rock_ground',directory:'rock-ground',surface:'rock',tileWidthMeters:2,availableResolutions:[512,1024]},
  'aerial-rocks-02':{id:'aerial-rocks-02',label:'Poly Haven · aerial_rocks_02',directory:'aerial-rocks-02',surface:'terrain',tileWidthMeters:50,availableResolutions:[512,1024]},
  'soil-dirt':{id:'soil-dirt',label:'Poly Haven · dirt',directory:'soil-dirt',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024]},
  'mud-forest':{id:'mud-forest',label:'Poly Haven · mud_forest',directory:'mud-forest',surface:'terrain',tileWidthMeters:2.35,availableResolutions:[512,1024]},
  'forest-floor':{id:'forest-floor',label:'Poly Haven · forest_floor',directory:'forest-floor',surface:'terrain',tileWidthMeters:2.14,availableResolutions:[512,1024]},
  'rock-path':{id:'rock-path',label:'Poly Haven · rock_path',directory:'rock-path',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024]},
  'gravel-ground-01':{id:'gravel-ground-01',label:'Poly Haven · gravel_ground_01',directory:'gravel-ground-01',surface:'terrain',tileWidthMeters:3,availableResolutions:[512,1024]},
  'dirt-aerial-03':{id:'dirt-aerial-03',label:'Poly Haven · dirt_aerial_03',directory:'dirt-aerial-03',surface:'terrain',tileWidthMeters:25,availableResolutions:[512,1024]},
  'sand-01':{id:'sand-01',label:'Poly Haven · sand_01',directory:'sand-01',surface:'terrain',tileWidthMeters:1.5,availableResolutions:[512,1024]},
  'coast-sand-01':{id:'coast-sand-01',label:'Poly Haven · coast_sand_01',directory:'coast-sand-01',surface:'terrain',tileWidthMeters:15,availableResolutions:[512,1024]},
  'aerial-beach-01':{id:'aerial-beach-01',label:'Poly Haven · aerial_beach_01',directory:'aerial-beach-01',surface:'terrain',tileWidthMeters:30,availableResolutions:[512,1024]},
  'sparse-grass':{id:'sparse-grass',label:'Poly Haven · sparse_grass',directory:'sparse-grass',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024]},
  'withered-grass':{id:'withered-grass',label:'Poly Haven · withered_grass',directory:'withered-grass',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024]},
  'grass-path-2':{id:'grass-path-2',label:'Poly Haven · grass_path_2',directory:'grass-path-2',surface:'terrain',tileWidthMeters:1,availableResolutions:[512,1024]},
  'aerial-grass-rock':{id:'aerial-grass-rock',label:'Poly Haven · aerial_grass_rock',directory:'aerial-grass-rock',surface:'terrain',tileWidthMeters:15,availableResolutions:[512,1024]},
  'forrest-ground-01':{id:'forrest-ground-01',label:'Poly Haven · forrest_ground_01',directory:'forrest-ground-01',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024]},
  'snow-02':{id:'snow-02',label:'Poly Haven · snow_02',directory:'snow-02',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024]},
  'snow-03':{id:'snow-03',label:'Poly Haven · snow_03',directory:'snow-03',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024]},
  'snow-field-aerial':{id:'snow-field-aerial',label:'Poly Haven · snow_field_aerial',directory:'snow-field-aerial',surface:'terrain',tileWidthMeters:80,availableResolutions:[512,1024]},
  'pine-bark':{id:'pine-bark',label:'Poly Haven · pine_bark',directory:'pine-bark',surface:'bark',tileWidthMeters:2,tileHeightMeters:2,sourceAspectRatio:1,availableResolutions:[512,1024]},
  'knotted-pine-bark':{id:'knotted-pine-bark',label:'Poly Haven · knotted_pine_bark',directory:'knotted-pine-bark',surface:'bark',tileWidthMeters:1.7,tileHeightMeters:1.7,sourceAspectRatio:1,availableResolutions:[512,1024]},
  'jolcham-oak-bark-01':{id:'jolcham-oak-bark-01',label:'Poly Haven · jolcham_oak_bark_01',directory:'jolcham-oak-bark-01',surface:'bark',tileWidthMeters:1,tileHeightMeters:2,sourceAspectRatio:.5,availableResolutions:[512,1024]},
  'tree-bark-03':{id:'tree-bark-03',label:'Poly Haven · tree_bark_03',directory:'tree-bark-03',surface:'bark',tileWidthMeters:1,tileHeightMeters:1,sourceAspectRatio:1,availableResolutions:[512,1024]},
  'wood-planks':{id:'wood-planks',label:'Poly Haven · wood_planks',directory:'wood-planks',surface:'structure',structureSlot:'wood',tileWidthMeters:1.5,availableResolutions:[512,1024]},
  'raw-wooden-floor-01':{id:'raw-wooden-floor-01',label:'Poly Haven · raw_wooden_floor_01',directory:'raw-wooden-floor-01',surface:'structure',structureSlot:'wood',tileWidthMeters:2,availableResolutions:[512,1024]},
  'wooden-rough-planks':{id:'wooden-rough-planks',label:'Poly Haven · wooden_rough_planks',directory:'wooden-rough-planks',surface:'structure',structureSlot:'wood',tileWidthMeters:2,availableResolutions:[512,1024]},
  'rough-wood':{id:'rough-wood',label:'Poly Haven · rough_wood',directory:'rough-wood',surface:'structure',structureSlot:'wood',tileWidthMeters:.5,availableResolutions:[512,1024]},
  'medieval-wood':{id:'medieval-wood',label:'Poly Haven · medieval_wood',directory:'medieval-wood',surface:'structure',structureSlot:'wood',tileWidthMeters:2,availableResolutions:[512,1024]},
  'worn-planks':{id:'worn-planks',label:'Poly Haven · worn_planks',directory:'worn-planks',surface:'structure',structureSlot:'wood',tileWidthMeters:1.4,availableResolutions:[512,1024]},
  'concrete':{id:'concrete',label:'Poly Haven · concrete',directory:'concrete',surface:'structure',structureSlot:'stone',tileWidthMeters:4,availableResolutions:[512,1024]},
  'concrete-floor':{id:'concrete-floor',label:'Poly Haven · concrete_floor',directory:'concrete-floor',surface:'structure',structureSlot:'stone',tileWidthMeters:2.08,availableResolutions:[512,1024]},
  'damaged-concrete-floor':{id:'damaged-concrete-floor',label:'Poly Haven · damaged_concrete_floor',directory:'damaged-concrete-floor',surface:'structure',structureSlot:'stone',tileWidthMeters:4.5,availableResolutions:[512,1024]},
  'brick-wall-09':{id:'brick-wall-09',label:'Poly Haven · brick_wall_09',directory:'brick-wall-09',surface:'structure',structureSlot:'stone',tileWidthMeters:2.01,availableResolutions:[512,1024]},
  'stone-brick-wall-001':{id:'stone-brick-wall-001',label:'Poly Haven · stone_brick_wall_001',directory:'stone-brick-wall-001',surface:'structure',structureSlot:'stone',tileWidthMeters:2.5,availableResolutions:[512,1024]},
  'corrugated-iron':{id:'corrugated-iron',label:'Poly Haven · corrugated_iron',directory:'corrugated-iron',surface:'structure',structureSlot:'metal',tileWidthMeters:1.12,availableResolutions:[512,1024]},
  'rusty-metal-sheet':{id:'rusty-metal-sheet',label:'Poly Haven · rusty_metal_sheet',directory:'rusty-metal-sheet',surface:'structure',structureSlot:'metal',tileWidthMeters:2,availableResolutions:[512,1024]},
  'rusty-corrugated-iron':{id:'rusty-corrugated-iron',label:'Poly Haven · rusty_corrugated_iron',directory:'rusty-corrugated-iron',surface:'structure',structureSlot:'metal',tileWidthMeters:2,availableResolutions:[512,1024]},
  'blue-metal-plate':{id:'blue-metal-plate',label:'Poly Haven · blue_metal_plate',directory:'blue-metal-plate',surface:'structure',structureSlot:'metal',tileWidthMeters:2.5,availableResolutions:[512,1024]},
  'rust-coarse-01':{id:'rust-coarse-01',label:'Poly Haven · rust_coarse_01',directory:'rust-coarse-01',surface:'structure',structureSlot:'metal',tileWidthMeters:2.2,availableResolutions:[512,1024]},
  'green-metal-rust':{id:'green-metal-rust',label:'Poly Haven · green_metal_rust',directory:'green-metal-rust',surface:'structure',structureSlot:'metal',tileWidthMeters:1,availableResolutions:[512,1024]},
  'metal-plate-03':{id:'metal-plate-03',label:'Poly Haven · metal_plate_03',directory:'metal-plate-03',surface:'structure',structureSlot:'metal',tileWidthMeters:1.8899999856948853,availableResolutions:[512,1024]},
  'rough-linen':{id:'rough-linen',label:'Poly Haven · rough_linen',directory:'rough-linen',surface:'equipment',equipmentSlot:'bedroll',tileWidthMeters:.2707081392676629,tileHeightMeters:.27129998803138733,availableResolutions:[512,1024]},
  'fabric-leather-01':{id:'fabric-leather-01',label:'Poly Haven · fabric_leather_01',directory:'fabric-leather-01',surface:'equipment',equipmentSlot:'lost-pack',tileWidthMeters:.4000000059604645,tileHeightMeters:.40000003576278687,availableResolutions:[512,1024]},
  'ground-025':{id:'ground-025',label:'ambientCG · Ground025',directory:'ground-025',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024],extraChannels:['ao']},
  'ground-061':{id:'ground-061',label:'ambientCG · Ground061',directory:'ground-061',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024],extraChannels:['ao']},
  'ice-002':{id:'ice-002',label:'ambientCG · Ice002',directory:'ice-002',surface:'terrain',tileWidthMeters:2,availableResolutions:[512,1024]},
  'bark-004':{id:'bark-004',label:'ambientCG · Bark004',directory:'bark-004',surface:'bark',tileWidthMeters:1,tileHeightMeters:1,availableResolutions:[512,1024],extraChannels:['ao']},
  'fabric-001':{id:'fabric-001',label:'ambientCG · Fabric001',directory:'fabric-001',surface:'equipment',equipmentSlot:'bedroll',tileWidthMeters:.35,availableResolutions:[512,1024]},
  'rope-003':{id:'rope-003',label:'ambientCG · Rope003',directory:'rope-003',surface:'equipment',equipmentSlot:'lost-pack',tileWidthMeters:.25,availableResolutions:[512,1024]},
  'plastic-018b':{id:'plastic-018b',label:'ambientCG · Plastic018B',directory:'plastic-018b',surface:'equipment',equipmentSlot:'lost-pack',tileWidthMeters:.5,availableResolutions:[512,1024]},
  'metal-037':{id:'metal-037',label:'ambientCG · Metal037',directory:'metal-037',surface:'structure',structureSlot:'metal',tileWidthMeters:1.5,availableResolutions:[512,1024],extraChannels:['metalness']}
};
/** Review every registered, source-verified surface candidate together at the
 * gallery's bounded 512 px resolution. Models, foam masks and detail overlays
 * keep their dedicated selectors. */
export const DEVELOPMENT_MATERIAL_REVIEW_IDS:readonly ApprovedDevelopmentMaterial[]=Object.keys(DEVELOPMENT_MATERIAL_VARIANTS) as ApprovedDevelopmentMaterial[];
type Entry={promise:Promise<THREE.Texture>;refs:number};

// TextureLoader completion is not a GPU upload. Track the renderer's public
// Texture.onUpdate callback for each cache-owned texture and its current version.
const uploadedVersions=new WeakMap<THREE.Texture,number>();
const trackedUploads=new WeakSet<THREE.Texture>();
export function observeDevelopmentTextureUpload(texture:THREE.Texture):void{
  if(trackedUploads.has(texture))return;
  trackedUploads.add(texture);
  const previous=texture.onUpdate;
  texture.onUpdate=()=>{uploadedVersions.set(texture,texture.version);if(previous)Reflect.apply(previous,texture,[texture]);};
  texture.addEventListener('dispose',()=>{uploadedVersions.delete(texture);});
}
export function developmentTextureUploadStatus(texture:THREE.Texture){
  const uploadedVersion=uploadedVersions.get(texture)??null;
  return {version:texture.version,uploadedVersion,uploaded:uploadedVersion===texture.version,gpuCompressed:texture instanceof THREE.CompressedTexture,gpuFormat:texture.format,mipCount:texture instanceof THREE.CompressedTexture?texture.mipmaps.length:0};
}
export const resolveTextureVariantQuality=(requested:TextureQuality,maximum=2048):512|1024|2048=>{const limit=Math.min(2048,requested,maximum);return limit>=2048?2048:limit>=1024?1024:512;};
export const developmentTextureVariantUrl=(id:ApprovedDevelopmentMaterial,channel:MaterialChannel,quality:TextureQuality,baseUrl=import.meta.env.BASE_URL):string=>`${materialAssetRoot(baseUrl)}/${DEVELOPMENT_MATERIAL_VARIANTS[id].directory}/${channel}-${resolveTextureVariantQuality(quality,Math.max(...DEVELOPMENT_MATERIAL_VARIANTS[id].availableResolutions))}.webp`;

/** KTX2 is explicitly opt-in and only complete, approved sets are eligible.
 * A failing or unsupported compressed map releases its whole set before WebP
 * fallback. No silent mixing of source encodings or GPU memory claims. */
export interface MaterialVariantCacheOptions {
  variants?:readonly Ktx2Variant[];
  loadKtx2?:(url:string)=>Promise<THREE.Texture>;
}
export function validateCompressedDevelopmentTexture(texture:THREE.Texture,variant:Ktx2Variant):number{
  if(!(texture instanceof THREE.CompressedTexture))throw new Error('GPU compressed format unavailable');
  // Three's transcoder can return RGBAFormat at runtime even though the
  // CompressedTexture declaration narrows format to CompressedPixelFormat.
  const actualFormat:number=texture.format;
  if([THREE.RGBAFormat,THREE.RGBFormat,THREE.RedFormat,THREE.RGFormat].some(format=>actualFormat===format))throw new Error('GPU compressed format unavailable');
  if(texture.image.width!==variant.resolution||texture.image.height!==variant.resolution||texture.mipmaps.length!==variant.mipCount)throw new Error('KTX2 dimensions or mip count mismatch');
  if(variant.colorSpace==='srgb'?texture.colorSpace!==THREE.SRGBColorSpace:(texture.colorSpace!==THREE.NoColorSpace&&texture.colorSpace!==THREE.LinearSRGBColorSpace))throw new Error('KTX2 color space mismatch');
  let bytes=0;
  for(const [index,mip] of texture.mipmaps.entries()){
    const size=Math.max(1,variant.resolution>>index);
    if(mip.width!==size||mip.height!==size||!mip.data?.byteLength)throw new Error('Invalid KTX2 mip payload');
    bytes+=mip.data.byteLength;
  }
  return bytes;
}
export class MaterialVariantCache {
  private readonly entries=new Map<string,Entry>();
  private readonly liveTextures=new Set<THREE.Texture>();
  private readonly compressedBytes=new WeakMap<THREE.Texture,number>();
  private pendingLoads=0;private createdTextures=0;private disposedTextures=0;
  private closed=false;
  private ktx2Loader?:Promise<DevelopmentKtx2Loader>;
  private readonly loader=new THREE.TextureLoader();
  private readonly loadTexture:(url:string)=>Promise<THREE.Texture>;
  private readonly variants:readonly Ktx2Variant[];
  /** Existing accounting remains separate from unrelated renderer render targets. */
  diagnostics(){return {entries:this.entries.size,references:[...this.entries.values()].reduce((sum,entry)=>sum+entry.refs,0),pendingLoads:this.pendingLoads,liveTextures:this.liveTextures.size,createdTextures:this.createdTextures,disposedTextures:this.disposedTextures};}
  constructor(private readonly renderer:THREE.WebGLRenderer,private readonly baseUrl=import.meta.env.BASE_URL,loadTexture?:(url:string)=>Promise<THREE.Texture>,private readonly options:MaterialVariantCacheOptions={}){
    this.loadTexture=loadTexture??(url=>this.loader.loadAsync(url));this.variants=options.variants??DEVELOPMENT_KTX2_VARIANTS;
  }
  private async loadCompressed(url:string):Promise<THREE.Texture>{
    if(this.options.loadKtx2)return this.options.loadKtx2(url);
    this.ktx2Loader??=import('./developmentKtx2Loader').then(({DevelopmentKtx2Loader})=>new DevelopmentKtx2Loader(this.renderer));
    return (await this.ktx2Loader).load(url);
  }
  private finishDispose():void{
    if(!this.closed||this.pendingLoads!==0||!this.ktx2Loader)return;
    const loader=this.ktx2Loader;this.ktx2Loader=undefined;
    void loader.then(value=>value.dispose()).catch(()=>{});
  }
  private trackedLoad(url:string,id:ApprovedDevelopmentMaterial|null,channel:MaterialChannel|'opacity',anisotropy:number,variant:Ktx2Variant|null):Promise<THREE.Texture>{
    this.pendingLoads++;
    return Promise.resolve().then(()=>variant?this.loadCompressed(url):this.loadTexture(url)).then(texture=>{
      this.liveTextures.add(texture);this.createdTextures++;
      const onDispose=()=>{texture.removeEventListener('dispose',onDispose);if(this.liveTextures.delete(texture))this.disposedTextures++;};
      texture.addEventListener('dispose',onDispose);
      try{
        if(this.closed)throw new Error('Material cache disposed');
        if(variant)this.compressedBytes.set(texture,validateCompressedDevelopmentTexture(texture,variant));
        texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
        const profile=id?DEVELOPMENT_MATERIAL_VARIANTS[id]:null,repeatU=profile?(id==='rock-01'?4/3:profile.surface==='terrain'?2/profile.tileWidthMeters:profile.surface==='structure'?1/profile.tileWidthMeters:1.5/profile.tileWidthMeters):1,repeatV=profile?.surface==='bark'?12.8/(profile.tileHeightMeters??profile.tileWidthMeters):repeatU;texture.repeat.set(repeatU,repeatV);
        texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
        texture.generateMipmaps=!variant;texture.anisotropy=anisotropy;
        texture.colorSpace=channel==='albedo'?THREE.SRGBColorSpace:THREE.NoColorSpace;
        observeDevelopmentTextureUpload(texture);texture.needsUpdate=true;
        return texture;
      }catch(error){texture.dispose();throw error;}
    }).catch(error=>{if(variant)throw error;const detail=error instanceof Error?error.message:typeof error==='string'?error:error?.message??String(error);throw new Error(`Texture load failed for ${url}: ${detail}`,{cause:error});}).finally(()=>{this.pendingLoads--;this.finishDispose();});
  }
  async acquire(id:ApprovedDevelopmentMaterial,quality:TextureQuality,filtering:TextureFiltering,requestedEncoding:DevelopmentMaterialEncoding='webp'):Promise<DevelopmentTextureSet>{
    if(this.closed)throw new Error('Material cache disposed');
    const resolution=resolveTextureVariantQuality(quality,Math.max(...DEVELOPMENT_MATERIAL_VARIANTS[id].availableResolutions)),anisotropy=Math.min(filtering,this.renderer.capabilities.getMaxAnisotropy());
    let fallbackReason:string|null=null;
    if(requestedEncoding==='prefer-ktx2'){
      const variants=(APPROVED_KTX2_MATERIAL_IDS as readonly string[]).includes(id)?developmentKtx2Set(this.variants,id as Ktx2MaterialId,resolution):null;
      if(variants){
        try{return await this.acquireSet(id,resolution,anisotropy,requestedEncoding,variants,null);}
        catch(error){if(this.closed)throw error;fallbackReason=error instanceof Error?error.message:String(error);}
      }else fallbackReason='No complete approved KTX2 set at this resolution';
    }
    return this.acquireSet(id,resolution,anisotropy,requestedEncoding,null,fallbackReason);
  }
  async acquireWaterFoam(id:DevelopmentWaterFoamId,quality:TextureQuality,filtering:TextureFiltering):Promise<DevelopmentWaterFoamSet>{
    if(this.closed)throw new Error('Material cache disposed');
    const tileMeters=id==='foam-001'?3:5,resolution=resolveTextureVariantQuality(quality,1024) as 512|1024,anisotropy=Math.min(filtering,this.renderer.capabilities.getMaxAnisotropy()),directory=id;
    const textures:THREE.Texture[]=[],acquired:{key:string;entry:Entry}[]=[];
    try{
      for(const channel of ['albedo','opacity'] as const){
        if(this.closed)throw new Error('Material cache disposed');
        const url=`${materialAssetRoot(this.baseUrl)}/${directory}/${channel}-${resolution}.webp`,key=`${url}@${anisotropy}`;
        let entry=this.entries.get(key);if(!entry){entry={promise:this.trackedLoad(url,null,channel,anisotropy,null),refs:0};this.entries.set(key,entry);}
        entry.refs++;acquired.push({key,entry});textures.push(await entry.promise);
      }
      if(this.closed)throw new Error('Material cache disposed');
    }catch(error){for(const {key,entry} of acquired)this.releaseEntry(key,entry);throw error;}
    const [albedo,mask]=textures as [THREE.Texture,THREE.Texture];let disposed=false;
    return{id,quality:resolution,anisotropy,albedo,mask,tileMeters,memoryEstimateBytes:estimateRgbaTextureSetBytes(textures,resolution),dispose:()=>{if(disposed)return;disposed=true;for(const {key,entry} of acquired)this.releaseEntry(key,entry);}};
  }
  async acquireSurfaceDetailOverlay(quality:TextureQuality,filtering:TextureFiltering):Promise<DevelopmentSurfaceDetailOverlaySet>{
    if(this.closed)throw new Error('Material cache disposed');
    const id='surface-imperfections-001',resolution=resolveTextureVariantQuality(quality,1024) as 512|1024,anisotropy=Math.min(filtering,this.renderer.capabilities.getMaxAnisotropy()),textures:THREE.Texture[]=[],acquired:{key:string;entry:Entry}[]=[];
    try{
      for(const channel of ['albedo','normal','opacity'] as const){
        if(this.closed)throw new Error('Material cache disposed');
        const url=`${materialAssetRoot(this.baseUrl)}/${id}/${channel}-${resolution}.webp`,key=`${url}@${anisotropy}`;
        let entry=this.entries.get(key);if(!entry){entry={promise:this.trackedLoad(url,null,channel,anisotropy,null),refs:0};this.entries.set(key,entry);}
        entry.refs++;acquired.push({key,entry});textures.push(await entry.promise);
      }
      if(this.closed)throw new Error('Material cache disposed');
    }catch(error){for(const {key,entry} of acquired)this.releaseEntry(key,entry);throw error;}
    const [albedo,normal,mask]=textures as [THREE.Texture,THREE.Texture,THREE.Texture];let disposed=false;
    return{id,quality:resolution,anisotropy,albedo,normal,mask,tileMeters:.5,memoryEstimateBytes:estimateRgbaTextureSetBytes(textures,resolution),dispose:()=>{if(disposed)return;disposed=true;for(const {key,entry} of acquired)this.releaseEntry(key,entry);}};
  }
  private async acquireSet(id:ApprovedDevelopmentMaterial,resolution:512|1024|2048,anisotropy:number,requestedEncoding:DevelopmentMaterialEncoding,variants:Ktx2Variant[]|null,fallbackReason:string|null):Promise<DevelopmentTextureSet>{
    const textures:THREE.Texture[]=[],acquired:{key:string;entry:Entry}[]=[],requestedChannels:readonly MaterialChannel[]=variants?channels:[...channels,...(DEVELOPMENT_MATERIAL_VARIANTS[id].extraChannels??[])];
    try{
      for(const [index,channel] of requestedChannels.entries()){
        if(this.closed)throw new Error('Material cache disposed');
        const variant=variants?.[index]??null;
        const url=variant?developmentKtx2Url(variant,this.baseUrl):developmentTextureVariantUrl(id,channel,resolution,this.baseUrl);
        const key=`${url}@${anisotropy}`;
        let entry=this.entries.get(key);
        if(!entry){entry={promise:this.trackedLoad(url,id,channel,anisotropy,variant),refs:0};this.entries.set(key,entry);}
        entry.refs++;acquired.push({key,entry});textures.push(await entry.promise);
      }
      if(this.closed)throw new Error('Material cache disposed');
    }catch(error){for(const {key,entry} of acquired)this.releaseEntry(key,entry);throw error;}
    const [albedo,normal,roughness,...optional]=textures as [THREE.Texture,THREE.Texture,THREE.Texture,...THREE.Texture[]],extraChannels=variants?[]:[...(DEVELOPMENT_MATERIAL_VARIANTS[id].extraChannels??[])],extras=Object.fromEntries(extraChannels.map((channel,index)=>[channel,optional[index]])) as {ao?:THREE.Texture;metalness?:THREE.Texture};
    const compressedPayloadBytes=variants?textures.reduce((sum,texture)=>sum+(this.compressedBytes.get(texture)??0),0):0;
    let disposed=false;
    return{id,quality:resolution,anisotropy,albedo,normal,roughness,...extras,encoding:variants?'ktx2':'webp',requestedEncoding,fallbackReason,compressedPayloadBytes,memoryEstimateBytes:variants?compressedPayloadBytes:estimateRgbaTextureSetBytes(textures,resolution),dispose:()=>{if(disposed)return;disposed=true;for(const {key,entry} of acquired)this.releaseEntry(key,entry);}};
  }
  get textureCount():number{return this.entries.size;}
  private releaseEntry(key:string,entry:Entry):void{
    if(this.entries.get(key)!==entry)return;
    entry.refs=Math.max(0,entry.refs-1);
    if(entry.refs===0){this.entries.delete(key);void entry.promise.then(texture=>texture.dispose()).catch(()=>{});}
  }
  dispose():void{
    if(this.closed)return;this.closed=true;
    for(const entry of this.entries.values())void entry.promise.then(texture=>{if(this.liveTextures.has(texture))texture.dispose();}).catch(()=>{});
    this.entries.clear();this.finishDispose();
  }
}

export function candidateMaterial(textures:DevelopmentTextureSet):THREE.MeshStandardMaterial{
  const profile=DEVELOPMENT_MATERIAL_VARIANTS[textures.id];
  // Construction meshes do not carry vertex/instance colors. Enabling USE_COLOR
  // without a color attribute compiles a black surface in WebGL. World rock,
  // terrain alpha and instanced bark use those attributes and retain them.
  const material=new THREE.MeshStandardMaterial({name:`${profile.label} · ${textures.quality}px`,color:0xffffff,map:textures.albedo,normalMap:textures.normal,roughnessMap:textures.roughness,aoMap:textures.ao,aoMapIntensity:textures.ao ? .5 : 1,metalnessMap:textures.metalness,roughness:1,metalness:textures.metalness?1:profile.structureSlot==='metal'?.78:0,normalScale:new THREE.Vector2(.65,.65),vertexColors:profile.surface!=='structure'&&profile.surface!=='equipment',side:profile.surface==='terrain'?THREE.DoubleSide:THREE.FrontSide,polygonOffset:profile.surface==='terrain',polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  material.userData.developmentTextureSet=textures;
  if(profile.surface==='terrain')applyTerrainMacroVariation(material);
  return material;
}

/** Add restrained world-space color breakup to isolated terrain candidates.
 * It changes only low-frequency albedo, leaving provider texture, UV scale,
 * normals, roughness, terrain geometry and ordinary-world materials intact. */
function applyTerrainMacroVariation(material:THREE.MeshStandardMaterial):void{
  const compile=material.onBeforeCompile,cacheKey=material.customProgramCacheKey.bind(material);
  material.onBeforeCompile=function(shader,renderer){
    Reflect.apply(compile,this,[shader,renderer]);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTidelandTerrainWorldPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTidelandTerrainWorldPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vTidelandTerrainWorldPosition;\nfloat tidelandTerrainHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}\nfloat tidelandTerrainNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(tidelandTerrainHash(i),tidelandTerrainHash(i+vec2(1.0,0.0)),f.x),mix(tidelandTerrainHash(i+vec2(0.0,1.0)),tidelandTerrainHash(i+vec2(1.0,1.0)),f.x),f.y);}`).replace('#include <map_fragment>','#include <map_fragment>\nfloat tidelandTerrainMacro=0.72*tidelandTerrainNoise(vTidelandTerrainWorldPosition.xz*0.055)+0.28*tidelandTerrainNoise(vTidelandTerrainWorldPosition.xz*0.19);diffuseColor.rgb*=0.94+0.12*tidelandTerrainMacro;');
  };
  material.customProgramCacheKey=()=>`${cacheKey()}|tideland-terrain-macro-v1`;
  material.userData.tidelandTerrainMacroVariation='world-space-albedo-v1';material.needsUpdate=true;
}

const detailOverlayOriginals=new WeakMap<THREE.MeshStandardMaterial,{compile:THREE.Material['onBeforeCompile'];cacheKey:()=>string}>();
export function applyDevelopmentSurfaceDetailOverlay(material:THREE.MeshStandardMaterial,baseId:ApprovedDevelopmentMaterial,overlay:DevelopmentSurfaceDetailOverlaySet|null):void{
  let original=detailOverlayOriginals.get(material);
  if(!original){original={compile:material.onBeforeCompile,cacheKey:material.customProgramCacheKey.bind(material)};detailOverlayOriginals.set(material,original);}
  if(!overlay){material.onBeforeCompile=original.compile;material.customProgramCacheKey=original.cacheKey;material.userData.developmentSurfaceDetailOverlay=null;material.needsUpdate=true;detailOverlayOriginals.delete(material);return;}
  const repeat=DEVELOPMENT_MATERIAL_VARIANTS[baseId].tileWidthMeters/overlay.tileMeters,previousCompile=original.compile;
  material.onBeforeCompile=function(shader,renderer){
    Reflect.apply(previousCompile,this,[shader,renderer]);
    shader.uniforms.tidelandDetailAlbedo={value:overlay.albedo};shader.uniforms.tidelandDetailNormal={value:overlay.normal};shader.uniforms.tidelandDetailMask={value:overlay.mask};
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tidelandDetailAlbedo;uniform sampler2D tidelandDetailNormal;uniform sampler2D tidelandDetailMask;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\nfloat tidelandDetailWeight=texture2D(tidelandDetailMask,vMapUv*${repeat.toFixed(5)}).r*.12;vec3 tidelandDetailColor=texture2D(tidelandDetailAlbedo,vMapUv*${repeat.toFixed(5)}).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*tidelandDetailColor,tidelandDetailWeight);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\nvec3 tidelandDetailN=texture2D(tidelandDetailNormal,vNormalMapUv*${repeat.toFixed(5)}).xyz*2.-1.;normal=normalize(normal+(tbn*tidelandDetailN-normal)*texture2D(tidelandDetailMask,vNormalMapUv*${repeat.toFixed(5)}).r*.10);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,max(.28,roughnessFactor*.84),texture2D(tidelandDetailMask,vMapUv*${repeat.toFixed(5)}).r*.12);`);
  };
  material.customProgramCacheKey=()=>`${original!.cacheKey()}|tideland-detail-overlay-v1-${baseId}`;material.userData.developmentSurfaceDetailOverlay=overlay.id;material.needsUpdate=true;
}
