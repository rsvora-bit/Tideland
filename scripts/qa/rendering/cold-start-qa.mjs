/**
 * How long a first visit takes to a usable menu and to an island that can be entered, in an ordinary production build, and a visit after an update of the game.
 *   node scripts/qa/rendering/cold-start-qa.mjs split=<dist> [other=<dist> …]
 * Each folder is served with gzip and lasting names, over a line of TIDELAND_QA_MBIT (20) megabits and 40 ms; builds take turns.
 * Every round starts with an empty browser profile, whose cache on the disk stays for the second visit.
 * The visit after an update keeps the libraries in the cache only where they are files of their own: the game file itself is fetched again.
 * Also checks that nothing answers 404 and that the picture behind the menu is there, then opens a new world.
 */
import assert from 'node:assert/strict';import fs from 'node:fs';import http from 'node:http';import os from 'node:os';import path from 'node:path';import {gzipSync} from 'node:zlib';import {chromium} from 'playwright-core';
const builds=process.argv.slice(2).map(v=>v.split('=')),rounds=Number(process.env.ROUNDS??3),mbit=Number(process.env.TIDELAND_QA_MBIT??20),out=path.resolve(process.env.TIDELAND_QA_DIR??'test-results/cold-start');
assert.ok(builds.length&&builds.every(b=>b.length===2),'name=<dist> is missing');fs.mkdirSync(out,{recursive:true});
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'},packed=new Map();
const serve=dir=>new Promise(done=>{const root=path.resolve(dir),server=http.createServer((q,r)=>{const file=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname).replace(/\/$/,'/index.html'));
  if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){r.writeHead(404);return r.end();}
  const ext=path.extname(file),text=['.html','.js','.css','.json','.svg'].includes(ext);if(!packed.has(file))packed.set(file,text?gzipSync(fs.readFileSync(file)):fs.readFileSync(file));
  // The entry file of the game is new after an update; everything with a lasting name may stay in the cache.
  const fresh=ext==='.html'||/\/assets\/index-[^/]+\.js$/.test(file);r.writeHead(200,{'content-type':TYPES[ext]??'application/octet-stream',...(text?{'content-encoding':'gzip'}:{}),'cache-control':fresh?'no-store':'public,max-age=31536000,immutable'});r.end(packed.get(file));});server.listen(0,'127.0.0.1',()=>done({server,url:`http://127.0.0.1:${server.address().port}/`}));});
const angle=process.env.TIDELAND_QA_ANGLE??'swiftshader',options={headless:true,viewport:{width:1280,height:720},executablePath:process.env.CHROME_BIN,args:['--enable-webgl','--use-gl=angle',`--use-angle=${angle}`,...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:[])]};
const usable=()=>{const l=document.querySelector('.loading-screen'),m=document.querySelector('.menu-screen');return !!m&&m.getClientRects().length>0&&!!l&&(l.hidden||l.classList.contains('beside'));};
const ready=()=>{const l=document.querySelector('.loading-screen'),b=document.querySelector('.menu-screen [data-action="new"]');return !!b&&b.getClientRects().length>0&&(!l||l.hidden);};
const visit=async(context,url,bad)=>{const page=await context.newPage(),cdp=await context.newCDPSession(page);let js=0,all=0;page.on('response',r=>{if(r.status()>=400)bad.push(`${r.status()} ${r.url()}`);});page.on('requestfailed',r=>bad.push(`failed ${r.url()}`));page.on('pageerror',e=>bad.push(e.message));
  await cdp.send('Network.enable');const names=new Map();cdp.on('Network.responseReceived',e=>names.set(e.requestId,e.response.url));cdp.on('Network.loadingFinished',e=>{all+=e.encodedDataLength;if(/\.js$/.test(names.get(e.requestId)??''))js+=e.encodedDataLength;});
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:mbit*125000,uploadThroughput:mbit*125000});
  const t=Date.now();await page.goto(url,{waitUntil:'commit'});await page.waitForFunction(usable,null,{timeout:120000,polling:50});const menu=Date.now()-t;await page.waitForFunction(ready,null,{timeout:120000,polling:50});return{menu,ms:Date.now()-t,jsKB:Math.round(js/1024),MB:+(all/1048576).toFixed(1),page,cdp};};
const rows=Object.fromEntries(builds.map(([n])=>[n,{menuFirst:[],first:[],menuUpdate:[],update:[],jsFirstKB:0,jsUpdateKB:0,firstMB:0,updateMB:0,bad:[]}])),hosts={};for(const [n,d] of builds)hosts[n]=await serve(d);
for(let i=0;i<rounds;i++)for(const [n] of i%2?[...builds].reverse():builds){const r=rows[n],profile=fs.mkdtempSync(path.join(os.tmpdir(),'tideland-cold-')),context=await chromium.launchPersistentContext(profile,options);
  const a=await visit(context,hosts[n].url,r.bad);r.menuFirst.push(a.menu);r.first.push(a.ms);r.jsFirstKB=a.jsKB;r.firstMB=a.MB;
  if(!i){const coast=await a.page.evaluate(async()=>{const u=new URL('./assets/world-art/ui-v19/coast.webp',location.href).href,x=await fetch(u);return{status:x.status,bytes:(await x.arrayBuffer()).byteLength,used:performance.getEntriesByType('resource').some(e=>e.name===u)};});assert.ok(coast.status===200&&coast.bytes>1000&&coast.used,`${n}: coast.webp ${JSON.stringify(coast)}`);console.log(`PASS ${n}: coast.webp is there and used`,JSON.stringify(coast));assert.equal(await a.page.evaluate(()=>typeof window.__TIDELAND),'undefined',`${n}: this is a QA build`);await a.page.screenshot({path:path.join(out,`${n}.png`)});}
  await a.page.close();const b=await visit(context,hosts[n].url,r.bad);r.menuUpdate.push(b.menu);r.update.push(b.ms);r.jsUpdateKB=b.jsKB;r.updateMB=b.MB;console.log(`${n} ${i+1}: first visit: menu ${a.menu}, world ready ${a.ms} ms; after an update: menu ${b.menu}, world ready ${b.ms} ms`);
  if(!i){await b.cdp.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await b.page.locator('.menu-screen [data-action="new"]').click();await b.page.locator('#world-seed').fill('731942');await b.page.locator('[data-save-action="new"][data-save-slot="1"]').click();await b.page.waitForFunction(()=>{const l=document.querySelector('.loading-screen');return (!l||l.hidden)&&!document.querySelector('.menu-screen [data-action="new"]')?.getClientRects().length;},null,{timeout:180000,polling:250});await b.page.waitForTimeout(1500);await b.page.screenshot({path:path.join(out,`${n}-world.png`)});console.log(`PASS ${n}: a new world opens`);}
  await context.close();fs.rmSync(profile,{recursive:true,force:true});}
for(const h of Object.values(hosts))h.server.close();
for(const [n,r] of Object.entries(rows)){console.log(n,JSON.stringify(r));assert.deepEqual(r.bad,[],`${n}: nothing is missing`);}
fs.writeFileSync(path.join(out,'cold-start.json'),JSON.stringify({mbit,latencyMs:40,rounds,angle,rows},null,2));console.log('QA PASS');
