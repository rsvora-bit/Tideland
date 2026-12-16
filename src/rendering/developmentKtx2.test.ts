import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {developmentTextureUploadStatus,MaterialVariantCache,validateCompressedDevelopmentTexture} from './developmentMaterialVariants';
import {parseDevelopmentKtx2Manifest,developmentKtx2Set,developmentKtx2Url,DEVELOPMENT_KTX2_VARIANTS,type Ktx2Variant} from './developmentKtx2Manifest';

const renderer={capabilities:{getMaxAnisotropy:()=>16}} as THREE.WebGLRenderer;
const variants:Ktx2Variant[]=[
  {id:'rock-01',channel:'albedo',resolution:512,encoding:'etc1s',colorSpace:'srgb',semantic:'color',sourceSha256:'a'.repeat(64),sha256:'b'.repeat(64),bytes:100,mipCount:10},
  {id:'rock-01',channel:'normal',resolution:512,encoding:'uastc',colorSpace:'linear',semantic:'normal-rgb-gl',sourceSha256:'c'.repeat(64),sha256:'d'.repeat(64),bytes:100,mipCount:10},
  {id:'rock-01',channel:'roughness',resolution:512,encoding:'etc1s',colorSpace:'linear',semantic:'roughness-scalar',sourceSha256:'e'.repeat(64),sha256:'f'.repeat(64),bytes:100,mipCount:10}
];
const manifest=(records:Ktx2Variant[])=>({schemaVersion:1,variants:records});
// Synthetic mip metadata only; this unit fixture is not encoded KTX2 data.
function compressed(url:string){
  const mipmaps=Array.from({length:10},(_,i)=>({width:512>>i,height:512>>i,data:new Uint8Array(16)}));
  const texture=new THREE.CompressedTexture(mipmaps,512,512,THREE.RGBA_BPTC_Format);
  texture.colorSpace=url.includes('albedo')?THREE.SRGBColorSpace:THREE.LinearSRGBColorSpace;
  vi.spyOn(texture,'dispose');return texture;
}
const flush=()=>new Promise(resolve=>setTimeout(resolve,0));

describe('CP29 KTX2 registry and cache',()=>{
  it('accepts a complete approved-shaped set and rejects partial, duplicate, packed or ETC1S normal variants',()=>{
    expect(parseDevelopmentKtx2Manifest(manifest(variants))).toHaveLength(3);
    expect(()=>parseDevelopmentKtx2Manifest(manifest(variants.slice(0,2)))).toThrow('Incomplete');
    expect(()=>parseDevelopmentKtx2Manifest(manifest([...variants,variants[0]!]))).toThrow('Duplicate');
    expect(()=>parseDevelopmentKtx2Manifest(manifest(variants.map(v=>v.channel==='normal'?{...v,encoding:'etc1s'}:v)))).toThrow('semantics');
    expect(()=>parseDevelopmentKtx2Manifest(manifest(variants.map(v=>v.channel==='roughness'?{...v,semantic:'packed-arm' as Ktx2Variant['semantic']}:v)))).toThrow('semantics');
  });
  it('uses nested archive-safe canonical KTX2 URLs',()=>{
    expect(developmentKtx2Url(variants[0]!,'./')).toBe('./assets/development-island/materials/rock-01/ktx2/albedo-512-etc1s.ktx2');
    expect(new URL(developmentKtx2Url(variants[1]!,'./'),'https://owner.github.io/Tideland/versions/v0.17.0/').pathname).toContain('/versions/v0.17.0/assets/');
  });
  it('does not request compressed maps by default even if registered',async()=>{
    const ktx=vi.fn(async(url:string)=>compressed(url)),webp=vi.fn(async()=>new THREE.Texture());
    const cache=new MaterialVariantCache(renderer,'./',webp,{variants,loadKtx2:ktx});
    const result=await cache.acquire('rock-01',512,2);expect(result.encoding).toBe('webp');expect(ktx).not.toHaveBeenCalled();expect(webp).toHaveBeenCalledTimes(3);result.dispose();await flush();
  });
  it('uses WebP without probing absent KTX2 files',async()=>{
    const ktx=vi.fn(async(url:string)=>compressed(url)),webp=vi.fn(async()=>new THREE.Texture());
    const cache=new MaterialVariantCache(renderer,'./',webp,{variants:[],loadKtx2:ktx});
    const result=await cache.acquire('rock-01',512,2,'prefer-ktx2');
    expect(result.encoding).toBe('webp');expect(result.fallbackReason).toMatch(/No complete/);expect(ktx).not.toHaveBeenCalled();expect(webp).toHaveBeenCalledTimes(3);result.dispose();await flush();
  });
  it('loads one complete compressed set, preserves authored mipmaps, and separates sampler/encoding identities',async()=>{
    const ktx=vi.fn(async(url:string)=>compressed(url)),webp=vi.fn(async()=>new THREE.Texture());
    const cache=new MaterialVariantCache(renderer,'./',webp,{variants,loadKtx2:ktx});
    const [a,b,c,d]=await Promise.all([cache.acquire('rock-01',512,2,'prefer-ktx2'),cache.acquire('rock-01',512,2,'prefer-ktx2'),cache.acquire('rock-01',512,8,'prefer-ktx2'),cache.acquire('rock-01',512,2)]);
    expect(ktx).toHaveBeenCalledTimes(6);expect(webp).toHaveBeenCalledTimes(3);
    expect(a.encoding).toBe('ktx2');expect(a.albedo).toBe(b.albedo);expect(a.albedo).not.toBe(c.albedo);expect(a.albedo).not.toBe(d.albedo);
    expect(a.compressedPayloadBytes).toBe(480);expect(a.memoryEstimateBytes).toBe(480);
    expect(a.albedo.generateMipmaps).toBe(false);expect(a.albedo.colorSpace).toBe(THREE.SRGBColorSpace);expect(a.normal.colorSpace).toBe(THREE.NoColorSpace);
    expect(a.albedo.anisotropy).toBe(2);expect(c.albedo.anisotropy).toBe(8);expect(a.albedo.mipmaps).toHaveLength(10);
    for(const set of [a,b,c,d])set.dispose();await flush();expect(cache.diagnostics()).toEqual({entries:0,references:0,pendingLoads:0,liveTextures:0,createdTextures:9,disposedTextures:9});
  });
  it('releases a partial compressed set and falls back atomically after corrupt or unavailable normal',async()=>{
    const ktx=vi.fn(async(url:string)=>{if(url.includes('normal'))throw new Error('corrupt KTX2');return compressed(url);}),webp=vi.fn(async()=>new THREE.Texture());
    const cache=new MaterialVariantCache(renderer,'./',webp,{variants,loadKtx2:ktx});
    const result=await cache.acquire('rock-01',512,2,'prefer-ktx2');expect(result.encoding).toBe('webp');expect(result.fallbackReason).toBe('corrupt KTX2');expect(ktx).toHaveBeenCalledTimes(2);expect(webp).toHaveBeenCalledTimes(3);expect(result.compressedPayloadBytes).toBe(0);
    result.dispose();await flush();expect(cache.diagnostics()).toEqual({entries:0,references:0,pendingLoads:0,liveTextures:0,createdTextures:4,disposedTextures:4});
  });
  it('rejects uncompressed transcoder fallback and wrong mip metadata',()=>{
    expect(()=>validateCompressedDevelopmentTexture(new THREE.Texture(),variants[0]!)).toThrow('compressed format');
    const t=compressed('albedo');expect(developmentTextureUploadStatus(t)).toMatchObject({gpuCompressed:true,gpuFormat:THREE.RGBA_BPTC_Format,mipCount:10});t.mipmaps.pop();expect(()=>validateCompressedDevelopmentTexture(t,variants[0]!)).toThrow('mip count');t.dispose();
  });
  it('rejects and disposes a pending texture when the cache is closed',async()=>{
    let resolve!:(t:THREE.Texture)=>void;const load=vi.fn(()=>new Promise<THREE.Texture>(r=>{resolve=r;}));
    const cache=new MaterialVariantCache(renderer,'./',load);
    const pending=cache.acquire('rock-01',512,2),rejected=expect(pending).rejects.toThrow('disposed');
    await Promise.resolve();cache.dispose();const t=new THREE.Texture();const dispose=vi.spyOn(t,'dispose');resolve(t);await rejected;await flush();
    expect(dispose).toHaveBeenCalledTimes(1);expect(cache.diagnostics()).toEqual({entries:0,references:0,pendingLoads:0,liveTextures:0,createdTextures:1,disposedTextures:1});
  });
  it('registers expanded ETC1S+UASTC KTX2 sets across all 7 approved families with strict color/normal semantics',()=>{
    expect(DEVELOPMENT_KTX2_VARIANTS).toHaveLength(60);
    for(const familyId of ['rock-face','coast-sand-01','forrest-ground-01','snow-03','pine-bark','wood-planks','corrugated-iron'] as const){
      const set=developmentKtx2Set(DEVELOPMENT_KTX2_VARIANTS,familyId,1024);
      expect(set).toHaveLength(3);
      expect(set!.find(v=>v.channel==='albedo')?.encoding).toBe('etc1s');
      expect(set!.find(v=>v.channel==='normal')?.encoding).toBe('uastc');
      expect(set!.find(v=>v.channel==='roughness')?.encoding).toBe('etc1s');
    }
  });
});
