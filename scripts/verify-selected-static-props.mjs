import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

const ids=['barrel_03','wooden_crate_01','old_military_crate','plastic_crate_01','metal_jerrycan','sand_rocks_small_01'];
const selected=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8')).models;
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const id of ids){
  const camel=id.split('_').map(part=>part[0].toUpperCase()+part.slice(1)).join(''),source=JSON.parse(await readFile(`src/rendering/approved${camel}Sources.json`,'utf8'));
  const selection=selected.find(item=>item.provider==='poly-haven'&&item.id===id);
  assert.ok(selection,`${id} must remain owner selected`);assert.equal(selection.sourceUrl,source.assetPage);assert.equal(source.license,'CC0');assert.equal(source.licenseUrl,'https://polyhaven.com/license');assert.match(source.filesHash,/^[a-f0-9]{40}$/);assert.equal(source.dimensionsMeters.length,3);assert.ok(source.dimensionsMeters.every(value=>Number.isFinite(value)&&value>0));assert.ok(source.providerTriangleCount>0);
  const root=join('public','assets/development-island/props',id.replaceAll('_','-'));
  for(const entry of [source.source,...source.files]){const bytes=await readFile(join(root,entry.local));assert.equal(bytes.length,entry.bytes,`${id}/${entry.local} byte count`);assert.equal(sha256(bytes),entry.sha256,`${id}/${entry.local} SHA-256`);assert.match(entry.url,/^https:\/\/dl\.polyhaven\.org\//);}
  const gltf=JSON.parse((await readFile(join(root,source.source.local))).toString('utf8'));assert.ok(gltf.meshes?.length);assert.ok(gltf.materials?.length);assert.ok(gltf.materials.every(material=>material.pbrMetallicRoughness?.baseColorTexture&&material.normalTexture&&material.pbrMetallicRoughness?.metallicRoughnessTexture),`${id} must use provider albedo, normal and packed roughness/metalness maps`);
  const textureUris=new Set((gltf.images??[]).map(image=>image.uri));assert.ok(textureUris.size>=3);assert.ok([...textureUris].every(uri=>source.files.some(file=>file.local===uri)),`${id} GLTF texture references must match approved sources`);
  const generated=source.outputs;assert.equal(generated.length,source.files.length+1);for(const output of generated){const bytes=await readFile(join('public',output.path));assert.equal(bytes.length,output.bytes,`${id} runtime byte count`);assert.equal(sha256(bytes),output.sha256,`${id} runtime SHA-256`);}
  console.log(`PASS ${id} · official CC0 provenance · ${gltf.meshes.length} meshes · ${source.providerTriangleCount} source triangles · ${source.outputs.reduce((sum,file)=>sum+file.bytes,0)} runtime bytes`);
}
