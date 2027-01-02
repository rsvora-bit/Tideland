import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const source=path.resolve('assets-qa/env-art'),target=path.resolve('public/assets/world-art');
const sha256=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const folders=['models-v4','textures-v4','textures-v2','textures-v3','textures-ind','icons-v4','models-land','textures-land','ui-v19','models-v5','models-v6','models-v7','models-v8','models-v9','models-v11','models-v12','models-v13','models-v14','models-v15','models-v16','models-v21','icons-v7','icons-v16','icons-v21','models-v22','icons-v22'];
/** The v4 ore rocks were replaced by models-v5/ore_*, three of those by models-v22/ore_*, the trains of v12 by trains_v21 and wagons_v21; the source folder keeps the old ones. */
const SUPERSEDED=/^models-v4\/ore_|^models-v5\/ore_(?:stone|metal|sulfur)\.glb$|^models-v12\/trains_v12\.glb$/;
let files=0,bytes=0;
function walk(folder){for(const entry of fs.readdirSync(folder,{withFileTypes:true})){const full=path.join(folder,entry.name);if(entry.isDirectory())walk(full);else if(entry.isFile()){if(/models-v([5-9]|1[12456]|21|22)/.test(full)&&!entry.name.endsWith('.glb'))continue;/* build notes stay with the source */const rel=path.relative(source,full).split(path.sep).join('/'),copy=path.join(target,rel);if(SUPERSEDED.test(rel)){assert.ok(!fs.existsSync(copy),`superseded asset is still shipped: ${rel}`);continue;}assert.ok(fs.existsSync(copy),`production asset missing: ${rel}`);assert.equal(sha256(full),sha256(copy),`production asset changed: ${rel}`);files++;bytes+=fs.statSync(copy).size;}}}
for(const folder of folders){assert.ok(fs.existsSync(path.join(source,folder)),`source folder missing: ${folder}`);walk(path.join(source,folder));}
const manifest=JSON.parse(fs.readFileSync(path.join(source,'models-v4/manifest.json'),'utf8'));
assert.equal(Object.keys(manifest.files).filter(name=>name.endsWith('.glb')).length,30,'unexpected v4 model set (27 world/prop models plus 3 first-person hand models)');
console.log(`PASS world-art production assets: ${files} files, ${manifest.assets?Object.keys(manifest.assets).length:0} catalogued models, ${(bytes/1024/1024).toFixed(2)} MiB byte-for-byte`);
