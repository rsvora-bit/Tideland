// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import {existsSync,readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {DEVELOPMENT_MATERIAL_VARIANTS} from '../../../src/rendering/developmentMaterialVariants';

const manifest=JSON.parse(readFileSync(new URL('../../../public/assets/development-island/materials/manifest.json',import.meta.url),'utf8'));
const selection=JSON.parse(readFileSync(new URL('../../../docs/asset-selection-v0.17.json',import.meta.url),'utf8'));
const metalPlate03=JSON.parse(readFileSync(new URL('../../../src/rendering/approvedMetalPlate03Sources.json',import.meta.url),'utf8'));
const metalPlate03Family=JSON.parse(readFileSync(new URL('../../../public/assets/development-island/materials/approved-metal-plate-03-family.json',import.meta.url),'utf8'));
const leafAtlases=JSON.parse(readFileSync(new URL('../../../src/rendering/approvedAmbientCGLeafAtlasSources.json',import.meta.url),'utf8'));
const leafAtlasPreview=JSON.parse(readFileSync(new URL('../../../public/assets/development-island/vegetation/leaf-atlases/manifest.json',import.meta.url),'utf8'));
const normalize=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');

describe('approved material provenance manifest',()=>{
  it('records distinct source hashes for the two different roughness JPGs',()=>{
    const rock=manifest.materials['rock-01'].maps.roughness,ground=manifest.materials['ground-085'].maps.roughness;
    expect(rock.bytes).toBe(1772336);expect(rock.sha256).toBe('fad2e7353b9af032a36d394d33b23154ec7bce3371f9e9436cf318c5f863d64d');
    expect(ground.bytes).toBe(3238961);expect(ground.sha256).toBe('b5f26a034808796329eb1ee7419d6d267e48a0f960a37409999fea55efbbf075');
    expect(ground.sha256).not.toBe(rock.sha256);
  });
  it('only labels standalone materials as candidates when a runtime preview path exists',()=>{
    const profiles=new Set(Object.keys(DEVELOPMENT_MATERIAL_VARIANTS).map(normalize));
    const aliases:Record<string,string>={dirt:'soil-dirt'};
    const dedicatedPreviewIds=new Set(['Foam001','Foam003','SurfaceImperfections001']);
    const candidateStatuses=new Set(['development-island-candidate','development-island-candidate-only','development-island-design-scale-candidate-only','test-world-candidate-implemented','pilot-ci-verified-owner-review-pending']);
    const candidates=selection.materials.filter((material:any)=>material.kind==='standalone-material'&&candidateStatuses.has(material.islandStatus));
    expect(candidates.length).toBeGreaterThan(50);
    expect(profiles.size).toBe(selection.verifiedMacSnapshot.runtimeMaterialProfiles);
    for(const material of candidates){
      const runtimeId=normalize(aliases[material.id]??material.id);
      expect(profiles.has(runtimeId)||dedicatedPreviewIds.has(material.id),`${material.id} has no runtime preview`).toBe(true);
    }
  });
  it('registers source-verified Metal Plate 03 only as an isolated candidate',()=>{
    const row=selection.materials.find((entry:any)=>entry.id==='metal_plate_03');
    const profile=DEVELOPMENT_MATERIAL_VARIANTS['metal-plate-03'];
    expect(metalPlate03.license).toBe('CC0');expect(metalPlate03.assets).toHaveLength(1);expect(metalPlate03Family.assets).toHaveLength(1);
    const source=metalPlate03.assets[0],candidate=metalPlate03Family.assets[0];
    expect(source.id).toBe('metal_plate_03');expect(source.filesHash).toBe('a6f447feb6b37e6502400f901f26bb3684ab7817');expect(source.physicalWidthMeters).toBeCloseTo(1.89,5);expect(Object.keys(source.maps).sort()).toEqual(['albedo','normal','roughness']);
    expect(source.maps.albedo.sourceSha256).toBe('4c9474bd147ed0e36736c31b9d1b3c040bb17c4b791ef40156dc809277725cc3');expect(source.maps.normal.sourceSha256).toBe('2dbee2aeb27508120e1619d18690c957af3fe291bf7203684344fc510bbbcfc1');expect(source.maps.roughness.sourceSha256).toBe('65ea872b5a3d51b4bb2de90caca1f5e81c25cf057cad3067f8e8bb6ac206e6b6');
    for(const map of Object.values(source.maps) as any[]){expect(map.width).toBe(1024);expect(map.height).toBe(1024);expect(map.sourceSha256).toMatch(/^[a-f0-9]{64}$/);}
    expect(Object.keys(candidate.variants)).toHaveLength(6);expect(candidate.variants).toHaveProperty('albedo-512');expect(candidate.variants).toHaveProperty('albedo-1024');
    expect(profile.directory).toBe('metal-plate-03');expect(profile.structureSlot).toBe('metal');expect(profile.tileWidthMeters).toBeCloseTo(source.physicalWidthMeters,5);
    expect(row.availability).toBe('provider-source-verified-cc0');expect(row.islandStatus).toBe('development-island-candidate-only');expect(row.productionStatus).toBe('not-approved');
  });
  it('keeps verified zero-dimension leaf atlases out of tileable runtime material profiles',()=>{
    expect(leafAtlases.license).toBe('CC0 1.0');expect(leafAtlases.assets).toHaveLength(2);
    for(const atlas of leafAtlases.assets){
      const row=selection.materials.find((entry:any)=>entry.id===atlas.id);
      expect(atlas.kind).toBe('leaf-atlas');expect(atlas.providerDimensions).toEqual({width:0,height:0,depth:0});expect(atlas.scaleMeters).toBeNull();
      expect(Object.keys(atlas.maps).sort()).toEqual(['albedo','normal','opacity','roughness']);
      expect(atlas.package.sha256).toMatch(/^[a-f0-9]{64}$/);for(const map of Object.values(atlas.maps) as any[]){expect(map.sha256).toMatch(/^[a-f0-9]{64}$/);expect(map.width).toBeGreaterThan(0);expect(map.height).toBeGreaterThan(0);}
      expect(row.islandStatus).toBe('atlas-inspection-preview-candidate-only');expect(row.productionStatus).toBe('not-approved');expect(Object.keys(DEVELOPMENT_MATERIAL_VARIANTS)).not.toContain(atlas.id);
      const preview=leafAtlasPreview.assets.find((entry:any)=>entry.id===atlas.id);expect(preview.previewOnly).toBe(true);expect(preview.physicalScaleMeters).toBeNull();expect(preview.previewUsesProviderUvLayout).toBe(true);expect(preview.outputs).toHaveLength(6);expect(preview.outputs.every((output:any)=>existsSync(new URL(`../../../public/${output.path}`,import.meta.url)))).toBe(true);
    }
  });
  it('points every integrated model candidate at an existing Development Island runtime asset',()=>{
    const candidates=selection.models.filter((model:any)=>model.status==='integrated-development-island-candidate');
    expect(candidates.length).toBe(selection.verifiedMacSnapshot.modelsWithDevelopmentIslandCandidates);
    for(const model of candidates){
      expect(model.runtimeAsset,`${model.id} is missing a runtime path`).toMatch(/^public\/assets\/development-island\//);
      expect(existsSync(new URL(`../../../${model.runtimeAsset}`,import.meta.url)),`${model.id} runtime asset is missing`).toBe(true);
    }
  });
  it('keeps model-derived selection rows aligned with verified model candidate status',()=>{
    for(const material of selection.materials.filter((entry:any)=>entry.kind==='model-derived-material')){
      const model=selection.models.find((entry:any)=>entry.id===material.id&&entry.provider===material.provider);
      if(!model){
        if(material.restriction==='atlas only; model not approved'){
          expect(material.id).toBe('periwinkle_plant');expect(material.availability).toBe('provider-source-verified-cc0');expect(material.islandStatus).toBe('atlas-inspection-preview-candidate-only');expect(material.productionStatus).toBe('not-approved');expect(material.phase2Processing).toContain('model-uv-and-world-use-not-approved');continue;
        }
        expect(material.islandStatus,`${material.id} has no approved model record`).toBe('not-integrated');continue;
      }
      expect(material.islandStatus,`${material.id} Development Island status`).toBe(model.status==='integrated-development-island-candidate'?'model-derived-development-island-candidate':'not-integrated');
      expect(material.phase2Processing,`${material.id} processing evidence`).toBe(model.phase2Processing);
      expect(material.availability,`${material.id} source availability`).toBe(model.availability);
    }
  });
});
