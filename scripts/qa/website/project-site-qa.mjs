import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const base=process.env.TIDELAND_PROJECT_URL||'http://127.0.0.1:4175/project/';
const out=process.env.TIDELAND_PROJECT_QA_DIR||'website/assets/screenshots/site';
const suffix=(process.env.TIDELAND_CAPTURE_ID||new Date().toISOString().replace(/[-:.]/g,'').replace('T','-').replace('Z','')).slice(0,20);
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-webgl']});
const errors=[];const rows=[];
async function verify(viewport,name){
 const context=await browser.newContext({viewport,deviceScaleFactor:1});const page=await context.newPage();
 page.on('pageerror',e=>errors.push(`${name} pageerror: ${e.message}`));page.on('console',m=>{if(m.type()==='error')errors.push(`${name} console: ${m.text()}`);});
 const response=await page.goto(base,{waitUntil:'networkidle',timeout:45000});if(!response?.ok())throw new Error(`${name}: site returned ${response?.status()}`);
 const localStoreBefore=await page.evaluate(()=>localStorage.length);
 await page.keyboard.press('Tab');if(await page.evaluate(()=>document.activeElement?.classList.contains('skip-link'))!==true)throw new Error(`${name}: keyboard skip link was not the first focus target`);
 await page.waitForFunction(()=>document.querySelectorAll('.history-row').length>0);
 const historyCount=await page.locator('.history-row').count();
 await page.waitForFunction(()=>document.querySelectorAll('.roadmap-card').length>=8);
 const expectedShots=await page.evaluate(async()=>await (await fetch('data/versions.json')).json().then(d=>d.versions.reduce((n,v)=>n+v.screenshots.length,0)));
 await page.waitForFunction(n=>document.querySelectorAll('.gallery-card img').length===n,expectedShots);
 rows.push(`${name}: loaded ${historyCount} versions, roadmap, and ${expectedShots} real screenshots`);
 const visiblePlay=await page.locator('#history-list a').filter({hasText:'PLAY'}).count();if(visiblePlay!==historyCount)throw new Error(`${name}: expected ${historyCount} play links, got ${visiblePlay}`);
 await page.locator('#roadmap-filter').selectOption('COMPLETED');if(await page.locator('.roadmap-card').count()<1||await page.locator('.roadmap-card .status:not([data-status="COMPLETED"])').count()!==0)throw new Error(`${name}: completed-status filter returned an empty set or a non-completed record`);
 await page.locator('#roadmap-filter').selectOption('ALL');
 await page.locator('#gallery-filter').selectOption('v0.15.0');if(await page.locator('.gallery-card').count()!==3)throw new Error(`${name}: gallery version filter should show 3 v0.15.0 scenes`);
 const card=page.locator('.gallery-card').first();await card.click();if(!(await page.locator('#image-dialog').evaluate(el=>el.open)))throw new Error(`${name}: screenshot preview dialog did not open`);await page.keyboard.press('Escape');
 await page.locator('#gallery-filter').selectOption('ALL');await page.locator('#compare-button').click();if(await page.locator('#comparison figure').count()!==2)throw new Error(`${name}: comparable menu screenshots did not render`);
 if(!(await page.locator('#benchmark-summary').innerText()).includes('NO PUBLISHED RESULTS'))throw new Error(`${name}: empty benchmark state missing`);
 // Pictures further down load only when the reader gets there; ask for all of them now.
 await page.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(x=>{x.loading='eager';return x.decode().catch(()=>{});})));
 const broken=await page.locator('img').evaluateAll(imgs=>imgs.filter(x=>!x.complete||x.naturalWidth===0).map(x=>x.src));if(broken.length)throw new Error(`${name}: images failed: ${broken.join(', ')}`);
 // A file of the site itself must really be there and of its kind; a server that answers every path with the start page does not count.
 const badLinks=await page.locator('a').evaluateAll(async links=>{const bad=[];for(const href of new Set(links.map(a=>a.getAttribute('href')))){if(!href){bad.push(String(href));continue;}if(href.startsWith('#')){if(!document.getElementById(href.slice(1)))bad.push(href);continue;}if(/^https?:\/\//.test(href))continue;const r=/^[a-z][a-z0-9+.-]*:/i.test(href)?null:await fetch(href,{method:'HEAD'}).catch(()=>null),type=r?.headers.get('content-type')??'';if(!r?.ok||/\.(webp|png|jpe?g|svg)$/i.test(href)&&!type.startsWith('image/'))bad.push(href);}return bad;});
 if(badLinks.length)throw new Error(`${name}: invalid or unresolved links: ${badLinks.join(', ')}`);
 if(await page.evaluate(()=>localStorage.length)!==localStoreBefore)throw new Error(`${name}: project site unexpectedly changed local browser storage`);
 await page.emulateMedia({reducedMotion:'reduce'});if(await page.locator('html').evaluate(el=>getComputedStyle(el).scrollBehavior)!=='auto')throw new Error(`${name}: reduced-motion preference was not applied`);await page.emulateMedia({reducedMotion:'no-preference'});
 if(name==='desktop'){
  await page.evaluate(()=>{document.documentElement.style.setProperty('scroll-behavior','auto','important');document.body.style.setProperty('scroll-behavior','auto','important');document.activeElement?.blur();window.scrollTo(0,0);});
  await page.waitForFunction(()=>window.scrollY<2);
  await page.screenshot({path:path.join(out,`project-site-desktop-${suffix}.jpg`),type:'jpeg',quality:87,fullPage:false,animations:'disabled'});
 }
 else{
  const toggle=page.locator('.nav-toggle');await toggle.click();if(await toggle.getAttribute('aria-expanded')!=='true')throw new Error('mobile navigation failed to open');await page.locator('#primary-nav a[href="#about"]').click();if(await toggle.getAttribute('aria-expanded')!=='false')throw new Error('mobile navigation failed to close');
  await page.evaluate(()=>{document.documentElement.style.setProperty('scroll-behavior','auto','important');document.body.style.setProperty('scroll-behavior','auto','important');document.activeElement?.blur();window.scrollTo(0,0);});
  await page.waitForFunction(()=>window.scrollY<2);
  await page.screenshot({path:path.join(out,`project-site-mobile-${suffix}.jpg`),type:'jpeg',quality:87,fullPage:false,animations:'disabled'});
 }
 await context.close();
}
try{await verify({width:1440,height:1000},'desktop');await verify({width:390,height:844},'mobile');}
finally{await browser.close();}
const manifest={capturedAt:new Date().toISOString(),source:'Local assembled website at '+base,scenes:[{file:`project-site-desktop-${suffix}.jpg`,viewport:{width:1440,height:1000},format:'JPEG',quality:87,fullPage:false},{file:`project-site-mobile-${suffix}.jpg`,viewport:{width:390,height:844},format:'JPEG',quality:87,fullPage:false}],checks:rows,errors};
await fs.writeFile(path.join(out,`manifest-${suffix}.json`),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));if(errors.length)process.exitCode=1;
