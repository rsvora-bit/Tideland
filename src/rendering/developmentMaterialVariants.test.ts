import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {applyDevelopmentSurfaceDetailOverlay,candidateMaterial,developmentTextureVariantUrl,MaterialVariantCache,resolveTextureVariantQuality} from './developmentMaterialVariants';
import {applyAnisotropicFiltering} from './textureFiltering';

describe('approved Development Island texture variants',()=>{
  it('caps the prototype at the largest available approved map without upscaling',()=>{
    expect([512,1024,2048,4096].map(value=>resolveTextureVariantQuality(value as 512|1024|2048|4096))).toEqual([512,1024,2048,2048]);
  });
  it('resolves each quality to its own file so Low never requests a 2K map',()=>{
    expect(developmentTextureVariantUrl('rock-01','albedo',512)).toContain('/rock-01/albedo-512.webp');
    expect(developmentTextureVariantUrl('ground-085','normal',1024)).toContain('/ground-085/normal-1024.webp');
    expect(developmentTextureVariantUrl('grass-001','albedo',2048)).toContain('/grass-001/albedo-1024.webp');
    expect(developmentTextureVariantUrl('ground-056','normal',512)).toContain('/ground-056/normal-512.webp');
    expect(developmentTextureVariantUrl('bark-014','albedo',2048)).toContain('/bark-014/albedo-1024.webp');
    expect(developmentTextureVariantUrl('rock-01','roughness',4096)).toContain('/rock-01/roughness-2048.webp');
  });
  it('resolves approved equipment variants at source-derived dimensions and disables unavailable vertex colors',async()=>{
    expect(developmentTextureVariantUrl('rough-linen','albedo',512,'./')).toBe('./assets/development-island/materials/rough-linen/albedo-512.webp');
    expect(developmentTextureVariantUrl('fabric-leather-01','normal',1024,'./')).toBe('./assets/development-island/materials/fabric-leather-01/normal-1024.webp');
    const renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer;
    const cache=new MaterialVariantCache(renderer,'./',async url=>{const texture=new THREE.Texture();texture.image={width:url.includes('512')?512:1024,height:url.includes('512')?512:1024};return texture;});
    const [linen,leather]=await Promise.all([cache.acquire('rough-linen',1024,8),cache.acquire('fabric-leather-01',512,8)]);
    expect(linen.quality).toBe(1024);expect(leather.quality).toBe(512);
    expect(linen.albedo.repeat.x).toBeCloseTo(1.5/.2707081392676629);expect(leather.albedo.repeat.x).toBeCloseTo(1.5/.4000000059604645);
    expect(candidateMaterial(linen).vertexColors).toBe(false);expect(candidateMaterial(leather).vertexColors).toBe(false);
    const equipmentKtx2=await cache.acquire('rough-linen',1024,8,'prefer-ktx2');expect(equipmentKtx2.encoding).toBe('webp');expect(equipmentKtx2.fallbackReason).toBe('No complete approved KTX2 set at this resolution');equipmentKtx2.dispose();
    linen.dispose();leather.dispose();cache.dispose();
  });
  it('caps owner-selected 1K rock maps at their real source resolution for High and Ultra',async()=>{
    expect([512,1024,2048,4096].map(value=>resolveTextureVariantQuality(value as 512|1024|2048|4096,1024))).toEqual([512,1024,1024,1024]);
    expect(developmentTextureVariantUrl('rock-face','normal',2048)).toContain('/rock-face/normal-1024.webp');
    const renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer;
    const cache=new MaterialVariantCache(renderer,'./',async url=>{expect(url).toContain('-1024.webp');const texture=new THREE.Texture();texture.image={width:1024,height:1024};return texture;});
    const set=await cache.acquire('rock-face',2048,8);expect(set.quality).toBe(1024);expect(set.albedo.image.width).toBe(1024);set.dispose();cache.dispose();
  });
  it('uses only source-derived 512/1024 terrain maps and preserves physical tile scale',async()=>{
    expect(['soil-dirt','mud-forest','forest-floor','rock-path','gravel-ground-01','dirt-aerial-03','sand-01','coast-sand-01','aerial-beach-01','sparse-grass','withered-grass','grass-path-2','aerial-grass-rock','forrest-ground-01','snow-02','snow-03','snow-field-aerial'].map(id=>developmentTextureVariantUrl(id as 'soil-dirt','normal',2048,'./'))).toEqual([
      './assets/development-island/materials/soil-dirt/normal-1024.webp',
      './assets/development-island/materials/mud-forest/normal-1024.webp',
      './assets/development-island/materials/forest-floor/normal-1024.webp',
      './assets/development-island/materials/rock-path/normal-1024.webp',
      './assets/development-island/materials/gravel-ground-01/normal-1024.webp',
      './assets/development-island/materials/dirt-aerial-03/normal-1024.webp',
      './assets/development-island/materials/sand-01/normal-1024.webp',
      './assets/development-island/materials/coast-sand-01/normal-1024.webp',
      './assets/development-island/materials/aerial-beach-01/normal-1024.webp',
      './assets/development-island/materials/sparse-grass/normal-1024.webp',
      './assets/development-island/materials/withered-grass/normal-1024.webp',
      './assets/development-island/materials/grass-path-2/normal-1024.webp',
      './assets/development-island/materials/aerial-grass-rock/normal-1024.webp',
      './assets/development-island/materials/forrest-ground-01/normal-1024.webp',
      './assets/development-island/materials/snow-02/normal-1024.webp',
      './assets/development-island/materials/snow-03/normal-1024.webp',
      './assets/development-island/materials/snow-field-aerial/normal-1024.webp'
    ]);
    const renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer;
    const cache=new MaterialVariantCache(renderer,'./',async()=>{const texture=new THREE.Texture();texture.image={width:1024,height:1024};return texture;});
    const [dirt,mud,forest,rockPath,gravel,aerialDirt,sand,coastSand,aerialBeach,sparseGrass,witheredGrass,grassPath,aerialGrass,forrestGround,snow02,snow03,snowAerial]=await Promise.all(['soil-dirt','mud-forest','forest-floor','rock-path','gravel-ground-01','dirt-aerial-03','sand-01','coast-sand-01','aerial-beach-01','sparse-grass','withered-grass','grass-path-2','aerial-grass-rock','forrest-ground-01','snow-02','snow-03','snow-field-aerial'].map(id=>cache.acquire(id as 'soil-dirt',2048,8)));
    expect(dirt.quality).toBe(1024);expect(mud.quality).toBe(1024);expect(forest.quality).toBe(1024);
    expect(dirt.albedo.repeat.x).toBeCloseTo(1);expect(mud.albedo.repeat.x).toBeCloseTo(2/2.35);expect(forest.albedo.repeat.x).toBeCloseTo(2/2.14);
    expect(rockPath.albedo.repeat.x).toBeCloseTo(1);expect(gravel.albedo.repeat.x).toBeCloseTo(2/3);expect(aerialDirt.albedo.repeat.x).toBeCloseTo(2/25);
    expect(sand.albedo.repeat.x).toBeCloseTo(2/1.5);expect(coastSand.albedo.repeat.x).toBeCloseTo(2/15);expect(aerialBeach.albedo.repeat.x).toBeCloseTo(2/30);
    expect(sparseGrass.albedo.repeat.x).toBeCloseTo(1);expect(witheredGrass.albedo.repeat.x).toBeCloseTo(1);expect(grassPath.albedo.repeat.x).toBeCloseTo(2);expect(aerialGrass.albedo.repeat.x).toBeCloseTo(2/15);expect(forrestGround.albedo.repeat.x).toBeCloseTo(1);
    expect(snow02.albedo.repeat.x).toBeCloseTo(1);expect(snow03.albedo.repeat.x).toBeCloseTo(1);expect(snowAerial.albedo.repeat.x).toBeCloseTo(2/80);
    dirt.dispose();mud.dispose();forest.dispose();rockPath.dispose();gravel.dispose();aerialDirt.dispose();sand.dispose();coastSand.dispose();aerialBeach.dispose();sparseGrass.dispose();witheredGrass.dispose();grassPath.dispose();aerialGrass.dispose();forrestGround.dispose();snow02.dispose();snow03.dispose();snowAerial.dispose();cache.dispose();
  });
  it('resolves new approved rock and aerial-rock maps with their source physical scales',async()=>{
    expect(developmentTextureVariantUrl('rock-ground','normal',2048,'./')).toBe('./assets/development-island/materials/rock-ground/normal-1024.webp');
    expect(developmentTextureVariantUrl('aerial-rocks-02','albedo',1024,'./')).toBe('./assets/development-island/materials/aerial-rocks-02/albedo-1024.webp');
    const renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer;
    const cache=new MaterialVariantCache(renderer,'./',async()=>{const texture=new THREE.Texture();texture.image={width:1024,height:1024};return texture;});
    const [rock,aerial]=await Promise.all([cache.acquire('rock-ground',2048,8),cache.acquire('aerial-rocks-02',1024,8)]);
    expect(rock.quality).toBe(1024);expect(rock.albedo.repeat.x).toBeCloseTo(.75);
    expect(aerial.quality).toBe(1024);expect(aerial.albedo.repeat.x).toBeCloseTo(.04);
    rock.dispose();aerial.dispose();cache.dispose();
  });
  it('loads the approved ambientCG scale-override PBR maps through the shared cache',async()=>{
    expect(developmentTextureVariantUrl('ground-025','ao',1024,'./')).toBe('./assets/development-island/materials/ground-025/ao-1024.webp');
    expect(developmentTextureVariantUrl('metal-037','metalness',512,'./')).toBe('./assets/development-island/materials/metal-037/metalness-512.webp');
    const requested:string[]=[],renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer;
    const cache=new MaterialVariantCache(renderer,'./',async url=>{requested.push(url);const texture=new THREE.Texture();texture.image={width:url.includes('512')?512:1024,height:url.includes('512')?512:1024};return texture;});
    const [ground,metal]=await Promise.all([cache.acquire('ground-025',1024,8),cache.acquire('metal-037',512,4)]);
    expect(requested).toHaveLength(8);expect(ground.ao?.image.width).toBe(1024);expect(metal.metalness?.image.width).toBe(512);
    expect(ground.albedo.repeat.x).toBeCloseTo(1);expect(metal.albedo.repeat.x).toBeCloseTo(1/1.5);
    const groundMaterial=candidateMaterial(ground),metalMaterial=candidateMaterial(metal);
    expect(groundMaterial.aoMap).toBe(ground.ao);expect(metalMaterial.metalnessMap).toBe(metal.metalness);expect(metalMaterial.metalness).toBe(1);
    expect(ground.memoryEstimateBytes).toBeGreaterThan(1024*1024*4*4/3*3);groundMaterial.dispose();metalMaterial.dispose();ground.dispose();metal.dispose();cache.dispose();
  });
  it('loads both approved foam mask sets through the shared ref-counted cache',async()=>{
    const requested:string[]=[],renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer;
    const cache=new MaterialVariantCache(renderer,'./',async url=>{requested.push(url);const texture=new THREE.Texture();texture.image={width:url.includes('512')?512:1024,height:url.includes('512')?512:1024};return texture;});
    const [primary,secondary]=await Promise.all([cache.acquireWaterFoam('foam-001',2048,16),cache.acquireWaterFoam('foam-003',512,4)]);
    expect(primary.quality).toBe(1024);expect(primary.tileMeters).toBe(3);expect(secondary.quality).toBe(512);expect(secondary.tileMeters).toBe(5);
    expect(requested.slice().sort()).toEqual(['./assets/development-island/materials/foam-001/albedo-1024.webp','./assets/development-island/materials/foam-001/opacity-1024.webp','./assets/development-island/materials/foam-003/albedo-512.webp','./assets/development-island/materials/foam-003/opacity-512.webp'].sort());
    expect(primary.albedo.colorSpace).toBe(THREE.SRGBColorSpace);expect(primary.mask.colorSpace).toBe(THREE.NoColorSpace);expect(cache.diagnostics().entries).toBe(4);
    primary.dispose();secondary.dispose();await new Promise(resolve=>setTimeout(resolve,0));expect(cache.diagnostics().entries).toBe(0);cache.dispose();
  });
  it('uses SurfaceImperfections as a bounded detail overlay on a selected PBR material',async()=>{
    const renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer,cache=new MaterialVariantCache(renderer,'./',async url=>{const texture=new THREE.Texture();texture.image={width:url.includes('512')?512:1024,height:url.includes('512')?512:1024};return texture;}),overlay=await cache.acquireSurfaceDetailOverlay(2048,8);
    expect(overlay.id).toBe('surface-imperfections-001');expect(overlay.quality).toBe(1024);expect(overlay.tileMeters).toBe(.5);
    const base={id:'ground-085' as const,quality:512 as const,anisotropy:2,albedo:new THREE.Texture(),normal:new THREE.Texture(),roughness:new THREE.Texture(),memoryEstimateBytes:1,dispose(){}};const material=candidateMaterial(base);
    applyDevelopmentSurfaceDetailOverlay(material,base.id,overlay);expect(material.userData.developmentSurfaceDetailOverlay).toBe(overlay.id);const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <common>\n#include <map_fragment>\n#include <normal_fragment_maps>\n#include <roughnessmap_fragment>'};material.onBeforeCompile(shader as never,renderer);expect(shader.fragmentShader).toContain('tidelandDetailMask');expect(shader.fragmentShader).toContain('tbn*tidelandDetailN');expect(shader.fragmentShader).toContain('roughnessFactor=mix');
    applyDevelopmentSurfaceDetailOverlay(material,base.id,null);expect(material.userData.developmentSurfaceDetailOverlay).toBeNull();material.dispose();overlay.dispose();await new Promise(resolve=>setTimeout(resolve,0));expect(cache.diagnostics().entries).toBe(0);cache.dispose();
  });
  it('preserves selected bark map aspect ratios and physical vertical tiling on real trunk candidates',async()=>{
    expect(developmentTextureVariantUrl('jolcham-oak-bark-01','normal',1024,'./')).toBe('./assets/development-island/materials/jolcham-oak-bark-01/normal-1024.webp');
    const renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer;
    const cache=new MaterialVariantCache(renderer,'./',async url=>{const texture=new THREE.Texture();texture.image=url.includes('jolcham-oak-bark-01')?{width:512,height:1024}:{width:1024,height:1024};return texture;});
    const [pine,jolcham]=await Promise.all([cache.acquire('pine-bark',1024,8),cache.acquire('jolcham-oak-bark-01',1024,8)]);
    expect(pine.albedo.repeat.x).toBeCloseTo(.75);expect(pine.albedo.repeat.y).toBeCloseTo(6.4);
    expect(jolcham.albedo.repeat.x).toBeCloseTo(1.5);expect(jolcham.albedo.repeat.y).toBeCloseTo(6.4);
    expect(jolcham.albedo.image.width).toBe(512);expect(jolcham.albedo.image.height).toBe(1024);
    expect(jolcham.memoryEstimateBytes).toBe(699051*4*3);
    pine.dispose();jolcham.dispose();cache.dispose();
  });
  it('resolves variant requests relative to nested GitHub Pages and archive URLs',()=>{
    const url=developmentTextureVariantUrl('rock-01','albedo',512,'./');
    expect(url).toBe('./assets/development-island/materials/rock-01/albedo-512.webp');
    expect(new URL(url,'https://owner.github.io/Tideland/').pathname).toBe('/Tideland/assets/development-island/materials/rock-01/albedo-512.webp');
    expect(new URL(url,'https://owner.github.io/versions/v0.15.0/').pathname).toBe('/versions/v0.15.0/assets/development-island/materials/rock-01/albedo-512.webp');
  });
  it('shares textures with equal filtering, but isolates the sampler for concurrent filtering profiles',async()=>{
    const loaded:THREE.Texture[]=[],requested:string[]=[],load=vi.fn(async(url:string)=>{requested.push(url);const texture=new THREE.Texture();vi.spyOn(texture,'dispose');loaded.push(texture);return texture;});
    const renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer,cache=new MaterialVariantCache(renderer,'./',load);
    const low=cache.acquire('rock-01',512,2),lowShared=cache.acquire('rock-01',512,2),highFilter=cache.acquire('rock-01',512,16),[a,b,c]=await Promise.all([low,lowShared,highFilter]);
    expect(load).toHaveBeenCalledTimes(6);
    expect(requested[0]).toBe('./assets/development-island/materials/rock-01/albedo-512.webp');
    expect(a.albedo).toBe(b.albedo);expect(a.albedo).not.toBe(c.albedo);
    expect(a.albedo.anisotropy).toBe(2);expect(c.albedo.anisotropy).toBe(16);
    a.dispose();expect(loaded.every(texture=>(texture.dispose as ReturnType<typeof vi.fn>).mock.calls.length===0)).toBe(true);
    b.dispose();c.dispose();await new Promise(resolve=>setTimeout(resolve,0));
    expect(cache.textureCount).toBe(0);expect(loaded.every(texture=>(texture.dispose as ReturnType<typeof vi.fn>).mock.calls.length===1)).toBe(true);
  });
  it('applies unchanged filtering to a newly-created world scene',()=>{
    const makeScene=()=>{const scene=new THREE.Scene(),texture=new THREE.Texture();texture.anisotropy=1;scene.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({map:texture})));return{scene,texture};};
    const first=makeScene(),nextWorld=makeScene();
    expect(applyAnisotropicFiltering(first.scene,8,16)).toBe(8);expect(first.texture.anisotropy).toBe(8);
    expect(applyAnisotropicFiltering(nextWorld.scene,8,16)).toBe(8);expect(nextWorld.texture.anisotropy).toBe(8);
    expect(nextWorld.texture.version).toBe(1);
  });
  it('uses sRGB only for color and linear data for normal and roughness maps',()=>{
    const albedo=new THREE.Texture(),normal=new THREE.Texture(),roughness=new THREE.Texture();
    const set={id:'rock-01' as const,quality:512 as const,anisotropy:2,albedo,normal,roughness,memoryEstimateBytes:1,dispose(){}};
    const material=candidateMaterial(set);
    expect(material.map).toBe(albedo);expect(material.normalMap).toBe(normal);expect(material.roughnessMap).toBe(roughness);
    expect(material.roughness).toBe(1);expect(material.normalScale.y).toBeGreaterThan(0);
    material.dispose();
  });
  it('adds deterministic low-frequency world-space breakup only to terrain candidate albedo',()=>{
    const make=(id:'soil-dirt'|'corrugated-iron')=>({id,quality:512 as const,anisotropy:2,albedo:new THREE.Texture(),normal:new THREE.Texture(),roughness:new THREE.Texture(),memoryEstimateBytes:1,dispose(){}});
    const terrain=candidateMaterial(make('soil-dirt')),structure=candidateMaterial(make('corrugated-iron'));
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>'};
    terrain.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer);
    expect(terrain.userData.tidelandTerrainMacroVariation).toBe('world-space-albedo-v1');
    expect(terrain.customProgramCacheKey()).toContain('tideland-terrain-macro-v1');
    expect(shader.vertexShader).toContain('(modelMatrix*vec4(transformed,1.0)).xyz');
    expect(shader.fragmentShader).toContain('tidelandTerrainNoise(vTidelandTerrainWorldPosition.xz*0.055)');
    expect(shader.fragmentShader).toContain('diffuseColor.rgb*=0.94+0.12*tidelandTerrainMacro');
    expect(structure.userData.tidelandTerrainMacroVariation).toBeUndefined();
    expect(structure.customProgramCacheKey()).not.toContain('tideland-terrain-macro-v1');
    terrain.dispose();structure.dispose();
  });
  it('does not require missing vertex colors on construction material geometries',()=>{
    const make=(id:'wood-planks'|'corrugated-iron')=>({id,quality:512 as const,anisotropy:2,albedo:new THREE.Texture(),normal:new THREE.Texture(),roughness:new THREE.Texture(),memoryEstimateBytes:1,dispose(){}});
    const wood=candidateMaterial(make('wood-planks')),metal=candidateMaterial(make('corrugated-iron'));expect(wood.vertexColors).toBe(false);expect(wood.metalness).toBe(0);expect(metal.vertexColors).toBe(false);expect(metal.metalness).toBeCloseTo(.78);wood.dispose();metal.dispose();
  });
  it('preserves vertex color modulation for terrain alpha and instanced material families',()=>{
    const textures=(id:'ground-085'|'pine-bark')=>({id,quality:512 as const,anisotropy:2,albedo:new THREE.Texture(),normal:new THREE.Texture(),roughness:new THREE.Texture(),memoryEstimateBytes:1,dispose(){}});
    const terrain=candidateMaterial(textures('ground-085')),bark=candidateMaterial(textures('pine-bark'));expect(terrain.vertexColors).toBe(true);expect(terrain.side).toBe(THREE.DoubleSide);expect(terrain.polygonOffset).toBe(true);expect(terrain.polygonOffsetFactor).toBe(-1);expect(bark.vertexColors).toBe(true);terrain.dispose();bark.dispose();
  });
  it('uses explicit fixture tiling that matches each material test surface scale',async()=>{
    const renderer={capabilities:{getMaxAnisotropy:()=>16}} as unknown as THREE.WebGLRenderer,cache=new MaterialVariantCache(renderer,'./',async()=>new THREE.Texture());
    const rock=await cache.acquire('rock-01',512,2),ground=await cache.acquire('ground-085',512,2);
    expect(rock.albedo.repeat.toArray()).toEqual([4/3,4/3]);expect(ground.albedo.repeat.toArray()).toEqual([1,1]);
    rock.dispose();ground.dispose();cache.dispose();
  });
});
