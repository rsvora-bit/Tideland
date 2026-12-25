/**
 * Contact sheets of the v0.20 items from pictures of `scripts/qa/visual/item-views-qa.mjs`, with names in both languages.
 *   node scripts/docs/item-gallery.mjs <pictures of v0.20> <pictures of v0.19> <out folder>
 */
import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';import {chromium} from 'playwright-core';
const [now,old,out]=process.argv.slice(2),root='public/assets/world-art',items=JSON.parse(fs.readFileSync('docs/v0.20/data/inventory.generated.json','utf8')).items,by=new Map(items.map(i=>[i.id,i]));fs.mkdirSync(out,{recursive:true});
const v7=new Set(fs.readdirSync(`${root}/icons-v7`).filter(f=>f.endsWith('.webp')).map(f=>f.slice(0,-5))),v4=new Set(fs.readdirSync(`${root}/icons-v4`).map(f=>f.replace('.webp',''))),shipped=[...by.keys()].filter(id=>v7.has(id)),reworked=shipped.filter(id=>v4.has(id)),added=shipped.filter(id=>!v4.has(id)),placed=items.filter(i=>i.uses.some(u=>u.includes('placed'))).map(i=>i.id);
const uri=f=>`data:image/webp;base64,${fs.readFileSync(f).toString('base64')}`,name=id=>`<b>${by.get(id).en}</b><i>${by.get(id).cs}</i>`,browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
async function sheet(file,title,cols,width,cells){
  const page=await browser.newPage({viewport:{width:cols*(width+12)+28,height:600}});
  await page.setContent(`<style>body{margin:0;padding:14px 14px 20px;background:#141c1b;color:#ebeadd;font:14px/1.3 "Helvetica Neue",Arial}h1{font-size:22px;margin:2px 6px 14px;font-weight:600}main{display:grid;grid-template-columns:repeat(${cols},${width}px);gap:12px;margin:0 6px}figure{margin:0;background:#1e2927;border-radius:4px;overflow:hidden}figure img{display:block;width:100%}.pair{display:grid;grid-template-columns:1fr 1fr;gap:2px;position:relative}.pair:has(> :nth-child(1):last-child){grid-template-columns:1fr}.pair span{position:relative}.pair em{position:absolute;left:5px;top:4px;font:600 11px Arial;background:#000a;padding:1px 6px;border-radius:2px}figcaption{padding:6px 8px 8px}b{display:block;font-weight:600}i{font-style:normal;opacity:.7}</style><h1>${title}</h1><main>${cells.join('')}</main>`);
  await page.waitForTimeout(300);await sharp(await page.screenshot({fullPage:true})).webp({quality:84}).toFile(path.join(out,file));await page.close();console.log(file,cells.length);
}
const icon=(id,set)=>`${root}/icons-${set}/${id}.webp`,single=(id,f)=>`<figure><img src="${uri(f)}"><figcaption>${name(id)}</figcaption></figure>`,pair=(id,a,b)=>`<figure><div class="pair"><span><img src="${uri(a)}"><em>v0.19</em></span><span><img src="${uri(b)}"><em>v0.20</em></span></div><figcaption>${name(id)}</figcaption></figure>`;
await sheet('icons-new.webp',`New items of v0.20 · icons (${added.length})`,8,150,added.map(id=>single(id,icon(id,'v7'))));
await sheet('icons-before-after.webp',`Reworked items · icons (${reworked.length})`,4,320,reworked.map(id=>pair(id,icon(id,'v4'),icon(id,'v7'))));
const both=(id,view)=>[`${old}/${id}-${view}.webp`,`${now}/${id}-${view}.webp`],has=id=>by.get(id).hand!=='bare gloves';
await sheet('ground-before-after.webp',`Reworked items on the ground (${reworked.length})`,3,480,reworked.map(id=>pair(id,...both(id,'ground'))));
const hands=reworked.filter(has);await sheet('hand-before-after.webp',`Reworked items in the hand (${hands.length})`,3,480,hands.map(id=>pair(id,...both(id,'hand'))));
await sheet('ground-new.webp',`New items on the ground (${added.length})`,6,240,added.map(id=>single(id,`${now}/${id}-ground.webp`)));
const newHands=added.filter(has);await sheet('hand-new.webp',`New items in the hand (${newHands.length})`,4,320,newHands.map(id=>single(id,`${now}/${id}-hand.webp`)));
const newPlaced=added.filter(id=>placed.includes(id));await sheet('placed-new.webp',`New stations and furniture (${newPlaced.length})`,4,360,newPlaced.map(id=>single(id,`${now}/${id}-placed.webp`)));
await browser.close();
