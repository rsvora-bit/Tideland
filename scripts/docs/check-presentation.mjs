/** The pictures of v0.20: every relative link of README and website leads to a file, web pictures are 1920×1080 and originals at least that. node scripts/docs/check-presentation.mjs */
import fs from 'node:fs';import path from 'node:path';
const bad=[],size=f=>{const b=fs.readFileSync(f),k=b.toString('latin1',12,16);if(k==='VP8L'){const v=b.readUInt32LE(21);return[(v&16383)+1,(v>>>14&16383)+1];}if(k==='VP8 ')return[b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];return[b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1];};
let links=0;const link=(from,target)=>{if(/^(https?:|#|mailto:|data:)/.test(target)||target.endsWith('/'))return;links++;const f=path.resolve(path.dirname(from),decodeURIComponent(target.split(/[?#]/)[0]));if(!fs.existsSync(f))bad.push(`${from}: ${target}`);};
const readme=fs.readFileSync('README.md','utf8');for(const m of readme.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g))link('README.md',m[1]??m[2]);
const web=fs.readFileSync('website/index.html','utf8');for(const m of web.matchAll(/(?:src|href)="([^"]+)"/g))link('website/index.html',m[1]);
const dir='docs/screenshots/v0.20/presentation/',meta=JSON.parse(fs.readFileSync(`${dir}metadata.json`));for(const p of meta.pictures){const o=size(dir+p.original),w=size(dir+p.web);if(o[0]<1920||o[1]<1080)bad.push(`${p.name}: original ${o}`);if(w[0]!==1920||w[1]!==1080)bad.push(`${p.name}: web ${w}`);}
console.log(bad.length?`FAIL\n${bad.join('\n')}`:`PASS presentation: ${meta.pictures.length} pictures, ${links} relative links`);process.exitCode=bad.length?1:0;
