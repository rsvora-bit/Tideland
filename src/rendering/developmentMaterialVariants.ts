import * as THREE from 'three';
import type {TextureFiltering,TextureQuality} from '../core/types';

export type ApprovedDevelopmentMaterial='rock-01'|'ground-085';
export interface MaterialVariantProfile {id:string;label:string;directory:string;availableResolutions:readonly (512|1024|2048|4096)[]}
export type DevelopmentTextureSet={id:ApprovedDevelopmentMaterial;quality:TextureQuality;anisotropy:number;albedo:THREE.Texture;normal:THREE.Texture;roughness:THREE.Texture;memoryEstimateBytes:number;dispose:()=>void};
const channels=['albedo','normal','roughness'] as const;
const materialAssetRoot=(baseUrl:string)=>`${baseUrl.endsWith('/')?baseUrl:`${baseUrl}/`}assets/development-island/materials`;
export const DEVELOPMENT_MATERIAL_VARIANTS:Record<ApprovedDevelopmentMaterial,MaterialVariantProfile>={
  'rock-01':{id:'rock-01',label:'Poly Haven · rock_01',directory:'rock-01',availableResolutions:[512,1024,2048]},
  'ground-085':{id:'ground-085',label:'ambientCG · Ground085',directory:'ground-085',availableResolutions:[512,1024,2048]}
};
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
  return {version:texture.version,uploadedVersion,uploaded:uploadedVersion===texture.version};
}
export const resolveTextureVariantQuality=(requested:TextureQuality,maximum=2048):512|1024|2048=>{const limit=Math.min(2048,requested,maximum);return limit>=2048?2048:limit>=1024?1024:512;};
export const developmentTextureVariantUrl=(id:ApprovedDevelopmentMaterial,channel:typeof channels[number],quality:TextureQuality,baseUrl=import.meta.env.BASE_URL):string=>`${materialAssetRoot(baseUrl)}/${DEVELOPMENT_MATERIAL_VARIANTS[id].directory}/${channel}-${resolveTextureVariantQuality(quality)}.webp`;

/** Shared direct-file variant cache. Each quality resolves a distinct URL; no full-size source is downloaded then scaled at runtime. */
export class MaterialVariantCache {
  private readonly entries=new Map<string,Entry>();
  private readonly liveTextures=new Set<THREE.Texture>();
  private pendingLoads=0;private createdTextures=0;private disposedTextures=0;
  /** Cache-owned resource accounting, separate from unrelated renderer render targets. */
  diagnostics(){return {entries:this.entries.size,references:[...this.entries.values()].reduce((sum,entry)=>sum+entry.refs,0),pendingLoads:this.pendingLoads,liveTextures:this.liveTextures.size,createdTextures:this.createdTextures,disposedTextures:this.disposedTextures};}
  private trackedLoad(url:string):Promise<THREE.Texture>{
    this.pendingLoads++;
    return Promise.resolve().then(()=>this.loadTexture(url)).then(texture=>{
      this.liveTextures.add(texture);this.createdTextures++;
      const onDispose=()=>{texture.removeEventListener('dispose',onDispose);if(this.liveTextures.delete(texture))this.disposedTextures++;};
      texture.addEventListener('dispose',onDispose);return texture;
    }).finally(()=>{this.pendingLoads--;});
  }
  private readonly loader=new THREE.TextureLoader();
  private readonly loadTexture:(url:string)=>Promise<THREE.Texture>;
  constructor(private readonly renderer:THREE.WebGLRenderer,private readonly baseUrl=import.meta.env.BASE_URL,loadTexture?:(url:string)=>Promise<THREE.Texture>){this.loadTexture=loadTexture??(url=>this.loader.loadAsync(url));}
  async acquire(id:ApprovedDevelopmentMaterial,quality:TextureQuality,filtering:TextureFiltering):Promise<DevelopmentTextureSet>{
    const resolution=resolveTextureVariantQuality(quality),anisotropy=Math.min(filtering,this.renderer.capabilities.getMaxAnisotropy());
    // Sampler state belongs to the THREE.Texture instance. Include effective anisotropy
    // so concurrent profiles cannot mutate each other's texture filtering.
    const keys=channels.map(channel=>`${id}/${channel}-${resolution}@${anisotropy}`);
    const textures:THREE.Texture[]=[],acquired:string[]=[];
    try{
      for(const [index,key] of keys.entries()){let entry=this.entries.get(key);if(!entry){entry={promise:this.trackedLoad(developmentTextureVariantUrl(id,channels[index]!,resolution,this.baseUrl)),refs:0};this.entries.set(key,entry);}entry.refs++;acquired.push(key);textures.push(await entry.promise);}
    }catch(error){for(const key of acquired)this.releaseKey(key);throw error;}
    const [albedo,normal,roughness]=textures as [THREE.Texture,THREE.Texture,THREE.Texture];
    for(const texture of textures){texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(id==='rock-01'?4/3:1,id==='rock-01'?4/3:1);texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.anisotropy=anisotropy;observeDevelopmentTextureUpload(texture);texture.needsUpdate=true;}
    albedo.colorSpace=THREE.SRGBColorSpace;normal.colorSpace=THREE.NoColorSpace;roughness.colorSpace=THREE.NoColorSpace;
    let disposed=false;
    return{id,quality:resolution,anisotropy,albedo,normal,roughness,memoryEstimateBytes:Math.ceil(resolution*resolution*4*4/3*3),dispose:()=>{if(disposed)return;disposed=true;keys.forEach(key=>this.releaseKey(key));}};
  }
  get textureCount():number{return this.entries.size;}
  private releaseKey(key:string):void{const entry=this.entries.get(key);if(!entry)return;entry.refs=Math.max(0,entry.refs-1);if(entry.refs===0){this.entries.delete(key);void entry.promise.then(texture=>texture.dispose()).catch(()=>{});}}
  dispose():void{for(const entry of this.entries.values())void entry.promise.then(texture=>texture.dispose()).catch(()=>{});this.entries.clear();}
}

export function candidateMaterial(textures:DevelopmentTextureSet):THREE.MeshStandardMaterial{
  const material=new THREE.MeshStandardMaterial({name:`${DEVELOPMENT_MATERIAL_VARIANTS[textures.id].label} · ${textures.quality}px`,color:0xffffff,map:textures.albedo,normalMap:textures.normal,roughnessMap:textures.roughness,roughness:1,normalScale:new THREE.Vector2(.65,.65),vertexColors:true});
  material.userData.developmentTextureSet=textures;return material;
}
