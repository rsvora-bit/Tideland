// Collision shapes of the landforms and fallen wood placed by world revision 7 -> src/world/landformHulls.json
// Rocks keep the convex hulls of assets-qa/env-art/collision/rocks.json; wood gets one box around its trunk.
import fs from 'node:fs';
const rocks=JSON.parse(fs.readFileSync('assets-qa/env-art/collision/rocks.json','utf8')).assets,out={},round=v=>Math.round(v*100)/100;
for(const [name,entry] of Object.entries(rocks))if(!name.startsWith('driftwood'))out[name]=entry.hulls.map(hull=>hull.map(round));
const file=fs.readFileSync('assets-qa/env-art/models-v4/deadwood.glb'),length=file.readUInt32LE(12),json=JSON.parse(file.subarray(20,20+length).toString()),bin=file.subarray(20+length+8);
for(const node of json.nodes){const [name,lod,slot]=(node.name??'').split('__');if(lod!=='lod2'||!/bark/.test(slot??'')||name==='branch_litter')continue;
  const points=[];for(const primitive of json.meshes[node.mesh].primitives){const a=json.accessors[primitive.attributes.POSITION],view=json.bufferViews[a.bufferView];if(a.componentType!==5126)throw new Error('float positions expected');const step=view.byteStride??12,start=(view.byteOffset??0)+(a.byteOffset??0),t=node.translation??[0,0,0],s=node.scale??[1,1,1];for(let i=0;i<a.count;i++)points.push([0,1,2].map(k=>bin.readFloatLE(start+i*step+k*4)*s[k]+t[k]));}
  // Branches stick out of the trunk: the middle 90 % of the points is the solid part. Standing snags are solid near the ground only.
  const standing=name.startsWith('snag'),used=standing?points.filter(p=>p[1]<2):points,axis=k=>{const v=used.map(p=>p[k]).sort((a,b)=>a-b);return [v[Math.floor(v.length*.05)],v[Math.floor(v.length*.95)]];},x=axis(0),y=standing?[0,3]:axis(1),z=axis(2);
  out[name]=[[x[0],x[1]].flatMap(a=>[y[0],y[1]].flatMap(b=>[z[0],z[1]].flatMap(c=>[a,b,c]))).map(round)];
}
fs.writeFileSync('src/world/landformHulls.json',JSON.stringify(out));console.log(Object.keys(out).length,'assets',fs.statSync('src/world/landformHulls.json').size,'bytes');
for(const n of Object.keys(out).filter(n=>/log|stump|snag|wind/.test(n)))console.log(n,out[n][0].slice(0,3),out[n][0].slice(-3));
