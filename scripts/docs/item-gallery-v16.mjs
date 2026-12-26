/**
 * Before and after of the items made again on 2026-12-26 (icons-v16, models-v16), with names in both languages.
 *   node scripts/docs/item-gallery-v16.mjs <new pictures> <old pictures> <out folder>
 * The pictures come from `scripts/qa/visual/item-views-qa.mjs`, once on the new and once on the earlier build.
 */
import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';import {chromium} from 'playwright-core';
const [now,old,out]=process.argv.slice(2),root='public/assets/world-art',by=new Map(JSON.parse(fs.readFileSync('docs/v0.20/data/inventory.generated.json','utf8')).items.map(i=>[i.id,i]));fs.mkdirSync(out,{recursive:true});
const ids=fs.readdirSync(`${root}/icons-v16`).filter(f=>f.endsWith('.webp')).map(f=>f.slice(0,-5)).filter(id=>by.has(id)),before=id=>[`${root}/icons-v7/${id}.webp`,`${root}/icons-v4/${id}.webp`].find(f=>fs.existsSync(f));
const uri=f=>`data:image/webp;base64,${fs.readFileSync(f).toString('base64')}`,browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const pair=(id,a,b)=>`<figure><div><span><img src="${uri(a)}"><em>před</em></span><span><img src="${uri(b)}"><em>po</em></span></div><figcaption><b>${by.get(id).cs}</b> <i>${by.get(id).en}</i></figcaption></figure>`;
async function sheet(file,title,cols,width,cells){
  const page=await browser.newPage({viewport:{width:cols*(width+12)+28,height:600}});
  await page.setContent(`<meta charset="utf-8"><style>body{margin:0;padding:14px;background:#141c1b;color:#ebeadd;font:15px/1.3 "Helvetica Neue",Arial}h1{font-size:22px;margin:2px 6px 14px;font-weight:600}main{display:grid;grid-template-columns:repeat(${cols},${width}px);gap:12px;margin:0 6px}figure{margin:0;background:#1e2927;border-radius:4px;overflow:hidden}figure div{display:grid;grid-template-columns:1fr 1fr;gap:2px}img{display:block;width:100%}span{position:relative}em{position:absolute;left:5px;top:4px;font:600 12px Arial;background:#000a;padding:1px 6px;border-radius:2px}figcaption{padding:6px 8px 8px}i{font-style:normal;opacity:.65}</style><h1>${title}</h1><main>${cells.join('')}</main>`);
  await page.waitForTimeout(300);await sharp(await page.screenshot({fullPage:true})).webp({quality:84}).toFile(path.join(out,file));await page.close();console.log(file,cells.length);
}
await sheet('v16-icons.webp',`Ikony před a po (${ids.length})`,4,320,ids.map(id=>pair(id,before(id),`${root}/icons-v16/${id}.webp`)));
for(const [view,title] of [['ground','Na zemi'],['hand','V ruce']]){const list=ids.filter(id=>[now,old].every(d=>fs.existsSync(`${d}/${id}-${view}.webp`)));await sheet(`v16-${view}.webp`,`${title} před a po (${list.length})`,3,480,list.map(id=>pair(id,`${old}/${id}-${view}.webp`,`${now}/${id}-${view}.webp`)));}
await browser.close();
