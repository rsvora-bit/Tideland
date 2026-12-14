import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';

const root='public/assets/development-island/vegetation/leaf-atlases/';
const manifest=JSON.parse(await readFile(`${root}manifest.json`,'utf8'));
const ambient=JSON.parse(await readFile('src/rendering/approvedAmbientCGLeafAtlasSources.json','utf8'));
const periwinkle=JSON.parse(await readFile('src/rendering/approvedPolyHavenPeriwinkleAtlasSources.json','utf8'));
assert.equal(manifest.schemaVersion,2);assert.equal(manifest.alpha.alphaTest,.5);assert.match(manifest.alpha.mipmaps,/coverage-preserving/);
assert.deepEqual(manifest.assets.map(asset=>asset.id),['LeafSet005','LeafSet023','periwinkle_plant']);
for(const asset of manifest.assets){
  assert.equal(asset.previewOnly,true);assert.equal(asset.previewUsesProviderUvLayout,true);assert.equal(asset.physicalScaleMeters,null);
  let sourceWidth,sourceHeight,expectedOutputs=6;
  if(asset.provider==='ambientCG'){
    const source=ambient.assets.find(item=>item.id===asset.id);assert.ok(source);assert.equal(asset.license,source.license);assert.equal(asset.licenseUrl,source.licenseUrl);assert.equal(asset.sourceUrl,source.sourceUrl);assert.match(asset.license,/^CC0 1\.0/);assert.equal(asset.kind,'leaf-atlas');assert.equal(asset.scaleMeters,null);assert.equal(asset.providerDimensions.width,0);assert.equal(asset.providerDimensions.height,0);
    for(const [kind,map] of Object.entries(source.maps)){assert.equal(asset.maps[kind].sha256,map.sha256);assert.equal(asset.maps[kind].bytes,map.bytes);assert.equal(asset.maps[kind].width,map.width);assert.equal(asset.maps[kind].height,map.height);}sourceWidth=source.maps.albedo.width;sourceHeight=source.maps.albedo.height;
  }else{
    assert.equal(asset.id,'periwinkle_plant');assert.equal(asset.provider,'Poly Haven');assert.equal(asset.license,'CC0');assert.equal(asset.licenseUrl,periwinkle.licenseUrl);assert.equal(asset.providerFilesHash,periwinkle.providerFilesHash);assert.equal(asset.kind,'model-derived-material-atlas');assert.equal(asset.sourceUrl,periwinkle.assetPage);assert.equal(asset.restriction,periwinkle.restriction);assert.equal(asset.restriction,'Atlas inspection only; model geometry, UV assignment to plants and world use are not approved.');assert.equal(asset.physicalScaleMeters,null);assert.equal(asset.scaleMeters,null);
    assert.deepEqual(asset.modelDimensionsMeters,periwinkle.modelDimensionsMeters);sourceWidth=periwinkle.maps.albedo.width;sourceHeight=periwinkle.maps.albedo.height;
    for(const [kind,map] of Object.entries(periwinkle.maps)){for(const key of ['sourceUrl','sha256','md5','bytes','width','height','format','channels','providerMap'])assert.equal(asset.maps[kind][key],map[key],`periwinkle_plant ${kind} ${key} provenance mismatch`);}
  }
  assert.equal(asset.outputs.length,expectedOutputs);
  for(const resolution of [512,1024])for(const kind of ['albedo','normal','roughness']){
    const output=asset.outputs.find(item=>item.resolution===resolution&&item.kind===kind);assert.ok(output,`${asset.id} ${kind} ${resolution} output missing`);
    const bytes=await readFile(`public/${output.path}`);assert.equal(bytes.length,output.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),output.sha256);
    const {width,height,hasAlpha}=await sharp(bytes).metadata(),scale=resolution/Math.max(sourceWidth,sourceHeight);
    assert.equal(width,Math.round(sourceWidth*scale));assert.equal(height,Math.round(sourceHeight*scale));if(kind==='albedo')assert.equal(hasAlpha,true);else assert.equal(hasAlpha,false);
  }
}
console.log(`PASS · ${manifest.assets.length} source-provenanced inspection atlases · ${manifest.assets.reduce((count,asset)=>count+asset.outputs.length,0)} lossless WebP outputs · no physical scale inferred · Periwinkle model use explicitly unapproved`);
