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
