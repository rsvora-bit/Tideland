import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import sharp from 'sharp';

const provenancePath='src/rendering/approvedAmbientCGLeafAtlasSources.json';
const sourceRoot=process.env.TIDELAND_LEAF_ATLAS_SOURCE??'/tmp/tideland-selected-leafset/source';
const outputRoot='public/assets/development-island/vegetation/leaf-atlases';
const polyhavenProvenancePath='src/rendering/approvedPolyHavenPeriwinkleAtlasSources.json';
const polyhavenSourceRoot=process.env.TIDELAND_PERIWINKLE_ATLAS_SOURCE??'/tmp/tideland-selected-periwinkle/source';
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const provenance=JSON.parse(await readFile(provenancePath,'utf8'));
if(provenance.provider!=='ambientCG'||provenance.license!=='CC0 1.0')throw new Error('Leaf atlases require exact ambientCG CC0 provenance');

const outputs=[];
for(const asset of provenance.assets){
  if(asset.kind!=='leaf-atlas'||asset.scaleMeters!==null||asset.providerDimensions?.width!==0||asset.providerDimensions?.height!==0)throw new Error(`${asset.id} is not a dimensionless source atlas`);
  const maps={};
  for(const [kind,entry]of Object.entries(asset.maps)){
    const bytes=await readFile(join(sourceRoot,entry.file));
    if(bytes.length!==entry.bytes||sha256(bytes)!==entry.sha256)throw new Error(`${asset.id} ${kind} source hash/size mismatch`);
    const metadata=await sharp(bytes).metadata();
    if(metadata.width!==entry.width||metadata.height!==entry.height)throw new Error(`${asset.id} ${kind} source dimensions mismatch`);
    maps[kind]=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true});
  }
  const color=maps.albedo,opacity=maps.opacity;
  if(!color||!opacity||!maps.normal||!maps.roughness)throw new Error(`${asset.id} is missing a required source channel`);
  if(color.info.width!==opacity.info.width||color.info.height!==opacity.info.height||color.info.channels!==3||opacity.info.channels<1)throw new Error(`${asset.id} color/opacity layouts are incompatible`);
  for(const kind of ['normal','roughness'])if(maps[kind].info.width!==color.info.width||maps[kind].info.height!==color.info.height)throw new Error(`${asset.id} ${kind} dimensions do not match color`);
  const rgba=Buffer.alloc(color.info.width*color.info.height*4);
  for(let pixel=0;pixel<color.info.width*color.info.height;pixel++){
    rgba[pixel*4]=color.data[pixel*3];rgba[pixel*4+1]=color.data[pixel*3+1];rgba[pixel*4+2]=color.data[pixel*3+2];rgba[pixel*4+3]=opacity.data[pixel*opacity.info.channels];
  }
  const slug=asset.id.toLowerCase(),assetOutputs=[];
  for(const resolution of [512,1024]){
    if(resolution>Math.max(color.info.width,color.info.height))continue;
    const ratio=resolution/Math.max(color.info.width,color.info.height),width=Math.round(color.info.width*ratio),height=Math.round(color.info.height*ratio);
    for(const [kind,data,channels]of [['albedo',rgba,4],['normal',maps.normal.data,maps.normal.info.channels],['roughness',maps.roughness.data,maps.roughness.info.channels]]){
      const source=kind==='albedo'?{data:rgba,channels:4}:{data:maps[kind].data,channels:maps[kind].info.channels};
      const output=await sharp(source.data,{raw:{width:color.info.width,height:color.info.height,channels:source.channels}}).resize(width,height,{fit:'fill',kernel:'lanczos3'}).webp({lossless:true,effort:6}).toBuffer();
      const relative=`${slug}/${kind}-${resolution}.webp`,path=join(outputRoot,relative);await mkdir(dirname(path),{recursive:true});await writeFile(path,output);
      assetOutputs.push({kind,resolution,width,height,path:path.replace(/^public\//,''),bytes:output.length,sha256:sha256(output)});
    }
  }
  outputs.push({...asset,provider:'ambientCG',displayAspect:color.info.width/color.info.height,previewOnly:true,previewUsesProviderUvLayout:true,physicalScaleMeters:null,outputs:assetOutputs});
}
const polyhaven=JSON.parse(await readFile(polyhavenProvenancePath,'utf8'));
if(polyhaven.provider!=='Poly Haven'||polyhaven.license!=='CC0'||polyhaven.asset!=='periwinkle_plant'||polyhaven.assetPage!=='https://polyhaven.com/a/periwinkle_plant'||polyhaven.physicalTextureScaleMeters!==null||polyhaven.restriction!=='Atlas inspection only; model geometry, UV assignment to plants and world use are not approved.')throw new Error('Invalid exact Poly Haven periwinkle atlas provenance or scope');
const polyMaps={};
for(const [kind,entry]of Object.entries(polyhaven.maps)){
  const bytes=await readFile(join(polyhavenSourceRoot,entry.file));if(bytes.length!==entry.bytes||sha256(bytes)!==entry.sha256)throw new Error(`periwinkle_plant ${kind} source hash/size mismatch`);
  const metadata=await sharp(bytes).metadata();if(metadata.width!==entry.width||metadata.height!==entry.height)throw new Error(`periwinkle_plant ${kind} source dimensions mismatch`);
  polyMaps[kind]=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true});
}
const color=polyMaps.albedo,opacity=polyMaps.opacity;if(!color||!opacity||!polyMaps.normal||!polyMaps.roughness||color.info.width!==opacity.info.width||color.info.height!==opacity.info.height||color.info.channels!==3||opacity.info.channels<1)throw new Error('periwinkle_plant source maps are incomplete or incompatible');
for(const kind of ['normal','roughness'])if(polyMaps[kind].info.width!==color.info.width||polyMaps[kind].info.height!==color.info.height)throw new Error(`periwinkle_plant ${kind} dimensions do not match its diffuse atlas`);
const rgba=Buffer.alloc(color.info.width*color.info.height*4);for(let pixel=0;pixel<color.info.width*color.info.height;pixel++){rgba[pixel*4]=color.data[pixel*3];rgba[pixel*4+1]=color.data[pixel*3+1];rgba[pixel*4+2]=color.data[pixel*3+2];rgba[pixel*4+3]=opacity.data[pixel*opacity.info.channels];}
const periwinkleOutputs=[];
for(const resolution of [512,1024]){const scale=resolution/Math.max(color.info.width,color.info.height),width=Math.round(color.info.width*scale),height=Math.round(color.info.height*scale);for(const kind of ['albedo','normal','roughness']){const source=kind==='albedo'?{data:rgba,channels:4}:polyMaps[kind],buffer=await sharp(source.data,{raw:{width:color.info.width,height:color.info.height,channels:source.channels??source.info.channels}}).resize(width,height,{fit:'fill',kernel:'lanczos3'}).webp({lossless:true,effort:6}).toBuffer(),relative=`periwinkle_plant/${kind}-${resolution}.webp`,path=join(outputRoot,relative);await mkdir(dirname(path),{recursive:true});await writeFile(path,buffer);periwinkleOutputs.push({kind,resolution,width,height,path:path.replace(/^public\//,''),bytes:buffer.length,sha256:sha256(buffer)});}}
outputs.push({id:'periwinkle_plant',kind:'model-derived-material-atlas',provider:'Poly Haven',license:'CC0',licenseUrl:polyhaven.licenseUrl,sourceUrl:polyhaven.assetPage,providerFilesHash:polyhaven.providerFilesHash,providerAuthors:polyhaven.providerAuthors,modelDimensionsMeters:polyhaven.modelDimensionsMeters,providerMapDimensions:{width:color.info.width,height:color.info.height},displayAspect:color.info.width/color.info.height,scaleMeters:null,physicalScaleMeters:null,previewOnly:true,previewUsesProviderUvLayout:true,restriction:polyhaven.restriction,maps:Object.fromEntries(Object.entries(polyhaven.maps).map(([kind,map])=>[kind,{sourceUrl:map.sourceUrl,sha256:map.sha256,md5:map.md5,bytes:map.bytes,width:map.width,height:map.height,format:map.format,channels:map.channels,providerMap:map.providerMap}])),outputs:periwinkleOutputs});
const manifest={schemaVersion:2,purpose:'Development Island foliage atlas inspection only; not a plant model, not assigned to plant geometry, not a world material; no physical texture scale is implied.',alpha:{source:'provider opacity map composited losslessly into albedo WebP alpha',alphaTest:.5,mipmaps:'runtime alpha-coverage-preserving CPU chain'},assets:outputs};
const manifestBytes=Buffer.from(JSON.stringify(manifest,null,2)+'\n');await writeFile(join(outputRoot,'manifest.json'),manifestBytes);
console.log(`PASS · ${outputs.length} atlases · ${outputs.reduce((sum,item)=>sum+item.outputs.length,0)} lossless WebP outputs · CC0 source SHA-256 verified · ${sha256(manifestBytes)} manifest SHA-256`);
