import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';

const manifest=JSON.parse(await readFile('public/assets/development-island/vegetation/leaf-atlases/manifest.json','utf8'));
assert.equal(manifest.schemaVersion,1);assert.equal(manifest.provider,'ambientCG');assert.equal(manifest.license,'CC0 1.0');assert.equal(manifest.alpha.alphaTest,.5);assert.match(manifest.alpha.mipmaps,/coverage-preserving/);
assert.equal(manifest.assets.length,2);
for(const asset of manifest.assets){
  assert.ok(['LeafSet005','LeafSet023'].includes(asset.id));assert.equal(asset.kind,'leaf-atlas');assert.equal(asset.scaleMeters,null);assert.equal(asset.physicalScaleMeters,null);assert.equal(asset.previewOnly,true);assert.equal(asset.previewUsesProviderUvLayout,true);
  assert.equal(asset.providerDimensions.width,0);assert.equal(asset.providerDimensions.height,0);assert.equal(asset.maps.albedo.width,asset.maps.opacity.width);assert.equal(asset.maps.albedo.height,asset.maps.opacity.height);
  assert.equal(asset.outputs.length,6);
  for(const resolution of [512,1024])for(const kind of ['albedo','normal','roughness']){
    const output=asset.outputs.find(item=>item.resolution===resolution&&item.kind===kind);assert.ok(output,`${asset.id} ${kind} ${resolution} output missing`);
    const bytes=await readFile(`public/${output.path}`);assert.equal(bytes.length,output.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),output.sha256);
    const {width,height,hasAlpha}=await sharp(bytes).metadata(),scale=resolution/Math.max(asset.maps.albedo.width,asset.maps.albedo.height);
    assert.equal(width,Math.round(asset.maps.albedo.width*scale));assert.equal(height,Math.round(asset.maps.albedo.height*scale));if(kind==='albedo')assert.equal(hasAlpha,true);else assert.equal(hasAlpha,false);
  }
}
console.log(`PASS · ${manifest.assets.length} source-provenanced atlases · ${manifest.assets.reduce((count,asset)=>count+asset.outputs.length,0)} lossless WebP outputs · original aspect ratio · no physical scale inferred`);
