import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';

const root='public/assets/development-island/vegetation/shrub-02',hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const selection=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8')),selected=selection.models.find(value=>value.id==='shrub_02'&&value.provider==='poly-haven');
const source=JSON.parse(await readFile('src/rendering/approvedShrub02Sources.json','utf8')),manifest=JSON.parse(await readFile(join(root,'shrub-02-manifest.json'),'utf8'));
assert.equal(selected?.status,'integrated-development-island-candidate');assert.equal(selected?.productionStatus,'not-approved');
assert.equal(source.license,'CC0');assert.equal(source.assetPage,selected.sourceUrl);assert.equal(source.filesHash,selected.sourceFilesHash);assert.equal(manifest.filesHash,source.filesHash);assert.equal(manifest.license,'CC0');
assert.match(source.source.sha256,/^[a-f0-9]{64}$/);assert.match(source.source.md5,/^[a-f0-9]{32}$/);
const gltf=JSON.parse(await readFile(join(root,'shrub_02_lods.gltf'),'utf8')),binary=await readFile(join(root,gltf.buffers[0].uri));
assert.equal(binary.length,gltf.buffers[0].byteLength);assert.deepEqual(gltf.asset.extras.lodTriangleCounts,manifest.triangleCounts);assert.equal(manifest.triangleCounts.length,4);
for(const [index,name]of ['LOD0','LOD1','LOD2','LOD3'].entries()){
  const rootNode=gltf.nodes.findIndex(node=>node.name===name);assert.notEqual(rootNode,-1,`missing ${name}`);
  const stack=[...gltf.nodes[rootNode].children],seen=new Set();let triangles=0;
  while(stack.length){const nodeIndex=stack.pop();if(seen.has(nodeIndex))continue;seen.add(nodeIndex);const node=gltf.nodes[nodeIndex];if(node.children)stack.push(...node.children);if(node.mesh!==undefined)for(const primitive of gltf.meshes[node.mesh].primitives)triangles+=gltf.accessors[primitive.indices].count/3;}
  assert.equal(triangles,manifest.triangleCounts[index],`${name} triangle count mismatch`);
  if(index)assert.ok(triangles<manifest.triangleCounts[index-1],`${name} did not simplify`);
}
for(const output of manifest.outputs){const path=join('public',output.path),bytes=await readFile(path);assert.equal(bytes.length,output.bytes,path);assert.equal(hash(bytes),output.sha256,path);}
for(const filename of ['shrub_02_diff_1k.jpg','shrub_02_nor_gl_1k.jpg','shrub_02_arm_1k.jpg']){const image=await sharp(join(root,'textures',filename)).metadata();assert.ok(image.width>=512&&image.width<=1024&&image.height>=512&&image.height<=1024,filename);}
assert.deepEqual(gltf.images.map(image=>image.uri),['textures/shrub_02_nor_gl_1k.jpg','textures/shrub_02_diff_1k.jpg','textures/shrub_02_arm_1k.jpg']);
console.log(`PASS shrub_02 provenance, CC0, source GLTF SHA ${source.source.sha256}, texture dimensions, runtime paths and four LODs ${manifest.triangleCounts.join('/')}`);
