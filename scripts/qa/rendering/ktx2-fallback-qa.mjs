// Compressed textures in the ordinary world, and the two ways back to WebP: a card without ASTC/BC7, and files that cannot be fetched. The picture has to stay the same.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import fs from 'node:fs';import {productionLook,settle} from '../visual/settle.mjs';
const url=productionLook(process.env.TIDELAND_QA_URL||'http://127.0.0.1:5071/'),out=process.env.TIDELAND_QA_DIR||'test-results/ktx2-fallback';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:[`--use-angle=${process.env.TIDELAND_QA_ANGLE||'metal'}`]}),report={};
async function world(name,{init,block}={}){
  const context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage(),errors=[],asked=new Set();page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/ktx2/'))asked.add(new URL(r.url()).pathname);});
  if(init)await page.addInitScript(init);if(block)await page.route('**/assets/world-art/ktx2/**',r=>r.fulfill({status:404,body:'missing'}));
  await page.goto(url);const at=s=>page.waitForFunction(s=>window.__TIDELAND?.getScreen()===s&&(document.querySelector('.loading-screen')?.hidden??true),s).catch(async e=>{await page.screenshot({path:`${out}/${name}-stuck.png`});throw new Error(`${name}: ${s} not reached; ${await page.evaluate(()=>window.__TIDELAND?.getScreen())}; ${errors.join()} ${e.message}`);});await at('menu');
  await page.evaluate(()=>document.querySelector('.menu-screen [data-action="new"]').click());await page.locator('#world-seed').fill('731942');await page.locator('[data-save-action="new"][data-save-slot="1"]').click();await at('playing');
  await page.addStyleTag({content:'.game-screen,.notifications,.test-badge{visibility:hidden!important}'});
  await page.evaluate(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.setCapturePaused(true);a.teleport({x:-208,y:a.height(-208,208),z:208});a.lookAt({x:-238,y:a.height(-208,208)+2,z:225});const s=a.sim().state;s.timeOfDay=12;Object.assign(s.progression.weather,{kind:'clear',blend:0,rain:0,storm:0,mist:0,remaining:9000});});
  await settle(page,{least:1500});const stats=await page.evaluate(()=>window.__TIDELAND.compressedTexturesForTest()),picture=await page.screenshot({path:`${out}/${name}.png`,type:'png'});assert.deepEqual(errors,[],name);report[name]={...stats,ktx2Requests:asked.size};await context.close();return picture.toString('base64');}
try{
  const [normal,missing]=await Promise.all([world('compressed'),world('files-missing',{block:true})]),webp=await world('card-without-formats',{init:()=>{const old=WebGL2RenderingContext.prototype.getExtension;WebGL2RenderingContext.prototype.getExtension=function(n){return /compressed_texture_astc|texture_compression_bptc/.test(n)?null:old.call(this,n);};}});
  console.log(JSON.stringify(report));
  assert.ok(report.compressed.active&&report.compressed.loaded>20&&report.compressed.failed===0,'compressed textures are used in the ordinary world');
  assert.ok(!report['card-without-formats'].active&&report['card-without-formats'].ktx2Requests===0,'a card without the formats never asks for them');
  assert.ok(report['files-missing'].loaded===0&&report['files-missing'].failed>20,'every missing file is counted and replaced');
  const page=await browser.newPage(),differ=(a,b)=>page.evaluate(async([a,b])=>{const read=async s=>{const i=new Image();i.src=`data:image/png;base64,${s}`;await i.decode();const c=new OffscreenCanvas(320,180),x=c.getContext('2d');x.drawImage(i,0,0,320,180);return x.getImageData(0,0,320,180).data;},p=await read(a),q=await read(b);let d=0;for(let i=0;i<p.length;i++)d+=Math.abs(p[i]-q[i]);return d/p.length;},[a,b]);
  report.difference={missing:+(await differ(normal,missing)).toFixed(2),webp:+(await differ(normal,webp)).toFixed(2),betweenFallbacks:+(await differ(missing,webp)).toFixed(2)};console.log(report.difference);
  assert.ok(report.difference.missing<4&&report.difference.webp<4,'the WebP picture looks the same');console.log('PASS compressed textures and both WebP fallbacks');
}finally{fs.writeFileSync(`${out}/result.json`,JSON.stringify(report,null,1));await browser.close();}
