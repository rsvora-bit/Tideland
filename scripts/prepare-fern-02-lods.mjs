import sharp from 'sharp';
import {MeshoptSimplifier} from 'meshoptimizer';
import {createHash} from 'node:crypto';
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';

const sourceRoot=process.env.TIDELAND_FERN_02_SOURCE||join(tmpdir(),'tideland-fern-02-source');
const sourceManifest=JSON.parse(await readFile('src/rendering/approvedFern02Sources.json','utf8'));
if(sourceManifest.asset!=='fern_02'||sourceManifest.provider!=='Poly Haven'||sourceManifest.license!=='CC0'||sourceManifest.files.length!==6)throw new Error('Unexpected fern_02 source manifest');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex'),verifiedFiles=new Map();
for(const source of sourceManifest.files){
  const path=join(sourceRoot,source.path);let bytes;
  try{bytes=await readFile(path);}catch(error){if(error?.code!=='ENOENT')throw error;const url=new URL(source.url);if(url.hostname!=='dl.polyhaven.org')throw new Error(`Refusing unregistered fern_02 source host: ${url.hostname}`);const response=await fetch(url);if(!response.ok)throw new Error(`fern_02 source download failed (${response.status}): ${source.url}`);bytes=Buffer.from(await response.arrayBuffer());await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes);}
  if(bytes.length!==source.size||hash(bytes)!==source.sha256)throw new Error(`fern_02 source hash mismatch: ${source.path}`);
  verifiedFiles.set(source.path,bytes);
}
const gltf=JSON.parse(verifiedFiles.get('fern_02_1k.gltf')),binary=Buffer.from(verifiedFiles.get('fern_02.bin'));
const aligned=[];let binaryParts=[binary];let binaryLength=binary.length;
function appendBuffer(data,target){
  const padding=(4-(binaryLength%4))%4;if(padding){binaryParts.push(Buffer.alloc(padding));binaryLength+=padding;}
  const offset=binaryLength,bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);binaryParts.push(bytes);binaryLength+=bytes.length;
  const index=gltf.bufferViews.length;gltf.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target});return index;
}
function readAccessor(index){
  const accessor=gltf.accessors[index],view=gltf.bufferViews[accessor.bufferView],offset=(view.byteOffset??0)+(accessor.byteOffset??0),stride=view.byteStride??(accessor.type==='VEC3'?12:accessor.type==='VEC2'?8:accessor.type==='VEC4'?16:accessor.componentType===5123?2:4),componentBytes=accessor.componentType===5123?2:4;
  if(accessor.componentType!==5126&&accessor.componentType!==5123)throw new Error(`Unsupported fern accessor ${index}`);
  const values=accessor.componentType===5126?new Float32Array(accessor.count*(stride/componentBytes)):new Uint16Array(accessor.count*(stride/componentBytes));
  for(let i=0;i<accessor.count;i++)for(let c=0;c<stride/componentBytes;c++)values[i*(stride/componentBytes)+c]=accessor.componentType===5126?binary.readFloatLE(offset+i*stride+c*4):binary.readUInt16LE(offset+i*stride+c*2);
  return{values,count:accessor.count,stride:stride/componentBytes};
}
function appendFloatAccessor(values,count,type){const view=appendBuffer(values,34962),components=type==='VEC4'?4:3,index=gltf.accessors.length;gltf.accessors.push({bufferView:view,componentType:5126,count,type});return index;}
function appendIndexAccessor(values){
  const max=values.reduce((a,b)=>Math.max(a,b),0),compact=max<=65535?Uint16Array.from(values):values,indexBytes=Buffer.from(compact.buffer,compact.byteOffset,compact.byteLength),view=appendBuffer(indexBytes,34963),index=gltf.accessors.length;
  gltf.accessors.push({bufferView:view,componentType:max<=65535?5123:5125,count:compact.length,type:'SCALAR',min:[Math.min(...values)],max:[max]});return index;
}
function buildTangents(position,normal,uv,indices){
  const tangents=new Float64Array(position.count*3),bitangents=new Float64Array(position.count*3);
  for(let i=0;i<indices.length;i+=3){const ia=indices[i],ib=indices[i+1],ic=indices[i+2],p=(index,c)=>position.values[index*position.stride+c],t=(index,c)=>uv.values[index*uv.stride+c],x1=p(ib,0)-p(ia,0),y1=p(ib,1)-p(ia,1),z1=p(ib,2)-p(ia,2),x2=p(ic,0)-p(ia,0),y2=p(ic,1)-p(ia,1),z2=p(ic,2)-p(ia,2),s1=t(ib,0)-t(ia,0),q1=t(ib,1)-t(ia,1),s2=t(ic,0)-t(ia,0),q2=t(ic,1)-t(ia,1),denom=s1*q2-s2*q1;if(Math.abs(denom)<1e-10)continue;const r=1/denom,tx=(x1*q2-x2*q1)*r,ty=(y1*q2-y2*q1)*r,tz=(z1*q2-z2*q1)*r,bx=(x2*s1-x1*s2)*r,by=(y2*s1-y1*s2)*r,bz=(z2*s1-z1*s2)*r;for(const vertex of [ia,ib,ic]){const k=vertex*3;tangents[k]+=tx;tangents[k+1]+=ty;tangents[k+2]+=tz;bitangents[k]+=bx;bitangents[k+1]+=by;bitangents[k+2]+=bz;}}
  const out=new Float32Array(position.count*4);
  for(let i=0;i<position.count;i++){const k=i*3,nx=normal.values[i*normal.stride],ny=normal.values[i*normal.stride+1],nz=normal.values[i*normal.stride+2],dot=nx*tangents[k]+ny*tangents[k+1]+nz*tangents[k+2],tx=tangents[k]-nx*dot,ty=tangents[k+1]-ny*dot,tz=tangents[k+2]-nz*dot,length=Math.hypot(tx,ty,tz)||1;out[i*4]=tx/length;out[i*4+1]=ty/length;out[i*4+2]=tz/length;const cx=ny*out[i*4+2]-nz*out[i*4+1],cy=nz*out[i*4]-nx*out[i*4+2],cz=nx*out[i*4+1]-ny*out[i*4],hand=cx*bitangents[k]+cy*bitangents[k+1]+cz*bitangents[k+2];out[i*4+3]=hand<0?-1:1;}
  return out;
}

await MeshoptSimplifier.ready;
const originalNodes=gltf.scenes[gltf.scene??0].nodes.slice(),sourceMeshes=gltf.meshes.slice(),lodCounts=[],lodMeshIndices=[];
for(const [meshIndex,mesh] of sourceMeshes.entries()){
  const primitive=mesh.primitives[0],position=readAccessor(primitive.attributes.POSITION),normal=readAccessor(primitive.attributes.NORMAL),uv=readAccessor(primitive.attributes.TEXCOORD_0),original=readAccessor(primitive.indices),sourceIndices=Uint32Array.from(original.values),tangents=buildTangents(position,normal,uv,sourceIndices),tangentAccessor=appendFloatAccessor(tangents,position.count,'VEC4');primitive.attributes.TANGENT=tangentAccessor;
  const lods=[sourceIndices];
  for(const ratio of [.5,.35,.20]){const target=Math.max(12,Math.floor(sourceIndices.length*ratio/3)*3),level=lods.length,flags=level<3?['LockBorder']:[],[indices,error]=MeshoptSimplifier.simplify(sourceIndices,Float32Array.from(Array.from({length:position.count},(_,i)=>[position.values[i*position.stride],position.values[i*position.stride+1],position.values[i*position.stride+2]]).flat()),3,target,.08,flags);if(indices.length<3||indices.length%3!==0)throw new Error(`fern mesh ${meshIndex} generated invalid LOD indices`);lods.push(indices);console.log(`mesh ${meshIndex}: LOD${level} ${indices.length/3} triangles, source ${sourceIndices.length/3}, error ${error.toFixed(5)}, border-lock ${flags.length>0}`);}
  mesh.extras={...(mesh.extras??{}),lodTriangleCounts:lods.map(indices=>indices.length/3)};
  lodMeshIndices[meshIndex]=[meshIndex];for(let lod=1;lod<4;lod++){const clone=structuredClone(mesh);clone.name=`${mesh.name??`fern_02_${meshIndex}`} · LOD${lod}`;clone.primitives[0].indices=appendIndexAccessor(lods[lod]);lodMeshIndices[meshIndex][lod]=gltf.meshes.length;gltf.meshes.push(clone);}
  lodCounts.push(lods.map(indices=>indices.length/3));
}
const lodRoots=[];
for(let lod=0;lod<4;lod++){
  const children=[];
  for(let sourceIndex=0;sourceIndex<originalNodes.length;sourceIndex++){
    const node=gltf.nodes[originalNodes[sourceIndex]],index=gltf.nodes.length,clone={...node,name:`${node.name??`fern-${sourceIndex}`} · LOD${lod}`,mesh:lodMeshIndices[node.mesh][lod]};
    gltf.nodes.push(clone);children.push(index);
  }
  const rootIndex=gltf.nodes.length;gltf.nodes.push({name:`LOD${lod}`,children});lodRoots.push(rootIndex);
}
gltf.scenes[gltf.scene??0].nodes=lodRoots;
const diff=verifiedFiles.get('textures/fern_02_diff_1k.jpg'),alpha=verifiedFiles.get('textures/fern_02_alpha_1k.png'),normal=verifiedFiles.get('textures/fern_02_nor_gl_1k.jpg'),arm=verifiedFiles.get('textures/fern_02_arm_1k.jpg');
const alphaRaw=await sharp(alpha).greyscale().raw().toBuffer({resolveWithObject:true}),diffRaw=await sharp(diff).removeAlpha().raw().toBuffer({resolveWithObject:true});
if(alphaRaw.info.width!==diffRaw.info.width||alphaRaw.info.height!==diffRaw.info.height||alphaRaw.info.channels!==1||diffRaw.info.channels!==3)throw new Error('fern_02 albedo/alpha dimensions or channel mismatch');
const rgba=Buffer.alloc(diffRaw.info.width*diffRaw.info.height*4);for(let i=0;i<alphaRaw.data.length;i++){rgba[i*4]=diffRaw.data[i*3];rgba[i*4+1]=diffRaw.data[i*3+1];rgba[i*4+2]=diffRaw.data[i*3+2];rgba[i*4+3]=alphaRaw.data[i];}
const outRoot='public/assets/development-island/vegetation/fern-02',textureRoot=join(outRoot,'textures');await mkdir(textureRoot,{recursive:true});
const alphaOutput=await sharp(rgba,{raw:{width:diffRaw.info.width,height:diffRaw.info.height,channels:4}}).png({compressionLevel:9}).toBuffer();await writeFile(join(textureRoot,'fern_02_albedo_alpha.png'),alphaOutput);await writeFile(join(textureRoot,'fern_02_nor_gl_1k.jpg'),normal);await writeFile(join(textureRoot,'fern_02_arm_1k.jpg'),arm);
gltf.images[1].uri='textures/fern_02_albedo_alpha.png';gltf.images[1].mimeType='image/png';gltf.asset.extras={...(gltf.asset.extras??{}),sourceAsset:'Poly Haven fern_02',sourceFilesHash:sourceManifest.filesHash,lodAlgorithm:'meshoptimizer 0.22.0 simplifier; LockBorder; 8% relative error cap',lodTriangleCounts:lodCounts,alphaProcessing:'official Alpha 1K PNG combined with official Diffuse 1K JPG into RGBA PNG'};
gltf.buffers[0].uri='fern_02_lods.bin';gltf.buffers[0].byteLength=binaryLength;const outputBin=Buffer.concat(binaryParts,binaryLength);await writeFile(join(outRoot,'fern_02_lods.bin'),outputBin);await writeFile(join(outRoot,'fern_02_lods.gltf'),JSON.stringify(gltf,null,2)+'\n');
const outputs=[];for(const path of ['fern_02_lods.gltf','fern_02_lods.bin','textures/fern_02_albedo_alpha.png','textures/fern_02_nor_gl_1k.jpg','textures/fern_02_arm_1k.jpg']){const bytes=await readFile(join(outRoot,path));outputs.push({path:`${outRoot.replace('public/','')}/${path}`,bytes:bytes.length,sha256:hash(bytes)});}
const triangleCounts=Array.from({length:4},(_,lod)=>lodCounts.reduce((sum,counts)=>sum+counts[lod],0));
const manifest={schemaVersion:1,provider:sourceManifest.provider,asset:sourceManifest.asset,license:sourceManifest.license,licenseUrl:'https://polyhaven.com/license',assetPage:sourceManifest.assetPage,filesHash:sourceManifest.filesHash,authors:sourceManifest.authors,sourceSha256:Object.fromEntries(sourceManifest.files.map(file=>[file.path,file.sha256])),dimensionsMeters:sourceManifest.dimensions.map(value=>value/1000),triangleCounts,lodRatios:triangleCounts.map(count=>+(count/triangleCounts[0]).toFixed(3)),outputs,processing:{lod:'meshoptimizer 0.22.0; LOD1/2 use LockBorder, LOD3 removes border lock; maximum relative error 0.08',alpha:'official alpha PNG combined with official Diffuse 1K JPG into RGBA PNG',tangents:'per-vertex tangent and handedness generated from source positions, normals, UVs and index triangles'}};
await writeFile(join(outRoot,'fern-02-manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(`Prepared fern_02: ${manifest.triangleCounts.join('/')} triangles LOD0–LOD3; alpha source preserved; ${outputs.length} runtime files.`);
