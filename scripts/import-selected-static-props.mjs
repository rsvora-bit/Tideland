import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';

const ids=process.argv.slice(2).length?process.argv.slice(2):['barrel_03','wooden_crate_01','old_military_crate','plastic_crate_01','metal_jerrycan'];
const allowed=new Set(['barrel_03','wooden_crate_01','old_military_crate','plastic_crate_01','metal_jerrycan','sand_rocks_small_01']);
const registry=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8'));
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex'),md5=bytes=>createHash('md5').update(bytes).digest('hex');
for(const id of ids){
  if(!allowed.has(id))throw new Error(`${id} is not in the owner-approved static prop batch`);
  const selected=registry.models.find(entry=>entry.provider==='poly-haven'&&entry.id===id);
  if(!selected)throw new Error(`${id} is absent from the exact owner selection register`);
  const [infoResponse,filesResponse]=await Promise.all([fetch(`https://api.polyhaven.com/info/${id}`),fetch(`https://api.polyhaven.com/files/${id}`)]);
  if(!infoResponse.ok||!filesResponse.ok)throw new Error(`${id} Poly Haven API lookup failed`);
  const info=await infoResponse.json(),filesApi=await filesResponse.json(),format=filesApi.gltf?.['1k']?.gltf;
  if(!format||!info.files_hash||!Array.isArray(info.dimensions)||info.dimensions.length!==3)throw new Error(`${id} has no official 1K glTF, provider hash, or dimensions`);
  const sourceRoot=process.env.TIDELAND_PROP_SOURCE??`/tmp/tideland-${id}-source`,runtimeSlug=id==='sand_rocks_small_01'?'sand-rocks-small-01':id.replaceAll('_','-'),runtimeRoot=`public/assets/development-island/props/${runtimeSlug}`;
  const sourceEntry=await download(format,`${id}_1k.gltf`);
  const includes=Object.entries(format.include??{});
  if(!includes.some(([name])=>name.endsWith('.bin')))throw new Error(`${id} glTF has no provider geometry binary`);
  const entries=[sourceEntry];
  for(const [name,file]of includes)entries.push(await download(file,name));
  const gltf=JSON.parse((await readFile(join(sourceRoot,sourceEntry.local))).toString('utf8'));
  if(!gltf.buffers?.some(buffer=>entries.some(entry=>entry.local===buffer.uri)))throw new Error(`${id} glTF binary reference is not included in the official file list`);
  const referenced=new Set((gltf.images??[]).map(image=>image.uri));
  for(const image of referenced)if(!entries.some(entry=>entry.local===image))throw new Error(`${id} GLTF texture ${image} is missing from official package includes`);
  if(!gltf.meshes?.length||!gltf.materials?.length)throw new Error(`${id} GLTF is missing mesh/material data`);
  await mkdir(runtimeRoot,{recursive:true});
  const outputs=[];
  for(const entry of entries){
    const bytes=await readFile(join(sourceRoot,entry.local));await mkdir(dirname(join(runtimeRoot,entry.local)),{recursive:true});await copyFile(join(sourceRoot,entry.local),join(runtimeRoot,entry.local));
    outputs.push({path:`assets/development-island/props/${runtimeSlug}/${entry.local}`,bytes:bytes.length,sha256:sha256(bytes)});
  }
  const manifest={schemaVersion:1,provider:'Poly Haven',asset:id,license:'CC0',licenseUrl:'https://polyhaven.com/license',assetPage:selected.sourceUrl,api:{info:`https://api.polyhaven.com/info/${id}`,files:`https://api.polyhaven.com/files/${id}`},filesHash:info.files_hash,providerDimensionsMillimeters:info.dimensions,dimensionsMeters:info.dimensions.map(value=>value/1000),providerTriangleCount:info.polycount,source:sourceEntry,files:entries.slice(1),mapRoles:{baseColor:'sRGB',normal:'OpenGL +Y, linear',metallicRoughness:'linear; glTF green=roughness, blue=metalness'},outputs};
  const manifestPath=`src/rendering/approved${id.split('_').map(part=>part[0].toUpperCase()+part.slice(1)).join('')}Sources.json`;
  await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  const runtimeGltf=JSON.parse((await readFile(join(runtimeRoot,sourceEntry.local))).toString('utf8'));
  for(const image of runtimeGltf.images??[]){const bytes=await readFile(join(runtimeRoot,image.uri));if(sha256(bytes)!==outputs.find(output=>output.path.endsWith(`/${image.uri}`))?.sha256)throw new Error(`${id} runtime image did not match verified source bytes`);}
  console.log(`PASS ${id} · CC0 · ${info.files_hash} · ${info.polycount} provider triangles · ${outputs.length} files · ${outputs.reduce((sum,value)=>sum+value.bytes,0)} bytes · ${manifestPath}`);

  async function download(file,local){
    const url=new URL(file.url);if(url.hostname!=='dl.polyhaven.org')throw new Error(`Unapproved provider host ${url.hostname}`);
    const path=join(sourceRoot,local);let bytes;
    try{bytes=await readFile(path);}catch(error){if(error.code!=='ENOENT')throw error;const response=await fetch(url);if(!response.ok)throw new Error(`${id} source fetch failed ${response.status}: ${url}`);bytes=Buffer.from(await response.arrayBuffer());await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes);}
    if(bytes.length!==file.size||md5(bytes)!==file.md5)throw new Error(`${id} source provider size/MD5 mismatch: ${local}`);
    return{local,url:url.href,bytes:bytes.length,md5:file.md5,sha256:sha256(bytes)};
  }
}
