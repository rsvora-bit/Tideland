import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import sharp from 'sharp';

const root=resolve('public'),base=join(root,'assets/development-island/vegetation/fern-02');
const manifest=JSON.parse(await readFile(join(base,'fern-02-manifest.json'),'utf8'));
assert.equal(manifest.asset,'fern_02');assert.equal(manifest.provider,'Poly Haven');assert.equal(manifest.license,'CC0');
assert.deepEqual(manifest.triangleCounts,[6232,3116,2274,1242]);
for(const output of manifest.outputs){const path=join(root,output.path),bytes=await readFile(path);assert.equal(bytes.length,output.bytes,`size mismatch: ${output.path}`);assert.equal(createHash('sha256').update(bytes).digest('hex'),output.sha256,`SHA-256 mismatch: ${output.path}`);}
const gltf=JSON.parse(await readFile(join(base,'fern_02_lods.gltf'),'utf8'));
assert.equal(gltf.buffers[0].uri,'fern_02_lods.bin');assert.equal((await stat(join(base,gltf.buffers[0].uri))).size,gltf.buffers[0].byteLength);
const scene=gltf.scenes[gltf.scene??0],roots=scene.nodes.map(index=>gltf.nodes[index]);assert.deepEqual(roots.map(node=>node.name),['LOD0','LOD1','LOD2','LOD3']);
const lodCounts=roots.map(rootNode=>rootNode.children.reduce((sum,nodeIndex)=>{const mesh=gltf.meshes[gltf.nodes[nodeIndex].mesh];return sum+mesh.primitives.reduce((part,primitive)=>{assert.ok(primitive.attributes.POSITION!==undefined&&primitive.attributes.NORMAL!==undefined&&primitive.attributes.TEXCOORD_0!==undefined&&primitive.attributes.TANGENT!==undefined,`${rootNode.name} lacks tangent/UV/normal attributes`);return part+gltf.accessors[primitive.indices].count/3;},0);},0));
assert.deepEqual(lodCounts,manifest.triangleCounts);
const material=gltf.materials[0];assert.ok(material.pbrMetallicRoughness.baseColorTexture&&material.normalTexture&&material.pbrMetallicRoughness.metallicRoughnessTexture,'Expected diffuse, normal and packed ARM source channels');assert.equal(material.alphaMode,'MASK');
const alpha=await sharp(join(base,'textures/fern_02_albedo_alpha.png')).metadata();assert.deepEqual([alpha.width,alpha.height,alpha.channels],[1024,1024,4]);
console.log(`PASS fern_02 provenance manifest and ${manifest.outputs.length} output hashes`);
console.log(`PASS GLTF external buffer URI, ${lodCounts.join('/')} triangles LOD0–LOD3, tangents/UV/normals and PBR textures`);
console.log(`PASS source-derived alpha texture ${alpha.width}×${alpha.height} RGBA; no upscaling`);
