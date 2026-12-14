import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';
import {MeshoptDecoder} from 'meshoptimizer';

const [id,sourceManifestPath]=process.argv.slice(2),slug=id?.replaceAll('_','-');
if(!id||!/^[a-z0-9_]+$/.test(id)||!sourceManifestPath)throw new Error('Usage: node scripts/verify-selected-vegetation-lods.mjs <exact-selected-model-id> <approved-source-manifest>');
const root=process.env.TIDELAND_MODEL_BASE??(id==='sand_rocks_small_01'?'public/assets/development-island/props/sand-rocks-small-01':`public/assets/development-island/vegetation/${slug}`),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const selection=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8')),selected=selection.models.find(value=>value.id===id&&value.provider==='poly-haven');
const source=JSON.parse(await readFile(sourceManifestPath,'utf8')),manifest=JSON.parse(await readFile(join(root,`${slug}-manifest.json`),'utf8'));
assert.equal(selected?.status,'integrated-development-island-candidate');assert.equal(selected?.productionStatus,'not-approved');
assert.equal(source.license,'CC0');assert.equal(source.asset,id);assert.equal(source.assetPage,selected.sourceUrl);if(typeof source.filesHash==='string'){assert.equal(source.filesHash,selected.sourceFilesHash);assert.equal(manifest.filesHash,source.filesHash);}else{assert.equal(source.sourceFileManifestSha256,selected.sourceFileManifestSha256);assert.equal(manifest.sourceFileManifestSha256,source.sourceFileManifestSha256);}
assert.equal(manifest.license,'CC0');
if(source.sourceFileManifestSha256)assert.equal(hash(Buffer.from(JSON.stringify([source.source,source.files,source.supportingFiles??[]]))),source.sourceFileManifestSha256,`${id} local source-file manifest hash mismatch`);
assert.match(source.source.sha256,/^[a-f0-9]{64}$/);assert.match(source.source.md5,/^[a-f0-9]{32}$/);
const gltf=JSON.parse(await readFile(join(root,`${id}_lods.gltf`),'utf8')),binary=await readFile(join(root,gltf.buffers[0].uri));
assert.equal(binary.length,gltf.buffers[0].byteLength);assert.deepEqual(gltf.asset.extras.lodTriangleCounts,manifest.triangleCounts);assert.equal(manifest.triangleCounts.length,4);if(source.lod0TriangleBudget)assert.ok(manifest.triangleCounts[0]<=source.lod0TriangleBudget*1.05,`${id} LOD0 exceeds its recorded source triangle budget`);
for(const [nodeIndex,node]of gltf.nodes.entries())if(node.mesh!==undefined)assert.ok(Number.isInteger(node.mesh)&&node.mesh>=0&&node.mesh<gltf.meshes.length,`${id} node ${nodeIndex} has invalid mesh reference ${node.mesh}`);
if(manifest.geometryCompacted){assert.equal(manifest.runtimeBinaryBytes,binary.length);assert.ok(manifest.sourceBinaryBytes>0,`${id} source geometry size is missing from compaction metadata`);}
if(manifest.uvAttributesLimitedToMaterialUsage){
  for(const primitive of gltf.meshes[0].primitives){const material=gltf.materials[primitive.material],used=new Set(),visit=(value,key='')=>{if(!value||typeof value!=='object')return;if(/Texture$/.test(key)&&Number.isInteger(value.index)){used.add(value.extensions?.KHR_texture_transform?.texCoord??value.texCoord??0);return;}for(const [childKey,child]of Object.entries(value))visit(child,childKey);};visit(material);for(const set of used)assert.ok(primitive.attributes[`TEXCOORD_${set}`]!==undefined,`${id} material-required UV${set} was dropped`);for(const name of Object.keys(primitive.attributes)){const uv=name.match(/^TEXCOORD_(\d+)$/);if(uv)assert.ok(used.has(Number(uv[1])),`${id} unused ${name} stream was not removed`);}}
}
for(const [index,name]of ['LOD0','LOD1','LOD2','LOD3'].entries()){
  const rootNode=gltf.nodes.findIndex(node=>node.name===name);assert.notEqual(rootNode,-1,`missing ${name}`);
  const stack=[...gltf.nodes[rootNode].children],seen=new Set();let triangles=0;
  while(stack.length){const nodeIndex=stack.pop();if(seen.has(nodeIndex))continue;seen.add(nodeIndex);const node=gltf.nodes[nodeIndex];if(node.children)stack.push(...node.children);if(node.mesh!==undefined)for(const primitive of gltf.meshes[node.mesh].primitives)triangles+=gltf.accessors[primitive.indices].count/3;}
  assert.equal(triangles,manifest.triangleCounts[index],`${name} triangle count mismatch`);if(index)assert.ok(triangles<manifest.triangleCounts[index-1],`${name} did not simplify`);
}
for(const output of manifest.outputs){const path=join('public',output.path),bytes=await readFile(path);assert.equal(bytes.length,output.bytes,path);assert.equal(hash(bytes),output.sha256,path);}
for(const image of gltf.images??[]){const metadata=await sharp(join(root,image.uri)).metadata();assert.ok(metadata.width>=512&&metadata.width<=1024&&metadata.height>=512&&metadata.height<=1024,image.uri);}
assert.ok((gltf.images??[]).length>=3,`${id} should include the source PBR maps`);
if(manifest.meshoptCompression){
  assert.equal(manifest.meshoptCompression.extension,'EXT_meshopt_compression');assert.equal(manifest.meshoptCompression.lossless,true);assert.ok(gltf.extensionsRequired?.includes('EXT_meshopt_compression'),`${id} must require its meshopt decoder`);await MeshoptDecoder.ready;
  let decodedBytes=0,compressedBytes=0;
  for(const [viewIndex,view]of gltf.bufferViews.entries()){
    const extension=view.extensions?.EXT_meshopt_compression;assert.ok(extension,`${id} buffer view ${viewIndex} lacks meshopt data`);assert.equal(extension.buffer,0);assert.equal(extension.count*extension.byteStride,view.byteLength);assert.ok(extension.byteLength>0&&extension.byteOffset>=0&&extension.byteOffset+extension.byteLength<=binary.length);
    const accessor=gltf.accessors.find(value=>value.bufferView===viewIndex);assert.ok(accessor,`${id} compressed view ${viewIndex} is unused`);const indices=view.target===34963,stride=extension.byteStride,mode=indices?'TRIANGLES':'ATTRIBUTES';assert.equal(extension.mode,mode);assert.equal(accessor.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[accessor.type])*({5126:4,5125:4,5123:2,5121:1}[accessor.componentType]),view.byteLength);
    const decoded=await MeshoptDecoder.decodeGltfBufferAsync(extension.count,stride,binary.subarray(extension.byteOffset,extension.byteOffset+extension.byteLength),mode);assert.equal(decoded.byteLength,view.byteLength,`${id} view ${viewIndex} decoded byte length`);decodedBytes+=decoded.byteLength;compressedBytes+=extension.byteLength;
  }
  assert.equal(decodedBytes,manifest.meshoptCompression.uncompressedBytes);assert.equal(compressedBytes,manifest.meshoptCompression.compressedBytes);assert.ok(binary.length<manifest.meshoptCompression.uncompressedBytes,`${id} compression did not reduce the runtime binary`);assert.ok(gltf.extensionsUsed?.includes('EXT_meshopt_compression'));
}else assert.ok(!gltf.extensionsRequired?.includes('EXT_meshopt_compression'),`${id} requires undeclared meshopt compression`);
if(source.alphaComposite){
  const composite=source.alphaComposite,derived=manifest.alphaComposite;
  assert.ok(derived,`${id} generated alpha map is missing from output manifest`);
  assert.equal(derived.outputUri,composite.outputUri);
  const colorSource=source.files.find(file=>file.local===composite.colorSource)||source.supportingFiles?.find(file=>file.local===composite.colorSource);
  const alphaSource=source.files.find(file=>file.local===composite.alphaSource)||source.supportingFiles?.find(file=>file.local===composite.alphaSource);
  assert.ok(colorSource&&alphaSource,`${id} alpha inputs lack approved provenance`);
  for(const file of [colorSource,alphaSource])assert.match(file.sha256,/^[a-f0-9]{64}$/);
  assert.ok(manifest.files.some(file=>file.sha256===alphaSource.sha256),`${id} alpha map SHA is absent from output provenance`);
  assert.equal(derived.derivedSha256,hash(await readFile(join(root,composite.outputUri))));
  const image=gltf.images.find(value=>value.uri===composite.outputUri);assert.ok(image,`${id} GLTF does not reference its generated RGBA map`);
  const imageIndex=gltf.images.indexOf(image),textureIndex=gltf.textures.findIndex(value=>value.source===imageIndex);
  assert.notEqual(textureIndex,-1,`${id} generated RGBA map has no texture`);
  const material=gltf.materials.find(value=>value.pbrMetallicRoughness?.baseColorTexture?.index===textureIndex);
  assert.ok(material,`${id} generated RGBA map has no base-color material`);
  assert.equal(material.alphaMode,'MASK');assert.equal(material.alphaCutoff,composite.alphaCutoff);
  const rgba=await sharp(join(root,composite.outputUri)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(rgba.info.channels,4);assert.ok(rgba.info.width>=512&&rgba.info.width<=1024);assert.equal(rgba.info.width,rgba.info.height);
  let transparent=0,opaque=0;for(let offset=3;offset<rgba.data.length;offset+=4){if(rgba.data[offset]<Math.round(composite.alphaCutoff*255))transparent++;else opaque++;}
  assert.ok(transparent>0&&opaque>0,`${id} alpha map must retain both cutout and covered pixels`);
}
console.log(`PASS ${id} provenance, CC0, source GLTF SHA ${source.source.sha256}, map sizes, runtime paths and four LODs ${manifest.triangleCounts.join('/')}`);
