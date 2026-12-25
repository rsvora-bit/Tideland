import {afterEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {groundTexture,leavesTexture,leafMassTexture,liftFoliageBaseColor,rockSurfaceMaps,setTerrainCandidateLayers,terrainDetailNormalTexture,terrainMaterial} from '../../../src/world/materials';

type TestCanvas=HTMLCanvasElement&{pixelData?:Uint8ClampedArray;strokes:string[];fills:string[];rects:string[]};
function installCanvasStub():TestCanvas[]{
  const canvases:TestCanvas[]=[];
  vi.stubGlobal('document',{createElement:()=>{
    const canvas={width:0,height:0,strokes:[],fills:[],rects:[]} as unknown as TestCanvas;canvases.push(canvas);
    let ctx:{fillStyle:string;strokeStyle:string};
    ctx={fillStyle:'#000',strokeStyle:'#000',
      createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
      getImageData:()=>({data:(canvas.pixelData??new Uint8ClampedArray(canvas.width*canvas.height*4)).slice()}),
      putImageData:(image:ImageData)=>{canvas.pixelData=image.data.slice();},
      fillRect:()=>canvas.rects.push(ctx.fillStyle),
      beginPath:()=>{},moveTo:()=>{},lineTo:()=>{},quadraticCurveTo:()=>{},
      ellipse:()=>{},fill:()=>canvas.fills.push(ctx.fillStyle),stroke:()=>canvas.strokes.push(ctx.strokeStyle),
    } as unknown as {fillStyle:string;strokeStyle:string};
    (canvas as unknown as {getContext:(kind:string)=>unknown}).getContext=()=>ctx;
    return canvas;
  }});
  return canvases;
}

afterEach(()=>vi.unstubAllGlobals());

describe('revision-6 alpine snow texture',()=>{
  it('adds deterministic wind grain only to revision 6 while preserving legacy pixels',()=>{
    const canvases=installCanvasStub(),legacy=groundTexture('snow',1181),legacyRepeat=groundTexture('snow',1181),revision6=groundTexture('snow',1181,6);
    try{
      expect(canvases[0]!.pixelData).toEqual(canvases[1]!.pixelData);
      expect(canvases[0]!.pixelData).not.toEqual(canvases[2]!.pixelData);
      expect(canvases[0]!.strokes).toHaveLength(0);
      expect(canvases[2]!.strokes).toHaveLength(228);
      expect(canvases[0]!.fills).toHaveLength(2200);
      expect(canvases[2]!.fills).toHaveLength(6400);
    }finally{legacy.dispose();legacyRepeat.dispose();revision6.dispose();}
  },15000);
});

describe('seamless procedural ground maps',()=>{
  it('matches opposite edge texels after terrain detail is drawn',()=>{
    const canvases=installCanvasStub(),first=groundTexture('rock',541),repeat=groundTexture('rock',541),pixels=canvases[0]!.pixelData!,again=canvases[1]!.pixelData!;
    try{
      expect(pixels).toEqual(again);
      const at=(x:number,y:number,channel:number)=>pixels[(y*512+x)*4+channel]!;
      for(let y=0;y<512;y+=13)for(let channel=0;channel<3;channel++)expect(at(0,y,channel)).toBe(at(511,y,channel));
      for(let x=0;x<512;x+=13)for(let channel=0;channel<3;channel++)expect(at(x,0,channel)).toBe(at(x,511,channel));
      expect(new Set(Array.from({length:512*512},(_,index)=>pixels[index*4]!)).size).toBeGreaterThan(20);
    }finally{first.dispose();repeat.dispose();}
  },15000);
});

describe('revision-6 tidal terrain band',()=>{
  it('breaks up a narrow wet-sand band while retaining legacy shoreline blending',()=>{
    installCanvasStub();
    const legacy=terrainMaterial(5),revision6=terrainMaterial(6);
    const compile=(material:THREE.MeshStandardMaterial)=>{
      const shader={uniforms:{} as Record<string,{value:unknown}>,vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>\n#include <normal_fragment_maps>\n#include <roughnessmap_fragment>'};
      material.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer);
      return shader;
    };
    try{
      const oldShader=compile(legacy),newShader=compile(revision6);
      expect(oldShader.uniforms.revision6Moss?.value).toBe(0);
      expect(newShader.uniforms.revision6Moss?.value).toBe(1);
      expect(oldShader.fragmentShader).toContain('groundNoise(gp.xz*.12+warp*.35)');
      expect(oldShader.fragmentShader).toContain('groundNoise(gp.xz*.47+vec2(29.,-13.))');
      expect(oldShader.fragmentShader).toContain('groundNoise(vGroundPosition.xz*21.)');
      expect(newShader.fragmentShader).toContain('float snowDrift=macro*.62+micro*.38');
      expect(newShader.fragmentShader).toContain('float duneField=macro*.72+micro*.28');
      expect(newShader.fragmentShader).toContain('float strata=macro*.42+micro*.58');
      expect(newShader.fragmentShader).toContain('float mossNoise=macro*.68+micro*.32');
      expect(newShader.fragmentShader).toContain('float relief=(micro-.5)*.10');
      expect(newShader.fragmentShader).toContain('float steepSurface=smoothstep(.14,.48,1.-abs(vGroundNormal.y))');
      expect(newShader.fragmentShader).toContain('vec3 grassTri=texture2D(grassTex,uvX).rgb*blend.x');
      expect(newShader.fragmentShader).toContain('grassCol=mix(grassCol,mix(grassTri,rockCol,.58),steepSurface*.78)');
      expect(newShader.fragmentShader).toContain('dirtCol=mix(dirtCol,mix(dirtTri,rockCol,.68),steepSurface*.84)');
      expect(oldShader.fragmentShader).not.toContain('float steepSurface=');
      expect(newShader.fragmentShader).toContain('texture2D(snowTex,gp.zy*.48).rgb*blend.x');
      expect(newShader.fragmentShader).toContain('texture2D(snowTex,gp.xz*.48).rgb*blend.y');
      expect(newShader.fragmentShader).toContain('texture2D(snowTex,gp.xy*.48).rgb*blend.z');
      expect(newShader.fragmentShader).not.toContain('groundNoise(gp.xz*.12+warp*.35)');
      expect(newShader.fragmentShader).not.toContain('groundNoise(gp.xz*.47+vec2(29.,-13.))');
      expect(newShader.fragmentShader).not.toContain('groundNoise(vGroundPosition.xz*21.)');
      expect(newShader.fragmentShader).toContain('gp.y+(duneField-.5)*.85');
      expect(newShader.fragmentShader).toContain('smoothstep(.08,1.35,wetHeight)');
      expect(newShader.fragmentShader).toContain('mix(6.4,2.8,revision6Moss)');
      expect(newShader.fragmentShader).toContain('clamp(max(wet*.86,tidalBand*1.10),0.,1.)');
      expect(newShader.fragmentShader).toContain('mirePatch=macro*.62+micro*.38');
      expect(newShader.fragmentShader).toContain('revision6Moss*smoothstep(.12,.46,vGroundClimate.w)*smoothstep(.34,.72,mirePatch)');
      expect(newShader.fragmentShader).toContain('mireSediment=smoothstep(.25,.78,mirePatch)');
      expect(newShader.fragmentShader).toContain('mix(vec3(.54,.70,.68),vec3(.78,.80,.69),mireSediment)');
      expect(newShader.fragmentShader).toContain('mireWetness*.45');
      expect(newShader.fragmentShader).toContain('float sandRoughness=mix(.90,.54,sandWet)');
      expect(newShader.fragmentShader).toContain('float rockRoughness=mix(.94,.68,wet*.72)');
      expect(newShader.fragmentShader).toContain('groundRoughness=sandRoughness*vGroundWeights.x+rockRoughness*vGroundWeights.y+grassRoughness*vGroundWeights.z');
      expect(newShader.fragmentShader).toContain('roughnessFactor=mix(roughnessFactor,groundRoughness,revision6Moss)');
      expect(oldShader.uniforms.revision6Moss?.value).toBe(0);
      expect(revision6.userData.textures).toHaveLength(8);
      expect(revision6.normalMap).toBe(revision6.userData.textures[7]);
      expect(revision6.normalScale.x).toBeCloseTo(.16);
    }finally{
      for(const material of [legacy,revision6])for(const tex of material.userData.textures as THREE.Texture[])tex.dispose();
    }
  });
});

describe('isolated terrain material candidates',()=>{
  it('blends candidate PBR maps through climate masks and restores the original terrain shader',()=>{
    installCanvasStub();const material=terrainMaterial(6),albedo=new THREE.DataTexture(new Uint8Array([128,160,96,255]),1,1),normal=new THREE.DataTexture(new Uint8Array([128,128,255,255]),1,1),roughness=new THREE.DataTexture(new Uint8Array([220,220,220,255]),1,1),ao=new THREE.DataTexture(new Uint8Array([190,190,190,255]),1,1);
    const compile=()=>{const shader={uniforms:{} as Record<string,{value:unknown}>,vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>\n#include <normal_fragment_maps>\n#include <roughnessmap_fragment>\n#include <aomap_fragment>'};material.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer);return shader;};
    try{
      setTerrainCandidateLayers(material,[{id:'ground-025',blend:'forest',albedo,normal,roughness,ao,tileWidthMeters:2,tileHeightMeters:2}]);const preview=compile();
      expect(preview.uniforms.tidelandCandidateAlbedo0?.value).toBe(albedo);expect(preview.uniforms.tidelandCandidateNormal0?.value).toBe(normal);expect(preview.uniforms.tidelandCandidateRoughness0?.value).toBe(roughness);expect(preview.uniforms.tidelandCandidateAo0?.value).toBe(ao);
      expect(preview.fragmentShader).toContain('smoothstep(.20,.62,vGroundClimate.z)');expect(preview.fragmentShader).toContain('texture2D(tidelandCandidateAlbedo0,tidelandCandidateUvX0)');expect(preview.fragmentShader).toContain('float tidelandCandidateWeightTotal=tidelandCandidateWeight0;');expect(preview.fragmentShader).toContain('diffuseColor.rgb=mix(diffuseColor.rgb,tidelandCandidateComposite,min(tidelandCandidateWeightTotal,.94))');expect(preview.fragmentShader).toContain('texture2D(tidelandCandidateNormal0,tidelandCandidateUvY0)');expect(preview.fragmentShader).toContain('tidelandCandidateNormalComposite=normal*max(0.,1.-tidelandCandidateNormalTotal)+tidelandCandidateWorldN0*tidelandCandidateNormalWeight0');expect(preview.fragmentShader).toContain('texture2D(tidelandCandidateRoughness0,tidelandCandidateUvX0)');expect(preview.fragmentShader).toContain('tidelandCandidateRoughnessComposite=(tidelandCandidateRough0*tidelandCandidateApply0)/max(tidelandCandidateRoughnessTotal,.0001)');expect(preview.fragmentShader).toContain('texture2D(tidelandCandidateAo0,tidelandCandidateUvZ0)');expect(preview.fragmentShader).toContain('reflectedLight.indirectDiffuse*=mix(1.,tidelandCandidateAoComposite,min(tidelandCandidateAoWeightTotal,.94))');expect(preview.uniforms.tidelandCandidateScale0?.value).toEqual(new THREE.Vector2(2,2));
      expect(material.userData.terrainCandidateLayers).toEqual([{id:'ground-025',blend:'forest',hasAo:true,hasNormal:true}]);
      setTerrainCandidateLayers(material,[{id:'ground-025',blend:'forest',albedo,normal,roughness,ao,tileWidthMeters:2,tileHeightMeters:2},{id:'ground-061',blend:'coast',albedo,normal,roughness,ao,tileWidthMeters:2,tileHeightMeters:2}]);const paired=compile();
      expect(paired.uniforms.tidelandCandidateAlbedo1?.value).toBe(albedo);expect(paired.uniforms.tidelandCandidateAo1?.value).toBe(ao);expect(paired.uniforms.tidelandCandidateScale1?.value).toEqual(new THREE.Vector2(2,2));expect(paired.fragmentShader).toContain('vGroundWeights.x*(1.-smoothstep(.75,5.2,gp.y))');expect(paired.fragmentShader).toContain('float tidelandCandidateWeightTotal=tidelandCandidateWeight0+tidelandCandidateWeight1;');expect(paired.fragmentShader).toContain('tidelandCandidateWeight1*min(1.,.94/max(tidelandCandidateWeightTotal,.0001))');expect(paired.fragmentShader).toContain('tidelandCandidateColor0*tidelandCandidateWeight0+tidelandCandidateColor1*tidelandCandidateWeight1');expect(paired.fragmentShader).toContain('tidelandCandidateWorldN1*tidelandCandidateNormalWeight1');expect(paired.fragmentShader).toContain('tidelandCandidateRough1*tidelandCandidateApply1');expect(paired.fragmentShader).toContain('tidelandCandidateAo1*tidelandCandidateApply1');expect(paired.fragmentShader).not.toContain('normal=normalize(mix(normal,normalize(tbn*');expect(paired.fragmentShader).toContain('tidelandCandidateApply1');
      expect(()=>setTerrainCandidateLayers(material,[{id:'a',blend:'forest',albedo,normal,roughness,tileWidthMeters:2,tileHeightMeters:2},{id:'b',blend:'coast',albedo,normal,roughness,tileWidthMeters:15,tileHeightMeters:15},{id:'c',blend:'snow',albedo,normal,roughness,tileWidthMeters:2,tileHeightMeters:2}])).toThrow('limited to two PBR layers');
      setTerrainCandidateLayers(material,[]);const restored=compile();expect(restored.fragmentShader).not.toContain('tidelandCandidateAlbedo0');expect(material.userData.terrainCandidateLayers).toEqual([]);
    }finally{for(const texture of [albedo,normal,roughness,ao,...material.userData.textures as THREE.Texture[]])texture.dispose();material.dispose();}
  });
});

describe('terrain micro-normal map',()=>{
  it('creates deterministic seamless linear-space normal detail for PBR lighting',()=>{
    const first=terrainDetailNormalTexture(8241,64),repeat=terrainDetailNormalTexture(8241,64),other=terrainDetailNormalTexture(8242,64);
    try{
      expect(first.colorSpace).toBe(THREE.NoColorSpace);
      expect(first.wrapS).toBe(THREE.RepeatWrapping);expect(first.wrapT).toBe(THREE.RepeatWrapping);
      expect(first.repeat.x).toBe(224);expect(first.repeat.y).toBe(224);
      expect(first.image.data).toEqual(repeat.image.data);expect(first.image.data).not.toEqual(other.image.data);
      const pixels=first.image.data as Uint8Array,normal=(index:number)=>new THREE.Vector3(pixels[index]!/127.5-1,pixels[index+1]!/127.5-1,pixels[index+2]!/127.5-1).normalize();
      for(let x=0;x<64;x+=7)for(const y of [0,63])expect(normal((y*64+x)*4).length()).toBeCloseTo(1,2);
      const unique=new Set(Array.from({length:64*64},(_,index)=>`${pixels[index*4]},${pixels[index*4+1]},${pixels[index*4+2]}`));
      expect(unique.size).toBeGreaterThan(500);
    }finally{first.dispose();repeat.dispose();other.dispose();}
  });
});

describe('stone micro-surface maps',()=>{
  it('keeps rock normal and roughness data linear, varied, and deterministic',()=>{
    const first=rockSurfaceMaps(773,48),repeat=rockSurfaceMaps(773,48),variant=rockSurfaceMaps(774,48);
    try{
      expect(first.normal.colorSpace).toBe(THREE.NoColorSpace);expect(first.roughness.colorSpace).toBe(THREE.NoColorSpace);
      expect(first.normal.wrapS).toBe(THREE.RepeatWrapping);
      expect(first.normal.image.data).toEqual(repeat.normal.image.data);expect(first.roughness.image.data).toEqual(repeat.roughness.image.data);
      expect(first.normal.image.data).not.toEqual(variant.normal.image.data);
      const rough=first.roughness.image.data as Uint8Array;
      expect(new Set(Array.from({length:48*48},(_,index)=>rough[index*4]!)).size).toBeGreaterThan(8);
    }finally{for(const map of [first,repeat,variant]){map.normal.dispose();map.roughness.dispose();}}
  });
});

describe('imported foliage albedo',()=>{
  it('lifts only very dark linear base values while retaining authored channel ratios',()=>{
    const dark=new THREE.Color().setRGB(.033,.073,.024),lifted=liftFoliageBaseColor(dark);
    expect(Math.max(lifted.r,lifted.g,lifted.b)).toBeCloseTo(.46);
    expect(lifted.r/lifted.g).toBeCloseTo(dark.r/dark.g);
    expect(lifted.g/lifted.b).toBeCloseTo(dark.g/dark.b);
    const alreadyBright=liftFoliageBaseColor(new THREE.Color().setRGB(.52,.61,.42));expect(alreadyBright.r).toBeCloseTo(.52);expect(alreadyBright.g).toBeCloseTo(.61);expect(alreadyBright.b).toBeCloseTo(.42);
  });
});

describe('revision-6 opaque canopy texture',()=>{
  it('creates deterministic leaf breakup with an opaque base and wrapped edge detail',()=>{
    const canvases=installCanvasStub(),first=leafMassTexture(741),repeat=leafMassTexture(741);
    try{
      expect(canvases[0]!.rects).toEqual(['#627749']);
      expect(canvases[0]!.fills.length).toBeGreaterThan(1050);
      expect(canvases[0]!.fills).toEqual(canvases[1]!.fills);
      expect(canvases[0]!.fills).toContain('#48623b');
      expect(canvases[0]!.fills).toContain('#a2ad68');
      expect(first.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(first.wrapS).toBe(THREE.RepeatWrapping);
    }finally{first.dispose();repeat.dispose();}
  });
});

describe('revision-6 broadleaf sprig texture',()=>{
  it('draws a deterministic branched canopy mask with paired leaf detail',()=>{
    const canvases=installCanvasStub(),first=leavesTexture(667,true),repeat=leavesTexture(667,true);
    try{
      expect(canvases[0]!.fills.length).toBeGreaterThan(100);
      expect(canvases[0]!.fills).toEqual(canvases[1]!.fills);
      expect(canvases[0]!.strokes).toEqual(canvases[1]!.strokes);
      expect(canvases[0]!.fills).toContain('#506b39');
      expect(canvases[0]!.fills).toContain('#a0ae65');
      expect(first.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(first.wrapS).toBe(THREE.RepeatWrapping);
    }finally{first.dispose();repeat.dispose();}
  });
});
