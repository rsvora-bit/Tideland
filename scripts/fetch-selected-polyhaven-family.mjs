import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';

const args=process.argv.slice(2),ids=args.filter(value=>!value.startsWith('--'));
const value=name=>{const arg=args.find(entry=>entry.startsWith(`--${name}=`));return arg?.slice(name.length+3);};
const sourceRoot=value('source')||'/tmp/tideland-selected-polyhaven/source',manifestPath=value('manifest')||'src/rendering/approvedSelectedFamilySources.json';
if(!ids.length||new Set(ids).size!==ids.length)throw new Error('Pass one or more exact selected Poly Haven IDs');
const register=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8')),selected=new Map(register.materials.filter(asset=>asset.provider==='poly-haven'&&asset.kind==='standalone-material').map(asset=>[asset.id,asset]));
for(const id of ids)if(!selected.has(id))throw new Error(`Not an exact selected standalone Poly Haven material ID: ${id}`);
await mkdir(sourceRoot,{recursive:true});
const json=async url=>{const response=await fetch(url,{headers:{'user-agent':'Tideland selected asset intake/1.0'}});if(!response.ok)throw new Error(`Poly Haven API ${response.status}: ${url}`);return response.json();};
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex'),assets=[];
for(const id of ids){
  const [info,files]=await Promise.all([json(`https://api.polyhaven.com/info/${id}`),json(`https://api.polyhaven.com/files/${id}`)]);
  if(!info.dimensions?.length||!info.authors||!info.files_hash)throw new Error(`${id}: provider metadata lacks dimensions/authors/files hash`);
  const maps={};
  for(const [channel,providerKey] of [['albedo','Diffuse'],['normal','nor_gl'],['roughness','Rough']]){
    const source=files[providerKey]?.['1k']?.jpg;if(!source?.url||!source.size||!source.md5)throw new Error(`${id}: official 1K JPG ${providerKey} map unavailable`);
    const response=await fetch(source.url);if(!response.ok)throw new Error(`${id}/${channel}: download failed (${response.status})`);
    const bytes=Buffer.from(await response.arrayBuffer()),metadata=await sharp(bytes).metadata(),md5=createHash('md5').update(bytes).digest('hex');
    if(bytes.length!==source.size||md5!==source.md5||!metadata.width||!metadata.height)throw new Error(`${id}/${channel}: provider byte count, MD5 or image dimension mismatch`);
    const sourceFilename=`${id}-${channel}.jpg`;await writeFile(join(sourceRoot,sourceFilename),bytes);
    maps[channel]={sourceUrl:source.url,sourceFilename,sourceBytes:bytes.length,sourceMd5:md5,sourceSha256:sha256(bytes),width:metadata.width,height:metadata.height};
    console.log(`VERIFIED ${id}/${channel} ${metadata.width}x${metadata.height} ${bytes.length} B MD5 ${md5} SHA256 ${maps[channel].sourceSha256}`);
  }
  assets.push({id,slug:id,label:info.name,sourceUrl:`https://polyhaven.com/a/${id}`,filesHash:info.files_hash,authors:info.authors,physicalWidthMeters:info.dimensions[0]/1000,physicalHeightMeters:info.dimensions[1]/1000,maps});
}
const manifest={schemaVersion:1,provider:'Poly Haven',license:'CC0',licenseUrl:'https://polyhaven.com/license',assetPages:assets.map(asset=>asset.sourceUrl),assets};
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log(`Wrote ${assets.length} exact selected CC0 source records to ${manifestPath}; source maps: ${sourceRoot}`);
