import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import sharp from 'sharp';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';

const [id,sourceManifestPath]=process.argv.slice(2),slug=id?.replaceAll('_','-');
if(!id||!/^[a-z0-9_]+$/.test(id)||!sourceManifestPath)throw new Error('Usage: node scripts/prepare-selected-vegetation-lods.mjs <exact-selected-model-id> <approved-source-manifest>');
const base=process.env.TIDELAND_MODEL_BASE??(id==='sand_rocks_small_01'?'public/assets/development-island/props/sand-rocks-small-01':`public/assets/development-island/vegetation/${slug}`);
const sourceRoot=process.env.TIDELAND_VEGETATION_SOURCE||`/tmp/tideland-${slug}-source`;
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex'),md5=bytes=>createHash('md5').update(bytes).digest('hex');
const selected=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8')).models.find(item=>item.provider==='poly-haven'&&item.id===id);
if(!selected)throw new Error(`${id} is not owner-selected`);
const manifest=JSON.parse(await readFile(sourceManifestPath,'utf8'));
if(manifest.sourceFileManifestSha256&&sha256(Buffer.from(JSON.stringify([manifest.source,manifest.files,manifest.supportingFiles??[]])))!==manifest.sourceFileManifestSha256)throw new Error(`${id} local source-file manifest SHA-256 mismatch`);
const providerHashValid=typeof manifest.filesHash==='string'&&manifest.filesHash===selected.sourceFilesHash,localManifestHashValid=typeof manifest.sourceFileManifestSha256==='string'&&manifest.sourceFileManifestSha256===selected.sourceFileManifestSha256;
if(manifest.asset!==id||manifest.provider!=='Poly Haven'||manifest.license!=='CC0'||manifest.assetPage!==selected.sourceUrl||(!providerHashValid&&!localManifestHashValid))throw new Error(`Selected ${id} source manifest mismatch`);
await mkdir(join(sourceRoot,'textures'),{recursive:true});
const verifiedSourceFiles=[...manifest.files,...(manifest.supportingFiles??[])];
for(const source of verifiedSourceFiles){
  const path=join(sourceRoot,source.local);let bytes;
  try{bytes=await readFile(path);}catch(error){
    if(error?.code!=='ENOENT')throw error;
    const url=new URL(source.url);if(url.hostname!=='dl.polyhaven.org')throw new Error(`Unapproved source host: ${url.hostname}`);
    const response=await fetch(url);if(!response.ok)throw new Error(`${id} source download failed (${response.status}): ${source.url}`);
    bytes=Buffer.from(await response.arrayBuffer());await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes);
  }
  if(bytes.length!==source.bytes||md5(bytes)!==source.md5||sha256(bytes)!==source.sha256)throw new Error(`${id} source provenance mismatch: ${source.local}`);
}
const root=join(sourceRoot,manifest.source.local);let sourceBytes;
try{sourceBytes=await readFile(root);}catch(error){
  if(error?.code!=='ENOENT')throw error;
  const url=new URL(manifest.source.url);if(url.hostname!=='dl.polyhaven.org')throw new Error(`Unapproved source host: ${url.hostname}`);
  const response=await fetch(url);if(!response.ok)throw new Error(`${id} source GLTF download failed (${response.status})`);
  sourceBytes=Buffer.from(await response.arrayBuffer());await mkdir(dirname(root),{recursive:true});await writeFile(root,sourceBytes);
}
if(sha256(sourceBytes)!==manifest.source.sha256||md5(sourceBytes)!==manifest.source.md5)throw new Error('Source GLTF hash mismatch');
const gltf=JSON.parse(sourceBytes.toString('utf8')),binaryName=gltf.buffers?.[0]?.uri,binSource=manifest.files.find(file=>file.local===binaryName);
if(!binaryName||binaryName.includes('/')||!binSource)throw new Error('Source GLTF geometry binary is not in the approved file manifest');
const binary=await readFile(join(sourceRoot,binaryName));
if(binary.length!==binSource.bytes||sha256(binary)!==binSource.sha256)throw new Error(`${id} source geometry binary mismatch`);
await Promise.all([MeshoptSimplifier.ready,...(manifest.meshoptCompression?[MeshoptEncoder.ready,MeshoptDecoder.ready]:[])]);
let binaryLength=0;const parts=[];
function appendBuffer(data,target){
  const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength),padding=(4-binaryLength%4)%4;
  if(padding){parts.push(Buffer.alloc(padding));binaryLength+=padding;}
  const byteOffset=binaryLength;parts.push(bytes);binaryLength+=bytes.length;
  const bufferView=gltf.bufferViews.length;gltf.bufferViews.push({buffer:0,byteOffset,byteLength:bytes.length,target});return bufferView;
}
function accessor(index){
  const value=gltf.accessors[index],view=gltf.bufferViews[value.bufferView],offset=(view.byteOffset??0)+(value.byteOffset??0);
  const componentBytes=value.componentType===5126?4:value.componentType===5125?4:value.componentType===5123?2:value.componentType===5121?1:0;
  const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[value.type];if(!componentBytes||!components)throw new Error(`Unsupported glTF accessor ${index}`);
  const stride=view.byteStride??componentBytes*components,values=new Float32Array(value.count*components);
  for(let i=0;i<value.count;i++)for(let c=0;c<components;c++){const p=offset+i*stride+c*componentBytes;values[i*components+c]=componentBytes===1?binary.readUInt8(p):componentBytes===2?binary.readUInt16LE(p):value.componentType===5125?binary.readUInt32LE(p):binary.readFloatLE(p);}
  return{values,count:value.count,components,componentType:value.componentType,componentBytes,byteOffset:offset,stride};
}
function sameOrientedTriangles(left,right,componentBytes){
  if(left.length!==right.length||left.length% (componentBytes*3)!==0)return false;
  const counts=bytes=>{const result=new Map(),read=componentBytes===2?(offset)=>bytes.readUInt16LE(offset):(offset)=>bytes.readUInt32LE(offset);for(let offset=0;offset<bytes.length;offset+=componentBytes*3){const a=read(offset),b=read(offset+componentBytes),c=read(offset+componentBytes*2),keys=[`${a},${b},${c}`,`${b},${c},${a}`,`${c},${a},${b}`],key=keys.sort()[0];result.set(key,(result.get(key)??0)+1);}return result;},a=counts(left),b=counts(right);return a.size===b.size&&[...a].every(([key,count])=>b.get(key)===count);
}
function appendIndices(values){
  const max=values.reduce((result,value)=>Math.max(result,value),0),compact=max<=65535?Uint16Array.from(values):Uint32Array.from(values),bytes=Buffer.from(compact.buffer,compact.byteOffset,compact.byteLength),view=appendBuffer(bytes,34963),index=gltf.accessors.length;
  const min=values.reduce((result,value)=>Math.min(result,value),Infinity);gltf.accessors.push({bufferView:view,componentType:max<=65535?5123:5125,count:compact.length,type:'SCALAR',min:[min],max:[max]});return index;
}
function usedTexcoords(primitive){
  if(primitive.material===undefined)return null;
  const coordinates=new Set(),material=gltf.materials[primitive.material];
  const visit=(value,key='')=>{if(!value||typeof value!=='object')return;if(/Texture$/.test(key)&&Number.isInteger(value.index)){coordinates.add(value.extensions?.KHR_texture_transform?.texCoord??value.texCoord??0);return;}for(const [childKey,child]of Object.entries(value))visit(child,childKey);};
  visit(material);return coordinates;
}
function compactPrimitive(primitive,indices){
  const compactIndices=Uint32Array.from(indices),[oldToNew,unique]=MeshoptSimplifier.compactMesh(compactIndices),remap=new Uint32Array(unique);for(let old=0;old<oldToNew.length;old++)if(oldToNew[old]!==0xffffffff)remap[oldToNew[old]]=old;
  const coordinates=usedTexcoords(primitive);
  for(const [name,index] of Object.entries(primitive.attributes)){
    const uv=name.match(/^TEXCOORD_(\d+)$/);if(uv&&coordinates&&!coordinates.has(Number(uv[1]))){delete primitive.attributes[name];continue;}
    const source=gltf.accessors[index],value=accessor(index);if(source.sparse)throw new Error(`${id} sparse vertex accessor ${index} cannot be compacted`);
    const rowBytes=value.components*value.componentBytes,out=Buffer.allocUnsafe(unique*rowBytes);
    for(let vertex=0;vertex<unique;vertex++){const sourceVertex=remap[vertex];if(sourceVertex>=value.count)throw new Error(`${id} compact remap ${sourceVertex} outside ${name} accessor ${index} vertex count ${value.count} (unique ${unique}, stride ${value.stride})`);const sourceOffset=value.byteOffset+sourceVertex*value.stride;binary.copy(out,vertex*rowBytes,sourceOffset,sourceOffset+rowBytes);}
    const view=appendBuffer(out,34962),next={bufferView:view,componentType:value.componentType,count:unique,type:source.type,...(source.normalized?{normalized:true}:{})};
    if(name==='POSITION'){const minima=Array(value.components).fill(Infinity),maxima=Array(value.components).fill(-Infinity);for(let vertex=0;vertex<unique;vertex++){const sourceVertex=remap[vertex];for(let component=0;component<value.components;component++){const number=value.values[sourceVertex*value.components+component];minima[component]=Math.min(minima[component],number);maxima[component]=Math.max(maxima[component],number);}}next.min=minima;next.max=maxima;}
    primitive.attributes[name]=gltf.accessors.length;gltf.accessors.push(next);
  }
  primitive.indices=appendIndices(compactIndices);
}
const sourceMeshes=gltf.meshes.slice(),lodMeshIndices=sourceMeshes.map(()=>[]),triangleCounts=[0,0,0,0],sourceTriangleTotal=sourceMeshes.reduce((sum,mesh)=>sum+mesh.primitives.reduce((primitiveSum,primitive)=>primitiveSum+accessor(primitive.indices).count/3,0),0),lod0Budget=Number.isSafeInteger(manifest.lod0TriangleBudget)&&manifest.lod0TriangleBudget>0?manifest.lod0TriangleBudget:sourceTriangleTotal,lod0MaximumError=typeof manifest.lod0MaximumError==='number'?manifest.lod0MaximumError:.08,lod0LockBorders=manifest.lod0LockBorders??true,lod0Ratio=Math.min(1,typeof manifest.lod0TargetRatio==='number'?manifest.lod0TargetRatio:lod0Budget/sourceTriangleTotal);
for(const [meshIndex,mesh] of sourceMeshes.entries()){
  if(!mesh.primitives?.length||mesh.primitives.some(primitive=>primitive.attributes?.POSITION===undefined||primitive.targets?.length))throw new Error(`Unsupported animated ${id} mesh ${meshIndex}`);
  const sourcePrimitives=mesh.primitives.map(primitive=>({primitive,positions:accessor(primitive.attributes.POSITION),indices:Uint32Array.from(accessor(primitive.indices).values)}));
  const sourceTriangles=sourcePrimitives.reduce((sum,item)=>sum+item.indices.length/3,0);let basePrimitives=sourcePrimitives.map(item=>({...item,baseIndices:item.indices})),lod0MeshIndex=meshIndex,lod0Triangles=sourceTriangles,lod0Error=0;
  if(lod0Ratio<1){const clone=structuredClone(mesh);clone.name=`${mesh.name??id} · LOD0`;for(const [primitiveIndex,item]of sourcePrimitives.entries()){const [simplified,error]=MeshoptSimplifier.simplify(item.indices,item.positions.values,3,Math.max(12,Math.floor(item.indices.length*lod0Ratio/3)*3),lod0MaximumError,lod0LockBorders?['LockBorder']:[]);if(simplified.length<3||simplified.length%3!==0||error>lod0MaximumError)throw new Error(`Invalid ${id} LOD0 mesh ${meshIndex} primitive ${primitiveIndex}: ${error}`);compactPrimitive(clone.primitives[primitiveIndex],simplified);basePrimitives[primitiveIndex]={...item,baseIndices:simplified};lod0Triangles+=simplified.length/3-item.indices.length/3;lod0Error=Math.max(lod0Error,error);}clone.extras={...(clone.extras??{}),sourceTriangles,triangles:lod0Triangles,meshoptError:lod0Error};lod0MeshIndex=gltf.meshes.length;gltf.meshes.push(clone);}
  else{const clone=structuredClone(mesh);clone.name=`${mesh.name??id} · LOD0`;for(const [primitiveIndex,item]of sourcePrimitives.entries())compactPrimitive(clone.primitives[primitiveIndex],item.indices);clone.extras={...(clone.extras??{}),sourceTriangles,triangles:sourceTriangles,meshoptError:0};lod0MeshIndex=gltf.meshes.length;gltf.meshes.push(clone);}
  lodMeshIndices[meshIndex][0]=lod0MeshIndex;triangleCounts[0]+=lod0Triangles;if(meshIndex===sourceMeshes.length-1&&lod0Ratio<1&&triangleCounts[0]>lod0Budget*1.05)throw new Error(`${id} LOD0 cannot meet its ${lod0Budget} triangle budget within error ${lod0MaximumError}; actual ${triangleCounts[0]}`);
  const lodRatios=manifest.lodRatios??[.55,.28,.14],lodMaximumErrors=manifest.lodMaximumErrors??[.08,.08,.08];
  for(const [lod,ratio] of lodRatios.entries()){
    const clone=structuredClone(mesh);clone.name=`${mesh.name??id} · LOD${lod+1}`;let lodTriangles=0,maxError=0;
    for(const [primitiveIndex,item] of basePrimitives.entries()){
      const maxAllowedError=lodMaximumErrors[lod]??.08,preserveBorders=manifest.lodLockBorders?.[lod]??(lod!==2),[simplified,error]=MeshoptSimplifier.simplify(item.baseIndices,item.positions.values,3,Math.max(12,Math.floor(item.baseIndices.length*ratio/3)*3),maxAllowedError,preserveBorders?['LockBorder']:[]);
      if(simplified.length<3||simplified.length%3!==0||error>maxAllowedError)throw new Error(`Invalid ${id} LOD${lod+1} mesh ${meshIndex} primitive ${primitiveIndex}: ${error}`);
      lodTriangles+=simplified.length/3;maxError=Math.max(maxError,error);compactPrimitive(clone.primitives[primitiveIndex],simplified);
    }
    triangleCounts[lod+1]+=lodTriangles;clone.extras={...(clone.extras??{}),sourceTriangles,triangles:lodTriangles,meshoptError:maxError};lodMeshIndices[meshIndex][lod+1]=gltf.meshes.length;gltf.meshes.push(clone);
  }
}
const sourceNodeIndices=gltf.scenes[gltf.scene??0].nodes.slice(),levels=[];
for(let lod=0;lod<4;lod++){
  const children=[];
  for(const nodeIndex of sourceNodeIndices){const source=gltf.nodes[nodeIndex],copy=structuredClone(source);copy.name=`${source.name??id} · LOD${lod}`;copy.mesh=lodMeshIndices[source.mesh][lod]-sourceMeshes.length;const index=gltf.nodes.length;gltf.nodes.push(copy);children.push(index);}
  const index=gltf.nodes.length;gltf.nodes.push({name:`LOD${lod}`,children});levels.push(index);
}
const outputGltf=`${id}_lods.gltf`,outputBinary=`${id}_lods.bin`;gltf.scenes[gltf.scene??0].nodes=levels;for(const nodeIndex of sourceNodeIndices)delete gltf.nodes[nodeIndex].mesh;gltf.meshes=gltf.meshes.slice(sourceMeshes.length);const usedAccessors=[...new Set(gltf.meshes.flatMap(mesh=>mesh.primitives.flatMap(primitive=>[primitive.indices,...Object.values(primitive.attributes)])))],accessorMap=new Map(usedAccessors.map((old,index)=>[old,index]));for(const mesh of gltf.meshes)for(const primitive of mesh.primitives){primitive.indices=accessorMap.get(primitive.indices);for(const [name,index]of Object.entries(primitive.attributes))primitive.attributes[name]=accessorMap.get(index);}gltf.accessors=usedAccessors.map(index=>gltf.accessors[index]);const usedViews=[...new Set(gltf.accessors.map(value=>value.bufferView))],viewMap=new Map(usedViews.map((old,index)=>[old,index]));for(const value of gltf.accessors)value.bufferView=viewMap.get(value.bufferView);gltf.bufferViews=usedViews.map(index=>gltf.bufferViews[index]);gltf.buffers[0].uri=outputBinary;
let outputBin=Buffer.concat(parts,binaryLength),meshoptCompressedBytes=0;
if(manifest.meshoptCompression){
  const viewAccessors=gltf.bufferViews.map((_,viewIndex)=>gltf.accessors.map((value,index)=>({value,index})).filter(({value})=>value.bufferView===viewIndex));let compressedLength=0;const compressedParts=[];
  for(const [viewIndex,view]of gltf.bufferViews.entries()){
    const referenced=viewAccessors[viewIndex];if(referenced.length!==1)throw new Error(`${id} meshopt view ${viewIndex} must have exactly one accessor`);
    const {value}=referenced[0],isIndices=view.target===34963,components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[value.type],componentBytes=value.componentType===5126||value.componentType===5125?4:value.componentType===5123?2:value.componentType===5121?1:0,stride=components*componentBytes;
    if(!components||!componentBytes||(!isIndices&&stride%4!==0)||((isIndices)&&(value.type!=='SCALAR'||![2,4].includes(componentBytes)||value.count%3!==0)))throw new Error(`${id} meshopt view ${viewIndex} has an unsupported glTF stream layout`);
    const raw=outputBin.subarray(view.byteOffset,view.byteOffset+view.byteLength);if(raw.length!==value.count*stride)throw new Error(`${id} meshopt view ${viewIndex} is not tightly packed`);
    const mode=isIndices?'TRIANGLES':'ATTRIBUTES',encoded=MeshoptEncoder.encodeGltfBuffer(raw,value.count,stride,mode),decoded=Buffer.from(await MeshoptDecoder.decodeGltfBufferAsync(value.count,stride,encoded,mode)),same=isIndices?sameOrientedTriangles(raw,decoded,componentBytes):Buffer.compare(raw,decoded)===0;if(!same)throw new Error(`${id} meshopt view ${viewIndex} failed semantic ${mode} round trip`);
    const padding=(4-compressedLength%4)%4;if(padding){compressedParts.push(Buffer.alloc(padding));compressedLength+=padding;}const byteOffset=compressedLength;compressedParts.push(Buffer.from(encoded));compressedLength+=encoded.length;meshoptCompressedBytes+=encoded.length;
    view.byteOffset=0;view.extensions={...(view.extensions??{}),EXT_meshopt_compression:{buffer:0,byteOffset,byteLength:encoded.length,byteStride:stride,count:value.count,mode:isIndices?'TRIANGLES':'ATTRIBUTES'}};
  }
  outputBin=Buffer.concat(compressedParts,compressedLength);gltf.extensionsUsed=[...new Set([...(gltf.extensionsUsed??[]),'EXT_meshopt_compression'])];gltf.extensionsRequired=[...new Set([...(gltf.extensionsRequired??[]),'EXT_meshopt_compression'])];
}
gltf.buffers[0].byteLength=outputBin.length;
gltf.asset.extras={...(gltf.asset.extras??{}),tidelandAsset:`Poly Haven ${id}`,sourceFilesHash:manifest.filesHash??null,sourceFileManifestSha256:manifest.sourceFileManifestSha256??null,license:'CC0',lodAlgorithm:`meshoptimizer 0.22.0 simplifier, optional LOD0 budget ${lod0Budget}, per-level relative-error and boundary policy recorded in source manifest`,lodTriangleCounts:triangleCounts,geometryCompacted:true,uvAttributesLimitedToMaterialUsage:true};
await mkdir(join(base,'textures'),{recursive:true});
await writeFile(join(base,outputBinary),outputBin);
for(const image of gltf.images??[]){
  if(manifest.alphaComposite?.colorImage===image.name){
    const colorFile=verifiedSourceFiles.find(entry=>entry.local===manifest.alphaComposite.colorSource),alphaFile=verifiedSourceFiles.find(entry=>entry.local===manifest.alphaComposite.alphaSource);if(!colorFile||!alphaFile)throw new Error(`${id} alpha composite sources are not in the approved manifest`);
    const colorPath=join(sourceRoot,colorFile.local),alphaPath=join(sourceRoot,alphaFile.local),metadata=await sharp(colorPath).metadata();if(!metadata.width||!metadata.height)throw new Error(`${id} diffuse source has invalid dimensions`);
    const color=await sharp(colorPath).removeAlpha().raw().toBuffer({resolveWithObject:true}),alpha=await sharp(alphaPath).resize(metadata.width,metadata.height,{fit:'fill',kernel:'lanczos3'}).greyscale().toColourspace('srgb').raw({depth:'uchar'}).toBuffer();if(color.info.width!==metadata.width||color.info.height!==metadata.height||color.info.channels!==3||alpha.length!==metadata.width*metadata.height)throw new Error(`${id} provider diffuse and alpha maps have incompatible pixel layouts`);const rgba=Buffer.alloc(metadata.width*metadata.height*4);for(let pixel=0;pixel<metadata.width*metadata.height;pixel++){rgba[pixel*4]=color.data[pixel*3];rgba[pixel*4+1]=color.data[pixel*3+1];rgba[pixel*4+2]=color.data[pixel*3+2];rgba[pixel*4+3]=alpha[pixel];}const png=await sharp(rgba,{raw:{width:metadata.width,height:metadata.height,channels:4}}).png({compressionLevel:9,adaptiveFiltering:false}).toBuffer(),output=join(base,manifest.alphaComposite.outputUri);await mkdir(dirname(output),{recursive:true});await writeFile(output,png);image.uri=manifest.alphaComposite.outputUri;image.mimeType='image/png';const textureIndex=gltf.textures.findIndex(texture=>texture.source===gltf.images.indexOf(image)),material=gltf.materials.find(candidate=>candidate.pbrMetallicRoughness?.baseColorTexture?.index===textureIndex);if(!material)throw new Error(`${id} generated RGBA map is not referenced by a GLTF material`);material.alphaMode='MASK';material.alphaCutoff=manifest.alphaComposite.alphaCutoff;
  }else{const local=image.uri.split('/').pop(),file=verifiedSourceFiles.find(entry=>entry.local===image.uri||entry.local===local);if(!file)throw new Error(`${id} image missing approved provenance: ${image.uri}`);const output=join(base,image.uri);await mkdir(dirname(output),{recursive:true});await writeFile(output,await readFile(join(sourceRoot,file.local)));}
}
await writeFile(join(base,outputGltf),JSON.stringify(gltf,null,2)+'\n');
const runtimeFiles=[outputGltf,outputBinary,...(gltf.images??[]).map(image=>image.uri)],outputs=[];for(const relative of runtimeFiles){const bytes=await readFile(join(base,relative));outputs.push({path:`${base.replace('public/','')}/${relative}`,bytes:bytes.length,sha256:sha256(bytes)});}
const outputManifest={schemaVersion:1,provider:manifest.provider,asset:id,license:manifest.license,licenseUrl:manifest.licenseUrl,assetPage:manifest.assetPage,filesHash:manifest.filesHash??null,sourceFileManifestSha256:manifest.sourceFileManifestSha256??null,providerFileHashAvailable:typeof manifest.filesHash==='string',dimensionsMeters:manifest.dimensionsMeters,lod0TriangleBudget:manifest.lod0TriangleBudget??null,lod0TargetRatio:manifest.lod0TargetRatio??null,lod0MaximumError, lod0LockBorders,geometryCompacted:true,uvAttributesLimitedToMaterialUsage:true,meshoptCompression:manifest.meshoptCompression?{extension:'EXT_meshopt_compression',lossless:true,compressedBytes:meshoptCompressedBytes,uncompressedBytes:gltf.bufferViews.reduce((sum,view)=>sum+view.byteLength,0),uncompressedBinaryBytes:binaryLength}:null,sourceBinaryBytes:binSource.bytes,runtimeBinaryBytes:outputBin.length,source:manifest.source,files:verifiedSourceFiles.map(({local,...file})=>file),alphaComposite:manifest.alphaComposite?{...manifest.alphaComposite,derivedSha256:sha256(await readFile(join(base,manifest.alphaComposite.outputUri)))}:null,triangleCounts,outputs,lodRatios:[1,...(manifest.lodRatios??[.55,.28,.14])],lodMaximumErrors:[.08,...(manifest.lodMaximumErrors??[.08,.08,.08])],processing:gltf.asset.extras.lodAlgorithm};
await writeFile(join(base,`${slug}-manifest.json`),JSON.stringify(outputManifest,null,2)+'\n');
console.log(`PASS ${id} · ${triangleCounts.join('/')} triangles LOD0–LOD3 · ${outputs.length} files · source provenance verified`);
