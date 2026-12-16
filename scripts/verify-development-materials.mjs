import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';

const root='public/assets/development-island/materials',manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
const sourceRoughnessHashes=['rock-01','ground-085'].map(id=>manifest.materials[id].maps.roughness.sha256);
if(sourceRoughnessHashes.some(hash=>!/^[a-f0-9]{64}$/.test(hash))||new Set(sourceRoughnessHashes).size!==2)throw Error('Approved roughness source hashes must be valid and distinct');
let verified=0;
for(const [id,material] of Object.entries(manifest.materials))for(const [name,expected] of Object.entries(material.variants)){
  const [channel,sizeText]=name.split('-'),size=Number(sizeText),path=join(root,id,`${name}.webp`),bytes=await readFile(path),metadata=await sharp(bytes).metadata(),file=await stat(path),sha256=createHash('sha256').update(bytes).digest('hex');
  if(![512,1024,2048].includes(size)||metadata.width!==size||metadata.height!==size||file.size!==expected.bytes||sha256!==expected.sha256)throw Error(`Approved material manifest mismatch: ${path}`);
  verified++;console.log(`PASS ${id} ${name} · ${size}×${size} · ${file.size} B · ${sha256}`);
}
if(verified!==18)throw Error(`Expected 18 approved variants, verified ${verified}`);
console.log(`Verified ${verified} approved Development Island texture maps`);

const rockFamily=JSON.parse(await readFile(join(root,'approved-rock-family.json'),'utf8'));
const sourceFamily=JSON.parse(await readFile('src/rendering/approvedRockFamilySources.json','utf8'));
if(rockFamily.schemaVersion!==1||rockFamily.license!=='CC0'||rockFamily.assets.length!==7||sourceFamily.license!=='CC0')throw Error('Invalid approved rock family manifest');
const sourceAssets=new Map(sourceFamily.assets.map(asset=>[asset.id,asset]));let rockVariants=0;
for(const asset of rockFamily.assets){
  const source=sourceAssets.get(asset.id);if(!source||asset.sourceUrl!==source.sourceUrl||asset.filesHash!==source.filesHash||asset.physicalWidthMeters!==source.physicalWidthMeters)throw Error(`Rock source provenance mismatch: ${asset.id}`);
  for(const [name,variant] of Object.entries(asset.variants)){
    const [channel,sizeText]=name.split('-'),size=Number(sizeText),map=source.maps[channel],bytes=await readFile(`public/${variant.path}`),metadata=await sharp(bytes).metadata(),sha256=createHash('sha256').update(bytes).digest('hex');
    if(!map||![512,1024].includes(size)||variant.width!==size||variant.height!==size||metadata.width!==size||metadata.height!==size||variant.sourceSha256!==map.sourceSha256||sha256!==variant.sha256||bytes.length!==variant.bytes)throw Error(`Approved rock variant mismatch: ${asset.id}/${name}`);
    rockVariants++;console.log(`PASS approved rock ${asset.id} ${name} · ${bytes.length} B · ${sha256}`);
  }
  if(Object.keys(asset.variants).length!==6)throw Error(`Incomplete approved rock variants: ${asset.id}`);
}
if(rockVariants!==42)throw Error(`Expected 42 approved rock family variants, verified ${rockVariants}`);
console.log(`Verified ${rockVariants} selected rock family variants`);

let terrainVariants=0,terrainMaterialCount=0;
let terrainExpectedVariants=0;
for(const [familyPath,sourcePath] of [['approved-soil-family.json','src/rendering/approvedSoilFamilySources.json'],['approved-coast-family.json','src/rendering/approvedCoastFamilySources.json'],['approved-grass-family.json','src/rendering/approvedGrassFamilySources.json'],['approved-snow-family.json','src/rendering/approvedSnowFamilySources.json'],['approved-bark-family.json','src/rendering/approvedBarkFamilySources.json'],['approved-wood-family.json','src/rendering/approvedWoodFamilySources.json'],['approved-masonry-family.json','src/rendering/approvedMasonryFamilySources.json'],['approved-metal-family.json','src/rendering/approvedMetalFamilySources.json'],['approved-metal-plate-03-family.json','src/rendering/approvedMetalPlate03Sources.json'],['approved-ambient-terrain-family.json','src/rendering/approvedAmbientCGFamilySources.json'],['approved-ambient-bark-family.json','src/rendering/approvedAmbientCGBarkSources.json'],['approved-ambientcg-scale-override-family.json','src/rendering/approvedAmbientCGScaleOverrideSources.json'],['approved-equipment-family.json','src/rendering/approvedEquipmentFamilySources.json']]){
  const family=JSON.parse(await readFile(join(root,familyPath),'utf8')),sourceManifest=JSON.parse(await readFile(sourcePath,'utf8'));
  const supportedLicense=license=>['CC0','CC0 1.0'].includes(license);
  if(family.schemaVersion!==1||!supportedLicense(family.license)||family.assets.length!==sourceManifest.assets.length||!supportedLicense(sourceManifest.license))throw Error(`Invalid approved surface family manifest: ${familyPath}`);
  if(familyPath==='approved-ambientcg-scale-override-family.json'){
    const overrides=JSON.parse(await readFile('src/rendering/material-scale-overrides.json','utf8'));
    if(sourceManifest.schemaVersion!==2||sourceManifest.scaleOverrides?.version!==overrides.version)throw Error('AmbientCG design-scale provenance is missing its matching versioned override');
    const expectedIds=Object.keys(overrides.overrides).sort(),sourceIds=sourceManifest.assets.map(asset=>asset.id).sort(),familyIds=family.assets.map(asset=>asset.providerId).sort();
    if(overrides.schemaVersion!==1||overrides.scope!=='isolated-development-island-visual-tests-only'||expectedIds.length!==11||JSON.stringify(sourceIds)!==JSON.stringify(expectedIds)||JSON.stringify(familyIds)!==JSON.stringify(expectedIds))throw Error('AmbientCG override family must contain each of the eleven exact owner-approved IDs once');
  }
  const sources=new Map(sourceManifest.assets.map(asset=>[asset.id,asset]));terrainMaterialCount+=family.assets.length;
  for(const asset of family.assets){
    const source=sources.get(asset.providerId??asset.id);if(!source||asset.sourceUrl!==source.sourceUrl||(source.filesHash!==undefined&&asset.filesHash!==source.filesHash)||asset.physicalWidthMeters!==source.physicalWidthMeters||(source.physicalHeightMeters!==undefined&&asset.physicalHeightMeters!==source.physicalHeightMeters))throw Error(`Surface source provenance mismatch: ${asset.id}`);
    if(familyPath==='approved-ambientcg-scale-override-family.json'){
      const overrides=JSON.parse(await readFile('src/rendering/material-scale-overrides.json','utf8')),approved=overrides.overrides[source.id];
      if(!approved||source.sourceUrl!==`https://ambientcg.com/view?id=${source.id}`||source.providerDimensions?.width!==0||source.providerDimensions?.height!==0||source.providerDimensions?.depth!==0||source.providerPhysicalWidthMeters!==null||source.physicalWidthMeters!==null||JSON.stringify(source.designScaleMeters)!==JSON.stringify(approved.designScaleMeters)||source.scaleOverrideVersion!==overrides.version||source.role!==approved.role||JSON.stringify(source.runtimeChannels)!==JSON.stringify(approved.runtimeChannels)||source.license!=='CC0 1.0'||!/^([a-f0-9]{64})$/.test(source.zipSha256))throw new Error(`AmbientCG provider dimension or explicit design-scale mismatch: ${source.id}`);
      if(JSON.stringify(Object.keys(source.maps))!==JSON.stringify(approved.runtimeChannels)||Object.values(source.maps).some(map=>!/^([a-f0-9]{64})$/.test(map.sourceSha256)||!Number.isSafeInteger(map.sourceBytes)||map.sourceBytes<=0||!map.sourceEntry||!['srgb','linear'].includes(map.colorSpace)))throw new Error(`Unexpected, incomplete, or unverified ambientCG source map channel: ${source.id}`);
    }
    for(const [name,variant] of Object.entries(asset.variants)){
      const [channel,sizeText]=name.split('-'),size=Number(sizeText),map=source.maps[channel],bytes=await readFile(`public/${variant.path}`),metadata=await sharp(bytes).metadata(),sha256=createHash('sha256').update(bytes).digest('hex');
      const scale=map?size/Math.max(map.width,map.height):0,expectedWidth=map?Math.max(1,Math.round(map.width*scale)):0,expectedHeight=map?Math.max(1,Math.round(map.height*scale)):0;
      if(!map||![512,1024].includes(size)||variant.width!==expectedWidth||variant.height!==expectedHeight||metadata.width!==expectedWidth||metadata.height!==expectedHeight||variant.sourceSha256!==map.sourceSha256||sha256!==variant.sha256||bytes.length!==variant.bytes)throw Error(`Approved surface variant mismatch: ${asset.id}/${name}`);
      if(familyPath==='approved-ambientcg-scale-override-family.json'&&['opacity','metalness'].includes(channel)&&!variant.processing?.includes('lossless WebP'))throw Error(`Mask/data channel must remain lossless: ${asset.id}/${name}`);
      terrainVariants++;console.log(`PASS approved surface ${asset.id} ${name} · ${bytes.length} B · ${sha256}`);
    }
    const expectedAssetVariants=Object.keys(source.maps).length*2;terrainExpectedVariants+=expectedAssetVariants;
    if(Object.keys(asset.variants).length!==expectedAssetVariants)throw Error(`Incomplete approved surface variants: ${asset.id}; expected ${expectedAssetVariants}`);
    if(source.designScaleMeters&&JSON.stringify(asset.designScaleMeters)!==JSON.stringify(source.designScaleMeters))throw Error(`Approved design scale mismatch: ${asset.id}`);
    if(source.scaleOverrideVersion&&asset.scaleOverrideVersion!==source.scaleOverrideVersion)throw Error(`Approved scale override version mismatch: ${asset.id}`);
    if(source.role&&asset.role!==source.role)throw Error(`Approved visual role mismatch: ${asset.id}`);
  }
}
if(terrainVariants!==terrainExpectedVariants)throw Error(`Expected ${terrainExpectedVariants} approved surface family variants across ${terrainMaterialCount} materials, verified ${terrainVariants}`);
console.log(`Verified ${terrainVariants} selected surface family variants across ${terrainMaterialCount} materials`);

const selection=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8')),intake=selection.verifiedMacSnapshot;
if(!intake||intake.familyMaterials!==terrainMaterialCount+rockFamily.assets.length||intake.familyWebpVariants!==terrainVariants+rockVariants)throw Error('Asset-selection macOS batch inventory does not match the verified family manifests');
const basePilotVariants=Object.values(manifest.materials).reduce((sum,material)=>sum+Object.keys(material.variants).length,0);
if(intake.basePilotMaterials!==Object.keys(manifest.materials).length||intake.basePilotWebpVariants!==basePilotVariants)throw Error('Asset-selection base-pilot inventory does not match the verified pilot manifest');

/* CP29: empty is valid until exact approved source-derived files arrive.
 * Verify provenance, actual KTX2 header/mip chain, channel semantics and output hash.
 * Never confuse packed ARM with scalar roughness. */
const ktxAllowedIds=new Set(['rock-01','ground-085','rock-face','coast-sand-01','forrest-ground-01','snow-03','pine-bark','wood-planks','corrugated-iron']);
const ktxSourceMap=new Map(Object.entries(manifest.materials).map(([id,entry])=>[id,Object.fromEntries(Object.entries(entry.maps).map(([ch,m])=>[ch,m.sha256]))]));
for(const familyPath of ['src/rendering/approvedRockFamilySources.json','src/rendering/approvedCoastFamilySources.json','src/rendering/approvedGrassFamilySources.json','src/rendering/approvedSnowFamilySources.json','src/rendering/approvedBarkFamilySources.json','src/rendering/approvedWoodFamilySources.json','src/rendering/approvedMetalFamilySources.json']){
  const family=JSON.parse(await readFile(familyPath,'utf8'));
  for(const asset of family.assets){const slug=asset.id.replaceAll('_','-');if(ktxAllowedIds.has(slug))ktxSourceMap.set(slug,Object.fromEntries(Object.entries(asset.maps).map(([ch,m])=>[ch,m.sourceSha256])));}
}
const ktxManifest=JSON.parse(await readFile('src/rendering/developmentKtx2Manifest.json','utf8'));
if(ktxManifest.schemaVersion!==1||!Array.isArray(ktxManifest.variants))throw Error('Invalid KTX2 manifest');
const ktxSeen=new Set(),ktxGroups=new Map();
for(const v of ktxManifest.variants){
  const {id,channel,resolution,encoding,colorSpace,semantic,sourceSha256,sha256,bytes,mipCount}=v;
  if(!ktxAllowedIds.has(id)||!['albedo','normal','roughness'].includes(channel)||![512,1024,2048].includes(resolution)||!['etc1s','uastc'].includes(encoding))throw Error('Unapproved KTX2 identity');
  if(semantic!=={albedo:'color',normal:'normal-rgb-gl',roughness:'roughness-scalar'}[channel]||colorSpace!==(channel==='albedo'?'srgb':'linear')||(channel==='normal'&&encoding!=='uastc'))throw Error('Invalid KTX2 semantics');
  if(sourceSha256!==ktxSourceMap.get(id)?.[channel]||!/^([a-f0-9]{64})$/.test(sha256)||!Number.isSafeInteger(bytes)||bytes<=0||mipCount!==Math.log2(resolution)+1)throw Error('KTX2 source/output provenance mismatch');
  const key=id+'/'+resolution+'/'+channel,group=id+'/'+resolution;
  if(ktxSeen.has(key))throw Error('Duplicate KTX2 variant '+key);
  ktxSeen.add(key);ktxGroups.set(group,(ktxGroups.get(group)||0)+1);
  const path=join(root,id,'ktx2',channel+'-'+resolution+'-'+encoding+'.ktx2'),file=await readFile(path);
  const u32=offset=>file.readUInt32LE(offset);
  if(file.length!==bytes||createHash('sha256').update(file).digest('hex')!==sha256||file.length<80||file.subarray(0,12).toString('hex')!=='ab4b5458203230bb0d0a1a0a')throw Error('KTX2 file or hash mismatch '+path);
  const scheme=u32(44),dfd=u32(48),dfdLength=u32(52);
  if(u32(12)!==0||u32(20)!==resolution||u32(24)!==resolution||u32(28)!==0||u32(32)!==0||u32(36)!==1||u32(40)!==mipCount||!(encoding==='etc1s'?scheme===1:scheme===0||scheme===2))throw Error('KTX2 header mismatch '+path);
  if(dfdLength<16||dfd+dfdLength>file.length||file[dfd+12]!==(encoding==='etc1s'?163:166)||file[dfd+14]!==(colorSpace==='srgb'?2:1)||(colorSpace==='srgb'&&file[dfd+13]!==1))throw Error('KTX2 DFD format/color mismatch '+path);
  if(80+24*mipCount>file.length)throw Error('KTX2 level index truncated '+path);
  for(let i=0;i<mipCount;i++){const o=file.readBigUInt64LE(80+24*i),n=file.readBigUInt64LE(88+24*i);if(n===0n||o+n>BigInt(file.length))throw Error('KTX2 invalid level payload '+path);}
  console.log('PASS KTX2',key,encoding,bytes,sha256);
}
for(const [group,count] of ktxGroups)if(count!==3)throw Error('Incomplete KTX2 set '+group);
if(intake.registeredKtx2Variants!==ktxSeen.size)throw Error('Asset-selection KTX2 inventory does not match the verified KTX2 manifest');
console.log('Verified '+ktxSeen.size+' registered KTX2 variants; absent sets stay WebP-only');
