import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import sharp from 'sharp';
import {MeshoptSimplifier} from 'meshoptimizer';

const [id,sourceManifestPath]=process.argv.slice(2),slug=id?.replaceAll('_','-');
if(!id||!/^[a-z0-9_]+$/.test(id)||!sourceManifestPath)throw new Error('Usage: node scripts/prepare-selected-vegetation-lods.mjs <exact-selected-model-id> <approved-source-manifest>');
const base=`public/assets/development-island/vegetation/${slug}`;
const sourceRoot=process.env.TIDELAND_VEGETATION_SOURCE||`/tmp/tideland-${slug}-source`;
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex'),md5=bytes=>createHash('md5').update(bytes).digest('hex');
const selected=JSON.parse(await readFile('docs/asset-selection-v0.17.json','utf8')).models.find(item=>item.provider==='poly-haven'&&item.id===id);
if(!selected)throw new Error(`${id} is not owner-selected`);
const manifest=JSON.parse(await readFile(sourceManifestPath,'utf8'));
if(manifest.asset!==id||manifest.provider!=='Poly Haven'||manifest.license!=='CC0'||manifest.assetPage!==selected.sourceUrl||manifest.filesHash!==selected.sourceFilesHash)throw new Error(`Selected ${id} source manifest mismatch`);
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
await MeshoptSimplifier.ready;
let binaryLength=binary.length;const parts=[binary];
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
  return{values,count:value.count,components};
}
function appendIndices(values){
  const max=values.reduce((result,value)=>Math.max(result,value),0),compact=max<=65535?Uint16Array.from(values):Uint32Array.from(values),bytes=Buffer.from(compact.buffer,compact.byteOffset,compact.byteLength),view=appendBuffer(bytes,34963),index=gltf.accessors.length;
  const min=values.reduce((result,value)=>Math.min(result,value),Infinity);gltf.accessors.push({bufferView:view,componentType:max<=65535?5123:5125,count:compact.length,type:'SCALAR',min:[min],max:[max]});return index;
}
const sourceMeshes=gltf.meshes.slice(),lodMeshIndices=sourceMeshes.map(()=>[]),triangleCounts=[0,0,0,0],sourceTriangleTotal=sourceMeshes.reduce((sum,mesh)=>sum+mesh.primitives.reduce((primitiveSum,primitive)=>primitiveSum+accessor(primitive.indices).count/3,0),0),lod0Budget=Number.isSafeInteger(manifest.lod0TriangleBudget)&&manifest.lod0TriangleBudget>0?manifest.lod0TriangleBudget:sourceTriangleTotal,lod0Ratio=Math.min(1,lod0Budget/sourceTriangleTotal);
for(const [meshIndex,mesh] of sourceMeshes.entries()){
  if(!mesh.primitives?.length||mesh.primitives.some(primitive=>primitive.attributes?.POSITION===undefined||primitive.targets?.length))throw new Error(`Unsupported animated ${id} mesh ${meshIndex}`);
  const sourcePrimitives=mesh.primitives.map(primitive=>({primitive,positions:accessor(primitive.attributes.POSITION),indices:Uint32Array.from(accessor(primitive.indices).values)}));
  const sourceTriangles=sourcePrimitives.reduce((sum,item)=>sum+item.indices.length/3,0);let basePrimitives=sourcePrimitives.map(item=>({...item,baseIndices:item.indices})),lod0MeshIndex=meshIndex,lod0Triangles=sourceTriangles,lod0Error=0;
  if(lod0Ratio<1){const clone=structuredClone(mesh);clone.name=`${mesh.name??id} · LOD0`;for(const [primitiveIndex,item]of sourcePrimitives.entries()){const [simplified,error]=MeshoptSimplifier.simplify(item.indices,item.positions.values,3,Math.max(12,Math.floor(item.indices.length*lod0Ratio/3)*3),.08,['LockBorder']);if(simplified.length<3||simplified.length%3!==0||error>.08)throw new Error(`Invalid ${id} LOD0 mesh ${meshIndex} primitive ${primitiveIndex}: ${error}`);clone.primitives[primitiveIndex].indices=appendIndices(simplified);basePrimitives[primitiveIndex]={...item,baseIndices:simplified};lod0Triangles+=simplified.length/3-item.indices.length/3;lod0Error=Math.max(lod0Error,error);}clone.extras={...(clone.extras??{}),sourceTriangles,triangles:lod0Triangles,meshoptError:lod0Error};lod0MeshIndex=gltf.meshes.length;gltf.meshes.push(clone);}
  lodMeshIndices[meshIndex][0]=lod0MeshIndex;triangleCounts[0]+=lod0Triangles;
  const lodRatios=manifest.lodRatios??[.55,.28,.14],lodMaximumErrors=manifest.lodMaximumErrors??[.08,.08,.08];
  for(const [lod,ratio] of lodRatios.entries()){
    const clone=structuredClone(mesh);clone.name=`${mesh.name??id} · LOD${lod+1}`;let lodTriangles=0,maxError=0;
    for(const [primitiveIndex,item] of basePrimitives.entries()){
      const maxAllowedError=lodMaximumErrors[lod]??.08,preserveBorders=manifest.lodLockBorders?.[lod]??(lod!==2),[simplified,error]=MeshoptSimplifier.simplify(item.baseIndices,item.positions.values,3,Math.max(12,Math.floor(item.baseIndices.length*ratio/3)*3),maxAllowedError,preserveBorders?['LockBorder']:[]);
      if(simplified.length<3||simplified.length%3!==0||error>maxAllowedError)throw new Error(`Invalid ${id} LOD${lod+1} mesh ${meshIndex} primitive ${primitiveIndex}: ${error}`);
      lodTriangles+=simplified.length/3;maxError=Math.max(maxError,error);clone.primitives[primitiveIndex].indices=appendIndices(simplified);
    }
    triangleCounts[lod+1]+=lodTriangles;clone.extras={...(clone.extras??{}),sourceTriangles,triangles:lodTriangles,meshoptError:maxError};lodMeshIndices[meshIndex][lod+1]=gltf.meshes.length;gltf.meshes.push(clone);
  }
}
const sourceNodeIndices=gltf.scenes[gltf.scene??0].nodes.slice(),levels=[];
for(let lod=0;lod<4;lod++){
  const children=[];
  for(const nodeIndex of sourceNodeIndices){const source=gltf.nodes[nodeIndex],copy=structuredClone(source);copy.name=`${source.name??id} · LOD${lod}`;copy.mesh=lodMeshIndices[source.mesh][lod];const index=gltf.nodes.length;gltf.nodes.push(copy);children.push(index);}
  const index=gltf.nodes.length;gltf.nodes.push({name:`LOD${lod}`,children});levels.push(index);
}
const outputGltf=`${id}_lods.gltf`,outputBinary=`${id}_lods.bin`;gltf.scenes[gltf.scene??0].nodes=levels;gltf.buffers[0].uri=outputBinary;gltf.buffers[0].byteLength=binaryLength;
gltf.asset.extras={...(gltf.asset.extras??{}),tidelandAsset:`Poly Haven ${id}`,sourceFilesHash:manifest.filesHash,license:'CC0',lodAlgorithm:`meshoptimizer 0.22.0 simplifier, optional LOD0 budget ${lod0Budget}, per-level relative-error and boundary policy recorded in source manifest`,lodTriangleCounts:triangleCounts};
const outputBin=Buffer.concat(parts,binaryLength);await mkdir(join(base,'textures'),{recursive:true});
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
const outputManifest={schemaVersion:1,provider:manifest.provider,asset:id,license:manifest.license,licenseUrl:manifest.licenseUrl,assetPage:manifest.assetPage,filesHash:manifest.filesHash,dimensionsMeters:manifest.dimensionsMeters,lod0TriangleBudget:manifest.lod0TriangleBudget??null,source:manifest.source,files:verifiedSourceFiles.map(({local,...file})=>file),alphaComposite:manifest.alphaComposite?{...manifest.alphaComposite,derivedSha256:sha256(await readFile(join(base,manifest.alphaComposite.outputUri)))}:null,triangleCounts,outputs,lodRatios:[1,...(manifest.lodRatios??[.55,.28,.14])],lodMaximumErrors:[.08,...(manifest.lodMaximumErrors??[.08,.08,.08])],processing:gltf.asset.extras.lodAlgorithm};
await writeFile(join(base,`${slug}-manifest.json`),JSON.stringify(outputManifest,null,2)+'\n');
console.log(`PASS ${id} · ${triangleCounts.join('/')} triangles LOD0–LOD3 · ${outputs.length} files · source provenance verified`);
