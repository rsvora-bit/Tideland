import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';

const sourceRoot=process.env.TIDELAND_SELECTED_SURFACE_SOURCE||'/tmp/tideland-selected-terrain/source';
const sourceManifestPath=process.env.TIDELAND_SELECTED_SURFACE_MANIFEST||'src/rendering/approvedSoilFamilySources.json';
const outputManifestPath=process.env.TIDELAND_SELECTED_SURFACE_OUTPUT||'public/assets/development-island/materials/approved-soil-family.json';
const sourceManifest=JSON.parse(await readFile(sourceManifestPath,'utf8'));
if(!['CC0','CC0 1.0'].includes(sourceManifest.license)||!['Poly Haven','ambientCG'].includes(sourceManifest.provider)||sourceManifest.assets.length<1)throw new Error('Unexpected owner-selected surface source manifest');
const outputRoot='public/assets/development-island/materials';
const outputManifest={schemaVersion:1,provider:sourceManifest.provider,license:sourceManifest.license,licenseUrl:sourceManifest.licenseUrl,assets:[]};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const sizes=[512,1024];

for(const asset of sourceManifest.assets){
  const directory=asset.id==='dirt'?'soil-dirt':asset.slug?.replaceAll('_','-')??asset.id.replaceAll('_','-'),output={...asset,id:asset.slug??(asset.id==='dirt'?'soil-dirt':asset.id.replaceAll('_','-')),providerId:asset.id,directory,variants:{}};
  for(const [channel,source] of Object.entries(asset.maps)){
    const input=join(sourceRoot,`${asset.id}-${channel}.jpg`),inputBytes=await readFile(input),sourceMeta=await sharp(inputBytes).metadata();
    if(inputBytes.length!==source.sourceBytes||hash(inputBytes)!==source.sourceSha256||sourceMeta.width!==source.width||sourceMeta.height!==source.height||!source.width||!source.height||Math.max(source.width,source.height)>2048)throw new Error(`${asset.id}/${channel}: source provenance or dimensions mismatch`);
    for(const size of sizes){
      const path=join(outputRoot,directory,`${channel}-${size}.webp`);await mkdir(dirname(path),{recursive:true});
      if(channel==='normal'){
      const {data,info}=await sharp(inputBytes).resize({width:size,height:size,fit:'inside',withoutEnlargement:true,kernel:'lanczos3'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
        if(info.channels<3)throw new Error(`${asset.id}/${channel}: expected RGB tangent-space normal`);
        for(let i=0;i<data.length;i+=info.channels){let x=data[i]/127.5-1,y=data[i+1]/127.5-1,z=data[i+2]/127.5-1;const length=Math.hypot(x,y,z)||1;x/=length;y/=length;z/=length;data[i]=Math.round((x*.5+.5)*255);data[i+1]=Math.round((y*.5+.5)*255);data[i+2]=Math.round((z*.5+.5)*255);}
        await sharp(data,{raw:{width:info.width,height:info.height,channels:info.channels}}).webp({lossless:true}).toFile(path);
      }else if(channel==='opacity'||channel==='metalness')await sharp(inputBytes).resize({width:size,height:size,fit:'inside',withoutEnlargement:true,kernel:'lanczos3'}).webp({lossless:true,effort:6}).toFile(path);
      else await sharp(inputBytes).resize({width:size,height:size,fit:'inside',withoutEnlargement:true,kernel:'lanczos3'}).webp({quality:92,effort:6}).toFile(path);
      const bytes=await readFile(path),metadata=await sharp(bytes).metadata(),file=await stat(path);
      if(Math.max(metadata.width,metadata.height)!==size)throw new Error(`${path}: unexpected long-edge dimensions`);
      output.variants[`${channel}-${size}`]={path:path.replace('public/',''),width:metadata.width,height:metadata.height,bytes:file.size,sha256:hash(bytes),sourceSha256:source.sourceSha256,processing:channel==='normal'?'Lanczos3 aspect-preserving downsample + per-pixel vector renormalization + lossless WebP':channel==='opacity'||channel==='metalness'?'Lanczos3 aspect-preserving downsample + lossless WebP (data mask)':'Lanczos3 aspect-preserving downsample + WebP quality 92'};
    }
  }
  outputManifest.assets.push(output);
}
await writeFile(outputManifestPath,JSON.stringify(outputManifest,null,2)+'\n');
console.log(`Prepared ${outputManifest.assets.length} approved surface materials at ${sizes.join('/')} px; no source was upscaled.`);
