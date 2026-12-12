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
for(const source of manifest.files){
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
const sourceMeshes=gltf.meshes.slice(),lodMeshIndices=sourceMeshes.map((_,index)=>[index]),triangleCounts=[0,0,0,0];
for(const [meshIndex,mesh] of sourceMeshes.entries()){
  if(!mesh.primitives?.length||mesh.primitives.some(primitive=>primitive.attributes?.POSITION===undefined||primitive.targets?.length))throw new Error(`Unsupported animated ${id} mesh ${meshIndex}`);
  const sourcePrimitives=mesh.primitives.map(primitive=>({primitive,positions:accessor(primitive.attributes.POSITION),indices:Uint32Array.from(accessor(primitive.indices).values)}));
  const sourceTriangles=sourcePrimitives.reduce((sum,item)=>sum+item.indices.length/3,0);triangleCounts[0]+=sourceTriangles;
  for(const [lod,ratio] of [.55,.28,.14].entries()){
    const clone=structuredClone(mesh);clone.name=`${mesh.name??id} · LOD${lod+1}`;let lodTriangles=0,maxError=0;
    for(const [primitiveIndex,item] of sourcePrimitives.entries()){
      const [simplified,error]=MeshoptSimplifier.simplify(item.indices,item.positions.values,3,Math.max(12,Math.floor(item.indices.length*ratio/3)*3),.08,lod===2?[]:['LockBorder']);
      if(simplified.length<3||simplified.length%3!==0||error>.08)throw new Error(`Invalid ${id} LOD${lod+1} mesh ${meshIndex} primitive ${primitiveIndex}: ${error}`);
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
gltf.asset.extras={...(gltf.asset.extras??{}),tidelandAsset:`Poly Haven ${id}`,sourceFilesHash:manifest.filesHash,license:'CC0',lodAlgorithm:'meshoptimizer 0.22.0 simplifier, LockBorder except final LOD, maximum relative error 0.08',lodTriangleCounts:triangleCounts};
const outputBin=Buffer.concat(parts,binaryLength);await mkdir(join(base,'textures'),{recursive:true});
await writeFile(join(base,outputGltf),JSON.stringify(gltf,null,2)+'\n');await writeFile(join(base,outputBinary),outputBin);
for(const image of gltf.images??[]){const local=image.uri.split('/').pop(),file=manifest.files.find(entry=>entry.local===image.uri||entry.local===local);if(!file)throw new Error(`${id} image missing approved provenance: ${image.uri}`);const output=join(base,image.uri);await mkdir(dirname(output),{recursive:true});await writeFile(output,await readFile(join(sourceRoot,file.local)));}
const runtimeFiles=[outputGltf,outputBinary,...(gltf.images??[]).map(image=>image.uri)],outputs=[];for(const relative of runtimeFiles){const bytes=await readFile(join(base,relative));outputs.push({path:`${base.replace('public/','')}/${relative}`,bytes:bytes.length,sha256:sha256(bytes)});}
const outputManifest={schemaVersion:1,provider:manifest.provider,asset:id,license:manifest.license,licenseUrl:manifest.licenseUrl,assetPage:manifest.assetPage,filesHash:manifest.filesHash,dimensionsMeters:manifest.dimensionsMeters,source:manifest.source,files:manifest.files.map(({local,...file})=>file),triangleCounts,outputs,lodRatios:[1,.55,.28,.14],processing:gltf.asset.extras.lodAlgorithm};
await writeFile(join(base,`${slug}-manifest.json`),JSON.stringify(outputManifest,null,2)+'\n');
console.log(`PASS ${id} · ${triangleCounts.join('/')} triangles LOD0–LOD3 · ${outputs.length} files · source provenance verified`);
