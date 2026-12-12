import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import sharp from 'sharp';

const args=process.argv.slice(2),ids=args.filter(value=>!value.startsWith('--'));
const option=name=>args.find(value=>value.startsWith(`--${name}=`))?.slice(name.length+3);
const sourceRoot=option('source')||'/tmp/tideland-selected-ambientcg/source',manifestPath=option('manifest')||'src/rendering/approvedAmbientCGFamilySources.json',allowPartial=args.includes('--allow-partial'),unusableReportPath=option('unusable-report')||'/tmp/tideland-selected-ambientcg/unusable-assets.json';
if(!ids.length||new Set(ids).size!==ids.length)throw new Error('Pass one or more exact selected ambientCG IDs');
const register=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8'));
const selected=new Map(register.materials.filter(asset=>asset.provider==='ambientcg'&&asset.kind==='standalone-material').map(asset=>[asset.id,asset]));
for(const id of ids)if(!selected.has(id))throw new Error(`Not an exact selected standalone ambientCG material ID: ${id}`);
await mkdir(sourceRoot,{recursive:true});
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex'),assets=[],unusable=[];
const url=`https://ambientcg.com/api/v3/assets?id=${encodeURIComponent(ids.join(','))}&type=material&include=maps,downloads,dimensions,releaseDate,url,title`;
const response=await fetch(url);if(!response.ok)throw new Error(`ambientCG v3 API ${response.status}`);
const payload=await response.json();
for(const id of ids){
  const info=payload.assets.find(asset=>asset.id===id);if(!info)throw new Error(`${id}: exact asset not present in official API response`);
  const selectedEntry=selected.get(id),download=info.downloads.find(item=>item.attributes==='1K-JPG'&&item.extension==='zip'),dimension=info.dimensions?.width,physicalWidthMeters=typeof dimension==='number'&&dimension>0?dimension/100:null;
  const unavailable=!physicalWidthMeters?`${id}: provider has no physical dimension; do not guess a texture scale`:!download?.url||!Number.isSafeInteger(download.size)||!info.maps.includes('color')||!info.maps.includes('normal')||!info.maps.includes('roughness')?`${id}: official 1K package or required PBR channels unavailable`:null;
  if(unavailable){if(!allowPartial)throw new Error(unavailable);unusable.push({id,sourceUrl:selectedEntry.sourceUrl,reason:unavailable,providerDimensions:info.dimensions??null,providerMaps:info.maps??[]});console.warn(`BLOCKED ${unavailable}`);continue;}
  const zipResponse=await fetch(download.url);if(!zipResponse.ok)throw new Error(`${id}: source zip download failed (${zipResponse.status})`);
  const zip=Buffer.from(await zipResponse.arrayBuffer());if(zip.length!==download.size)throw new Error(`${id}: source package byte count differs from official API`);
  const zipFilename=`${id}_1K-JPG.zip`,zipPath=join(sourceRoot,zipFilename);await writeFile(zipPath,zip);
  const entries=execFileSync('unzip',['-Z1',zipPath],{encoding:'utf8',maxBuffer:32*1024*1024}).trim().split(/\r?\n/),mapSpecs=[['albedo','Color'],['normal','NormalGL'],['roughness','Roughness']],maps={};
  for(const [channel,suffix] of mapSpecs){
    const entry=entries.find(name=>name===`${id}_1K-JPG_${suffix}.jpg`);if(!entry)throw new Error(`${id}: package is missing exact ${suffix} map`);
    const bytes=execFileSync('unzip',['-p',zipPath,entry],{maxBuffer:32*1024*1024});if(!bytes.length)throw new Error(`${id}/${channel}: empty source map`);
    const metadata=await sharp(bytes).metadata();if(!metadata.width||!metadata.height)throw new Error(`${id}/${channel}: invalid source image dimensions`);
    const sourceFilename=`${id}-${channel}.jpg`;await writeFile(join(sourceRoot,sourceFilename),bytes);
    maps[channel]={sourceFilename,sourceBytes:bytes.length,sourceSha256:sha256(bytes),width:metadata.width,height:metadata.height};
    console.log(`VERIFIED ${id}/${channel} ${metadata.width}x${metadata.height} ${bytes.length} B SHA256 ${maps[channel].sourceSha256}`);
  }
  const slug=id.replace(/([a-z])([A-Z])/g,'$1-$2').replace(/([a-z])(\d)/g,'$1-$2').toLowerCase();
  assets.push({id,slug,label:info.title,sourceUrl:selectedEntry.sourceUrl,pageUrl:info.url,releaseDate:info.releaseDate,providerMaps:info.maps,providerDimensions:info.dimensions,physicalWidthMeters,zipUrl:download.url,zipFilename,zipBytes:zip.length,zipSha256:sha256(zip),maps});
  console.log(`VERIFIED ${id} official package ${zip.length} B SHA256 ${sha256(zip)} · maps ${info.maps.join(',')}`);
}
const manifest={schemaVersion:1,provider:'ambientCG',license:'CC0 1.0',licenseUrl:'https://docs.ambientcg.com/license/',apiUrl:url,assets};
if(allowPartial){await mkdir(dirname(unusableReportPath),{recursive:true});await writeFile(unusableReportPath,JSON.stringify({checked:ids.length,prepared:assets.length,unusable},null,2)+'\n');}
if(!assets.length)throw new Error(`No selected ambientCG assets had complete source metadata and an explicit physical scale; see ${allowPartial?unusableReportPath:'the provider response'}`);
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log(`Wrote ${assets.length} exact selected ambientCG source records to ${manifestPath}; selected source maps: ${sourceRoot}`);
