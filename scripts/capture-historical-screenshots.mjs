import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';

const root=process.cwd();
const base=(process.env.TIDELAND_SCREENSHOT_BASE||'https://rsvora-bit.github.io/Tideland/versions/').replace(/\/?$/,'/');
const output=path.resolve(process.env.TIDELAND_SCREENSHOT_DIR||'website/assets/screenshots/releases');
const requestedTags=process.argv.slice(2).filter(arg=>arg.startsWith('--tag=' )).map(arg=>arg.slice(6).split(',' )).flat();
const scenesArg=process.argv.find(arg=>arg.startsWith('--scenes='))?.slice(9);
const scenes=(scenesArg||'menu').split(',').filter(Boolean);
const validScenes=new Set(['menu','gameplay','inventory']);
if(scenes.length===0||scenes.some(scene=>!validScenes.has(scene)))throw new Error('Supported scenes: menu, gameplay, inventory');
const overwrite=process.argv.includes('--overwrite');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const manifestUrl=new URL('manifest.json',base).href;
const response=await fetch(manifestUrl);
if(!response.ok)throw new Error(`Release manifest unavailable at ${manifestUrl}: HTTP ${response.status}`);
const manifest=await response.json();
const releases=manifest.releases||[];
const tags=requestedTags.length?requestedTags:releases.map(release=>release.tag);
if(tags.length===0)throw new Error('No historical version tags found');
if(tags.some(tag=>!/^v\d+\.\d+\.\d+$/.test(tag)))throw new Error('Version argument must be a semantic tag such as v0.15.0');

await fs.mkdir(output,{recursive:true});
const indexPath=path.join(output,'index.json');
let index={schema:1,baseUrl:base,viewport:{width:1920,height:1080,deviceScaleFactor:1},screenshots:[],failures:[]};
try{index=JSON.parse(await fs.readFile(indexPath,'utf8'));}catch{}
index.schema=1;index.baseUrl=base;index.viewport={width:1920,height:1080,deviceScaleFactor:1};
index.screenshots??=[];index.failures??=[];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-webgl']});
const errors=[];
const timeout=180000;
const saveScreenshot=async(page,tag,sourceCommit,scene)=>{
  const fileName=`${tag}_${sourceCommit.slice(0,12)}_${scene}.jpg`;
  const filePath=path.join(output,fileName);
  if(!overwrite){try{await fs.access(filePath);throw new Error(`Refusing to overwrite existing screenshot ${filePath}; pass --overwrite to replace it`);}catch(error){if(error.code!=='ENOENT')throw error;}}
  await page.screenshot({path:filePath,type:'jpeg',quality:88,fullPage:false,animations:'disabled'});
  const stat=await fs.stat(filePath);
  const entry={tag,sourceCommit,scene,url:new URL(tag+'/',base).href,screenshot:fileName,capturedAt:new Date().toISOString(),viewport:index.viewport,bytes:stat.size,browser:browser.version()};
  index.screenshots=index.screenshots.filter(item=>!(item.tag===tag&&item.scene===scene));
  index.screenshots.push(entry);
  console.log('CAPTURED',JSON.stringify(entry));
};
try{
  for(const tag of tags){
    const release=releases.find(item=>item.tag===tag);
    if(!release){const failure={tag,scene:'manifest',reason:'Tag is missing from the deployed version manifest.'};index.failures.push(failure);errors.push(failure);console.error('SKIP',JSON.stringify(failure));continue;}
    let sourceCommit;
    try{sourceCommit=git('rev-parse',`${tag}^{commit}`);}catch(error){const failure={tag,scene:'source',reason:`Local source tag unavailable: ${error.message}`};index.failures.push(failure);errors.push(failure);console.error('SKIP',JSON.stringify(failure));continue;}
    if(sourceCommit!==release.commit){const failure={tag,scene:'source',reason:`Deployed manifest commit ${release.commit} does not match local tag commit ${sourceCommit}; capture refused.`};index.failures.push(failure);errors.push(failure);console.error('SKIP',JSON.stringify(failure));continue;}
    const context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1});
    const page=await context.newPage();
    const pageErrors=[];
    page.on('pageerror',error=>pageErrors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')pageErrors.push(message.text());});
    const url=new URL(tag+'/',base).href;
    try{
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:timeout});
      await page.waitForFunction(()=>window.__TIDELAND?.getScreen?.()==='menu',undefined,{timeout});
      await page.locator('.loading-screen').waitFor({state:'hidden',timeout});
      await page.waitForTimeout(600);
      if(scenes.includes('menu'))await saveScreenshot(page,tag,sourceCommit,'menu');
      if(scenes.includes('gameplay')||scenes.includes('inventory')){
        await page.locator('[data-action="new"]').click({timeout:30000});
        await page.locator('[data-save-action="new"][data-save-slot="1"]').click({timeout:30000});
        await page.waitForFunction(()=>window.__TIDELAND?.getScreen?.()==='playing'&&window.__TIDELAND.stats?.().drawCalls>0,undefined,{timeout});
        await page.waitForTimeout(800);
        if(scenes.includes('gameplay'))await saveScreenshot(page,tag,sourceCommit,'gameplay');
        if(scenes.includes('inventory')){
          await page.keyboard.press('Tab');
          await page.waitForTimeout(300);
          await saveScreenshot(page,tag,sourceCommit,'inventory-crafting');
        }
      }
      if(pageErrors.length){const failure={tag,scene:'browser',reason:'Console errors were logged.',errors:pageErrors};index.failures.push(failure);errors.push(failure);console.warn('BROWSER ERRORS',JSON.stringify(failure));}
    }catch(error){
      const failure={tag,scene:'capture',reason:error.message,errors:pageErrors};
      index.failures.push(failure);errors.push(failure);console.error('CAPTURE FAILURE',JSON.stringify(failure));
      try{await page.screenshot({path:path.join(output,`${tag}_${sourceCommit.slice(0,12)}_failure.jpg`),type:'jpeg',quality:82,timeout:10000});}catch{}
    }finally{await context.close();}
    await fs.writeFile(indexPath,JSON.stringify(index,null,2)+'\n');
  }
}finally{await browser.close();}
await fs.writeFile(indexPath,JSON.stringify(index,null,2)+'\n');
console.log(`Finished ${tags.length} requested version(s): ${index.screenshots.length} screenshots, ${errors.length} capture issues.`);
if(errors.length)process.exitCode=1;
