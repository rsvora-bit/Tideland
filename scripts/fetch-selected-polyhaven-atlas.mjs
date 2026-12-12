import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';

const id='periwinkle_plant',sourceRoot='/tmp/tideland-selected-periwinkle/source',manifestPath='src/rendering/approvedPolyHavenPeriwinkleAtlasSources.json';
const selection=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8')),selected=selection.materials.find(asset=>asset.provider==='poly-haven'&&asset.id===id);
if(!selected||selected.restriction!=='atlas only; model not approved'||selected.sourceUrl!==`https://polyhaven.com/a/${id}`)throw new Error('Periwinkle is no longer an exact atlas-only selected asset');
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex'),md5=bytes=>createHash('md5').update(bytes).digest('hex');
const json=async url=>{const response=await fetch(url,{headers:{'user-agent':'Tideland selected atlas intake/1.0'}});if(!response.ok)throw new Error(`Poly Haven API ${response.status}: ${url}`);return response.json();};
const [info,files]=await Promise.all([json(`https://api.polyhaven.com/info/${id}`),json(`https://api.polyhaven.com/files/${id}`)]);
if(!info.files_hash||!info.dimensions||!info.authors)throw new Error('Official model metadata is incomplete');
await mkdir(sourceRoot,{recursive:true});
const requested=[['albedo','Diffuse','jpg'],['opacity','opacity','png'],['normal','nor_gl','jpg'],['roughness','Rough','jpg']],maps={};let totalBytes=0;
for(const [channel,providerKey,format]of requested){
  const source=files[providerKey]?.['1k']?.[format];if(!source?.url||!source.size||!source.md5)throw new Error(`${id}: official 1K ${providerKey}.${format} source unavailable`);
  const url=new URL(source.url);if(url.hostname!=='dl.polyhaven.org'||!url.pathname.includes(`/${id}/`))throw new Error(`Unapproved ${id} map host/path`);
  if(totalBytes+source.size>5_000_000)throw new Error(`${id} selected source maps exceed the 5 MB intake bound`);
  const response=await fetch(source.url);if(!response.ok)throw new Error(`${id}/${channel} download failed (${response.status})`);
  const bytes=Buffer.from(await response.arrayBuffer()),metadata=await sharp(bytes).metadata();if(bytes.length!==source.size||md5(bytes)!==source.md5||!metadata.width||!metadata.height)throw new Error(`${id}/${channel} provider byte count, MD5 or dimensions mismatch`);
  const file=`${id}-${channel}.${format}`;await writeFile(join(sourceRoot,file),bytes);totalBytes+=bytes.length;
  maps[channel]={file,sourceUrl:source.url,bytes:bytes.length,md5:md5(bytes),sha256:sha256(bytes),width:metadata.width,height:metadata.height,format,channels:metadata.channels,providerMap:providerKey};
  console.log(`VERIFIED ${id}/${channel} ${metadata.width}x${metadata.height} ${bytes.length} B MD5 ${maps[channel].md5} SHA256 ${maps[channel].sha256}`);
}
const first=maps.albedo;for(const [channel,map]of Object.entries(maps))if(map.width!==first.width||map.height!==first.height)throw new Error(`${id}/${channel} dimensions differ from the source atlas`);
const manifest={schemaVersion:1,provider:'Poly Haven',license:'CC0',licenseUrl:'https://polyhaven.com/license',asset:id,assetPage:selected.sourceUrl,providerFilesHash:info.files_hash,providerAuthors:info.authors,modelDimensionsMeters:info.dimensions.map(value=>value/1000),physicalTextureScaleMeters:null,restriction:'Atlas inspection only; model geometry, UV assignment to plants and world use are not approved.',maps};
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log(`PASS ${id} · official CC0 map sources verified · ${totalBytes} B downloaded · atlas scale intentionally unset · manifest ${manifestPath}`);
